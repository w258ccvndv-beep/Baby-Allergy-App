import SwiftUI

struct RootView: View {
    @Environment(AppStore.self) private var store

    var body: some View {
        if store.data.child == nil {
            OnboardingView()
        } else if !store.data.seenDisclaimer {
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
