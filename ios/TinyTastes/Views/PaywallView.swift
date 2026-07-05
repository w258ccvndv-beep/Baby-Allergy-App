import SwiftUI
import StoreKit

/// Central place for the legal URLs App Review requires on any subscription
/// paywall. Replace the privacy/terms URLs with pages you actually host
/// before submitting (see ios/APP_STORE.md).
enum Legal {
    // Published from this repo via GitHub Pages (privacy.html / terms.html).
    // Swap these for a custom domain (e.g. https://tinytastes.app/privacy) if
    // you set one up.
    static let privacyPolicy = URL(string: "https://w258ccvndv-beep.github.io/Baby-Allergy-App/privacy.html")!
    static let termsOfUse    = URL(string: "https://w258ccvndv-beep.github.io/Baby-Allergy-App/terms.html")!
    /// Apple's standard EULA — fine to use if you don't host your own terms.
    static let appleStdEULA  = URL(string: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/")!
}

struct PlusFeature: Identifiable {
    let id = UUID()
    let icon: String
    let title: String
    let detail: String
}

let plusFeatures: [PlusFeature] = [
    .init(icon: "doc.text.fill",
          title: "Pediatrician reports",
          detail: "Export a clean visit summary of every food, reaction, and symptom to share with your doctor."),
    .init(icon: "fork.knife",
          title: "Unlimited custom foods",
          detail: "Track anything beyond the 150-food catalog — as many of your own foods as you like."),
    .init(icon: "icloud.fill",
          title: "Private iCloud sync",
          detail: "Keep every device and a co-parent in sync, backed up and end-to-end private."),
    .init(icon: "heart.fill",
          title: "Support a tiny team",
          detail: "No ads, ever. Your subscription keeps Tiny Tastes independent and growing."),
]

struct PaywallView: View {
    @Environment(\.dismiss) private var dismiss
    var store = Store.shared

    let headline: String
    init(headline: String = "Tiny Tastes Plus") {
        self.headline = headline
    }

