import SwiftUI
import SwiftData

/// A Plus feature: a clean, shareable summary of the baby's food history to
/// bring to a pediatrician or allergist appointment.
struct PediatricianReportView: View {
    @Environment(\.dismiss) private var dismiss
    @Query(sort: \FoodItem.name) private var foods: [FoodItem]
    @Query private var profiles: [Profile]

    private var report: String {
        ReportBuilder.text(profile: profiles.first, foods: foods)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                Text(report)
                    .font(.system(.footnote, design: .monospaced))
                    .textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding()
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Doctor Report")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Done") { dismiss() }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    ShareLink(item: report,
                              preview: SharePreview("Tiny Tastes report")) {
                        Image(systemName: "square.and.arrow.up")
                    }
                }
            }
        }
    }
}

/// Builds the plain-text report. Kept separate so it's easy to test and to
/// reuse if we later render a PDF.
enum ReportBuilder {
    static func text(profile: Profile?, foods: [FoodItem]) -> String {
        var lines: [String] = []
        let df = DateFormatter()
        df.dateStyle = .medium

        lines.append("TINY TASTES — FOOD INTRODUCTION REPORT")
        lines.append(String(repeating: "=", count: 42))
        let name = profile?.name ?? "Baby"
        lines.append("Child: \(name)")
        if let age = profile?.ageDescription { lines.append("Age: \(age)") }
        lines.append("Generated: \(df.string(from: Date()))")
        lines.append("")

        let tolerated = foods.filter { $0.status == .tolerated }
        let reacted   = foods.filter { $0.status == .reaction }
        let inProgress = foods.filter { $0.status == .introducing }

        lines.append("SUMMARY")
        lines.append(String(repeating: "-", count: 42))
        lines.append("Tolerated well: \(tolerated.count)")
        lines.append("Currently introducing: \(inProgress.count)")
        lines.append("Reactions noted: \(reacted.count)")
        lines.append("")

        if !reacted.isEmpty {
            lines.append("REACTIONS (review with your clinician)")
            lines.append(String(repeating: "-", count: 42))
            for f in reacted {
                lines.append("• \(f.name)")
                for t in f.sortedTastes where t.reaction != .none {
                    let d = df.string(from: t.date)
                    let symptoms = t.symptoms.isEmpty ? "" : " — \(t.symptoms.joined(separator: ", "))"
                    lines.append("    \(d): \(t.reaction.label)\(symptoms)")
                    if !t.notes.isEmpty { lines.append("      note: \(t.notes)") }
                }
            }
            lines.append("")
        }

        if !inProgress.isEmpty {
            lines.append("CURRENTLY INTRODUCING")
            lines.append(String(repeating: "-", count: 42))
            for f in inProgress {
                let last = f.lastTaste.map { " (last \(df.string(from: $0.date)))" } ?? ""
                lines.append("• \(f.name) — \(f.totalTries) \(f.totalTries == 1 ? "try" : "tries")\(last)")
            }
            lines.append("")
        }

        if !tolerated.isEmpty {
            lines.append("TOLERATED WELL")
            lines.append(String(repeating: "-", count: 42))
            let names = tolerated.map { $0.name }.sorted()
            lines.append(names.joined(separator: ", "))
            lines.append("")
        }

        lines.append(String(repeating: "-", count: 42))
        lines.append("Tiny Tastes is a personal tracking tool and does not")
        lines.append("provide medical advice. Discuss any reactions and your")
        lines.append("introduction plan with your pediatrician or allergist.")

        return lines.joined(separator: "\n")
    }
}
