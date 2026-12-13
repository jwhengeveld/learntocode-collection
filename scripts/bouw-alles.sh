#!/bin/sh
# Bouwt de hele site in public/: de wegwijzer (site/) en elke editor in zijn eigen map. Vóór elke deploy draaien.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$HIER/public"
cp "$HIER/site/index.html" "$HIER/public/index.html"
for e in scratch hedy scratchjr edublocks trinket makecode stroom ontwerp slicer; do sh "$HIER/scripts/$e.sh"; done
echo "Klaar om te serveren: node scripts/serve.mjs"
