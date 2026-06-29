import SwiftUI

struct LogTasteView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    /// Pre-selected food (from a detail screen) or nil to choose.
    let preselected: Allergen.ID?

    @State private var selectedID: Allergen.ID?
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
                    Picker("Food", selection: $selectedID) {
                        ForEach(store.data.allergens) { a in
                            Text("\(a.emoji)  \(a.name)").tag(Optional(a.id))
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
                               message: "If your baby is struggling to breathe, swelling, or becoming floppy/pale, call 911 now.")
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
                        .disabled(selectedID == nil)
                }
            }
            .onAppear {
                if selectedID == nil {
                    selectedID = preselected ?? store.data.allergens.first?.id
                }
            }
            .onChange(of: reaction) { _, newValue in
                if newValue == .none { symptoms.removeAll() }
            }
        }
    }

    private func saveTaste() {
        guard let id = selectedID else { return }
        let exposure = Exposure(
            date: date,
            amount: amount.trimmingCharacters(in: .whitespacesAndNewlines),
            reaction: reaction,
            symptoms: Array(symptoms),
            notes: notes.trimmingCharacters(in: .whitespacesAndNewlines)
        )
        let updated = store.addExposure(exposure, to: id)
        // Schedule a watch-window reminder for a clean new taste.
        if reaction == .none, let a = updated {
            WatchReminder.scheduleWatch(for: a, babyName: store.data.child?.name, at: date)
        }
        dismiss()
    }
}
