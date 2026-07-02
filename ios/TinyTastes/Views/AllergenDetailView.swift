import SwiftUI
import SwiftData

struct FoodDetailView: View {
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Bindable var food: FoodItem

    @State private var showLog = false
    @State private var confirmDelete = false

    var body: some View {
        List {
            header

            if food.status == .reaction {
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
                    Label("Log a taste of \(food.name)", systemImage: "plus.circle.fill")
                }
            }

            if !food.ideas.isEmpty {
                Section("Serving notes") {
                    Text(food.ideas).font(.subheadline).foregroundStyle(.secondary)
                }
            }

            Section {
                if (food.tastes ?? []).isEmpty && food.sheetTries == 0 {
                    Text("No tastes logged yet.").foregroundStyle(.secondary)
                } else {
                    ForEach(food.sortedTastes) { t in
                        TasteRow(taste: t)
                    }
                    .onDelete { offsets in
                        let sorted = food.sortedTastes
                        for i in offsets { context.delete(sorted[i]) }
                        food.recomputeStatus()
                        try? context.save()
                    }
                }
            } header: {
                Text("History")
            } footer: {
                if food.sheetTries > 0 {
                    Text("＋ \(food.sheetTries) more \(food.sheetTries == 1 ? "try" : "tries") checked off in the First Foods spreadsheet.")
                }
            }

            Section("Verdict") {
                HStack(spacing: 10) {
                    verdictButton("👍 Liked", active: food.liked) {
                        food.liked.toggle()
                        if food.liked { food.disliked = false }
                        try? context.save()
                    }
                    verdictButton("👎 Disliked", active: food.disliked) {
                        food.disliked.toggle()
                        if food.disliked { food.liked = false }
                        try? context.save()
                    }
                }
                .buttonStyle(.plain)
            }

            Section("Status") {
                Picker("Status", selection: Binding(
                    get: { food.status },
                    set: { food.status = $0; try? context.save() }
                )) {
                    ForEach(AllergenStatus.allCases) { s in
                        Text(s.label).tag(s)
                    }
                }
                .pickerStyle(.menu)
            }

            Section("Notes") {
                TextField("Anything you want to remember…", text: $food.notes, axis: .vertical)
                    .lineLimit(2...5)
            }

            Section {
                Button(role: .destructive) {
                    confirmDelete = true
                } label: {
                    Text("Delete this food").frame(maxWidth: .infinity)
                }
            }
        }
        .navigationTitle(food.name)
        .navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $showLog) { LogTasteView(preselected: food) }
        .confirmationDialog("Delete \(food.name) and its history?",
                            isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete", role: .destructive) {
                context.delete(food)
                try? context.save()
                dismiss()
            }
        }
    }

    private var header: some View {
        Section {
            VStack(spacing: 10) {
                Text(food.emoji).font(.system(size: 56))
                StatusBadge(status: food.status)
                factTags
            }
            .frame(maxWidth: .infinity)
            .listRowBackground(Color.clear)
        }
    }

    /// Spreadsheet facts: allergen class, FPIES, nutrient highlights.
    @ViewBuilder
    private var factTags: some View {
        let tags = factTagList
        if !tags.isEmpty {
            VStack(spacing: 6) {
                FlowTags(tags: tags)
                if food.isFPIES {
                    Text("*FPIES: a delayed (2–4h) reaction with repeated vomiting. Ask your pediatrician.")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
            }
        }
    }

    private var factTagList: [(String, Color)] {
        var tags: [(String, Color)] = []
        if !food.allergenClass.isEmpty {
            if food.allergenClass == "Rare Allergen" {
                tags.append(("Rare allergen", .secondary))
            } else {
                tags.append(("⚠️ \(food.allergenClass)", .ttRed))
            }
        }
        if food.isFPIES { tags.append(("FPIES trigger*", .ttAmber)) }
        if food.isCalcium { tags.append(("Calcium", .ttGreen)) }
        if food.isIron { tags.append(("Iron", .ttGreen)) }
        if food.isSuperfood { tags.append(("Superfood", .ttGreen)) }
        if food.isFFF { tags.append(("FFF", .ttBlue)) }
        return tags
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

struct TasteRow: View {
    let taste: Taste

    var body: some View {
        HStack(spacing: 12) {
            Circle().fill(taste.reaction.color).frame(width: 12, height: 12)
            VStack(alignment: .leading, spacing: 2) {
                Text(taste.date.formatted(date: .abbreviated, time: .shortened))
                    .font(.subheadline)
                Text(subtitle).font(.caption).foregroundStyle(.secondary)
            }
        }
    }

    private var subtitle: String {
        var parts: [String] = [taste.reaction.label]
        if !taste.amount.isEmpty { parts.append(taste.amount) }
        if !taste.symptoms.isEmpty { parts.append("\(taste.symptoms.count) symptom\(taste.symptoms.count == 1 ? "" : "s")") }
        if !taste.notes.isEmpty { parts.append(taste.notes) }
        return parts.joined(separator: " · ")
    }
}
