# Tiny Tastes — Native iOS App (SwiftUI) 🥄

A fully native iPhone app for introducing common food allergens to your baby and
recording how each one goes. Built with SwiftUI, persists data on-device, and
schedules a local "watch window" reminder ~2 hours after a new allergen.

> ⚠️ **Not medical advice.** Tiny Tastes is a personal tracking tool. Always talk
> with your pediatrician or allergist before introducing allergens — especially
> with eczema, a known food allergy, or a family history of allergies.

## Requirements

- **Xcode 16 or newer** (the project uses the file-system-synchronized project
  format introduced in Xcode 16).
- **iOS 17.0+** on the target device/simulator (uses the Observation framework
  and `ContentUnavailableView`).
- An Apple Developer account for installing on a physical iPhone.

## Open & run on your iPhone

1. Open **`ios/TinyTastes.xcodeproj`** in Xcode.
2. Select the **TinyTastes** scheme and pick your iPhone as the run destination
   (plug it in; trust the computer if prompted).
3. Go to the target's **Signing & Capabilities** tab:
   - Check **Automatically manage signing**.
   - Choose your **Team**.
   - If the bundle id `com.tinytastes.TinyTastes` is taken, change it to
     something unique like `com.yourname.TinyTastes`.
4. Press **▶ Run** (⌘R). The app builds, installs, and launches on your phone.

The first time you open it, allow notifications when asked so the post-feeding
watch reminder works.

## What's inside

```
TinyTastes/
  TinyTastesApp.swift        App entry point
  Model/
    Models.swift             Allergen, Exposure, status & reaction enums
    SampleData.swift         Default "Big 9" allergens, symptoms, severe flags
    AppStore.swift           Observable store + on-device JSON persistence
    Notifications.swift      2-hour "watch window" local reminder
  Support/
    Theme.swift              Colors, age/date helpers
  Views/
    RootView.swift           Onboarding / disclaimer / tab gating
    OnboardingView.swift     First-run setup
    DisclaimerView.swift     Safety acknowledgement
    HomeView.swift           Dashboard: progress, watch windows, suggestions
    FoodsView.swift          Food list + add custom food
    AllergenDetailView.swift Per-food history, status, notes, serving ideas
    LogTasteView.swift       Log a taste: amount, reaction, symptoms
    TimelineView.swift       All tastes grouped by day
    LearnView.swift          Guidance + emergency signs
    SettingsView.swift       Profile, JSON backup export/import, reset
    Components.swift         StatusBadge, ProgressRing, Banner, FoodRow
  Assets.xcassets/           App icon + accent color
```

## Notes

- All data is stored in a JSON file in the app's Documents directory. Use
  **Settings → Export backup** to save a copy you can re-import later.
- Local notifications need no special entitlement; the app just requests
  permission at runtime.
