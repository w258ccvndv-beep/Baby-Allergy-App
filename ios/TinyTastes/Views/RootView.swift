import SwiftUI
import SwiftData

struct RootView: View {
    @Query private var profiles: [Profile]
    @AppStorage("seenDisclaimer") private var seenDisclaimer = false

    var body: some View {
        if profiles.isEmpty {
            OnboardingView()
        } else if !seenDisclaimer {
            DisclaimerView()
        } else {
            MainTabView()
        }
    }
}

struct MainTabView: View {
    var body: some View {
        TabView {
            HomeView()
                .tabItem { Label("Home", systemImage: "house.fill") }
            FoodsView()
                .tabItem { Label("Foods", systemImage: "fork.knife") }
            TimelineView()
                .tabItem { Label("Timeline", systemImage: "calendar") }
            LearnView()
                .tabItem { Label("Learn", systemImage: "book.fill") }
        }
    }
}
