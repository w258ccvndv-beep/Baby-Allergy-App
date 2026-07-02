import Foundation
import SwiftData

// MARK: - SwiftData models
//
// CloudKit-compatible by construction: every attribute has a default,
// relationships are optional, and nothing is marked unique. Status and
// reaction enums are stored as raw strings.

@Model
final class FoodItem {
    var uuid: UUID = UUID()
    var name: String = ""
    var emoji: String = "🍴"
    var category: String = ""
    var allergenClass: String = ""
    var isFPIES: Bool = false
    var isCalcium: Bool = false
    var isIron: Bool = false
    var isSuperfood: Bool = false
    var isFFF: Bool = false
    var liked: Bool = false
    var disliked: Bool = false
    var sheetTries: Int = 0
    var ideas: String = ""
    var statusRaw: String = AllergenStatus.notStarted.rawValue
    var notes: String = ""
    @Relationship(deleteRule: .cascade, inverse: \Taste.food)
    var tastes: [Taste]? = []

    init() {}

    var status: AllergenStatus {
        get { AllergenStatus(rawValue: statusRaw) ?? .notStarted }
        set { statusRaw = newValue.rawValue }
    }

    var sortedTastes: [Taste] {
        (tastes ?? []).sorted { $0.date > $1.date }
    }

    var lastTaste: Taste? { sortedTastes.first }
    var totalTries: Int { (tastes ?? []).count + sheetTries }

    /// Derive a status from logged tastes (an explicit "avoiding" stays put,
    /// and a tolerated food is never downgraded). Spreadsheet tries count.
    func recomputeStatus() {
        guard status != .avoiding else { return }
        let all = tastes ?? []
        let hasReaction = all.contains { $0.reaction != .none }
        let clean = all.filter { $0.reaction == .none }.count + sheetTries
        if hasReaction { status = .reaction }
        else if clean >= 3 || status == .tolerated { status = .tolerated }
        else if !all.isEmpty || sheetTries > 0 { status = .introducing }
        else { status = .notStarted }
    }
}

@Model
final class Taste {
    var uuid: UUID = UUID()
    var date: Date = Date()
    var amount: String = ""
    var reactionRaw: String = ReactionLevel.none.rawValue
    var symptoms: [String] = []
    var notes: String = ""
    var food: FoodItem? = nil

    init() {}

    var reaction: ReactionLevel {
        get { ReactionLevel(rawValue: reactionRaw) ?? .none }
        set { reactionRaw = newValue.rawValue }
    }
}

@Model
final class Profile {
    var name: String = "Baby"
    var birthdate: Date? = nil
    var createdAt: Date = Date()

    init() {}

    var ageDescription: String? {
        Child(name: name, birthdate: birthdate).ageDescription
    }
    var ageInMonths: Int? {
        Child(name: name, birthdate: birthdate).ageInMonths
    }
}

// MARK: - Bootstrap: seeding, legacy migration, catalog merge, dedup

enum Bootstrap {

    /// Run once at launch, before any view queries.
    static func run(context: ModelContext) {
        migrateLegacyJSONIfNeeded(context: context)
        dedupe(context: context)
        mergeCatalog(context: context)
        try? context.save()
    }

    // MARK: seeding (called from onboarding too)

    static func seedFoods(context: ModelContext) {
        for seed in FoodCatalog.seeds {
            context.insert(foodItem(from: Catalog.allergen(from: seed)))
        }
    }

    /// Convert a DTO (backup / legacy / catalog) into a live model.
    static func foodItem(from a: Allergen) -> FoodItem {
        let f = FoodItem()
        f.uuid = a.id
        f.name = a.name
        f.emoji = a.emoji
        f.category = a.category
        f.allergenClass = a.allergenClass
        f.isFPIES = a.isFPIES
        f.isCalcium = a.isCalcium
        f.isIron = a.isIron
        f.isSuperfood = a.isSuperfood
        f.isFFF = a.isFFF
        f.liked = a.liked
        f.disliked = a.disliked
        f.sheetTries = a.sheetTries
        f.ideas = a.ideas
        f.status = a.status
        f.notes = a.notes
        f.tastes = a.exposures.map { e in
            let t = Taste()
            t.uuid = e.id
            t.date = e.date
            t.amount = e.amount
            t.reaction = e.reaction
            t.symptoms = e.symptoms
            t.notes = e.notes
            return t
        }
        return f
    }

    /// Convert a live model back into the backup DTO.
    static func allergen(from f: FoodItem) -> Allergen {
        var a = Allergen(id: f.uuid, name: f.name, emoji: f.emoji)
        a.category = f.category
        a.allergenClass = f.allergenClass
        a.isFPIES = f.isFPIES
        a.isCalcium = f.isCalcium
        a.isIron = f.isIron
        a.isSuperfood = f.isSuperfood
        a.isFFF = f.isFFF
        a.liked = f.liked
        a.disliked = f.disliked
        a.sheetTries = f.sheetTries
        a.ideas = f.ideas
        a.status = f.status
        a.notes = f.notes
        a.exposures = f.sortedTastes.map { t in
            var e = Exposure()
            e.id = t.uuid
            e.date = t.date
            e.amount = t.amount
            e.reaction = t.reaction
            e.symptoms = t.symptoms
            e.notes = t.notes
            return e
        }
        return a
    }

    // MARK: legacy JSON migration (pre-SwiftData installs)

