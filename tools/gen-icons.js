#!/usr/bin/env node
// Generates app icons (PNG) with no external dependencies, using only Node's
// built-in zlib + a tiny hand-rolled PNG encoder. Draws a warm full-bleed
// square with a white feeding-spoon motif.
//
// Icons are OPAQUE with NO alpha channel (color type 2 / RGB). The App Store
// rejects icons that contain an alpha channel or transparency (ITMS-90717),
// and iOS/Home Screen/PWA launchers apply their own rounded-corner mask, so
// the artwork bleeds to all four edges of the square.
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

function crc32(buf) {
  let c, table = crc32.table;
  if (!table) {
    table = crc32.table = [];
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

// Encodes an opaque RGB PNG (color type 2 — no alpha channel) from a packed
// RGB buffer (3 bytes per pixel).
function encodePNG(width, height, rgb) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 2;   // color type 2 = truecolour (RGB, no alpha)
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  // add filter byte (0) per row
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

// Smooth coverage of a point inside a rounded rectangle (for anti-aliasing).
function roundedRectCoverage(px, py, x, y, w, h, r) {
  // distance from point to the rounded rect (negative inside)
  const cx = Math.max(x + r, Math.min(px, x + w - r));
  const cy = Math.max(y + r, Math.min(py, y + h - r));
  let dist;
  const inX = px >= x + r && px <= x + w - r;
  const inY = py >= y + r && py <= y + h - r;
  if (inX || inY) {
    // straight edge regions
    const dx = Math.min(px - x, x + w - px);
    const dy = Math.min(py - y, y + h - py);
    dist = -Math.min(dx, dy);
  } else {
    dist = Math.hypot(px - cx, py - cy) - r;
  }
  return Math.max(0, Math.min(1, 0.5 - dist));
}

function circleCoverage(px, py, cx, cy, r) {
  return Math.max(0, Math.min(1, 0.5 - (Math.hypot(px - cx, py - cy) - r)));
}

function drawIcon(size) {
  const rgb = Buffer.alloc(size * size * 3);
  const topColor = [255, 138, 101];   // warm coral
  const botColor = [255, 183, 94];    // amber

  // spoon geometry
  const bowlCx = size * 0.5;
  const bowlCy = size * 0.40;
  const bowlR = size * 0.165;
  const handleW = size * 0.085;
  const handleTop = bowlCy + bowlR * 0.55;
  const handleBot = size * 0.78;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 3;
      const t = y / size;
      const bg = mix(topColor, botColor, t);   // gradient fills the whole square

      // white spoon (bowl + handle)
      const bowl = circleCoverage(x + 0.5, y + 0.5, bowlCx, bowlCy, bowlR);
      const handle = roundedRectCoverage(
        x + 0.5, y + 0.5,
        bowlCx - handleW / 2, handleTop, handleW, handleBot - handleTop, handleW / 2
      );
      const spoon = Math.max(bowl, handle);

      // composite white spoon over the opaque gradient background
      rgb[i]     = Math.round(lerp(bg[0], 255, spoon));
      rgb[i + 1] = Math.round(lerp(bg[1], 255, spoon));
      rgb[i + 2] = Math.round(lerp(bg[2], 255, spoon));
    }
  }
  return encodePNG(size, size, rgb);
}

const outDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(outDir, { recursive: true });
const sizes = { 'icon-180.png': 180, 'icon-192.png': 192, 'icon-512.png': 512, 'icon-1024.png': 1024 };
const rendered = {};
for (const [name, size] of Object.entries(sizes)) {
  rendered[size] = drawIcon(size);
  fs.writeFileSync(path.join(outDir, name), rendered[size]);
  console.log('wrote', name, size + 'x' + size);
}

// Keep the native iOS App Store icon (1024, opaque, no alpha) in sync.
const iosIcon = path.join(__dirname, '..', 'ios', 'TinyTastes',
  'Assets.xcassets', 'AppIcon.appiconset', 'icon-1024.png');
if (fs.existsSync(path.dirname(iosIcon))) {
  fs.writeFileSync(iosIcon, rendered[1024]);
  console.log('wrote ios AppIcon icon-1024.png 1024x1024');
}
