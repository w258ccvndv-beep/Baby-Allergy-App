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
        var loaded = AppStore.loadFromDisk() ?? .empty
        let changed = AppStore.mergeCatalog(&loaded)
        self.data = loaded            // didSet doesn't fire in init
        if changed { save() }
    }

    /// Bring an existing install up to date with the First Foods catalog:
    /// untouched default installs are replaced wholesale; installs with real
    /// history keep it and gain the catalog foods they're missing.
    @discardableResult
    private static func mergeCatalog(_ data: inout AppData) -> Bool {
        guard data.child != nil, !FoodCatalog.seeds.isEmpty else { return false }
        let oldDefaults: Set<String> = ["Peanut", "Egg", "Cow’s Milk (Dairy)", "Tree Nuts",
                                        "Soy", "Wheat", "Fish", "Shellfish", "Sesame"]
        let untouched = !data.allergens.isEmpty && data.allergens.allSatisfy {
            $0.exposures.isEmpty && $0.notes.isEmpty && $0.status == .notStarted
                && oldDefaults.contains($0.name)
        }
        if untouched {
            data.allergens = Catalog.defaultAllergens()
            return true
        }
        // Old concept-level names map to their closest catalog food so we
        // don't create near-duplicates like "Egg" + "Eggs".
        let alias: [String: String] = ["egg": "eggs", "peanut": "peanut butter",
                                       "cow’s milk (dairy)": "milk", "sesame": "sesame / tahini"]
        var have = Set(data.allergens.map { alias[$0.name.lowercased()] ?? $0.name.lowercased() })
        var changed = false
        for seed in FoodCatalog.seeds where !have.contains(seed.name.lowercased()) {
            data.allergens.append(Catalog.allergen(from: seed))
            have.insert(seed.name.lowercased())
            changed = true
        }
        return changed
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

    func setLiked(_ liked: Bool, for id: Allergen.ID) {
        guard let i = index(of: id) else { return }
        data.allergens[i].liked = liked
        if liked { data.allergens[i].disliked = false }
    }

    func setDisliked(_ disliked: Bool, for id: Allergen.ID) {
        guard let i = index(of: id) else { return }
        data.allergens[i].disliked = disliked
        if disliked { data.allergens[i].liked = false }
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
    /// "avoiding", which we leave alone). Tries checked off in the spreadsheet
    /// count toward tolerance, and a tolerated food is never downgraded.
    private func recomputeStatus(at i: Int) {
        let a = data.allergens[i]
        guard a.status != .avoiding else { return }
        let hasReaction = a.exposures.contains { $0.reaction != .none }
        let clean = a.exposures.filter { $0.reaction == .none }.count + a.sheetTries
        if hasReaction {
            data.allergens[i].status = .reaction
        } else if clean >= 3 || a.status == .tolerated {
            data.allergens[i].status = .tolerated
        } else if !a.exposures.isEmpty || a.sheetTries > 0 {
            data.allergens[i].status = .introducing
        } else {
            data.allergens[i].status = .notStarted
        }
    }

    // MARK: Derived data

    var startedCount: Int { data.allergens.filter { $0.totalTries > 0 }.count }

    /// Everything baby has tried without a reaction — the caregiver list.
    var triedFoods: [Allergen] {
        data.allergens
            .filter { $0.status == .tolerated || $0.status == .introducing }
            .sorted {
                if $0.status != $1.status { return $0.status == .tolerated }
                return $0.name < $1.name
            }
    }
    var toleratedCount: Int { data.allergens.filter { $0.status == .tolerated }.count }
    var reactionFoods: [Allergen] { data.allergens.filter { $0.status == .reaction } }
    var notStartedFoods: [Allergen] { data.allergens.filter { $0.totalTries == 0 } }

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
