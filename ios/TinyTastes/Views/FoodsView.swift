import SwiftUI

struct FoodsView: View {
    @Environment(AppStore.self) private var store
    @State private var showAddFood = false
    @State private var searchText = ""

    /// A named group of foods for one category section.
    private struct CategoryGroup: Identifiable {
        let name: String
        let foods: [Allergen]
        var id: String { name }
    }

    private var groups: [CategoryGroup] {
        let q = searchText.trimmingCharacters(in: .whitespaces).lowercased()
        let foods = store.data.allergens.filter {
            q.isEmpty || $0.name.lowercased().contains(q) || $0.allergenClass.lowercased().contains(q)
        }
        let byCat = Dictionary(grouping: foods) { (a: Allergen) -> String in
            a.category.isEmpty ? "Other" : a.category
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
                        ForEach(group.foods) { a in
                            NavigationLink(value: a) { FoodRow(allergen: a) }
                        }
                    }
                }

                Section {
                    Button {
                        showAddFood = true
                    } label: {
                        Label("Add a custom food", systemImage: "plus")
                    }
                } footer: {
                    Text("Tap a food to log a taste or see its history.")
                }
            }
            .searchable(text: $searchText, prompt: "Search foods")
            .navigationTitle("Foods")
            .navigationDestination(for: Allergen.self) { a in
                AllergenDetailView(allergenID: a.id)
            }
            .sheet(isPresented: $showAddFood) { AddFoodView() }
        }
    }
}

struct AddFoodView: View {
    @Environment(AppStore.self) private var store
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
                        store.addCustomFood(name: name, emoji: emoji)
                        dismiss()
                    }
                    .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty)
                }
            }
        }
    }
}
