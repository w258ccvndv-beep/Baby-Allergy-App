// Renders each .panel in screenshots.html to a 1290x2796 PNG (App Store 6.7"/6.9").
// Usage:  NODE_PATH=$(npm root -g) node ios/marketing/render.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const HERE = __dirname;
const OUT = path.join(HERE, 'out');
const W = 1290, H = 2796;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
  });
  await page.goto('file://' + path.join(HERE, 'screenshots.html'), { waitUntil: 'networkidle' });
  // Let the onerror->placeholder swap and layout settle.
  await page.waitForTimeout(400);

  const panels = page.locator('.panel');
  const count = await panels.count();
  const names = await panels.evaluateAll(els =>
    els.map(e => (e.querySelector('.name')?.textContent || 'panel')));

  for (let i = 0; i < count; i++) {
    const slug = String(i + 1).padStart(2, '0') + '-' +
      names[i].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const file = path.join(OUT, `${slug}.png`);
    await panels.nth(i).screenshot({ path: file });
    console.log('wrote', path.relative(process.cwd(), file));
  }

  await browser.close();
})().catch(err => { console.error(err); process.exit(1); });
