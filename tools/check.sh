#!/usr/bin/env sh
# Tiny Tastes — pre-push checks.
#
# Runs the same checks that CI runs on the web app, so you can catch problems
# on your own machine *before* pushing to `main` (which deploys the live site).
#
#   sh tools/check.sh
#
# Exits non-zero if anything fails, so it's safe to chain: sh tools/check.sh && git push
set -e
cd "$(dirname "$0")/.."

echo "Syntax-checking JavaScript…"
node --check app.js
node --check catalog.js
node --check sw.js
node --check tools/gen-icons.js
node --check tools/gen-catalog.js
node --check tools/dev-server.js

echo "Validating manifest JSON…"
node -e "JSON.parse(require('fs').readFileSync('manifest.webmanifest','utf8')); console.log('  manifest OK')"

echo ""
echo "All checks passed ✅  Safe to push."
