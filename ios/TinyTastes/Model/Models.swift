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
    var ideas: String = ""
    var status: AllergenStatus = .notStarted
    var notes: String = ""
    var exposures: [Exposure] = []

    var sortedExposures: [Exposure] {
        exposures.sorted { $0.date > $1.date }
    }

    var lastExposure: Exposure? { sortedExposures.first }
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
