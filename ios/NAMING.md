# App name — clearance & candidates

**Why this file exists:** the working name **"Tiny Tastes"** carries real
trademark risk. A separate children's-eating app already ships as "Tiny Tastes"
on the U.S. App Store (by Little Turtle, since rebranded "Taste With Tiny"), and
several other "Tiny Tastes" food brands exist. Identical mark + related goods +
same channel (the App Store) = a genuine likelihood-of-confusion problem, and
Apple may reject a duplicate name outright. This is the highest-probability
"crisis" for the launch and the cheapest to fix *before* you have brand equity.

> Not legal advice. Have a licensed trademark attorney run the clearance search
> before you commit. The candidates below are starting points, **none verified**.

## What makes a name defensible (strongest → weakest)
1. **Fanciful / coined** — invented words (Kodak, Spotify). Strongest protection,
   easiest to clear, but needs more marketing to build meaning.
2. **Arbitrary** — real words unrelated to the product (Apple for computers).
3. **Suggestive** — hints at the product without describing it (Netflix).
4. **Descriptive** — describes the product ("Tiny Tastes," "First Foods").
   Weak, hard to protect, and prone to collisions. **Avoid.**

Aim for #1–#3. Avoid anything with "first foods," "solid starts," or "database."

## Candidate names to run through clearance
Grouped by type. Check each in: **USPTO TESS** (classes 9, 5, 29/30, 44),
**App Store search**, and **domain availability**.

**Coined / fanciful (recommended):**
- Nibblet
- Munchkit  (munch + kit)
- Spoonlet
- Weanly  (wean + -ly)
- Sproutful
- Tasteling
- Nomlog

**Suggestive:**
- SafeSpoon
- SpoonPath
- LittleBites
- BloomBib
- MightyBites

**Approach**
1. Shortlist 3–4 you like.
2. Knockout search each yourself (App Store + a quick Google + TESS) to kill the
   obvious dead ones in minutes.
3. Hand the 1–2 survivors to a trademark attorney for a real clearance opinion
   and, if clear, file an intent-to-use application in Class 9.
4. Grab the matching `.app`/`.com` domain and the App Store name at the same
   time so nobody snipes it between clearance and launch.

## Where the name is wired (update these once chosen)
- `ios/APP_STORE_LISTING.md` — name/subtitle/description/IAP display names.
- `privacy.html` / `terms.html` — page titles and body brand references.
- The custom domain (`CNAME`, and `Legal` URLs in `PaywallView.swift`).
- Xcode display name (`INFOPLIST_KEY_CFBundleDisplayName` / the app target).
- Bundle IDs and StoreKit product IDs *can* stay `com.tinytastes.*` internally
  (users never see them), but you may prefer to align them for cleanliness.

> Note: bundle id / product id strings are internal and low-risk to leave as-is,
> but the **user-visible** name, listing, domain, and legal pages must all move
> to the cleared name together.
