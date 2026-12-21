#!/bin/sh
# Haalt @scratch/scratch-gui (vaste versie) uit npm en zet alleen wat de editor nodig heeft in public/.
# Niets wordt gebouwd. Zonder: de plaatjes van de handleidingskaarten, de bronkaarten, de gezichtsherkenning.
set -e
VERSIE=15.4.0
HIER="$(cd "$(dirname "$0")/.." && pwd)"
TMP="${TMPDIR:-/tmp}/blokkenlab-gui-$$"
mkdir -p "$TMP"
cd "$TMP"
npm pack "@scratch/scratch-gui@$VERSIE" --silent >/dev/null
tar xzf scratch-scratch-gui-$VERSIE.tgz
D=package/dist
P="$HIER/public"
rm -rf "$P/chunks" "$P/static" "$P/scratch-gui-standalone.js" "$P/extension-worker.js" "$P/LICENSE-scratch-gui.txt"
cp "$D/scratch-gui-standalone.js" "$D/scratch-gui-standalone.js.LICENSE.txt" "$D/extension-worker.js" "$P/"
mkdir -p "$P/chunks" "$P/static/blocks-media"
for f in "$D"/chunks/*.js; do cp "$f" "$P/chunks/"; done
cp -R "$D/static/blocks-media/default" "$P/static/blocks-media/default"
# Uit static/assets alleen wat de editor zelf gebruikt (iconen, de verf-editor, de runner); niet de 1.500
# plaatjes van de handleidingskaarten (330 MB), die verbergen we.
mkdir -p "$P/static/assets"
for f in "$D"/static/assets/*.svg "$D"/static/assets/*.js "$D"/static/assets/*.LICENSE.txt; do cp "$f" "$P/static/assets/"; done
cp package/LICENSE "$P/LICENSE-scratch-gui.txt"
sed "s/scratch-gui-[0-9.]*-/scratch-gui-$VERSIE-/" "$P/sw.js" > "$TMP/sw.js" && cat "$TMP/sw.js" > "$P/sw.js"  # (sed -i verschilt op Mac en Linux) de service worker gooit de oude versie weg
# Leerbrug v1, het gedeelde brugprotocol (../universal-bridge/leerbrug.js), naast brug.js.
cp "$HIER/../universal-bridge/leerbrug.js" "$P/leerbrug.js"
cd /; rm -rf "$TMP"
echo "scratch-gui $VERSIE in $P"; du -sh "$P"
