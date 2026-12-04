import Foundation
import Observation
import StoreKit
import SwiftUI

/// StoreKit 2 wrapper for the "Tiny Tastes Plus" subscription.
///
/// One `@Observable` singleton owns product loading, purchasing, restore, the
/// live transaction listener, and the derived `isPlus` entitlement that the
/// rest of the app gates on. Reading any of its properties inside a SwiftUI
/// `body` (e.g. `Store.shared.isPlus`) is automatically tracked, so views
/// update the moment a purchase completes.
@MainActor
@Observable
final class Store {
    static let shared = Store()

    /// Product identifiers — these MUST match the ones you create in
    /// App Store Connect (and in `TinyTastes.storekit` for local testing).
    enum ProductID {
        static let monthly = "com.tinytastes.TinyTastes.plus.monthly"
        static let yearly  = "com.tinytastes.TinyTastes.plus.yearly"
        static let all: [String] = [monthly, yearly]
    }

    private(set) var products: [Product] = []
    private(set) var purchasedProductIDs: Set<String> = []
    private(set) var isLoadingProducts = false
    /// True after a failed product load (e.g. offline) so the paywall can
    /// offer a retry instead of showing an empty screen.
    private(set) var productsFailedToLoad = false

    /// The single source of truth the whole app gates premium features on.
    var isPlus: Bool { !purchasedProductIDs.isEmpty }

    private var updatesTask: Task<Void, Never>?

    private init() {
        // Start listening for transactions signed on other devices, renewals,
        // refunds, and Ask-to-Buy approvals before we do anything else.
        updatesTask = listenForTransactions()
        Task { await refresh() }
    }

    // No deinit: this is an app-lifetime singleton, so the transaction
    // listener is never cancelled.

    /// Reload the catalog and re-derive entitlements. Call on launch and when
    /// the app returns to the foreground.
    func refresh() async {
        await loadProducts()
        await updateEntitlements()
    }

    func loadProducts() async {
        isLoadingProducts = true
        defer { isLoadingProducts = false }
        do {
            let loaded = try await Product.products(for: ProductID.all)
            products = loaded.sorted { $0.price < $1.price }
            productsFailedToLoad = products.isEmpty
        } catch {
            productsFailedToLoad = true
        }
    }

    func product(for id: String) -> Product? { products.first { $0.id == id } }
    var monthly: Product? { product(for: ProductID.monthly) }
    var yearly: Product? { product(for: ProductID.yearly) }

    /// Attempt a purchase. Returns true only on a verified success.
    @discardableResult
    func purchase(_ product: Product) async -> Bool {
        do {
            let result = try await product.purchase()
            switch result {
            case .success(let verification):
                let transaction = try checkVerified(verification)
                await updateEntitlements()
                await transaction.finish()
                return true
            case .userCancelled, .pending:
                return false
            @unknown default:
                return false
            }
        } catch {
            return false
        }
    }

    /// Restore purchases (required by App Review). `AppStore.sync()` refreshes
    /// entitlements from the App Store; `updateEntitlements` re-reads them.
    func restore() async {
        try? await AppStore.sync()
        await updateEntitlements()
    }

    /// Recompute `purchasedProductIDs` from the current entitlements.
    func updateEntitlements() async {
        var active: Set<String> = []
        for await result in Transaction.currentEntitlements {
            guard let transaction = try? checkVerified(result) else { continue }
            if transaction.revocationDate == nil {
                active.insert(transaction.productID)
            }
        }
        purchasedProductIDs = active
    }

    private func listenForTransactions() -> Task<Void, Never> {
        Task(priority: .background) { [weak self] in
            for await verification in Transaction.updates {
                guard let self else { continue }
                guard let transaction = try? Store.verify(verification) else { continue }
                await self.updateEntitlements()
                await transaction.finish()
            }
        }
    }

    private func checkVerified<T>(_ result: VerificationResult<T>) throws -> T {
        try Store.verify(result)
    }

    /// Pure verification helper, safe to call off the main actor.
    nonisolated private static func verify<T>(_ result: VerificationResult<T>) throws -> T {
        switch result {
        case .unverified(_, let error): throw error
        case .verified(let safe): return safe
        }
    }
}

// MARK: - Display helpers

extension Product {
    /// e.g. "month", "year" — for building "$2.99 / month".
    var perPeriodUnit: String {
        guard let period = subscription?.subscriptionPeriod else { return "" }
        switch period.unit {
        case .day:   return period.value == 1 ? "day" : "\(period.value) days"
        case .week:  return period.value == 1 ? "week" : "\(period.value) weeks"
        case .month: return period.value == 1 ? "month" : "\(period.value) months"
        case .year:  return period.value == 1 ? "year" : "\(period.value) years"
        @unknown default: return ""
        }
    }
}
