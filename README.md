# Tiny Tastes — Baby Allergen Tracker 🥄

A simple, private app for introducing common food allergens to your baby and
keeping a record of how each one goes.

There are **two implementations** in this repo:

| Version | Where | Best for |
| --- | --- | --- |
| **Native iOS app** (SwiftUI) | [`ios/`](ios/) | A true native iPhone app — open in Xcode, Run on your device. See [`ios/README.md`](ios/README.md). |
| **Web app / PWA** | repo root | Add-to-Home-Screen web version, no Mac needed. Details below. |

If you want the FamHub-style native app on your phone, use the **`ios/`** project.

---

## Web app / PWA

The web version is an **installable iPhone app** (Progressive Web App) — add it to
your Home Screen and it behaves like a native app, works offline, and keeps all
data **on your device**.

> ⚠️ **Not medical advice.** Tiny Tastes is a personal tracking tool. Always
> talk with your pediatrician or allergist before introducing allergens —
> especially if your baby has eczema, a known food allergy, or a family history
> of allergies.

## Features

- **Home dashboard** — your baby's age, progress ring, suggested next foods, and
  a live "watch window" reminder for the ~2 hours after a new allergen.
- **Foods** — the common allergens (peanut, egg, dairy, tree nuts, soy, wheat,
  fish, shellfish, sesame), each with serving ideas and a status (Not started →
  Introducing → Tolerated, or flagged if there was a reaction). Add custom foods too.
- **Log a taste** — record date/time, amount, and any reaction. If you mark a
  reaction, you can tag symptoms; serious symptoms trigger a clear safety prompt.
- **Timeline** — every taste, grouped by day, color-coded by reaction.
- **Learn** — plain-language guidance and emergency warning signs.
- **Backup & restore** — export/import your data as a JSON file (Settings).

## Install on your iPhone

1. Host the folder somewhere with HTTPS — the quickest free option is
   **GitHub Pages** (Settings → Pages → deploy from this branch, root).
2. Open the published URL in **Safari** on your iPhone.
3. Tap the **Share** button → **Add to Home Screen**.
4. Launch "Tiny Tastes" from your Home Screen — it runs full-screen and offline.

> A service worker caches the app so it keeps working without a connection. Your
> data never leaves the phone, so use **Settings → Export backup** if you clear
> Safari data or move to a new device.

## Run locally

It's plain HTML/CSS/JS — no build step. Serve the folder over HTTP:

```bash
python3 -m http.server 8099
# then open http://localhost:8099
```

(A service worker requires `http://localhost` or HTTPS — opening the file
directly with `file://` won't register it.)

## Project structure

```
index.html            App shell + tab bar
styles.css            iOS-styled, light/dark, safe-area aware
app.js                All app logic (state, views, sheets) — no dependencies
manifest.webmanifest  PWA metadata
sw.js                 Service worker (offline caching)
icons/                Generated app icons
tools/gen-icons.js    Regenerates the icons (node tools/gen-icons.js)
```
