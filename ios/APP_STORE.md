# Shipping Tiny Tastes to the App Store 🚀

This is the end-to-end checklist to take the native app from this repo to a
paid, live App Store listing. The **code** for monetization is already in the
project (StoreKit 2 subscription, paywall, entitlement gating, privacy
manifest). The remaining work is Apple-side configuration you do once.

> You said you're already enrolled in the Apple Developer Program — good, that's
> the $99/yr prerequisite. Everything below assumes that account.

---

## 0. What's already done in code

- **`Model/Store.swift`** — StoreKit 2 manager: loads products, purchases,
  restores, listens for renewals/refunds, exposes `Store.shared.isPlus`.
- **`Views/PaywallView.swift`** — the subscription paywall (monthly + yearly,
  free-trial aware, Restore button, legal links).
- **`Views/PediatricianReportView.swift`** — the flagship Plus feature
  (shareable doctor-visit report).
- **Gating** — Settings shows an Upgrade/Manage section; custom foods beyond 5
  and the doctor report require Plus. **Safety features (logging, catalog,
  watch window, notifications) are always free** — never gate those, App Review
  will reject it and it's the right thing to do for a baby-health app.
- **`PrivacyInfo.xcprivacy`** — privacy manifest (required since 2024).
- **`TinyTastes.storekit`** — local StoreKit config so you can test purchases
  in the Simulator with no server round-trip.

## 1. Pick your identifiers (5 min)

The project currently uses the placeholder bundle id `com.tinytastes.TinyTastes`.
If that's available under your account, keep it. Otherwise change it everywhere:

- Both targets' **PRODUCT_BUNDLE_IDENTIFIER** (widget stays
  `<app-id>.TinyTastesWidget`).
- The iCloud container + App Group in the two `.entitlements` files and
  `Shared/WidgetSnapshot.swift` (`appGroupID`) — see `ios/README.md`.
- The three product ids in **`Model/Store.swift`** (`Store.ProductID`) **and**
  the `productID` values in **`TinyTastes.storekit`** must stay identical to
  what you create in App Store Connect (step 4).

## 2. Register the app ID + capabilities (Developer portal)

At <https://developer.apple.com/account> → Certificates, IDs & Profiles:
- Register the **App ID** (your bundle id) with **iCloud (CloudKit)**,
  **App Groups**, and **Push** (for CloudKit) enabled. Xcode's "Automatically
  manage signing" can create most of this for you when you Run on device.

## 3. Create the App Store Connect record

At <https://appstoreconnect.apple.com> → **My Apps → +**:
- Platform iOS, your bundle id, name **Tiny Tastes** (must be globally unique —
  have a backup like "Tiny Tastes: First Foods").
- Primary category **Medical** or **Health & Fitness** (Health & Fitness tends
  to get lighter scrutiny; Medical is more accurate — either is fine).
- Fill Privacy Policy URL (**required** — see step 6).

## 4. Create the subscription products (this is the money part)

App Store Connect → your app → **Monetization → Subscriptions**:
1. Create a **Subscription Group** named *Tiny Tastes Plus*.
2. Add two auto-renewable subscriptions with product ids **exactly**:
   - `com.tinytastes.TinyTastes.plus.monthly`
   - `com.tinytastes.TinyTastes.plus.yearly`
3. Set prices (the code/config assume ~$2.99/mo and ~$19.99/yr — adjust to
   taste). Optionally add a **7-day free trial** introductory offer on the
   yearly plan (the paywall already renders "Start free trial" when it sees one).
4. Add a localized display name, description, and a review screenshot for each.
5. Paste the **App Store Server** shared secret? Not needed — StoreKit 2 verifies
   on-device with `Transaction.currentEntitlements`, no server required.

## 5. Fill the App Privacy questionnaire

App Store Connect → **App Privacy**. Tiny Tastes keeps data on-device / in the
user's own private iCloud, so you can truthfully answer **"Data Not Collected"**
for everything (this matches `PrivacyInfo.xcprivacy`). If you later add
analytics, update both this form and the manifest.

## 6. Host two web pages (required)

