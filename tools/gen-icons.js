#!/usr/bin/env node
// Generates app icons (PNG) with no external dependencies, using only Node's
// built-in zlib + a tiny hand-rolled PNG encoder. Draws a warm rounded-square
// with a white feeding-spoon motif.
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

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // color type RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  // add filter byte (0) per row
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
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
  const rgba = Buffer.alloc(size * size * 4);
  const topColor = [255, 138, 101];   // warm coral
  const botColor = [255, 183, 94];    // amber
  const radius = size * 0.225;        // iOS-ish squircle radius

  // spoon geometry
  const bowlCx = size * 0.5;
  const bowlCy = size * 0.40;
  const bowlR = size * 0.165;
  const handleW = size * 0.085;
  const handleTop = bowlCy + bowlR * 0.55;
  const handleBot = size * 0.78;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const t = y / size;
      const bg = mix(topColor, botColor, t);
      const bgCov = roundedRectCoverage(x + 0.5, y + 0.5, 0, 0, size, size, radius);

      // white spoon (bowl + handle)
      const bowl = circleCoverage(x + 0.5, y + 0.5, bowlCx, bowlCy, bowlR);
      const handle = roundedRectCoverage(
        x + 0.5, y + 0.5,
        bowlCx - handleW / 2, handleTop, handleW, handleBot - handleTop, handleW / 2
      );
      const spoon = Math.max(bowl, handle);

      // composite: bg over transparent, white over bg
      let r = bg[0], g = bg[1], b = bg[2];
      r = lerp(r, 255, spoon);
      g = lerp(g, 255, spoon);
      b = lerp(b, 255, spoon);

      rgba[i] = Math.round(r);
      rgba[i + 1] = Math.round(g);
      rgba[i + 2] = Math.round(b);
      rgba[i + 3] = Math.round(bgCov * 255);
    }
  }
  return encodePNG(size, size, rgba);
}

const outDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(outDir, { recursive: true });
const sizes = { 'icon-180.png': 180, 'icon-192.png': 192, 'icon-512.png': 512, 'icon-1024.png': 1024 };
for (const [name, size] of Object.entries(sizes)) {
  fs.writeFileSync(path.join(outDir, name), drawIcon(size));
  console.log('wrote', name, size + 'x' + size);
}