    private static var legacyURL: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("tinytastes.json")
    }

    private static func migrateLegacyJSONIfNeeded(context: ModelContext) {
        let profiles = (try? context.fetchCount(FetchDescriptor<Profile>())) ?? 0
        guard profiles == 0,
              let raw = try? Data(contentsOf: legacyURL),
              let legacy = try? JSONDecoder().decode(AppData.self, from: raw) else { return }

        if let child = legacy.child {
            let p = Profile()
            p.name = child.name
            p.birthdate = child.birthdate
            context.insert(p)
        }
        for a in legacy.allergens {
            context.insert(foodItem(from: a))
        }
        if legacy.seenDisclaimer {
            UserDefaults.standard.set(true, forKey: "seenDisclaimer")
        }
        // keep the old file around, renamed, in case anything goes wrong
        let backup = legacyURL.deletingLastPathComponent()
            .appendingPathComponent("tinytastes.json.migrated")
        try? FileManager.default.removeItem(at: backup)
        try? FileManager.default.moveItem(at: legacyURL, to: backup)
    }

    // MARK: CloudKit dedup
    //
    // If two devices seed before their first sync, foods arrive twice.
    // Keep the copy with more history and fold the others' tastes into it.

    private static func dedupe(context: ModelContext) {
        guard let foods = try? context.fetch(FetchDescriptor<FoodItem>()) else { return }
        var byName: [String: FoodItem] = [:]
        for f in foods {
            let key = f.name.lowercased()
            if let keeper = byName[key] {
                let (keep, drop) = (keeper.totalTries >= f.totalTries) ? (keeper, f) : (f, keeper)
                for t in drop.tastes ?? [] { t.food = keep }
                if drop.liked { keep.liked = true; keep.disliked = false }
                if !drop.notes.isEmpty && keep.notes.isEmpty { keep.notes = drop.notes }
                keep.sheetTries = max(keep.sheetTries, drop.sheetTries)
                keep.recomputeStatus()
                context.delete(drop)
                byName[key] = keep
            } else {
                byName[key] = f
            }
        }
        // multiple profiles: keep the oldest
        if let profiles = try? context.fetch(FetchDescriptor<Profile>()), profiles.count > 1 {
            for extra in profiles.sorted(by: { $0.createdAt < $1.createdAt }).dropFirst() {
                context.delete(extra)
            }
        }
    }

    // MARK: catalog merge (same rules as the web app)

    private static func mergeCatalog(context: ModelContext) {
        let profiles = (try? context.fetchCount(FetchDescriptor<Profile>())) ?? 0
        guard profiles > 0, !FoodCatalog.seeds.isEmpty,
              let foods = try? context.fetch(FetchDescriptor<FoodItem>()) else { return }

        let oldDefaults: Set<String> = ["Peanut", "Egg", "Cow’s Milk (Dairy)", "Tree Nuts",
                                        "Soy", "Wheat", "Fish", "Shellfish", "Sesame"]
        let untouched = !foods.isEmpty && foods.allSatisfy {
            ($0.tastes ?? []).isEmpty && $0.notes.isEmpty && $0.status == .notStarted
                && oldDefaults.contains($0.name)
        }
        if untouched {
            for f in foods { context.delete(f) }
            seedFoods(context: context)
            return
        }
        let alias: [String: String] = ["egg": "eggs", "peanut": "peanut butter",
                                       "cow’s milk (dairy)": "milk", "sesame": "sesame / tahini"]
        var have = Set(foods.map { alias[$0.name.lowercased()] ?? $0.name.lowercased() })
        for seed in FoodCatalog.seeds where !have.contains(seed.name.lowercased()) {
            context.insert(foodItem(from: Catalog.allergen(from: seed)))
            have.insert(seed.name.lowercased())
        }
    }

    // MARK: backup export / import

    static func exportData(context: ModelContext) -> Data? {
        let foods = (try? context.fetch(FetchDescriptor<FoodItem>())) ?? []
        let profile = (try? context.fetch(FetchDescriptor<Profile>()))?.first
        let doc = AppData(
            child: profile.map { Child(name: $0.name, birthdate: $0.birthdate) },
            allergens: foods.map { allergen(from: $0) },
            seenDisclaimer: UserDefaults.standard.bool(forKey: "seenDisclaimer")
        )
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted]
        return try? encoder.encode(doc)
    }

    @discardableResult
    static func importData(from url: URL, context: ModelContext) -> Bool {
        let needsStop = url.startAccessingSecurityScopedResource()
        defer { if needsStop { url.stopAccessingSecurityScopedResource() } }
        guard let raw = try? Data(contentsOf: url),
              let decoded = try? JSONDecoder().decode(AppData.self, from: raw),
              !decoded.allergens.isEmpty || decoded.child != nil else { return false }
        wipe(context: context)
        if let child = decoded.child {
            let p = Profile()
            p.name = child.name
            p.birthdate = child.birthdate
            context.insert(p)
        }
        for a in decoded.allergens { context.insert(foodItem(from: a)) }
        // A backup may predate the spreadsheet catalog (e.g. the old Big 9
        // list) — run the same merge as launch so no foods go missing.
        dedupe(context: context)
        mergeCatalog(context: context)
        try? context.save()
        return true
    }

    static func wipe(context: ModelContext) {
        if let foods = try? context.fetch(FetchDescriptor<FoodItem>()) {
            for f in foods { context.delete(f) }
        }
        if let profiles = try? context.fetch(FetchDescriptor<Profile>()) {
            for p in profiles { context.delete(p) }
        }
        try? context.save()
    }
}
