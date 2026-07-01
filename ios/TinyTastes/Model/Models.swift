import Foundation

// MARK: - Reaction level

enum ReactionLevel: String, Codable, CaseIterable, Identifiable {
    case none, mild, moderate, severe
    var id: String { rawValue }

    var label: String {
        switch self {
        case .none: return "No reaction"
        case .mild: return "Mild"
        case .moderate: return "Moderate"
        case .severe: return "Severe"
        }
    }

    var shortLabel: String {
        switch self {
        case .none: return "None"
        case .mild: return "Mild"
        case .moderate: return "Moderate"
        case .severe: return "Severe"
        }
    }
}

// MARK: - Allergen status

enum AllergenStatus: String, Codable, CaseIterable, Identifiable {
    case notStarted, introducing, tolerated, reaction, avoiding
    var id: String { rawValue }

    var label: String {
        switch self {
        case .notStarted: return "Not started"
        case .introducing: return "Introducing"
        case .tolerated: return "Tolerated"
        case .reaction: return "Had a reaction"
        case .avoiding: return "Avoiding"
        }
    }

    /// Ordering used to surface what needs attention first.
    var sortRank: Int {
        switch self {
        case .reaction: return 0
        case .introducing: return 1
        case .notStarted: return 2
        case .tolerated: return 3
        case .avoiding: return 4
        }
    }
}

// MARK: - Exposure (a single "taste")

struct Exposure: Identifiable, Codable, Hashable {
    var id: UUID = UUID()
    var date: Date = Date()
    var amount: String = ""
    var reaction: ReactionLevel = .none
    var symptoms: [String] = []
    var notes: String = ""
}

// MARK: - Allergen / food

struct Allergen: Identifiable, Codable, Hashable {
    var id: UUID = UUID()
    var name: String
    var emoji: String
    var category: String = ""        // spreadsheet grouping, e.g. "Dairy"
    var allergenClass: String = ""   // e.g. "Cow's Milk", "Rare Allergen"
    var isFPIES: Bool = false        // known FPIES trigger per the sheet
    var isCalcium: Bool = false
    var isIron: Bool = false
    var isSuperfood: Bool = false
    var isFFF: Bool = false
    var liked: Bool = false
    var disliked: Bool = false
    var sheetTries: Int = 0          // 2nd/3rd/4th tries checked off in the sheet
    var ideas: String = ""
    var status: AllergenStatus = .notStarted
    var notes: String = ""
    var exposures: [Exposure] = []

    var sortedExposures: [Exposure] {
        exposures.sorted { $0.date > $1.date }
    }

    var lastExposure: Exposure? { sortedExposures.first }

    /// Everything counted: dated logs plus tries checked off in the sheet.
    var totalTries: Int { exposures.count + sheetTries }

    private enum CodingKeys: String, CodingKey {
        case id, name, emoji, category, allergenClass, isFPIES, isCalcium,
             isIron, isSuperfood, isFFF, liked, disliked, sheetTries,
             ideas, status, notes, exposures
    }

    init(id: UUID = UUID(), name: String, emoji: String) {
        self.id = id
        self.name = name
        self.emoji = emoji
    }

    // Tolerant decoding: documents saved before the spreadsheet fields
    // existed must load with defaults instead of being dropped.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.id = (try? c.decode(UUID.self, forKey: .id)) ?? UUID()
        self.name = (try? c.decode(String.self, forKey: .name)) ?? "Food"
        self.emoji = (try? c.decode(String.self, forKey: .emoji)) ?? "🍴"
        self.category = (try? c.decode(String.self, forKey: .category)) ?? ""
        self.allergenClass = (try? c.decode(String.self, forKey: .allergenClass)) ?? ""
        self.isFPIES = (try? c.decode(Bool.self, forKey: .isFPIES)) ?? false
        self.isCalcium = (try? c.decode(Bool.self, forKey: .isCalcium)) ?? false
        self.isIron = (try? c.decode(Bool.self, forKey: .isIron)) ?? false
        self.isSuperfood = (try? c.decode(Bool.self, forKey: .isSuperfood)) ?? false
        self.isFFF = (try? c.decode(Bool.self, forKey: .isFFF)) ?? false
        self.liked = (try? c.decode(Bool.self, forKey: .liked)) ?? false
        self.disliked = (try? c.decode(Bool.self, forKey: .disliked)) ?? false
        self.sheetTries = (try? c.decode(Int.self, forKey: .sheetTries)) ?? 0
        self.ideas = (try? c.decode(String.self, forKey: .ideas)) ?? ""
        self.status = (try? c.decode(AllergenStatus.self, forKey: .status)) ?? .notStarted
        self.notes = (try? c.decode(String.self, forKey: .notes)) ?? ""
        self.exposures = (try? c.decode([Exposure].self, forKey: .exposures)) ?? []
    }
}

// MARK: - Child

struct Child: Codable, Hashable {
    var name: String
    var birthdate: Date?
}

// MARK: - Root persisted document

struct AppData: Codable {
    var schemaVersion: Int
    var child: Child?
    var allergens: [Allergen]
    var seenDisclaimer: Bool

    static let currentSchemaVersion = 1
    static let empty = AppData(child: nil, allergens: [], seenDisclaimer: false)

    init(schemaVersion: Int = AppData.currentSchemaVersion,
         child: Child?, allergens: [Allergen], seenDisclaimer: Bool) {
        self.schemaVersion = schemaVersion
        self.child = child
        self.allergens = allergens
        self.seenDisclaimer = seenDisclaimer
    }

    private enum CodingKeys: String, CodingKey {
        case schemaVersion, child, allergens, seenDisclaimer
    }

    // Tolerant decoding so older/partial documents (missing keys) load with
    // sensible defaults instead of throwing — the basis for future migrations.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.schemaVersion = (try? c.decode(Int.self, forKey: .schemaVersion)) ?? 1
        self.child = try? c.decode(Child.self, forKey: .child)
        self.allergens = (try? c.decode([Allergen].self, forKey: .allergens)) ?? []
        self.seenDisclaimer = (try? c.decode(Bool.self, forKey: .seenDisclaimer)) ?? false
    }
}

// MARK: - Derived view models
//
// Swift can't form a key path to a tuple element (`\.exposure.id` on a tuple
// fails to compile), which breaks `ForEach(_:id:)`. These small Identifiable
// structs stand in for the tuples we surface to the UI.

/// One logged taste paired with the allergen it belongs to.
struct ExposureEntry: Identifiable {
    let allergen: Allergen
    let exposure: Exposure
    var id: Exposure.ID { exposure.id }
}

/// A clean recent taste still inside its ~2-hour watch window.
struct WatchItem: Identifiable {
    let allergen: Allergen
    let exposure: Exposure
    let minutesLeft: Int
    var id: Exposure.ID { exposure.id }
}

/// Exposures grouped by calendar day, for the timeline.
struct DayGroup: Identifiable {
    let day: Date
    let items: [ExposureEntry]
    var id: Date { day }
}
