import SwiftUI
import SwiftData

struct TimelineView: View {
    @Query(sort: \Taste.date, order: .reverse) private var tastes: [Taste]

    /// Tastes grouped by calendar day, newest first.
    private struct DayGroup: Identifiable {
        let day: Date
        let items: [Taste]
        var id: Date { day }
    }

    private var grouped: [DayGroup] {
        let cal = Calendar.current
        let dict = Dictionary(grouping: tastes) { cal.startOfDay(for: $0.date) }
        return dict.keys.sorted(by: >).map { day in
            DayGroup(day: day, items: dict[day]!.sorted { $0.date > $1.date })
        }
    }

    var body: some View {
        NavigationStack {
            Group {
                if tastes.isEmpty {
                    ContentUnavailableView(
                        "No tastes yet",
                        systemImage: "calendar",
                        description: Text("Your history will appear here as you log foods.")
                    )
                } else {
                    List {
                        ForEach(grouped) { group in
                            Section(group.day.relativeDayLabel) {
                                ForEach(group.items) { t in
                                    row(t)
                                }
                            }
                        }
                    }
                }
            }
            .navigationTitle("Timeline")
        }
    }

    @ViewBuilder
    private func row(_ t: Taste) -> some View {
        if let food = t.food {
            NavigationLink {
                FoodDetailView(food: food)
            } label: {
                rowLabel(t, food: food)
            }
        } else {
            rowLabel(t, food: nil)
        }
    }

    private func rowLabel(_ t: Taste, food: FoodItem?) -> some View {
        HStack(spacing: 12) {
            Text(food?.emoji ?? "🍴").font(.title3).frame(width: 30)
            VStack(alignment: .leading, spacing: 2) {
                Text(food?.name ?? "Removed food").font(.body)
                HStack(spacing: 4) {
                    Text(t.date.formatted(date: .omitted, time: .shortened))
                    Text("·")
                    Text(t.reaction.label)
                        .foregroundStyle(t.reaction.color)
                }
                .font(.caption)
                .foregroundStyle(.secondary)
            }
        }
    }
}
