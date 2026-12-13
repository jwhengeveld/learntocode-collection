# Trinket-editor

Tekst-editor voor de gevorderde stap ná EduBlocks: echte **Python** (met `turtle`) en echte **HTML/CSS/JavaScript**
met voorvertoning. Draait als statische site in een iframe in de app (`programmeren.oefenen.app/trinket/`, via
`../scripts/trinket.sh`) en praat via postMessage, naar het voorbeeld van `../hedy-editor`. Geen
server, geen accounts, geen opslag, geen verzoeken naar buiten: alles staat in `public/`. Alle paden zijn relatief, zodat
de editor ook onder een submap werkt.

- **Openbare bron:** de bedoelde plek is `https://github.com/jwhengeveld/learntocode-collection` (alle editors in
  submappen; de repo komt er nog). `public/bron.html` linkt ernaar. Deze map wordt daarom openbaar: **geen lesinhoud,
  lesbestanden, voorbeeldoplossingen of nakijkregels hier** (ook niet in de tests). Die staan alleen in de app
  (`src/core/trinket/`).

- **Herkomst:** gebaseerd op trinket-oss (github.com/trinketapp/trinket-oss, CC0 1.0); Trinket is een merk van
  Trinket, dat dit niet steunt. Overgenomen: het samenvoegen van HTML/CSS/JS (`inlineLocalFiles` in `public/html.js`) en het idee van een
  voorvertoning in een sandbox-iframe. Niet overgenomen: hun jQuery/Foundation-schil, server, accounts, analytics,
  CDN's en hun oude Skulpt-fork (0.11, geen f-strings); wij gebruiken Skulpt 1.2.0 uit npm, ongewijzigd.
- **Hoe het werkt**
  - `src/cm.js` → `public/vendor/cm.js`: CodeMirror 6 (Python, HTML, CSS, JS; werkt met aanraken), gebundeld met
    esbuild zoals in hedy-editor. Trinket gebruikte Ace; CodeMirror 6 is beter op een tablet.
  - `public/editor.js`: CodeMirror met tabs per bestand, Voer uit/Stop, uitvoer + invoerveld (`input()`), tekenveld
    (`turtle`), HTML-voorvertoning (autorun 700 ms na typen, zoals Trinket). API op `window.TrinketEditor`.
  - `public/python.js`: Skulpt draaien (Python 3, `input()` als Promise, eigen modules via `import`, Stop, tijdslimiet,
    foutuitleg in de gekozen taal met regelnummer). Skulpt noemt bijna elke syntaxfout "bad input"; `syntaxUitleg` kijkt
    daarom zelf naar de regel (dubbele punt, haakjes, aanhalingstekens, inspringen, `=` of `==`, `print` zonder
    haakjes). Skulpt (bijna 1 MB) wordt alleen in de Python-modus geladen, net als het nakijkvenster.
  - `public/stil.html` + `stil.js`: nakijken van Python in een verborgen iframe met eigen Skulpt (geen animatie,
    `input()` krijgt de antwoorden op volgorde), zodat het scherm van het kind niet verandert.
  - `public/voorbeeld.html`: de voorvertoning, in `<iframe sandbox="allow-scripts">` (eigen ondoorzichtige oorsprong,
    geen toegang tot de editor, geen opslag) met een eigen CSP: `connect-src 'none'`, plaatjes alleen `data:`/`blob:`.
    Een klein haakje meldt JS-fouten en, na het laden, de tekst van de pagina.
  - `public/brug.js`: de postMessage-brug (hieronder).
