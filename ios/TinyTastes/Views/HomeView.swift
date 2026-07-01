import SwiftUI

struct HomeView: View {
    @Environment(AppStore.self) private var store
    @State private var showLog = false
    @State private var showSettings = false
    @State private var showCaregiver = false

    private var child: Child { store.data.child ?? Child(name: "Baby", birthdate: nil) }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {

                    if let age = child.ageDescription {
                        Text(age)
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }

                    // Young-baby readiness note
                    if let m = child.ageInMonths, m < 4 {
                        Banner(style: .info,
                               title: "Not quite yet",
                               message: "Most babies start solids around 4–6 months, once they can sit with support and show interest in food. Check timing with your pediatrician.")
                    }

                    // Active watch windows
                    ForEach(store.activeWatch) { item in
                        Banner(style: .watch,
                               title: "👀 Watching \(item.allergen.name)",
                               message: "Introduced \(item.exposure.date.formatted(date: .omitted, time: .shortened)). Keep an eye out for about \(item.minutesLeft) more min.")
                    }

                    // Progress hero
                    HStack(spacing: 18) {
                        ProgressRing(value: store.toleratedCount, total: store.data.allergens.count)
                        VStack(alignment: .leading, spacing: 4) {
                            Text("\(store.startedCount) of \(store.data.allergens.count) started")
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

                    if !store.reactionFoods.isEmpty {
                        sectionHeader("Needs attention")
                        foodList(store.reactionFoods)
                    }

                    let suggestions = Array(store.notStartedFoods.prefix(3))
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
            .navigationTitle("Hi \(child.name) 👋")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showSettings = true } label: { Image(systemName: "gearshape") }
                }
            }
            .navigationDestination(for: Allergen.self) { a in
                AllergenDetailView(allergenID: a.id)
            }
            .sheet(isPresented: $showLog) { LogTasteView(preselected: nil) }
            .sheet(isPresented: $showSettings) { SettingsView() }
            .sheet(isPresented: $showCaregiver) { CaregiverListView() }
        }
    }

    private var reactionSummary: String {
        let tolerated = store.toleratedCount
        let reacted = store.reactionFoods.count
        return reacted > 0
            ? "\(tolerated) tolerated · \(reacted) to watch"
            : "\(tolerated) tolerated well"
    }

    private func sectionHeader(_ text: String) -> some View {
        Text(text.uppercased())
            .font(.caption.weight(.semibold))
            .foregroundStyle(.secondary)
            .padding(.top, 10)
    }

    private func foodList(_ items: [Allergen]) -> some View {
        VStack(spacing: 0) {
            ForEach(items) { a in
                NavigationLink(value: a) {
                    HStack {
                        FoodRow(allergen: a)
                        Image(systemName: "chevron.right")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.tertiary)
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                }
                .buttonStyle(.plain)
                if a.id != items.last?.id { Divider().padding(.leading, 60) }
            }
        }
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
    }
}
