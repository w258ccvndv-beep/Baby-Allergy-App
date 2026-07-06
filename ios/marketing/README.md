# App Store screenshots

Branded, correctly-sized (1290 × 2796, the 6.7"/6.9" App Store slot) marketing
screenshot templates for Tiny Tastes. Captions and device frames are done — you
just drop in real captures of the app and re-render.

## Files
- `screenshots.html` — the 6 panels (caption + iPhone frame). Edit captions,
  order, backgrounds, and which capture each panel uses in the `PANELS` array.
- `render.js` — renders each panel to a PNG in `out/` via Playwright + Chromium.
- `shots/` — **you add these**: your real app captures (`01-home.png`, …).
- `out/` — generated PNGs to upload to App Store Connect (git-ignored).

## Step 1 — capture the app (needs a Mac + Simulator)
1. In Xcode, run TinyTastes on the **iPhone 16 Pro Max** simulator (the 6.9"
   device — its captures are the right aspect ratio).
2. Navigate to each screen and press **⌘S** (Simulator → File → Save Screen) or
   the camera button. To seed nice-looking data first, you can use the app's
   onboarding + log a few tastes.
3. Save/rename them into `ios/marketing/shots/` with the exact names the
   template expects:
   - `01-home.png` — Home dashboard (progress ring + suggested next)
   - `02-watch.png` — Home showing the 2-hour "Watching…" banner (log a food first)
   - `03-foods.png` — Foods tab (catalog list)
   - `04-log.png` — the Log-a-taste sheet
   - `05-report.png` — Settings → Doctor report (or the paywall)
   - `06-privacy.png` — Settings showing the "data stays on device" section

The template crops each capture to the frame from the top, so raw Simulator
screenshots (1320×2868) fit without editing.

## Step 2 — render
```bash
NODE_PATH=$(npm root -g) node ios/marketing/render.js
```
Any panel without a capture falls back to a labeled placeholder, so you can
render early and fill screens in as you capture them. Output lands in
`ios/marketing/out/*.png`.

## Step 3 — upload
In App Store Connect → your app version → **Previews and Screenshots**, drag the
six PNGs into the **6.9" / 6.7" iPhone** slot. That one size satisfies the
current requirement; App Store Connect down-scales for smaller devices. (Add an
iPad set only if you ship an iPad build.)

## Tweaking
- Change any caption/subtitle in the `PANELS` array in `screenshots.html`.
- Backgrounds are per-panel CSS gradients — keep them in the warm/brand family
  or recolor freely.
- Want 5 or 8 panels instead of 6? Add/remove entries in `PANELS` and re-render.