- **Talen (nl, en, de, fr, es):** de app kiest de taal in de iframe-url met `?taal=` (bv. `.../trinket/?taal=en`,
  ook samen met `&modus=html`). Alleen `nl|en|de|fr|es`; iets anders of niets = `nl`. Alle eigen teksten staan in
  `public/talen.js`, één regel per zin: `R(sleutel, nl, en, de, fr, es)`. In de code: `TrinketTaal.T(sleutel, {naam})`
  met `{placeholders}`; ontbreekt een zin, dan Engels, dan Nederlands. Statische HTML krijgt zijn tekst via
  `data-t` / `data-t-title` / `data-t-aria` / `data-t-leeg` (bij het starten vertaald); `<html lang>` volgt de taal.
  Het nakijkvenster krijgt `stil.html?taal=…`, de voorvertoning krijgt het woord voor "regel" mee in het bericht.
  Python-foutuitleg: de regexes lezen de Engelse Skulpt-berichten; de uitleg komt uit `talen.js` (`py.*`, soorten
  waarden met lidwoord in `soort.*`), de Engelse foutsoort + het bericht blijven erachter staan. Vertaalregels: voor
  kinderen van 6-12, kort, informeel (du/tu/tú, Spaans van Spanje); code tussen backticks en placeholders nooit
  vertalen. `npm test` eist 100% dekking (zelfde placeholders en backticks per taal) en kijkt per taal of de schil
  en de foutuitleg geen Nederlands meer tonen.
- **Bouwen:** `npm install`, dan `npm run bouw` (bundelt CodeMirror en kopieert Skulpt naar `public/vendor/`).
- **Lokaal:** `npm run serve` (poort 8650, met de headers uit `vercel.json`).
- **Testen:** `npm test` (start zelf de server; Chrome for Testing uit `~/.cache/qa-chrome`, headless; gastpagina op
  8651, een 'spion'-server op 127.0.0.1:8652 controleert dat er niets naar buiten gaat). `SCHOTEN=<map> npm test`
  bewaart schermafdrukken.
- **Licentie:** onze bestanden MIT; Skulpt MIT, CodeMirror MIT, trinket-oss CC0 (zie `public/bron.html`,
  `public/licenties/`). Geen Trinket-logo in de editor; de app noemt het onderdeel "Echte code · Trinket".

## De brug (voor de app)

Berichten van de app: `{trinket: 1, soort, id?, ...}`, naar de oorsprong van de editor. Antwoorden hebben dezelfde `id`.
Alleen van het venster erboven en van localhost, `*.localhost` of https `*.oefenen.app` / `learnbits.app` /
`xn--ben-goa.app` / `ueben.app` / `repasar.app` / `entrainer.app`.

| soort | velden | antwoord |
|---|---|---|
| `hallo` | | `{soort: 'klaar', id}` |
| `laad` | `modus: 'python'\|'html'`, `bestanden: {naam: inhoud}` (max 20, leeg = voorbeeld) | `{soort: 'antwoord', id}` |
| `bestanden` | | `{soort: 'antwoord', id, modus, bestanden}` |
| `controleer` | `antwoorden?: string[]`, `maxMs?` (standaard 3000, 200–20000), `klik?: string[]` (HTML) | Python: `{ok, uitvoer: string[], vragen: string[], getekend, fout?: {regel, tekst, soort}}`; HTML: `{ok, html, tekst, tekstVoor, geklikt, dom, elementen: {tag: aantal}, consolefouten: string[]}` |
| `voeruit` | | zichtbaar uitvoeren zoals de knop: `{soort: 'antwoord', id, ok, fout?}` |
| `stop` | | `{soort: 'antwoord', id}` |

`uitvoer` = alleen wat `print` schreef (de vraag van `input()` staat in `vragen`). `getekend` = er staat iets op het
papier van de schildpad (pixels, dus `penup` + `forward` telt niet). HTML: `html` = de samengevoegde bron (CSS en JS
uit andere tabs ingevoegd), `elementen` = tags zoals de browser de bron leest (inclusief `html/head/body`), `tekst` =
zichtbare tekst ná het draaien van de scripts. `klik`: CSS-selectors; na het laden wordt per selector elk passend
element aangeklikt, op volgorde (`geklikt` = hoeveel). `tekstVoor` = de tekst vóór het klikken, `tekst` en `dom` (de
pagina als HTML) erna.

Gebeurtenissen (zonder `id`): `gewijzigd {bestanden}` (800 ms na het laatste typen, niet na `laad`),
`uitgevoerd {ok, fout?}` (het kind klikte op Voer uit). Fouten: `{soort: 'fout', id, tekst}`.
