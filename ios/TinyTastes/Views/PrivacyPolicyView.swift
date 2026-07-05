import SwiftUI

/// In-app privacy policy. Self-contained (no network) so it's always available,
/// mirroring PRIVACY.md in the repo.
struct PrivacyPolicyView: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Your data stays yours.")
                    .font(.title2.weight(.bold))

                section("What we collect",
                        "Nothing is collected by the developer. Tiny Tastes has no analytics, no advertising, no third-party tracking, and no developer-run servers. We never see your data.")

                section("Where your data lives",
                        "Your baby's name, optional date of birth, and everything you log stays on your device and — if you're signed into iCloud — syncs through your own private iCloud (Apple CloudKit) to your other devices and a co-parent on the same Apple ID. That iCloud data is in your Apple account; the developer cannot access it. Without iCloud, the app stays local-only.")

                section("Children's privacy",
                        "Tiny Tastes is for parents and caregivers, not children. The information describes a baby but is entered by an adult and is never transmitted to us.")

                section("Notifications",
                        "Optional \"watch window\" reminders are scheduled and delivered entirely on your device. Nothing is sent to us.")

                section("Backups & deletion",
                        "Exported backups are files you control. \"Reset everything\" permanently erases your local data and the copy in your iCloud sync.")

                Text("Contact: add your support email here before publishing.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .padding(.top, 4)
            }
            .padding()
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle("Privacy")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func section(_ title: String, _ body: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.headline)
            Text(body).font(.subheadline).foregroundStyle(.secondary)
        }
    }
}