Subscriptions require reachable **Privacy Policy** and **Terms of Use (EULA)**
links, and the paywall points at them (`Legal` in `PaywallView.swift`).
- **Done:** `privacy.html` and `terms.html` ship in the repo root and deploy
  with the GitHub Pages site. On the custom domain (step 6b) they resolve to
  `https://tinytastes.app/privacy.html` and `https://tinytastes.app/terms.html`
  — the URLs already wired into `Legal`. Paste the privacy URL into App Store
  Connect's Privacy Policy field and the subscription metadata.
- Review the placeholder contact email in both pages before publishing.

## 6b. Point the custom domain (tinytastes.app) at GitHub Pages

The repo already contains a `CNAME` file (`tinytastes.app`), which tells Pages
to serve the site from that domain once DNS resolves. To finish:

> ⚠️ **Order matters.** Once this branch merges to `main`, Pages reads the
> `CNAME` file and starts redirecting the old `*.github.io` URL to
> `tinytastes.app`. If DNS isn't set up yet, the live site will be briefly
> unreachable. **Register the domain and add the DNS records (steps 1–2) before
> merging**, or merge and then add DNS promptly.

1. **Register `tinytastes.app`** at any registrar (Cloudflare, Namecheap, Google
   Domains successor, etc.). `.app` is on the HSTS preload list, so it's
   HTTPS-only by design — GitHub provisions the TLS cert for you automatically.
2. **Add these DNS records** at your registrar, pointing the apex at GitHub's
   Pages servers:

   | Type  | Name/Host | Value |
   | ----- | --------- | ----- |
   | A     | `@`       | `185.199.108.153` |
   | A     | `@`       | `185.199.109.153` |
   | A     | `@`       | `185.199.110.153` |
   | A     | `@`       | `185.199.111.153` |
   | AAAA  | `@`       | `2606:50c0:8000::153` |
   | AAAA  | `@`       | `2606:50c0:8001::153` |
   | AAAA  | `@`       | `2606:50c0:8002::153` |
   | AAAA  | `@`       | `2606:50c0:8003::153` |
   | CNAME | `www`     | `w258ccvndv-beep.github.io.` |

3. In the repo: **Settings → Pages → Custom domain** — it should already show
   `tinytastes.app` from the `CNAME` file. Wait for the green "DNS check
   successful", then tick **Enforce HTTPS** (may take up to an hour after DNS
   propagates for the cert to issue).
4. Verify `https://tinytastes.app/privacy.html` and `.../terms.html` load.

Until DNS is set up, the same files remain reachable at the default Pages URL
`https://w258ccvndv-beep.github.io/Baby-Allergy-App/privacy.html`.

## 7. Test purchases before you ship

- **Simulator/local**: the scheme already references `TinyTastes.storekit`, so
  Run and open Settings → Upgrade → you can "buy" without real money. (If Xcode
  doesn't pick it up: Product → Scheme → Edit Scheme → Run → Options → StoreKit
  Configuration → `TinyTastes.storekit`.)
- **Sandbox**: create a Sandbox tester in App Store Connect → Users and Access,
  sign into it on a device (Settings → Developer → Sandbox Account), and test
  the real product ids end-to-end, including **Restore**.

## 8. Screenshots & metadata

- 6.7" (iPhone 15/16 Pro Max) and 6.1" screenshots are required; you can capture
  them from the Simulator (⌘S). Show Home, Foods, a log sheet, and the paywall.
- Write the description, keywords, "What's New", and the **App Review notes** —
  include a **demo account is not needed** note and **how to reach the paywall**
  (Settings → Upgrade to Plus). Reviewers must be able to see the IAP.
- Add the **"Not medical advice"** disclaimer prominently (already in-app).

## 9. Archive & submit

On your Mac: select **Any iOS Device**, **Product → Archive**, then
**Distribute App → App Store Connect → Upload**. Once it's processed, attach the
build to the version in App Store Connect, attach the subscriptions to the
submission, and **Submit for Review**.

## Common rejection reasons for an app like this (avoid up front)

- **Gating safety features** behind the paywall → keep logging/catalog free.
- **Health claims** → the app tracks; it must not diagnose or advise. The
  disclaimer copy already handles this — don't add claims in the listing.
- **Reviewer can't find the IAP** → call it out in App Review notes.
- **Missing Restore** → present (Settings + paywall).
- **Broken privacy/terms links** → host real pages (step 6).
