#!/usr/bin/env node
/*
 * Tiny Tastes — local test server.
 *
 * Serves the web app on your own computer so you can test changes *before*
 * pushing to `main` (pushing to `main` deploys the live GitHub Pages site that
 * your family uses). It sends no-cache headers so every reload shows your
 * latest edits instead of a stale copy.
 *
 *   node tools/dev-server.js            # http://localhost:8099
 *   node tools/dev-server.js 3000       # pick a port
 *   PORT=3000 node tools/dev-server.js  # pick a port via env var
 *
 * Why this is a safe test environment: your browser stores the app's data
 * (localStorage) per website origin. `localhost` is a different origin from
 * `github.io`, so anything you log while testing here is kept completely
 * separate and never touches your family's real data on the live app.
 *
 * No dependencies — plain Node, nothing to install.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.argv[2] || process.env.PORT || 8099);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';

  // Resolve the request inside ROOT and refuse anything that escapes it.
  const filePath = path.join(ROOT, path.normalize(urlPath));
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    const target = !err && stat.isDirectory() ? path.join(filePath, 'index.html') : filePath;
    fs.readFile(target, (readErr, data) => {
      if (readErr) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found: ' + urlPath);
        return;
      }
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream',
        // Always serve fresh so a reload shows your latest edits immediately.
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      });
      res.end(data);
    });
  });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  Port ${PORT} is already in use. Try another one, e.g.:\n`);
    console.error(`    node tools/dev-server.js ${PORT + 1}\n`);
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => {
  let lan = null;
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const ni of nets[name] || []) {
      if (ni.family === 'IPv4' && !ni.internal) { lan = ni.address; break; }
    }
    if (lan) break;
  }

  console.log('\n  Tiny Tastes — local test server\n');
  console.log('  On this computer:  http://localhost:' + PORT);
  if (lan) {
    console.log('  On your phone:     http://' + lan + ':' + PORT + '   (same Wi-Fi)');
  }
  console.log('\n  Test data here is separate from your live app.  Press Ctrl+C to stop.\n');
});
