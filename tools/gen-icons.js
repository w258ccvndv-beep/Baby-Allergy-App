#!/usr/bin/env node
// Generates app icons (PNG) with no external dependencies, using only Node's
// built-in zlib + a tiny hand-rolled PNG encoder. Draws a warm rounded-square
// with a white feeding-spoon motif — a tilted spoon with an elliptical bowl,
// which reads clearly as a spoon (the old centered circle-on-a-stalk looked
// more like a lollipop). Edges are anti-aliased via 4x4 supersampling.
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

// Boolean hit-tests in normalised [0,1] icon space; anti-aliasing comes from
// supersampling in drawIcon, so these only need a clean inside/outside answer.
function inRoundedRect(px, py, x, y, w, h, r) {
  const cx = Math.max(x + r, Math.min(px, x + w - r));
  const cy = Math.max(y + r, Math.min(py, y + h - r));
  const inX = px >= x + r && px <= x + w - r;
  const inY = py >= y + r && py <= y + h - r;
  if (inX && (py >= y && py <= y + h)) return true;
  if (inY && (px >= x && px <= x + w)) return true;
  return Math.hypot(px - cx, py - cy) <= r;
}

// The spoon lives in its own frame (long axis vertical, bowl up top) and is
// rotated by THETA so it tilts like a spoon at rest rather than a lollipop.
const THETA = 22 * Math.PI / 180;
const COS = Math.cos(THETA), SIN = Math.sin(THETA);
const BOWL = { cx: 0.0, cy: -0.245, rx: 0.180, ry: 0.230 };
const HANDLE = { x: -0.052, y: -0.150, w: 0.104, h: 0.520, r: 0.052 };

function inSpoon(u, v) {
  // inverse-rotate the sample into the spoon's local frame (centre 0.5,0.5)
  const ux = u - 0.5, uy = v - 0.5;
  const lx = ux * COS + uy * SIN;
  const ly = -ux * SIN + uy * COS;
  const bx = (lx - BOWL.cx) / BOWL.rx;
  const by = (ly - BOWL.cy) / BOWL.ry;
  if (bx * bx + by * by <= 1) return true;
  return inRoundedRect(lx, ly, HANDLE.x, HANDLE.y, HANDLE.w, HANDLE.h, HANDLE.r);
}

function drawIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const topColor = [255, 138, 101];   // warm coral
  const botColor = [255, 183, 94];    // amber
  const radius = size * 0.225;        // iOS-ish squircle radius
  const SS = 4;                       // supersample factor per axis

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      let bgCov = 0, spoonCov = 0;

      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS;
          const py = y + (sy + 0.5) / SS;
          if (inRoundedRect(px, py, 0, 0, size, size, radius)) bgCov++;
          if (inSpoon(px / size, py / size)) spoonCov++;
        }
      }
      const samples = SS * SS;
      const bgA = bgCov / samples;
      const spoon = (spoonCov / samples) * bgA;   // spoon only shows over the tile

      const t = y / size;
      const bg = mix(topColor, botColor, t);

      // composite white spoon over the gradient background
      rgba[i]     = Math.round(lerp(bg[0], 255, spoon));
      rgba[i + 1] = Math.round(lerp(bg[1], 255, spoon));
      rgba[i + 2] = Math.round(lerp(bg[2], 255, spoon));
      rgba[i + 3] = Math.round(bgA * 255);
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
