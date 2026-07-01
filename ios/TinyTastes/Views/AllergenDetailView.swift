import SwiftUI

struct AllergenDetailView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let allergenID: Allergen.ID

    @State private var showLog = false
    @State private var notesDraft = ""
    @State private var didLoadNotes = false
    @State private var confirmDelete = false

    private var allergen: Allergen? { store.binding(for: allergenID) }

    var body: some View {
        Group {
            if let a = allergen {
                List {
                    header(a)

                    if a.status == .reaction {
                        Section {
                            Banner(style: .danger,
                                   title: "A reaction was logged.",
                                   message: "Hold off on this food and check with your pediatrician or allergist before trying again.")
                                .listRowInsets(EdgeInsets())
                                .listRowBackground(Color.clear)
                        }
                    }

                    Section {
                        Button {
                            showLog = true
                        } label: {
                            Label("Log a taste of \(a.name)", systemImage: "plus.circle.fill")
                        }
                    }

                    if !a.ideas.isEmpty {
                        Section("Serving ideas") {
                            Text(a.ideas).font(.subheadline).foregroundStyle(.secondary)
                        }
                    }

                    Section {
                        if a.exposures.isEmpty && a.sheetTries == 0 {
                            Text("No tastes logged yet.").foregroundStyle(.secondary)
                        } else {
                            ForEach(a.sortedExposures) { e in
                                ExposureRow(exposure: e)
                            }
                            .onDelete { offsets in
                                let sorted = a.sortedExposures
                                for i in offsets { store.deleteExposure(sorted[i].id, from: a.id) }
                            }
                        }
                    } header: {
                        Text("History")
                    } footer: {
                        if a.sheetTries > 0 {
                            Text("＋ \(a.sheetTries) more \(a.sheetTries == 1 ? "try" : "tries") checked off in the First Foods spreadsheet.")
                        }
                    }

                    Section("Verdict") {
                        HStack(spacing: 10) {
                            verdictButton("👍 Liked", active: a.liked) {
                                store.setLiked(!a.liked, for: a.id)
                            }
                            verdictButton("👎 Disliked", active: a.disliked) {
                                store.setDisliked(!a.disliked, for: a.id)
                            }
                        }
                        .buttonStyle(.plain)
                    }

                    Section("Status") {
                        Picker("Status", selection: Binding(
                            get: { a.status },
                            set: { store.setStatus($0, for: a.id) }
                        )) {
                            ForEach(AllergenStatus.allCases) { s in
                                Text(s.label).tag(s)
                            }
                        }
                        .pickerStyle(.menu)
                    }

                    Section("Notes") {
                        TextField("Anything you want to remember…", text: $notesDraft, axis: .vertical)
                            .lineLimit(2...5)
                            .onChange(of: notesDraft) { _, newValue in
                                store.setNotes(newValue, for: a.id)
                            }
                    }

                    Section {
                        Button(role: .destructive) {
                            confirmDelete = true
                        } label: {
                            Text("Delete this food").frame(maxWidth: .infinity)
                        }
                    }
                }
                .navigationTitle(a.name)
                .navigationBarTitleDisplayMode(.inline)
                .sheet(isPresented: $showLog) { LogTasteView(preselected: a.id) }
                .confirmationDialog("Delete \(a.name) and its history?",
                                    isPresented: $confirmDelete, titleVisibility: .visible) {
                    Button("Delete", role: .destructive) {
                        store.deleteFood(id: a.id)
                        dismiss()
                    }
                }
                .onAppear {
                    if !didLoadNotes { notesDraft = a.notes; didLoadNotes = true }
                }
            } else {
                Text("This food was removed.").foregroundStyle(.secondary)
            }
        }
    }

    private func verdictButton(_ title: String, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 9)
                .background(active ? Color.ttAccent : Color(.tertiarySystemFill),
                            in: RoundedRectangle(cornerRadius: 10))
                .foregroundStyle(active ? Color.white : Color.primary)
        }
    }

    private func header(_ a: Allergen) -> some View {
        Section {
            VStack(spacing: 10) {
                Text(a.emoji).font(.system(size: 56))
                StatusBadge(status: a.status)
                factTags(a)
            }
            .frame(maxWidth: .infinity)
            .listRowBackground(Color.clear)
        }
    }

    /// Spreadsheet facts: allergen class, FPIES, nutrient highlights.
    @ViewBuilder
    private func factTags(_ a: Allergen) -> some View {
        let tags = factTagList(a)
        if !tags.isEmpty {
            VStack(spacing: 6) {
                FlowTags(tags: tags)
                if a.isFPIES {
                    Text("*FPIES: a delayed (2–4h) reaction with repeated vomiting. Ask your pediatrician.")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
            }
        }
    }

    private func factTagList(_ a: Allergen) -> [(String, Color)] {
        var tags: [(String, Color)] = []
        if !a.allergenClass.isEmpty {
            if a.allergenClass == "Rare Allergen" {
                tags.append(("Rare allergen", .secondary))
            } else {
                tags.append(("⚠️ \(a.allergenClass)", .ttRed))
            }
        }
        if a.isFPIES { tags.append(("FPIES trigger*", .ttAmber)) }
        if a.isCalcium { tags.append(("Calcium", .ttGreen)) }
        if a.isIron { tags.append(("Iron", .ttGreen)) }
        if a.isSuperfood { tags.append(("Superfood", .ttGreen)) }
        if a.isFFF { tags.append(("FFF", .ttBlue)) }
        return tags
    }
}

/// A centered, wrapping row of small capsule tags.
struct FlowTags: View {
    let tags: [(String, Color)]

    var body: some View {
        // simple wrapping layout: chunk tags into rows of up to 3
        let rows = stride(from: 0, to: tags.count, by: 3).map { Array(tags[$0..<min($0 + 3, tags.count)]) }
        VStack(spacing: 6) {
            ForEach(0..<rows.count, id: \.self) { r in
                HStack(spacing: 6) {
                    ForEach(0..<rows[r].count, id: \.self) { i in
                        Text(rows[r][i].0)
                            .font(.caption2.weight(.semibold))
                            .padding(.horizontal, 9)
                            .padding(.vertical, 4)
                            .background(rows[r][i].1.opacity(0.15), in: Capsule())
                            .foregroundStyle(rows[r][i].1)
                    }
                }
            }
        }
    }
}

struct ExposureRow: View {
    let exposure: Exposure

    var body: some View {
        HStack(spacing: 12) {
            Circle().fill(exposure.reaction.color).frame(width: 12, height: 12)
            VStack(alignment: .leading, spacing: 2) {
                Text(exposure.date.formatted(date: .abbreviated, time: .shortened))
                    .font(.subheadline)
                Text(subtitle).font(.caption).foregroundStyle(.secondary)
            }
        }
    }

    private var subtitle: String {
        var parts: [String] = [exposure.reaction.label]
        if !exposure.amount.isEmpty { parts.append(exposure.amount) }
        if !exposure.symptoms.isEmpty { parts.append("\(exposure.symptoms.count) symptom\(exposure.symptoms.count == 1 ? "" : "s")") }
        if !exposure.notes.isEmpty { parts.append(exposure.notes) }
        return parts.joined(separator: " · ")
    }
}
