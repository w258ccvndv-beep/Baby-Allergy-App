import SwiftUI
import UniformTypeIdentifiers

struct SettingsView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    @State private var name = ""
    @State private var hasBirthdate = false
    @State private var birthdate = Date()
    @State private var loaded = false

    @State private var exporting = false
    @State private var importing = false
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
                        importing = true
                    } label: {
                        Label("Import backup", systemImage: "square.and.arrow.down")
                    }
                } header: {
                    Text("Your data")
                } footer: {
                    Text("Everything is stored only on this device. Export a backup so you don't lose it — e.g. before reinstalling, or to move to a new phone.")
                }

                Section {
                    Button(role: .destructive) {
                        confirmReset = true
                    } label: {
                        Text("Reset everything")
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
                document: BackupDocument(data: store.exportData() ?? Data()),
                contentType: .json,
                defaultFilename: "tiny-tastes-backup"
            ) { _ in }
            .fileImporter(
                isPresented: $importing,
                allowedContentTypes: [.json]
            ) { result in
                if case .success(let url) = result {
                    importMessage = store.importData(from: url)
                        ? "Backup restored."
                        : "Sorry, that file couldn't be read."
                }
            }
            .alert("Reset everything?",
                   isPresented: $confirmReset) {
                Button("Reset", role: .destructive) {
                    store.resetEverything()
                    dismiss()
                }
                Button("Cancel", role: .cancel) { }
            } message: {
                Text("This erases all data and cannot be undone.")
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
        let child = store.data.child
        name = child?.name ?? ""
        if let dob = child?.birthdate {
            hasBirthdate = true
            birthdate = dob
        }
        loaded = true
    }

    private func saveProfile() {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        store.data.child = Child(
            name: trimmed.isEmpty ? "Baby" : trimmed,
            birthdate: hasBirthdate ? birthdate : nil
        )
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
