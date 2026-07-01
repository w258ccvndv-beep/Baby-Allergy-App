import Foundation
import SwiftData
import WidgetKit

/// Publishes a fresh snapshot for the widget and asks WidgetKit to redraw.
enum SnapshotUpdater {

    @MainActor
    static func update(context: ModelContext) {
        let foods = (try? context.fetch(FetchDescriptor<FoodItem>())) ?? []
        let profile = (try? context.fetch(FetchDescriptor<Profile>()))?.first

        var snap = WidgetSnapshot()
        snap.babyName = profile?.name ?? "Baby"
        snap.total = foods.count
        snap.tolerated = foods.filter { $0.status == .tolerated }.count
        snap.started = foods.filter { $0.totalTries > 0 }.count

        let now = Date()
        snap.watch = foods.flatMap { f in
            (f.tastes ?? []).compactMap { t -> WidgetSnapshot.WatchItem? in
                let end = t.date.addingTimeInterval(2 * 3600)
                guard t.reaction == .none, t.date <= now, end > now else { return nil }
                return WidgetSnapshot.WatchItem(foodName: f.name, emoji: f.emoji, endDate: end)
            }
        }.sorted { $0.endDate < $1.endDate }

        snap.nextUp = foods
            .filter { $0.totalTries == 0 }
            .sorted { $0.name < $1.name }
            .prefix(3)
            .map { WidgetSnapshot.NextItem(name: $0.name, emoji: $0.emoji) }

        snap.updatedAt = now
        snap.save()
        WidgetCenter.shared.reloadAllTimelines()
    }
}
