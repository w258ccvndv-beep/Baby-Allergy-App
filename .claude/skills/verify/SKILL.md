---
name: verify
description: Build/launch/drive recipe for verifying Tiny Tastes (the web PWA) end-to-end in a headless browser.
---

# Verifying Tiny Tastes (web app)

Static PWA — no build step. Serve the repo root and drive it with
playwright-core against the preinstalled Chromium.

## Launch

```bash
python3 -m http.server 8123 --bind 127.0.0.1 &   # from repo root
cd <scratchpad> && npm init -y && npm install playwright-core
```

```js
const { chromium } = require('playwright-core');
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
});
const page = await browser.newPage({ viewport: { width: 430, height: 900 } });
page.on('dialog', d => d.accept()); // app uses confirm()/alert()
```

(If that chromium dir is missing, `ls /opt/pw-browsers/` for the current
versioned name — the bare `chromium.launch()` path lookup does not work
with playwright-core.)

## Getting past onboarding

```js
await page.goto('http://127.0.0.1:8123/');
await page.fill('#ob-name', 'Testy');
await page.click('#ob-start');
await page.click('#dg-ok'); // disclaimer gate
```

## Flows worth driving

- Tabs: `[data-tab="home"|"foods"|"plan"|"timeline"|"learn"]`.
- Foods: `#food-search`, rows are `[data-food]`; detail page has status
  segment buttons (`.seg button` by label) and `#d-log` to open the log
  sheet.
- Log sheet: food picker `#ls-pick` (`.edit-link` = Change), when input
  `#ls-when`, save via `.sheet .btn` with text "Save".
- Exposure history rows are `[data-exp]`; watch banner text contains
  "Watching".

## Gotchas

- State lives in localStorage; `migrate()` in app.js whitelists every
  field on load — a new field silently disappears after reload unless
  added there. Always re-test flows after a `page.reload()`.
- Notifications are permission-gated and no-op headless.
- Food search "egg" matches Eggplant first — match rows by exact-ish text.
