import SwiftUI
import SwiftData

@main
struct TinyTastesApp: App {
    let container: ModelContainer

    init() {
        let schema = Schema([FoodItem.self, Taste.self, Profile.self])
        do {
            // Syncs through the private CloudKit database of the first iCloud
            // container in the entitlements (iCloud.com.tinytastes.TinyTastes).
            let config = ModelConfiguration(schema: schema, cloudKitDatabase: .automatic)
            container = try ModelContainer(for: schema, configurations: [config])
        } catch {
            // No iCloud entitlement/account (e.g. free provisioning) —
            // fall back to a local-only store so the app still works.
            do {
                let local = ModelConfiguration(schema: schema, cloudKitDatabase: .none)
                container = try ModelContainer(for: schema, configurations: [local])
            } catch {
                fatalError("Could not create data store: \(error)")
            }
        }
        Bootstrap.run(context: ModelContext(container))
    }

    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            RootView()
                .tint(.ttAccent)
        }
        .modelContainer(container)
        .onChange(of: scenePhase) { _, phase in
            // Catch any edits made this session so the widget stays current.
            if phase == .background || phase == .inactive {
                SnapshotUpdater.update(context: container.mainContext)
            }
        }
    }
}