    @State private var selectedID = Store.ProductID.yearly
    @State private var isPurchasing = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 22) {
                    header
                    featureList
                    planPicker
                    purchaseButton
                    restoreAndLegal
                }
                .padding()
            }
            .background(Color(.systemGroupedBackground))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { dismiss() } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundStyle(.secondary)
                    }
                    .accessibilityLabel("Close")
                }
            }
            .alert("Something went wrong",
                   isPresented: .constant(errorMessage != nil)) {
                Button("OK") { errorMessage = nil }
            } message: {
                Text(errorMessage ?? "")
            }
            .task { if store.products.isEmpty { await store.loadProducts() } }
            .onChange(of: store.isPlus) { _, plus in
                if plus { dismiss() }
            }
        }
    }

    private var header: some View {
        VStack(spacing: 10) {
            Image(systemName: "sparkles")
                .font(.system(size: 44))
                .foregroundStyle(
                    LinearGradient(colors: [.ttAccent, .ttAccent2],
                                   startPoint: .topLeading, endPoint: .bottomTrailing)
                )
            Text(headline)
                .font(.title.weight(.bold))
            Text("Everything in Tiny Tastes, unlocked.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 8)
    }

    private var featureList: some View {
        VStack(spacing: 14) {
            ForEach(plusFeatures) { f in
                HStack(alignment: .top, spacing: 14) {
                    Image(systemName: f.icon)
                        .font(.title3)
                        .foregroundStyle(Color.ttAccent)
                        .frame(width: 30)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(f.title).font(.subheadline.weight(.semibold))
                        Text(f.detail).font(.caption).foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 0)
                }
            }
        }
        .padding(16)
        .background(Color(.secondarySystemGroupedBackground),
                    in: RoundedRectangle(cornerRadius: 16))
    }

    @ViewBuilder
    private var planPicker: some View {
        if store.isLoadingProducts && store.products.isEmpty {
            ProgressView().frame(maxWidth: .infinity).padding()
        } else if store.productsFailedToLoad {
            VStack(spacing: 8) {
                Text("Couldn't load subscription options.")
                    .font(.subheadline).foregroundStyle(.secondary)
                Button("Try again") { Task { await store.loadProducts() } }
                    .buttonStyle(.bordered)
            }
            .frame(maxWidth: .infinity).padding()
        } else {
            VStack(spacing: 10) {
                ForEach(store.products, id: \.id) { product in
                    planRow(product)
                }
            }
        }
    }

    private func planRow(_ product: Product) -> some View {
        let selected = product.id == selectedID
        let isYearly = product.id == Store.ProductID.yearly
        return Button {
            selectedID = product.id
        } label: {
            HStack(spacing: 12) {
                Image(systemName: selected ? "largecircle.fill.circle" : "circle")
                    .foregroundStyle(selected ? Color.ttAccent : Color.secondary)
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 6) {
                        Text(isYearly ? "Yearly" : "Monthly")
                            .font(.body.weight(.semibold))
                        if isYearly {
                            Text("BEST VALUE")
                                .font(.caption2.weight(.bold))
                                .padding(.horizontal, 6).padding(.vertical, 2)
                                .background(Color.ttGreen.opacity(0.18), in: Capsule())
                                .foregroundStyle(Color.ttGreen)
                        }
                    }
                    if let offer = product.subscription?.introductoryOffer,
                       offer.paymentMode == .freeTrial {
                        Text("\(offer.period.value)-\(offer.period.unit.localizedShort) free trial, then \(product.displayPrice)/\(product.perPeriodUnit)")
                            .font(.caption).foregroundStyle(.secondary)
                    } else {
                        Text("\(product.displayPrice) / \(product.perPeriodUnit)")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                }
                Spacer()
                Text(product.displayPrice).font(.headline)
            }
            .padding(14)
            .background(Color(.secondarySystemGroupedBackground),
                        in: RoundedRectangle(cornerRadius: 14))
            .overlay(
                RoundedRectangle(cornerRadius: 14)
                    .strokeBorder(selected ? Color.ttAccent : .clear, lineWidth: 2)
            )
        }
        .buttonStyle(.plain)
    }

    private var purchaseButton: some View {
        Button {
            Task { await buy() }
        } label: {
            Group {
                if isPurchasing {
                    ProgressView().tint(.white)
                } else {
                    Text(ctaTitle).font(.headline)
                }
            }
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.borderedProminent)
        .controlSize(.large)
        .disabled(isPurchasing || store.product(for: selectedID) == nil)
    }

    private var ctaTitle: String {
        if let p = store.product(for: selectedID),
           let offer = p.subscription?.introductoryOffer,
           offer.paymentMode == .freeTrial {
            return "Start free trial"
        }
        return "Subscribe"
    }

    private var restoreAndLegal: some View {
        VStack(spacing: 12) {
            Button("Restore purchases") {
                Task { await store.restore() }
            }
            .font(.subheadline)

            Text("Subscriptions renew automatically until cancelled. Cancel anytime in Settings. Payment is charged to your Apple Account.")
                .font(.caption2)
                .foregroundStyle(.tertiary)
                .multilineTextAlignment(.center)

            HStack(spacing: 16) {
                Link("Privacy Policy", destination: Legal.privacyPolicy)
                Text("·").foregroundStyle(.tertiary)
                Link("Terms of Use", destination: Legal.termsOfUse)
            }
            .font(.caption2)
        }
        .padding(.top, 4)
        .padding(.bottom, 20)
    }

    private func buy() async {
        guard let product = store.product(for: selectedID) else { return }
        isPurchasing = true
        defer { isPurchasing = false }
        let ok = await store.purchase(product)
        if ok {
            dismiss()
        }
        // A cancel is silent; only surface a genuine failure path if needed.
    }
}

private extension Product.SubscriptionPeriod.Unit {
    var localizedShort: String {
        switch self {
        case .day: return "day"
        case .week: return "week"
        case .month: return "month"
        case .year: return "year"
        @unknown default: return ""
        }
    }
}
