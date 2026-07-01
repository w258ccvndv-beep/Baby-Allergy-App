import SwiftUI

struct FoodsView: View {
    @Environment(AppStore.self) private var store
    @State private var showAddFood = false

    private var sortedFoods: [Allergen] {
        store.data.allergens.sorted { $0.status.sortRank < $1.status.sortRank }
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(sortedFoods) { a in
                        NavigationLink(value: a) { FoodRow(allergen: a) }
                    }
                } footer: {
                    Text("Tap a food to log a taste or see its history.")
                }

                Section {
                    Button {
                        showAddFood = true
                    } label: {
                        Label("Add a custom food", systemImage: "plus")
                    }
                }
            }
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
