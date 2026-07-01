import SwiftUI

/// The spreadsheet's "Tried List for Caregivers", live: everything baby has
/// tried without a reaction, with likes and first-try dates. Shareable as
/// plain text for daycare, grandparents, and sitters.
struct CaregiverListView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    private var babyName: String { store.data.child?.name ?? "Baby" }
    private var foods: [Allergen] { store.triedFoods }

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
                            ForEach(foods) { a in
                                HStack(spacing: 12) {
                                    Text(a.emoji).font(.title3).frame(width: 30)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(a.name).font(.body)
                                        Text(subtitle(a)).font(.caption).foregroundStyle(.secondary)
                                    }
                                    Spacer()
                                    if a.liked { Text("👍") }
                                    if a.disliked { Text("👎") }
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

    private func subtitle(_ a: Allergen) -> String {
        var parts = [a.status == .tolerated ? "✅ safe" : "🟡 introducing"]
        if let first = a.exposures.min(by: { $0.date < $1.date }) {
            parts.append("since \(first.date.formatted(.dateTime.month(.abbreviated).day()))")
        }
        return parts.joined(separator: " · ")
    }

    private var shareText: String {
        let lines = foods.map { a -> String in
            var bits = [a.status == .tolerated ? "✅" : "🟡", a.name]
            if a.liked { bits.append("(likes it)") }
            if a.disliked { bits.append("(not a fan)") }
            return bits.joined(separator: " ")
        }
        return "Safe foods for \(babyName)\n" + lines.joined(separator: "\n")
            + "\n\n(✅ tolerated · 🟡 still introducing — no reactions so far)"
    }
}
