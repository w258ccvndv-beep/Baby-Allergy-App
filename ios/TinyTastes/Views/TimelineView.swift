import SwiftUI

struct TimelineView: View {
    @Environment(AppStore.self) private var store

    private var grouped: [(day: Date, items: [(allergen: Allergen, exposure: Exposure)])] {
        let cal = Calendar.current
        let dict = Dictionary(grouping: store.allExposures) { cal.startOfDay(for: $0.exposure.date) }
        return dict.keys.sorted(by: >).map { ($0, dict[$0]!.sorted { $0.exposure.date > $1.exposure.date }) }
    }

    var body: some View {
        NavigationStack {
            Group {
                if store.allExposures.isEmpty {
                    ContentUnavailableView(
                        "No tastes yet",
                        systemImage: "calendar",
                        description: Text("Your history will appear here as you log foods.")
                    )
                } else {
                    List {
                        ForEach(grouped, id: \.day) { group in
                            Section(group.day.relativeDayLabel) {
                                ForEach(group.items, id: \.exposure.id) { item in
                                    NavigationLink(value: item.allergen) {
                                        HStack(spacing: 12) {
                                            Text(item.allergen.emoji).font(.title3).frame(width: 30)
                                            VStack(alignment: .leading, spacing: 2) {
                                                Text(item.allergen.name).font(.body)
                                                HStack(spacing: 4) {
                                                    Text(item.exposure.date.formatted(date: .omitted, time: .shortened))
                                                    Text("·")
                                                    Text(item.exposure.reaction.label)
                                                        .foregroundStyle(item.exposure.reaction.color)
                                                }
                                                .font(.caption)
                                                .foregroundStyle(.secondary)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            .navigationTitle("Timeline")
            .navigationDestination(for: Allergen.self) { a in
                AllergenDetailView(allergenID: a.id)
            }
        }
    }
}
