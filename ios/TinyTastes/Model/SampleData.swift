import Foundation

enum Catalog {
    /// The full First Foods catalog as generic reference data. Every food
    /// starts at "not started" with no logged tastes — the app ships no
    /// pre-seeded feeding history, so each family begins from a clean slate.
    static func defaultAllergens() -> [Allergen] {
        FoodCatalog.seeds.map { allergen(from: $0) }
    }

    /// Build a food record from one spreadsheet row.
    static func allergen(from seed: SeedFood) -> Allergen {
        var a = Allergen(name: seed.name, emoji: seed.emoji)
        a.category = seed.category
        a.allergenClass = seed.allergen
        a.isFPIES = seed.fpies
        a.isCalcium = seed.calcium
        a.isIron = seed.iron
        a.isSuperfood = seed.superfood
        a.isFFF = seed.fff
        a.liked = seed.liked
        a.disliked = seed.disliked
        a.sheetTries = seed.sheetTries
        a.ideas = seed.note

        if seed.hadReaction { a.status = .reaction }
        else if seed.deemedSafe { a.status = .tolerated }
        else if seed.introDate != nil { a.status = .introducing }

        if let iso = seed.introDate, let day = isoDay.date(from: iso) {
            var e = Exposure()
            e.date = day.addingTimeInterval(12 * 3600) // midday, avoids TZ day-shift
            e.notes = "First taste — imported from the First Foods spreadsheet"
            a.exposures = [e]
        }
        return a
    }

    private static let isoDay: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        f.locale = Locale(identifier: "en_US_POSIX")
        return f
    }()

    /// Ordering for the Foods list sections (matches the spreadsheet).
    static let categoryOrder: [String] = [
        "Dairy", "Fish", "Fruits", "Grains", "Legumes", "Meat",
        "Nuts & Seeds", "Special", "Vegetables / Herbs",
    ]

    static let symptoms: [String] = [
        "Hives / welts",
        "Skin redness or rash",
        "Swelling (lips, face, eyes)",
        "Vomiting",
        "Diarrhea",
        "Runny / stuffy nose",
        "Coughing or wheezing",
        "Trouble breathing",
        "Pale / floppy / very sleepy",
        "Lots of crying / distress",
    ]

    /// Symptoms that should trigger the urgent safety prompt.
    static let severeFlags: Set<String> = [
        "Trouble breathing",
        "Swelling (lips, face, eyes)",
        "Pale / floppy / very sleepy",
    ]
}
