# ScratchJr-editor (dec 2026)

De blokkentaal voor 5–7-jarigen, als web-editor in een iframe, op `programmeren.oefenen.app/scratchjr/` (naast
Scratch op `/scratch/` en Hedy op `/hedy/`). `../scripts/scratchjr.sh` bouwt hem en zet hem in
`public/scratchjr/`. De broncode van deze editor staat op
<https://github.com/jwhengeveld/learntocode-collection>.

- **Wat het is:** **ScratchJr Desktop Reborn** v2.17.0 (`github.com/richiesamlie/ScratchJr-Desktop-Reborn`, vaste
  commit `82edab9`, BSD-3-Clause), een voortzetting van de oorspronkelijke ScratchJr (Tufts, MIT Media Lab, PICO).
  We gebruiken zijn webbouw (`scripts/build-web.js`) en zijn `browserClient.js` als motor, **ongewijzigd**. Weg uit
  wat wij uitleveren: de hele bibliotheek van ScratchJr (figuren, achtergronden, voorbeeldprojecten), het
  startscherm, het ScratchJr-logo, de service worker, en het lettertype Verdana (zonder duidelijke licentie; de
  browser gebruikt zijn eigen).
- **Eigen bibliotheek** (`scripts/bibliotheek.mjs`, reproduceerbaar): 32 figuren (8 wezentjes van oefenen.app ×
  staan, blij, juichen, slapen; een PNG in een SVG) en 10 rustige achtergronden van 480×360 (weide, bos, strand,
  stad, klas, ruimte, onder water, boerderij, sneeuw, nacht), met plaatjes voor de bibliotheek en namen in alle talen.
- **Eigen bestanden**:
  - `public/brug-voor.js` laat `browserClient.js` alleen exporteren (niet zelf starten) en zet Web Locks uit (anders
    opent een tweede tabblad alleen-lezen).
  - `public/brug.js` start de motor met opslag **alleen in het geheugen** (geen IndexedDB), sql.js vanaf dit domein,
    en zet opnemen, camera, delen, exporteren, importeren en analytics uit. Daarnaast de postMessage-brug naar de
    app (alleen toegestane ouder-oorsprongen, berichten met id).
  - `public/brug.css` verbergt wat een kind hier niet nodig heeft (startscherm, projectnaam, delen, zoeken en
    importeren in de bibliotheek); geen browsergebaren tijdens het slepen met een vinger.
  - `public/index.html` (zonder inline script vanwege de CSP) en `public/bron.html` (bronnen, licenties, merken).
- **Brug** (`{scratchjr: 1, soort, id?}`): `hallo` → `{klaar}`; `laad {project}` → `{geladen}`; `project` →
  `{project: {json, media}}`; `controleer` → `{paginas}` (blokken per figuur); `start`/`stop`. Gebeurtenis
  `gewijzigd`. Een tweede `laad` herlaadt de iframe (de editor opent maar één project per pagina).
- **Blokken van Reborn:** start `onflag` `onclick` `ontouch` `ontouchsprite` `ontouchcolor` `onmessage` `message`;
  bewegen `forward` `back` `up` `down` `right` `left` `flipX` `hop` `home` `randompos`; uiterlijk `say` `emote`
  `grow` `shrink` `same` `hide` `show` `color` `fade`; geluid `playsnd` `playusersnd`; regelen `wait` `waitrandom`
  `stopmine` `setspeed` `repeat`; einde `endstack` `forever` `randompage` `gotopage`. Tot tien pagina's.
- **Bouwen:** `npm run bouw` (git, npm, sips; ±1 min). `npm run bibliotheek` maakt alleen de bibliotheek opnieuw.
  Gebouwde bestanden staan niet in git (`.gitignore`).
- **Lokaal:** `npm run serve` (poort 8630, onder `/scratchjr/`, met CSP en Permissions-Policy); `npm test` draait
  de proef in Chrome for Testing (desktop 1366×768 met muis, iPad 1024×768 met aanraken). Tegen een andere server:
  `SCRATCHJR_URL=http://localhost:8610/scratchjr npm test`.
- **CSP:** de editor rekent maten in zijn CSS uit met `eval`, dus `'unsafe-eval'` (net als blokkenlab), en
  `'wasm-unsafe-eval'` voor sql.js. `connect-src 'self'`: er gaat niets naar andere servers.
- **Licentie en naam:** BSD-3-Clause, (c) 2016 MIT; vermeld in `bron.html`. Scratch en ScratchJr zijn merken van
  MIT, dat deze versie niet steunt; de naam ScratchJr mag in de app staan, het logo en de kat niet.
- **Geluiden:** de interface-geluiden komen uit de oorspronkelijke ScratchJr (BSD). Reborn noemt zijn extra geluiden
  (kat, hond, trommel, …) in zijn CHANGELOG (v2.9.0) "CC0/Public Domain"; we nemen ze zo over (keuze eigenaar, 7-12-2026), met die vermelding in bron.html.
