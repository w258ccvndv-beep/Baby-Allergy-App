import SwiftUI
import SwiftData

struct OnboardingView: View {
    @Environment(\.modelContext) private var context
    @State private var name = ""
    @State private var hasBirthdate = false
    @State private var birthdate = Calendar.current.date(byAdding: .month, value: -5, to: Date()) ?? Date()

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    VStack(spacing: 8) {
                        Text("🥄").font(.system(size: 64))
                        Text("Tiny Tastes")
                            .font(.largeTitle.weight(.heavy))
                        Text("Introduce common allergens to your little one — safely, one food at a time.")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.center)
                    }
                    .padding(.top, 24)

                    VStack(spacing: 16) {
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Baby's name (or nickname)")
                                .font(.caption).foregroundStyle(.secondary)
                            TextField("e.g. Leo", text: $name)
                                .textInputAutocapitalization(.words)
                                .padding(12)
                                .background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 12))
                        }

                        Toggle("Add date of birth", isOn: $hasBirthdate.animation())
                            .font(.subheadline)
                        if hasBirthdate {
                            DatePicker("Date of birth", selection: $birthdate,
                                       in: ...Date(), displayedComponents: .date)
                                .datePickerStyle(.compact)
                        }

                        Button {
                            start()
                        } label: {
                            Text("Get started")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.borderedProminent)
                        .controlSize(.large)
                    }
                    .padding(16)
                    .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))

                    Text("Tiny Tastes is a personal tracking tool, not medical advice. Always talk with your pediatrician before introducing allergens — especially with eczema, a known allergy, or a family history of allergies.")
                        .font(.caption2)
                        .foregroundStyle(.tertiary)
                        .multilineTextAlignment(.center)
                }
                .padding()
            }
            .background(Color(.systemGroupedBackground))
        }
    }

    private func start() {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let p = Profile()
        p.name = trimmed.isEmpty ? "Baby" : trimmed
        p.birthdate = hasBirthdate ? birthdate : nil
        context.insert(p)
        // seed only if foods didn't already arrive (e.g. via iCloud sync)
        let count = (try? context.fetchCount(FetchDescriptor<FoodItem>())) ?? 0
        if count == 0 {
            Bootstrap.seedFoods(context: context)
        }
        try? context.save()
        SnapshotUpdater.update(context: context)
    }
}
