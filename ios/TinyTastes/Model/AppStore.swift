import Foundation
import Observation

/// Single source of truth. Holds the persisted document and saves to a JSON
/// file in the app's Documents directory on every change.
@Observable
final class AppStore {

    var data: AppData {
        didSet { save() }
    }

    /// Serial queue so frequent edits (e.g. typing in a notes field) don't
    /// re-encode and write the whole document on the main thread.
    private let saveQueue = DispatchQueue(label: "com.tinytastes.save", qos: .utility)

    init() {
        self.data = AppStore.loadFromDisk() ?? .empty
    }

    // MARK: Persistence

    private static var fileURL: URL {
        let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        return dir.appendingPathComponent("tinytastes.json")
    }

    private static func loadFromDisk() -> AppData? {
        guard let raw = try? Data(contentsOf: fileURL) else { return nil }
        return try? JSONDecoder().decode(AppData.self, from: raw)
    }

    private func save() {
        let snapshot = data // value-type copy is safe to encode off-thread
        saveQueue.async {
            guard let encoded = try? JSONEncoder().encode(snapshot) else { return }
            try? encoded.write(to: AppStore.fileURL, options: .atomic)
        }
    }

    // MARK: Setup

    func startFresh(name: String, birthdate: Date?) {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        data = AppData(
            child: Child(name: trimmed.isEmpty ? "Baby" : trimmed, birthdate: birthdate),
            allergens: Catalog.defaultAllergens(),
            seenDisclaimer: false
        )
    }

    func resetEverything() {
        try? FileManager.default.removeItem(at: AppStore.fileURL)
        data = .empty
    }

    // MARK: Allergen mutations

    func binding(for id: Allergen.ID) -> Allergen? {
        data.allergens.first { $0.id == id }
    }

    func index(of id: Allergen.ID) -> Int? {
        data.allergens.firstIndex { $0.id == id }
    }

    func addCustomFood(name: String, emoji: String) {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        let e = emoji.trimmingCharacters(in: .whitespacesAndNewlines)
        data.allergens.append(Allergen(name: trimmed, emoji: e.isEmpty ? "🍴" : e))
    }

    func deleteFood(id: Allergen.ID) {
        data.allergens.removeAll { $0.id == id }
    }

    func setStatus(_ status: AllergenStatus, for id: Allergen.ID) {
        guard let i = index(of: id) else { return }
        data.allergens[i].status = status
    }

    func setNotes(_ notes: String, for id: Allergen.ID) {
        guard let i = index(of: id) else { return }
        data.allergens[i].notes = notes
    }

    @discardableResult
    func addExposure(_ exposure: Exposure, to id: Allergen.ID) -> Allergen? {
        guard let i = index(of: id) else { return nil }
        data.allergens[i].exposures.append(exposure)
        recomputeStatus(at: i)
        return data.allergens[i]
    }

    func deleteExposure(_ exposureID: Exposure.ID, from id: Allergen.ID) {
        guard let i = index(of: id) else { return }
        data.allergens[i].exposures.removeAll { $0.id == exposureID }
        recomputeStatus(at: i)
    }

    /// Derive a status from logged exposures (unless the parent is explicitly
    /// "avoiding", which we leave alone).
    private func recomputeStatus(at i: Int) {
        guard data.allergens[i].status != .avoiding else { return }
        let exposures = data.allergens[i].exposures
        let hasReaction = exposures.contains { $0.reaction != .none }
        let clean = exposures.filter { $0.reaction == .none }.count
        if hasReaction {
            data.allergens[i].status = .reaction
        } else if clean >= 3 {
            data.allergens[i].status = .tolerated
        } else if !exposures.isEmpty {
            data.allergens[i].status = .introducing
        } else {
            data.allergens[i].status = .notStarted
        }
    }

    // MARK: Derived data

    var startedCount: Int { data.allergens.filter { !$0.exposures.isEmpty }.count }
    var toleratedCount: Int { data.allergens.filter { $0.status == .tolerated }.count }
    var reactionFoods: [Allergen] { data.allergens.filter { $0.status == .reaction } }
    var notStartedFoods: [Allergen] { data.allergens.filter { $0.exposures.isEmpty } }

    var allExposures: [ExposureEntry] {
        data.allergens
            .flatMap { a in a.exposures.map { ExposureEntry(allergen: a, exposure: $0) } }
            .sorted { $0.exposure.date > $1.exposure.date }
    }

    /// Allergens introduced cleanly within the last 2 hours — still worth watching.
    var activeWatch: [WatchItem] {
        let now = Date()
        var result: [WatchItem] = []
        for a in data.allergens {
            for e in a.exposures where e.reaction == .none {
                let elapsed = now.timeIntervalSince(e.date)
                if elapsed >= 0, elapsed <= 2 * 3600 {
                    let left = Int((2 * 3600 - elapsed) / 60)
                    result.append(WatchItem(allergen: a, exposure: e, minutesLeft: max(0, left)))
                }
            }
        }
        return result.sorted { $0.minutesLeft < $1.minutesLeft }
    }

    // MARK: Backup

    func exportData() -> Data? {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted]
        return try? encoder.encode(data)
    }

    @discardableResult
    func importData(from url: URL) -> Bool {
        let needsStop = url.startAccessingSecurityScopedResource()
        defer { if needsStop { url.stopAccessingSecurityScopedResource() } }
        guard let raw = try? Data(contentsOf: url),
              let decoded = try? JSONDecoder().decode(AppData.self, from: raw),
              !decoded.allergens.isEmpty || decoded.child != nil else {
            return false // unreadable, or not a recognizable Tiny Tastes backup
        }
        data = decoded
        return true
    }
}
