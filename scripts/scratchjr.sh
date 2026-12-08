#!/bin/sh
# Zet de ScratchJr-editor (scratchjr-editor: ScratchJr Desktop Reborn v2.17.0, BSD-3-Clause) onder public/scratchjr/, zodat hij met Blokkenlab op één
# project staat: programmeren.oefenen.app/scratchjr/ (blokken met plaatjes, voor kleuters en groep 3–4).
# Bouwt hem eerst als dat nog niet gebeurd is (npm run bouw: ±1 min), en zet altijd de eigen bibliotheek opnieuw
# (wezentjes en achtergronden, npm run bibliotheek). Gebouwde bestanden staan niet in git (.gitignore).
# Vóór elke deploy draaien, net als scripts/kopieer.sh en scripts/hedy.sh. OPNIEUW=1 bouwt ScratchJr altijd opnieuw.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
JR="$HIER/scratchjr-editor"
if [ ! -d "$JR/node_modules" ]; then (cd "$JR" && npm ci --silent); fi
if [ -n "$OPNIEUW" ] || [ ! -f "$JR/public/dist/app.bundle.js" ] || [ ! -f "$JR/public/sql-wasm.wasm" ]; then
  (cd "$JR" && npm run bouw --silent)
else
  (cd "$JR" && npm run bibliotheek --silent)
fi
rm -rf "$HIER/public/scratchjr"
mkdir -p "$HIER/public/scratchjr"
cp -R "$JR/public/." "$HIER/public/scratchjr/"
echo "ScratchJr in $HIER/public/scratchjr"; du -sh "$HIER/public/scratchjr"
sh "$HIER/scripts/merkbalk.sh" scratchjr
