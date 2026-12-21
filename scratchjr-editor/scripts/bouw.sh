#!/bin/sh
# Bouwt de ScratchJr-editor uit ScratchJr Desktop Reborn (richiesamlie/ScratchJr-Desktop-Reborn, BSD-3-Clause, vaste
# tag v2.17.0): hun web-build (`node scripts/build-web.js` → dist-web/) is de motor. We nemen daaruit alleen de
# editor zelf: de gebundelde code (dist/), de interface (assets/, css/), de talen, de geluiden en hun browser-host
# (browserClient.js, met sql.js). Niet: de lobby, het startscherm, de help, de voorbeeldprojecten, de service worker,
# het manifest, hun hostClient.js (die registreert een service worker) en webav.js (camera en opnemen staan uit).
#
# Ook niet: hun bibliotheek. De figuren en achtergronden (svglibrary/, pnglibrary/, samples/ en media.json) komen uit
# de officiële ScratchJr-app van MIT en mogen we niet gebruiken; scripts/bibliotheek.mjs zet onze eigen erin. Verder
# eruit: logo's en de kat (merken van MIT), en Verdana (een testlettertype van Microsoft, "pending license").
#
# Eigen bestanden (niet overschreven): public/index.html, brug-voor.js, brug.js, brug.css, bron.html.
set -e
TAG=v2.17.0
COMMIT=82edab91eff293389eb75130c85b848821b0da72   # v2.17.0, "Pre-reader expressive storytelling Emote block"
HIER="$(cd "$(dirname "$0")/.." && pwd)"
P="$HIER/public"
TMP="${TMPDIR:-/tmp}/scratchjr-bouw-$$"
mkdir -p "$TMP/reborn"
cd "$TMP/reborn"
git init -q
git fetch -q --depth 1 https://github.com/richiesamlie/ScratchJr-Desktop-Reborn "refs/tags/$TAG"
[ "$(git rev-parse "FETCH_HEAD^{commit}")" = "$COMMIT" ] || { echo "tag $TAG wijst niet meer naar $COMMIT"; exit 1; }
git checkout -q FETCH_HEAD
# Zonder install-scripts: geen Electron-download, geen postinstall; build-web.js bouwt de bundel zelf (esbuild).
npm ci --ignore-scripts --no-audit --no-fund --silent
node scripts/build-web.js >/dev/null
D=dist-web/app

rm -rf "$P/dist" "$P/css" "$P/assets" "$P/localizations" "$P/svglibrary" "$P/pnglibrary" "$P/sounds" "$P/licenties" \
  "$P/settings.json" "$P/media.json" "$P/browserClient.js" "$P/sql-wasm.js" "$P/sql-wasm.wasm" "$P/app.bundle.js" "$P/pop.mp3"
cp -R "$D/dist" "$D/css" "$D/assets" "$D/localizations" "$D/sounds" "$P/"
cp dist-web/browserClient.js dist-web/sql-wasm.js dist-web/sql-wasm.wasm "$P/"
mkdir -p "$P/licenties"
cp LICENSE "$P/licenties/LICENSE-scratchjr-reborn.txt"
cp TRADEMARKS "$P/licenties/TRADEMARKS-scratchjr.txt"
cp node_modules/sql.js/LICENSE "$P/licenties/LICENSE-sql.js.txt"

# Niet voor de editor (lobby, startscherm, app-iconen), en geen logo's of kat van MIT.
rm -rf "$P/assets/start" "$P/assets/icon"
find "$P/assets/lobby" -type f ! -name 'pmask*' ! -name 'house.svg' -delete
find "$P/assets" -iname '*scratchjrlogo*' -delete
rm -f "$P/css/lobby.css" "$P/css/start.css" "$P/css/gs.css"
# De knop naar het startscherm toont het ScratchJr-logo; hij is verborgen (brug.css), het plaatje wordt leeg.
for f in "$P"/assets/ui/fliplogo*.svg; do
  printf '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' > "$f"
done
# Verdana: het lokale lettertype als het er is, anders de standaardletter.
rm -f "$P/assets/fonts/verdana.ttf" "$P/assets/fonts/verdanab.ttf" "$P/assets/fonts/LICENSE-Verdana.txt"
sed "s#url(../assets/fonts/verdana.ttf)#local('Verdana')#; s#url(../assets/fonts/verdanab.ttf)#local('Verdana Bold')#" "$P/css/font.css" > "$TMP/font.css"  # (sed -i verschilt op Mac en Linux)
cat "$TMP/font.css" > "$P/css/font.css"

# Instellingen: Nederlands, niet delen, geen automatisch opslaan (de app bewaart zelf), geen instellingenpagina.
node -e "const fs=require('fs');const s=JSON.parse(fs.readFileSync('$D/settings.json','utf8'));Object.assign(s,{shareEnabled:false,autoSaveInterval:0,useStoryStarters:false,settingsPageDisabled:true,defaultLocale:'nl',defaultLocaleShort:'nl'});fs.writeFileSync('$P/settings.json',JSON.stringify(s,null,4))"

cd "$HIER"
rm -rf "$TMP"
node scripts/bibliotheek.mjs
echo "ScratchJr Desktop Reborn $TAG ($COMMIT) in $P"; du -sh "$P"
