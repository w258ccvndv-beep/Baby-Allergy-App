import SwiftUI
import SwiftData

/// The spreadsheet's "Tried List for Caregivers", live: everything baby has
/// tried without a reaction, with likes and first-try dates. Shareable as
/// plain text for daycare, grandparents, and sitters.
struct CaregiverListView: View {
    @Query(sort: \FoodItem.name) private var allFoods: [FoodItem]
    @Query private var profiles: [Profile]
    @Environment(\.dismiss) private var dismiss

    private var babyName: String { profiles.first?.name ?? "Baby" }

    private var foods: [FoodItem] {
        allFoods
            .filter { $0.status == .tolerated || $0.status == .introducing }
            .sorted {
                if $0.status != $1.status { return $0.status == .tolerated }
                return $0.name < $1.name
            }
    }

    var body: some View {
        NavigationStack {
            Group {
                if foods.isEmpty {
                    ContentUnavailableView(
                        "Nothing tried yet",
                        systemImage: "teddybear",
                        description: Text("Foods will appear here once introduced.")
                    )
                } else {
                    List {
                        Section {
                            ForEach(foods) { f in
                                HStack(spacing: 12) {
                                    Text(f.emoji).font(.title3).frame(width: 30)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(f.name).font(.body)
                                        Text(subtitle(f)).font(.caption).foregroundStyle(.secondary)
                                    }
                                    Spacer()
                                    if f.liked { Text("👍") }
                                    if f.disliked { Text("👎") }
                                }
                            }
                        } footer: {
                            Text("Foods \(babyName) has tried with no reaction — handy for daycare, grandparents, and sitters.")
                        }
                    }
                }
            }
            .navigationTitle("Safe foods for \(babyName)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Done") { dismiss() }
                }
                if !foods.isEmpty {
                    ToolbarItem(placement: .confirmationAction) {
                        ShareLink(item: shareText) {
                            Image(systemName: "square.and.arrow.up")
                        }
                    }
                }
            }
        }
    }

    private func subtitle(_ f: FoodItem) -> String {
        var parts = [f.status == .tolerated ? "✅ safe" : "🟡 introducing"]
        if let first = (f.tastes ?? []).min(by: { $0.date < $1.date }) {
            parts.append("since \(first.date.formatted(.dateTime.month(.abbreviated).day()))")
        }
        return parts.joined(separator: " · ")
    }

    private var shareText: String {
        let lines = foods.map { f -> String in
            var bits = [f.status == .tolerated ? "✅" : "🟡", f.name]
            if f.liked { bits.append("(likes it)") }
            if f.disliked { bits.append("(not a fan)") }
            return bits.joined(separator: " ")
        }
        return "Safe foods for \(babyName)\n" + lines.joined(separator: "\n")
            + "\n\n(✅ tolerated · 🟡 still introducing — no reactions so far)"
    }
}
