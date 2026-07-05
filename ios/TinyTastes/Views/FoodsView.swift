import SwiftUI
import SwiftData

struct FoodsView: View {
    @Query(sort: \FoodItem.name) private var foods: [FoodItem]
    @State private var showAddFood = false
    @State private var showPaywall = false
    @State private var searchText = ""
    private var store = Store.shared

    /// Foods the user added themselves (catalog foods always have a category).
    private var customFoodCount: Int { foods.filter { $0.category.isEmpty }.count }
    private static let freeCustomLimit = 5

    private var canAddCustomFood: Bool {
        store.isPlus || customFoodCount < Self.freeCustomLimit
    }

    /// A named group of foods for one category section.
    private struct CategoryGroup: Identifiable {
        let name: String
        let foods: [FoodItem]
        var id: String { name }
    }

    private var groups: [CategoryGroup] {
        let q = searchText.trimmingCharacters(in: .whitespaces).lowercased()
        let filtered = foods.filter {
            q.isEmpty || $0.name.lowercased().contains(q) || $0.allergenClass.lowercased().contains(q)
        }
        let byCat = Dictionary(grouping: filtered) { (f: FoodItem) -> String in
            f.category.isEmpty ? "Other" : f.category
        }
        func rank(_ c: String) -> Int {
            Catalog.categoryOrder.firstIndex(of: c) ?? Catalog.categoryOrder.count
        }
        return byCat.keys
            .sorted { rank($0) != rank($1) ? rank($0) < rank($1) : $0 < $1 }
            .map { cat in
                CategoryGroup(
                    name: cat,
                    foods: byCat[cat]!.sorted {
                        $0.status.sortRank != $1.status.sortRank
                            ? $0.status.sortRank < $1.status.sortRank
                            : $0.name < $1.name
                    }
                )
            }
    }

    var body: some View {
        NavigationStack {
            List {
                ForEach(groups) { group in
                    Section(group.name) {
                        ForEach(group.foods) { f in
                            NavigationLink {
                                FoodDetailView(food: f)
                            } label: {
                                FoodRow(food: f)
                            }
                        }
                    }
                }

                Section {
                    Button {
                        if canAddCustomFood {
                            showAddFood = true
                        } else {
                            showPaywall = true
                        }
                    } label: {
                        HStack {
                            Label("Add a custom food", systemImage: "plus")
                            if !canAddCustomFood {
                                Spacer()
                                Image(systemName: "sparkles")
                                    .font(.caption).foregroundStyle(Color.ttAccent)
                            }
                        }
                    }
                } footer: {
                    if !store.isPlus {
                        Text("Tap a food to log a taste or see its history. Free plan includes up to \(Self.freeCustomLimit) custom foods — upgrade to Plus for unlimited.")
                    } else {
                        Text("Tap a food to log a taste or see its history.")
                    }
                }
            }
            .searchable(text: $searchText, prompt: "Search foods")
            .navigationTitle("Foods")
            .sheet(isPresented: $showAddFood) { AddFoodView() }
            .sheet(isPresented: $showPaywall) {
                PaywallView(headline: "Add unlimited foods")
            }
        }
    }
}

struct AddFoodView: View {
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var emoji = ""

    var body: some View {
        NavigationStack {
            Form {
                TextField("Food name (e.g. Kiwi)", text: $name)
                    .textInputAutocapitalization(.words)
                TextField("Emoji (optional)", text: $emoji)
            }
            .navigationTitle("Add a food")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Add") {
                        let f = FoodItem()
                        f.name = name.trimmingCharacters(in: .whitespaces)
                        let e = emoji.trimmingCharacters(in: .whitespaces)
                        f.emoji = e.isEmpty ? "🍴" : e
                        context.insert(f)
                        try? context.save()
                        dismiss()
                    }
                    .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty)
                }
            }
        }
    }
}
