import SwiftUI

extension Color {
    static let ttAccent = Color(red: 1.0, green: 0.439, blue: 0.263)   // warm coral
    static let ttAccent2 = Color(red: 1.0, green: 0.654, blue: 0.180)  // amber
    static let ttGreen = Color(red: 0.204, green: 0.780, blue: 0.349)
    static let ttAmber = Color(red: 1.0, green: 0.624, blue: 0.039)
    static let ttRed = Color(red: 1.0, green: 0.231, blue: 0.188)
    static let ttBlue = Color(red: 0.039, green: 0.518, blue: 1.0)
}

extension ReactionLevel {
    var color: Color {
        switch self {
        case .none: return .ttGreen
        case .mild: return .ttAmber
        case .moderate: return Color(red: 1.0, green: 0.416, blue: 0.0)
        case .severe: return .ttRed
        }
    }
}

extension AllergenStatus {
    var color: Color {
        switch self {
        case .notStarted: return .secondary
        case .introducing: return .ttBlue
        case .tolerated: return .ttGreen
        case .reaction: return .ttRed
        case .avoiding: return .ttAmber
        }
    }
}

extension Child {
    /// Human-friendly age string, e.g. "5 months old".
    var ageDescription: String? {
        guard let birthdate else { return nil }
        let now = Date()
        let cal = Calendar.current
        if birthdate > now { return "not born yet" }
        let comps = cal.dateComponents([.year, .month, .day], from: birthdate, to: now)
        let months = (comps.year ?? 0) * 12 + (comps.month ?? 0)
        if months < 1 {
            let days = cal.dateComponents([.day], from: birthdate, to: now).day ?? 0
            return "\(days) day\(days == 1 ? "" : "s") old"
        }
        if months < 24 {
            return "\(months) month\(months == 1 ? "" : "s") old"
        }
        let years = months / 12, rem = months % 12
        return rem == 0 ? "\(years)y old" : "\(years)y \(rem)m old"
    }

    var ageInMonths: Int? {
        guard let birthdate else { return nil }
        let comps = Calendar.current.dateComponents([.year, .month], from: birthdate, to: Date())
        return (comps.year ?? 0) * 12 + (comps.month ?? 0)
    }
}

extension Date {
    var relativeDayLabel: String {
        let cal = Calendar.current
        if cal.isDateInToday(self) { return "Today" }
        if cal.isDateInYesterday(self) { return "Yesterday" }
        let days = cal.dateComponents([.day], from: cal.startOfDay(for: self), to: cal.startOfDay(for: Date())).day ?? 0
        if days > 0 && days < 7 { return "\(days) days ago" }
        return formatted(.dateTime.month(.abbreviated).day().year())
    }
}
