# App Store listing copy — Tiny Tastes

Ready-to-paste metadata for App Store Connect. Character limits are noted; the
draft values are within them. Everything here is written to be App-Review-safe:
no medical claims (nothing "diagnoses", "treats", or "prevents"), and the
subscription terms are disclosed.

---

## App Name  (max 30)
> ⚠️ **Do not lock this in yet — see [`NAMING.md`](NAMING.md).** "Tiny Tastes"
> is already used by another children's-eating app on the App Store, and
> "First Foods Database®" is a registered Solid Starts mark, so avoid pairing
> "First Foods" into the name. Pick a cleared, distinctive name first; the copy
> below works with whatever name you land on. The placeholder used throughout
> these docs is still "Tiny Tastes" only until you choose.

## Subtitle  (max 30)
**Allergen & first-foods log**  ·  27 chars

Alternates (all ≤30):
- `Track baby's first foods` (24)
- `Baby allergen tracker` (21)
- `Introduce allergens calmly` (26)

## Promotional Text  (max 170 — editable anytime without a new build)
Starting solids? Introduce peanut, egg, dairy and every common allergen with a
calm plan, a 2-hour watch-window timer, and a record you'll actually keep.

`~155 chars`

## Keywords  (max 100, comma-separated, NO spaces after commas)
```
baby food,allergen,first foods,weaning,BLW,solids,peanut,egg,allergy,introduce,infant,eczema,tracker
```
`~99 chars` — don't repeat words already in the name/subtitle; singular forms
also match plurals.

## Description  (max 4000)

```
Tiny Tastes helps you introduce peanut, egg, dairy and the other common allergens to your baby — calmly, safely, and without losing track of what you've tried.

Starting solids is a big, messy milestone. Tiny Tastes turns it into a simple routine you can trust, even on no sleep.

WHY PARENTS LOVE IT
• A clear plan — see what's introduced, what's going well, and what to try next.
• The 2-hour watch window — a live countdown and reminder after each new food, so you know when the all-clear is in.
• 150+ foods — the common allergens plus first-food favorites, each with serving ideas and choking-hazard notes.
• Log in seconds — amount, reaction, and symptoms. Flag a reaction and it's surfaced front and center.
• Home Screen widget — your live watch-window countdown at a glance.
• Never lose a thing — private iCloud sync keeps every device, and a co-parent, up to date.

PRIVATE BY DESIGN
Your baby's data stays on your device and in your own private iCloud. No accounts. No ads. No tracking. Nothing sold. Ever.

TINY TASTES PLUS
An optional subscription that unlocks:
• Pediatrician reports — a clean summary of every food, reaction, and symptom to share at appointments.
• Unlimited custom foods — track anything beyond the built-in catalog.
• And it keeps the app independent, with no ads.
Core tracking is always free.

NOT MEDICAL ADVICE
Tiny Tastes is a personal tracking tool and does not provide medical advice. Always talk with your pediatrician or allergist before introducing allergens — especially with eczema, a known food allergy, or a family history of allergies. If you think your child is having a serious reaction, call your local emergency number.

—
Tiny Tastes Plus is a monthly or yearly auto-renewing subscription. Payment is charged to your Apple Account at purchase. It renews automatically unless cancelled at least 24 hours before the end of the period; manage or cancel anytime in your Apple Account settings.
Privacy Policy: https://tinytastes.app/privacy.html
Terms of Use: https://tinytastes.app/terms.html
```

## What's New  (release notes for v1.0)
```
The first release of Tiny Tastes! Introduce common allergens with a calm plan, a 2-hour watch-window timer, a 150-food catalog, private iCloud sync, and a Home Screen widget. Thanks for trying it — we'd love your feedback.
```

---

## In-App Purchase metadata (Subscriptions)

Subscription group **display name**: `Tiny Tastes Plus`

| Field | Monthly | Yearly |
| --- | --- | --- |
| Reference name (internal) | Plus Monthly | Plus Yearly |
| Product ID | `com.tinytastes.TinyTastes.plus.monthly` | `com.tinytastes.TinyTastes.plus.yearly` |
| Display Name (max 30) | `Tiny Tastes Plus Monthly` | `Tiny Tastes Plus Yearly` |
| Description (max 45) | `Reports & unlimited foods, billed monthly` | `Reports & unlimited foods, best value` |
| Price | ~$2.99 | ~$19.99 (7-day free trial) |

> Both subscriptions live in the **same** subscription group (users switch
> between them; only one is active). The 7-day free trial is an introductory
> offer on the yearly plan — the paywall already renders "Start free trial".

---

## App Review Information (notes to the reviewer)

```
No demo account is needed — the app has no login and stores data on-device / in the user's private iCloud.

To see the in-app purchase: open the app → complete the brief onboarding → tap the gear (Settings) → "Upgrade to Plus" to open the paywall (monthly + yearly, with a Restore button). The paywall is also reached from the Foods tab after adding 5 custom foods.

Tiny Tastes is a personal tracking tool and does not provide medical advice; a disclaimer is shown at onboarding and throughout.
```

---

## URLs to fill in App Store Connect
- **Privacy Policy URL:** `https://tinytastes.app/privacy.html`
- **Support URL:** `https://tinytastes.app/` (the site works as a basic support page; add a dedicated support/contact page if you want)
- **Marketing URL (optional):** `https://tinytastes.app/`

## Category & age rating
- **Primary category:** Health & Fitness (Medical is also accurate but draws more scrutiny)
- **Secondary (optional):** Medical
- **Age rating:** 4+ (no objectionable content)
