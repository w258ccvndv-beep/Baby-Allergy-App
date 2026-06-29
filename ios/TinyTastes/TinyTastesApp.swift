import SwiftUI

@main
struct TinyTastesApp: App {
    @State private var store = AppStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
                .tint(.ttAccent)
        }
    }
}
