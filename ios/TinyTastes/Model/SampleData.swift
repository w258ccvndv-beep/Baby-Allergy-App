import Foundation

enum Catalog {
    /// The "Big 9" common allergens plus serving guidance.
    static func defaultAllergens() -> [Allergen] {
        [
            Allergen(name: "Peanut", emoji: "🥜",
                     ideas: "Thin smooth peanut butter mixed into warm water, breastmilk/formula, or stirred into purée. Never whole peanuts or thick globs (choking risk)."),
            Allergen(name: "Egg", emoji: "🥚",
                     ideas: "Well-cooked scrambled egg mashed soft, or hard-boiled yolk/white mashed into purée."),
            Allergen(name: "Cow’s Milk (Dairy)", emoji: "🥛",
                     ideas: "Plain whole-milk yogurt or a little grated cheese. (Plain cow’s milk as a drink waits until ~12 months.)"),
            Allergen(name: "Tree Nuts", emoji: "🌰",
                     ideas: "Smooth almond/cashew butter thinned into purée. Introduce nuts one type at a time."),
            Allergen(name: "Soy", emoji: "🫘",
                     ideas: "Silken tofu mashed, edamame purée, or a little plain soy yogurt."),
            Allergen(name: "Wheat", emoji: "🌾",
                     ideas: "Iron-fortified wheat cereal, a strip of soft toast, or well-cooked pasta."),
            Allergen(name: "Fish", emoji: "🐟",
                     ideas: "Well-cooked, flaked low-mercury fish (salmon, cod) — bones carefully removed, mashed soft."),
            Allergen(name: "Shellfish", emoji: "🦐",
                     ideas: "Well-cooked shellfish finely minced or puréed. Introduce after other allergens are going well."),
            Allergen(name: "Sesame", emoji: "🫓",
                     ideas: "Smooth tahini thinned into purée or a little hummus."),
        ]
    }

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
