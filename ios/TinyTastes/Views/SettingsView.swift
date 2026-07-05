import SwiftUI
import SwiftData
import UniformTypeIdentifiers

struct SettingsView: View {
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Query private var profiles: [Profile]
    @AppStorage("seenDisclaimer") private var seenDisclaimer = false

    @State private var name = ""
    @State private var hasBirthdate = false
    @State private var birthdate = Date()
    @State private var loaded = false

    @State private var exporting = false
    @State private var importing = false
    @State private var confirmImport = false
    @State private var confirmReset = false
    @State private var importMessage: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Profile") {
                    TextField("Baby's name", text: $name)
                        .textInputAutocapitalization(.words)
                    Toggle("Date of birth", isOn: $hasBirthdate.animation())
                    if hasBirthdate {
                        DatePicker("Date of birth", selection: $birthdate,
                                   in: ...Date(), displayedComponents: .date)
                    }
                }

                Section {
                    Button {
                        exporting = true
                    } label: {
                        Label("Export backup (.json)", systemImage: "square.and.arrow.up")
                    }
                    Button {
                        confirmImport = true
                    } label: {
                        Label("Import backup", systemImage: "square.and.arrow.down")
                    }
                } header: {
                    Text("Your data")
                } footer: {
                    Text("Data lives on this device and syncs privately through your iCloud account to your other devices (and a co-parent sharing the same Apple ID). Export a backup before switching accounts or as an extra safety net. Importing replaces everything currently stored.")
                }

                Section {
                    Button(role: .destructive) {
                        confirmReset = true
                    } label: {
                        Text("Reset everything")
                    }
                }

                Section("About") {
                    NavigationLink {
                        PrivacyPolicyView()
                    } label: {
                        Label("Privacy policy", systemImage: "hand.raised")
                    }
                }

                Section {
                    Text("Tiny Tastes is a tracking tool and does not provide medical advice.")
                        .font(.caption2).foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { saveProfile(); dismiss() }
                }
            }
            .onAppear(perform: loadProfile)
            .fileExporter(
                isPresented: $exporting,
                document: BackupDocument(data: Bootstrap.exportData(context: context) ?? Data()),
                contentType: .json,
                defaultFilename: "tiny-tastes-backup"
            ) { _ in }
            .fileImporter(
                isPresented: $importing,
                allowedContentTypes: [.json]
            ) { result in
                if case .success(let url) = result {
                    let ok = Bootstrap.importData(from: url, context: context)
                    importMessage = ok ? "Backup restored." : "Sorry, that file couldn't be read."
                    if ok { SnapshotUpdater.update(context: context) }
                    loaded = false
                    loadProfile()
                }
            }
            .alert("Import backup?", isPresented: $confirmImport) {
                Button("Choose file…") { importing = true }
                Button("Cancel", role: .cancel) { }
            } message: {
                Text("This replaces all data currently on this device — and in your iCloud sync — with the contents of the backup file. Export a backup first if you want to keep what's here.")
            }
            .alert("Reset everything?",
                   isPresented: $confirmReset) {
                Button("Reset", role: .destructive) {
                    Bootstrap.wipe(context: context)
                    seenDisclaimer = false
                    SnapshotUpdater.update(context: context)
                    dismiss()
                }
                Button("Cancel", role: .cancel) { }
            } message: {
                Text("This erases all data (including from iCloud sync) and cannot be undone.")
            }
            .alert("Import", isPresented: .constant(importMessage != nil)) {
                Button("OK") { importMessage = nil }
            } message: {
                Text(importMessage ?? "")
            }
        }
    }

    private func loadProfile() {
        guard !loaded else { return }
        let p = profiles.first
        name = p?.name ?? ""
        if let dob = p?.birthdate {
            hasBirthdate = true
            birthdate = dob
        } else {
            hasBirthdate = false
        }
        loaded = true
    }

    private func saveProfile() {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        if let p = profiles.first {
            p.name = trimmed.isEmpty ? "Baby" : trimmed
            p.birthdate = hasBirthdate ? birthdate : nil
        } else {
            let p = Profile()
            p.name = trimmed.isEmpty ? "Baby" : trimmed
            p.birthdate = hasBirthdate ? birthdate : nil
            context.insert(p)
        }
        try? context.save()
    }
}

/// Lightweight JSON document for native export/import.
struct BackupDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }

    var data: Data
    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws {
        self.data = configuration.file.regularFileContents ?? Data()
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}
