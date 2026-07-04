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

    private static let watchWindow: TimeInterval = 2 * 3600
    /// Clean tries that mark a food tolerated (kept in sync with recomputeStatus).
    private static let clearTries = 3

    /// Clean tastes within the last 2 hours — still worth watching.
    private var activeWatch: [Taste] {
        let now = Date()
        var result: [Taste] = []
        for food in foods {
            let tastes: [Taste] = food.tastes ?? []
            for t in tastes where t.reaction == .none {
                let elapsed: TimeInterval = now.timeIntervalSince(t.date)
                guard elapsed >= 0 && elapsed <= Self.watchWindow else { continue }
                // Only watch a taste logged while the food was still being
                // introduced. Count the clean tries before this one; if the food
                // was already tolerated back then, this taste is a carrier/combo
                // for another new food and shouldn't own its own watch window.
                // The taste that reaches tolerance still counts (prior tries <
                // clearTries), so the final introduction try keeps its timer.
                let priorClean = food.sheetTries + tastes.filter {
                    $0 !== t && $0.reaction == .none && $0.date < t.date
                }.count
                if priorClean >= Self.clearTries { continue }
                result.append(t)
            }
        }
        result.sort { $0.date > $1.date }
        return result
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                content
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

    private var content: some View {
        VStack(alignment: .leading, spacing: 14) {
            ageHeader
            banners
            progressHero
            actionButtons
            listSections
            Text("Not medical advice. When in doubt, call your pediatrician.")
                .font(.caption2).foregroundStyle(.tertiary)
                .padding(.top, 6)
        }
    }

    @ViewBuilder
    private var ageHeader: some View {
        if let age = profiles.first?.ageDescription {
            Text(age)
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    @ViewBuilder
    private var banners: some View {
        if let m = profiles.first?.ageInMonths, m < 4 {
            Banner(style: .info,
                   title: "Not quite yet",
                   message: "Most babies start solids around 4–6 months, once they can sit with support and show interest in food. Check timing with your pediatrician.")
        }
        ForEach(activeWatch) { t in
            watchBanner(t)
        }
    }

    private func watchBanner(_ t: Taste) -> some View {
        let elapsed: TimeInterval = Date().timeIntervalSince(t.date)
        let left = max(0, Int((Self.watchWindow - elapsed) / 60))
        let time = t.date.formatted(date: .omitted, time: .shortened)
        return Banner(style: .watch,
                      title: "👀 Watching \(t.food?.name ?? "a new food")",
                      message: "Introduced \(time). Keep an eye out for about \(left) more min.")
    }

    private var progressHero: some View {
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
    }

    private var actionButtons: some View {
        VStack(spacing: 10) {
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
        }
    }

    @ViewBuilder
    private var listSections: some View {
        if !reactionFoods.isEmpty {
            sectionHeader("Needs attention")
            foodList(reactionFoods)
        }
        if !suggestions.isEmpty {
            sectionHeader("Suggested next")
            foodList(suggestions)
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
                foodListRow(f, isLast: f.persistentModelID == items.last?.persistentModelID)
            }
        }
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
    }

    @ViewBuilder
    private func foodListRow(_ f: FoodItem, isLast: Bool) -> some View {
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
        if !isLast {
            Divider().padding(.leading, 60)
        }
    }
}
