import SwiftUI
import SwiftData

struct HomeView: View {
    @Query(sort: \FoodItem.name) private var foods: [FoodItem]
    @Query private var profiles: [Profile]
    @State private var showLog = false
    @State private var showSettings = false
    @State private var showCaregiver = false

    private var babyName: String { profiles.first?.name ?? "Baby" }
    private var toleratedCount: Int { foods.filter { $0.status == .tolerated }.count }
    private var startedCount: Int { foods.filter { $0.totalTries > 0 }.count }
    private var reactionFoods: [FoodItem] { foods.filter { $0.status == .reaction } }
    private var suggestions: [FoodItem] { Array(foods.filter { $0.totalTries == 0 }.prefix(3)) }

    /// Clean tastes within the last 2 hours — still worth watching.
    private var activeWatch: [Taste] {
        let now = Date()
        return foods
            .flatMap { $0.tastes ?? [] }
            .filter { $0.reaction == .none
                && now.timeIntervalSince($0.date) >= 0
                && now.timeIntervalSince($0.date) <= 2 * 3600 }
            .sorted { $0.date > $1.date }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {

                    if let age = profiles.first?.ageDescription {
                        Text(age)
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }

                    if let m = profiles.first?.ageInMonths, m < 4 {
                        Banner(style: .info,
                               title: "Not quite yet",
                               message: "Most babies start solids around 4–6 months, once they can sit with support and show interest in food. Check timing with your pediatrician.")
                    }

                    ForEach(activeWatch) { t in
                        let left = max(0, Int((2 * 3600 - Date().timeIntervalSince(t.date)) / 60))
                        Banner(style: .watch,
                               title: "👀 Watching \(t.food?.name ?? "a new food")",
                               message: "Introduced \(t.date.formatted(date: .omitted, time: .shortened)). Keep an eye out for about \(left) more min.")
                    }

                    // Progress hero
                    HStack(spacing: 18) {
                        ProgressRing(value: toleratedCount, total: foods.count)
                        VStack(alignment: .leading, spacing: 4) {
                            Text("\(startedCount) of \(foods.count) started")
                                .font(.title3.weight(.semibold))
                            Text(reactionSummary)
                                .font(.subheadline).foregroundStyle(.secondary)
                        }
                        Spacer()
                    }
                    .padding(16)
                    .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))

                    Button {
                        showLog = true
                    } label: {
                        Label("Log a food", systemImage: "plus.circle.fill")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)

                    Button {
                        showCaregiver = true
                    } label: {
                        Label("Safe foods for caregivers", systemImage: "teddybear.fill")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.bordered)
                    .controlSize(.large)

                    if !reactionFoods.isEmpty {
                        sectionHeader("Needs attention")
                        foodList(reactionFoods)
                    }

                    if !suggestions.isEmpty {
                        sectionHeader("Suggested next")
                        foodList(suggestions)
                    }

                    Text("Not medical advice. When in doubt, call your pediatrician.")
                        .font(.caption2).foregroundStyle(.tertiary)
                        .padding(.top, 6)
                }
                .padding()
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Hi \(babyName) 👋")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showSettings = true } label: { Image(systemName: "gearshape") }
                }
            }
            .sheet(isPresented: $showLog) { LogTasteView(preselected: nil) }
            .sheet(isPresented: $showSettings) { SettingsView() }
            .sheet(isPresented: $showCaregiver) { CaregiverListView() }
        }
    }

    private var reactionSummary: String {
        reactionFoods.isEmpty
            ? "\(toleratedCount) tolerated well"
            : "\(toleratedCount) tolerated · \(reactionFoods.count) to watch"
    }

    private func sectionHeader(_ text: String) -> some View {
        Text(text.uppercased())
            .font(.caption.weight(.semibold))
            .foregroundStyle(.secondary)
            .padding(.top, 10)
    }

    private func foodList(_ items: [FoodItem]) -> some View {
        VStack(spacing: 0) {
            ForEach(items) { f in
                NavigationLink {
                    FoodDetailView(food: f)
                } label: {
                    HStack {
                        FoodRow(food: f)
                        Image(systemName: "chevron.right")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.tertiary)
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                }
                .buttonStyle(.plain)
                if f.persistentModelID != items.last?.persistentModelID {
                    Divider().padding(.leading, 60)
                }
            }
        }
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
    }
}
