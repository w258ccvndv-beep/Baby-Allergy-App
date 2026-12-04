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

- **Home dashboard** — your baby's age, progress ring, an "Introducing now"
  dashboard showing each in-progress food's path to tolerated, suggested next
  foods, and a live watch-window **countdown clock** for the ~2 hours after a
  new allergen (with optional halfway + all-clear notifications).
- **Family sync** — optional shared log so partners and grandparents can see
  and record feedings from their own phones (see below).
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

## Share it with your family

There are three layers, use as many as you like:

### 1. Give everyone the app (hosting)

This repo ships a GitHub Pages workflow (`.github/workflows/pages.yml`). Push
to `main` and the site deploys to
**https://w258ccvndv-beep.github.io/Baby-Allergy-App/** automatically.
If the first run fails, enable it once under **Settings → Pages → Source:
GitHub Actions**, then re-run the workflow. Anyone with the link can install
the app (Safari → Share → **Add to Home Screen**) — the Pages site is public
even while the repository stays private, so you can share the link without
sharing the code.

### 2. One shared family log (recommended)

**Family sync** lets your partner and grandparents *log feedings too* — every
phone reads and writes the same live log. It uses a free Firebase Realtime
Database that you own. One person does this once (~5 minutes):

1. Go to [console.firebase.google.com](https://console.firebase.google.com) →
   **Add project** (any name, Analytics off is fine).
2. In the project: **Build → Realtime Database → Create database** (any
   location, **locked mode**).
3. In the **Rules** tab, paste and publish:

   ```json
   {
     "rules": {
       "families": {
         "$code": { ".read": true, ".write": true }
       }
     }
   }
   ```

   Data is readable/writable only by someone who knows your family code — a
   long random secret the app generates. Nothing else in the database is
   accessible, and there's nothing to browse without the code.

   > ⚠️ **Security note.** These rules make each family's data readable and
   > writable by anyone who has the (long, random, hard-to-guess) family code —
   > there is no account or password. Treat the code and invite links like a
   > secret: share them only with people you trust, and don't post them
   > publicly. For a small family log this trade-off is usually fine, but be
   > aware there is no server-side rate limiting or per-user access control. If
   > you want stronger protection, use Firebase Authentication and scope the
   > rules to authenticated users, or stick to the manual backup-file hand-off
   > below, which needs no database at all. Family sync is entirely optional.
4. Copy the database URL shown above the data view (looks like
   `https://<project>-default-rtdb.firebaseio.com`).
5. In Tiny Tastes: **Settings → Family sync → paste the URL → Start family
   sync**, then tap **Invite family** and send the invite. Their phones join
   automatically via the link (or by pasting the invite code into
   Settings → Family sync).

Everyone's tastes are merged (never lost), and the app re-syncs on open, when
it returns to the foreground, and every minute while in use.

### 3. Manual hand-off (no setup)

No database? **Settings → Share my data (backup file)** sends a backup file;
family members load it with **Settings → Import backup**. Each phone keeps its
own copy from then on.

## Feedback

Testing this with friends? Tell them to open **Settings → Send feedback** in the
app — it opens a pre-filled email (tagged with the app version) so reports are
easy to act on. Change the destination address by editing `FEEDBACK_EMAIL` near
the top of `app.js`, or clear it to hide the button.

## Run locally

It's plain HTML/CSS/JS — no build step. The quickest way is the bundled test
server (no dependencies, always shows your latest edits):

```bash
node tools/dev-server.js
# then open http://localhost:8099
```

Any static server works too, e.g. `python3 -m http.server 8099`. (Opening the
file directly with `file://` won't work — use `http://localhost`.)

### Test changes before they go live

See **[TESTING.md](TESTING.md)** for the safe workflow: run the app locally,
verify with `sh tools/check.sh`, then push to `main` to deploy. Your local test
data is kept separate from the live app, so you can experiment freely.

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
