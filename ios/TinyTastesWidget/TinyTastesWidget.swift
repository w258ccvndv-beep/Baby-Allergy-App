import WidgetKit
import SwiftUI

// MARK: - Timeline

struct SnapshotEntry: TimelineEntry {
    let date: Date
    let snapshot: WidgetSnapshot
}

struct SnapshotProvider: TimelineProvider {
    func placeholder(in context: Context) -> SnapshotEntry {
        SnapshotEntry(date: .now, snapshot: .placeholder)
    }

    func getSnapshot(in context: Context, completion: @escaping (SnapshotEntry) -> Void) {
        completion(SnapshotEntry(date: .now, snapshot: WidgetSnapshot.load() ?? .placeholder))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SnapshotEntry>) -> Void) {
        let snap = WidgetSnapshot.load() ?? .placeholder
        var entries = [SnapshotEntry(date: .now, snapshot: snap)]
        // add an entry just past each watch-window end so expired countdowns drop off
        for w in snap.watch where w.endDate > .now {
            entries.append(SnapshotEntry(date: w.endDate.addingTimeInterval(1), snapshot: snap))
        }
        entries.sort { $0.date < $1.date }
        completion(Timeline(entries: entries, policy: .after(.now.addingTimeInterval(30 * 60))))
    }
}

// MARK: - Views

struct TinyTastesWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: SnapshotEntry

    private var activeWatch: WidgetSnapshot.WatchItem? {
        entry.snapshot.watch.first { $0.endDate > entry.date }
    }

    var body: some View {
        Group {
            if let w = activeWatch {
                watchView(w)
            } else {
                progressView
            }
        }
        .containerBackground(for: .widget) { Color(.systemBackground) }
    }

    /// Live countdown for the ~2h window after a new food.
    private func watchView(_ w: WidgetSnapshot.WatchItem) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 6) {
                Text("👀").font(.title3)
                Text("Watching")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
            }
            Text("\(w.emoji) \(w.foodName)")
                .font(.headline)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Text(timerInterval: entry.date...w.endDate, countsDown: true)
                .font(.title2.weight(.bold).monospacedDigit())
                .foregroundStyle(.orange)
            Text("left in watch window")
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private var progressView: some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack(spacing: 6) {
                Text("🥄").font(.title3)
                Text("Tiny Tastes")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
            }
            Text("\(entry.snapshot.tolerated)/\(entry.snapshot.total)")
                .font(.title2.weight(.bold))
            Text("foods tolerated")
                .font(.caption2)
                .foregroundStyle(.secondary)
            if family != .systemSmall, !entry.snapshot.nextUp.isEmpty {
                Divider()
                Text("Next up: " + entry.snapshot.nextUp.map { "\($0.emoji) \($0.name)" }.joined(separator: "  "))
                    .font(.caption)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

// MARK: - Widget

struct TinyTastesWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "TinyTastesWidget", provider: SnapshotProvider()) { entry in
            TinyTastesWidgetView(entry: entry)
        }
        .configurationDisplayName("Tiny Tastes")
        .description("Watch-window countdown and allergen progress.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@main
struct TinyTastesWidgetBundle: WidgetBundle {
    var body: some Widget {
        TinyTastesWidget()
    }
}
