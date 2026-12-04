import SwiftUI

struct DisclaimerView: View {
    @AppStorage("seenDisclaimer") private var seenDisclaimer = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("A quick note")
                        .font(.largeTitle.weight(.heavy))

                    Banner(style: .danger,
                           title: "This app does not give medical advice.",
                           message: "It helps you keep a record. Your pediatrician or allergist is your source of truth.")

                    VStack(alignment: .leading, spacing: 10) {
                        bullet("Talk to your doctor before starting — particularly with eczema, prior reactions, or family allergy history.")
                        bullet("Introduce one new allergen at a time, earlier in the day, when baby is healthy.")
                        bullet("Watch closely for about 2 hours afterward.")
                        bullet("Call your local emergency number (911 in the US) immediately for trouble breathing, swelling of the face/lips/tongue, repeated vomiting, or a baby who becomes pale, floppy, or very sleepy.")
                    }

                    Button {
                        seenDisclaimer = true
                        WatchReminder.requestAuthorizationIfNeeded()
                    } label: {
                        Text("I understand — continue").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                    .padding(.top, 4)
                }
                .padding()
            }
            .background(Color(.systemGroupedBackground))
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
