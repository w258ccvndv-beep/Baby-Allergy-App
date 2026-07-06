import SwiftUI

struct LearnView: View {
    var body: some View {
        NavigationStack {
            List {
                Section {
                    Banner(style: .danger,
                           title: "Emergency signs — call 911",
                           message: "Trouble or noisy breathing, swelling of the lips/tongue/face, repeated vomiting, or a baby who turns pale, floppy, or very sleepy. Don't wait.")
                        .listRowInsets(EdgeInsets())
                        .listRowBackground(Color.clear)
                }

                Section("The basics") {
                    bullet("Start solids around 4–6 months, once baby can sit with support and shows interest. Confirm timing with your pediatrician.")
                    bullet("Major guidelines (e.g. the AAP and NIAID) note that introducing allergens early and regularly may help reduce the risk of developing food allergies — ask your pediatrician about your baby.")
                    bullet("Offer one new allergen at a time so you know what caused any reaction.")
                }

                Section("How to introduce a new allergen") {
                    bullet("Pick a day baby is healthy (no cold, fever, or bad eczema flare).")
                    bullet("Offer it earlier in the day, not right before bed, so you can watch.")
                    bullet("Start with a small amount; if all is well, gradually offer more.")
                    bullet("Keep it in the diet regularly (a few times a week) once tolerated.")
                }

                Section("What to watch for (first ~2 hours)") {
                    bullet("Mild: a few hives, mild redness, some sneezing or a runny nose.")
                    bullet("More serious: widespread hives, vomiting, swelling, coughing/wheezing, trouble breathing, or unusual sleepiness/floppiness.")
                }

                Section("Safety while feeding") {
                    bullet("Always supervise; baby should be sitting upright.")
                    bullet("Avoid choking hazards — no whole nuts, no globs of nut butter, no hard chunks. Thin and smooth instead.")
                }

                Section("⛔ \(FoodCatalog.neverFeed.count) foods never to feed babies") {
                    ForEach(FoodCatalog.neverFeed) { n in
                        VStack(alignment: .leading, spacing: 3) {
                            Text(n.name).font(.subheadline.weight(.semibold))
                            Text(n.reason).font(.caption).foregroundStyle(Color.ttRed)
                            Text("↳ \(n.adapt)").font(.caption).foregroundStyle(.secondary)
                        }
                        .padding(.vertical, 2)
                    }
                }

                Section {
                    Text("Tiny Tastes provides general information for convenience only and is not a substitute for professional medical advice. Guidelines vary by country and child. Always follow your pediatrician's or allergist's guidance, especially if your baby has eczema, a known allergy, or a family history of allergies.")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Learn")
        }
    }

    private func bullet(_ text: String) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Text("•").fontWeight(.bold)
            Text(text)
        }
        .font(.subheadline)
    }
}
