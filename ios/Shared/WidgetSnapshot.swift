import Foundation

/// Data handoff from the app to the widget, written to the App Group
/// container whenever app data changes. Kept deliberately tiny.
struct WidgetSnapshot: Codable {
    struct WatchItem: Codable {
        var foodName: String = ""
        var emoji: String = "🍴"
        var endDate: Date = Date()
    }
    struct NextItem: Codable {
        var name: String = ""
        var emoji: String = "🍴"
    }

    var babyName: String = "Baby"
    var tolerated: Int = 0
    var total: Int = 0
    var started: Int = 0
    var watch: [WatchItem] = []
    var nextUp: [NextItem] = []
    var updatedAt: Date = Date()

    static let appGroupID = "group.com.tinytastes.TinyTastes"

    static var fileURL: URL? {
        FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: appGroupID)?
            .appendingPathComponent("widget-snapshot.json")
    }

    static func load() -> WidgetSnapshot? {
        guard let url = fileURL, let raw = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(WidgetSnapshot.self, from: raw)
    }

    func save() {
        guard let url = WidgetSnapshot.fileURL,
              let raw = try? JSONEncoder().encode(self) else { return }
        try? raw.write(to: url, options: .atomic)
    }

    static var placeholder: WidgetSnapshot {
        var s = WidgetSnapshot()
        s.babyName = "Baby"
        s.tolerated = 4
        s.total = 150
        s.started = 13
        s.nextUp = [NextItem(name: "Labneh", emoji: "🥛"),
                    NextItem(name: "Salmon", emoji: "🐟")]
        return s
    }
}
