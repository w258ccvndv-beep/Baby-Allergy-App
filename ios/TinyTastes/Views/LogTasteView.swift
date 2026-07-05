import SwiftUI
import SwiftData

struct LogTasteView: View {
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Query(sort: \FoodItem.name) private var foods: [FoodItem]
    @Query private var profiles: [Profile]

    /// Pre-selected food (from a detail screen) or nil to choose.
    let preselected: FoodItem?

    @State private var selected: FoodItem?
    @State private var date = Date()
    @State private var amount = ""
    @State private var reaction: ReactionLevel = .none
    @State private var symptoms: Set<String> = []
    @State private var notes = ""

    private var showSevereWarning: Bool {
        reaction == .severe || symptoms.contains(where: { Catalog.severeFlags.contains($0) })
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Which food?") {
                    Picker("Food", selection: $selected) {
                        ForEach(foods) { f in
                            Text("\(f.emoji)  \(f.name)").tag(Optional(f))
                        }
                    }
                }

                Section {
                    DatePicker("When", selection: $date, in: ...Date())
                    TextField("Amount (e.g. ½ teaspoon)", text: $amount)
                }

                Section("Reaction") {
                    Picker("Reaction", selection: $reaction) {
                        ForEach(ReactionLevel.allCases) { r in
                            Text(r.shortLabel).tag(r)
                        }
                    }
                    .pickerStyle(.segmented)
                }

                if reaction != .none {
                    Section("Symptoms seen") {
                        ForEach(Catalog.symptoms, id: \.self) { s in
                            Button {
                                if symptoms.contains(s) { symptoms.remove(s) } else { symptoms.insert(s) }
                            } label: {
                                HStack {
                                    Text(s).foregroundStyle(.primary)
                                    Spacer()
                                    if symptoms.contains(s) {
                                        Image(systemName: "checkmark").foregroundStyle(.tint)
                                    }
                                }
                            }
                        }
                    }
                }

                if showSevereWarning {
                    Section {
                        Banner(style: .danger,
                               title: "⚠️ Possible serious reaction",
                               message: "If your baby is struggling to breathe, swelling, or becoming floppy/pale, call your local emergency number (911 in the US) now.")
                            .listRowInsets(EdgeInsets())
                            .listRowBackground(Color.clear)
                    }
                }

                Section("Notes") {
                    TextField("How did it go?", text: $notes, axis: .vertical)
                        .lineLimit(2...5)
                }
            }
            .navigationTitle("Log a taste")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") { saveTaste() }
                        .disabled(selected == nil)
                }
            }
            .onAppear {
                if selected == nil {
                    selected = preselected ?? foods.first
                }
            }
            .onChange(of: reaction) { _, newValue in
                if newValue == .none { symptoms.removeAll() }
            }
        }
    }

    private func saveTaste() {
        guard let food = selected else { return }
        let t = Taste()
        t.date = date
        t.amount = amount.trimmingCharacters(in: .whitespacesAndNewlines)
        t.reaction = reaction
        t.symptoms = Array(symptoms)
        t.notes = notes.trimmingCharacters(in: .whitespacesAndNewlines)
        t.food = food
        context.insert(t)
        food.recomputeStatus()
        try? context.save()

        // Schedule a watch-window reminder for a clean new taste.
        if reaction == .none {
            WatchReminder.scheduleWatch(foodName: food.name, foodID: food.uuid,
                                        babyName: profiles.first?.name, at: date)
        }
        SnapshotUpdater.update(context: context)
        dismiss()
    }
}
