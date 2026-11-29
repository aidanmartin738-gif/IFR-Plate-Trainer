#!/bin/bash
# Copies the Chart Decoder page into this site at /decoder/.
# Run after changing the decoder project, then commit and redeploy this site.
# Usage: scripts/sync-decoder.sh [path-to-chart-decoder-site]   (default: ../chart-decoder-site)
set -e
SRC="${1:-$(dirname "$0")/../../chart-decoder-site}"
DST="$(dirname "$0")/../decoder"
for f in index.html charts.js; do cp "$SRC/$f" "$DST/$f"; done
mkdir -p "$DST/charts"; cp "$SRC"/charts/* "$DST/charts/"
echo "Copied index.html, charts.js and charts/ from $SRC to decoder/"
