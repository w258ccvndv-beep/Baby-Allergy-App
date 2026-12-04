# Tiny Tastes — Native iOS App (SwiftUI) 🥄

A fully native iPhone app for introducing first foods and common allergens,
built around the **"Leo First Foods — Allergens and Baby Led Weaning"**
spreadsheet: all 150 foods with categories, allergen classes, FPIES flags,
nutrient highlights, choking-hazard notes, and Leo's progress to date.

> ⚠️ **Not medical advice.** Tiny Tastes is a personal tracking tool. Always talk
> with your pediatrician or allergist before introducing allergens — especially
> with eczema, a known food allergy, or a family history of allergies.

## How updates reach your phone (important!)

Merging changes on GitHub does **not** update the app on your iPhone.
A native app only changes when you **rebuild and reinstall it from Xcode**:
pull the latest code on your Mac (`git pull`), open the project, press ▶ Run
with your iPhone selected. Do this after every update you want on the phone.

## Requirements

- **Xcode 16 or newer** (file-system-synchronized project format).
- **iOS 17.0+** on the target iPhone (SwiftData + Observation).
- An **Apple Developer account** ($99/yr) — needed for iCloud sync, the
  App Group, and installs that don't expire after 7 days.

## Open & run on your iPhone

1. Open **`ios/TinyTastes.xcodeproj`** in Xcode.
2. Select the **TinyTastes** scheme and pick your iPhone as the run destination.
3. For the **TinyTastes** target under **Signing & Capabilities**:
   - Check **Automatically manage signing** and choose your **Team**.
   - Xcode should auto-register the iCloud container
     (`iCloud.com.tinytastes.TinyTastes`) and App Group
     (`group.com.tinytastes.TinyTastes`). If signing complains that they're
     taken, rename both (e.g. `iCloud.com.yourname.TinyTastes` /
     `group.com.yourname.TinyTastes`) in **both** targets' entitlements files
     and update `WidgetSnapshot.appGroupID` in `Shared/WidgetSnapshot.swift`.
   - Repeat team selection for the **TinyTastesWidget** target.
   - If the bundle id is taken, change it in both targets (widget id must stay
     `<app-bundle-id>.TinyTastesWidget`).
4. Press **▶ Run** (⌘R).

First launch: allow notifications so the 2-hour watch-window reminder works.
Add the widget: long-press the Home Screen → **Edit** → **Add Widget** →
search "Tiny Tastes".

### If iCloud gives you trouble

Sync requires being signed into iCloud on the phone. Without it the app
automatically falls back to a local-only store — everything still works,
it just doesn't sync. If the *build* fails on the iCloud capability, remove
the iCloud entries from `TinyTastes/TinyTastes.entitlements` and rebuild.

## Features

- **150-food catalog** from the First Foods spreadsheet, grouped by category,
  searchable, with allergen/FPIES/nutrient tags and serving notes
- **Leo's history pre-loaded**: intro dates, extra tries, likes/dislikes,
  deemed-safe foods
- **Log a taste**: amount, reaction level, symptoms, severe-reaction prompt
- **Watch window**: local notification ~2h after a clean new food, plus a
  **Home Screen widget** with a live countdown
- **Safe foods for caregivers**: shareable tried-list (the sheet's caregiver
  tab, kept live)
- **Learn**: guidance, emergency signs, and the "20 foods never to feed
  babies" list with ways to adapt
- **iCloud sync** (SwiftData + CloudKit private database) across devices
  signed into the same Apple ID; JSON backup export/import as a safety net
- **Tiny Tastes Plus** — a StoreKit 2 subscription (monthly/yearly, free-trial
  ready) that unlocks the **pediatrician report** and unlimited custom foods.
  All safety-critical tracking (and private iCloud sync) stays free. See
  [`APP_STORE.md`](APP_STORE.md) for the full launch + monetization checklist.

## What's inside

```
TinyTastes/
  TinyTastesApp.swift        Entry point; SwiftData container (CloudKit / local fallback)
  Model/
    SwiftDataModels.swift    FoodItem/Taste/Profile @Models + Bootstrap
                             (seeding, legacy JSON migration, dedup, backup)
    Models.swift             Codable DTOs for backup + legacy migration
    FoodCatalog.swift        GENERATED from the spreadsheet (tools/gen-catalog.js)
    SampleData.swift         Seed mapping, symptoms, severe flags, category order
    Notifications.swift      2-hour "watch window" local reminder
    SnapshotUpdater.swift    Publishes widget snapshot to the App Group
  Support/Theme.swift        Colors, age/date helpers
  Views/                     Home, Foods, detail, log sheet, timeline,
                             caregiver list, learn, settings, onboarding
  Assets.xcassets/           App icon + accent color
Shared/
  WidgetSnapshot.swift       App↔widget data handoff (compiled into both)
TinyTastesWidget/
  TinyTastesWidget.swift     Widget: watch-window countdown / progress
  Info.plist, .entitlements
```

## Updating the catalog from the spreadsheet

The food list is generated. To refresh it after editing the spreadsheet,
export the "First Foods List" sheet and run `node tools/gen-catalog.js
foods.json` from the repo root (see `tools/gen-catalog.js` for the expected
JSON shape) — it rewrites both `catalog.js` (web) and
`ios/TinyTastes/Model/FoodCatalog.swift`.
