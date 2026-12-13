# slicer-editor

De slicer van programmeren.oefenen.app/slicer/: de **leerkracht** maakt van een of meer 3D-ontwerpen van leerlingen
een printklaar bestand, in de browser. Uitkomst: G-code, voor Bambu Lab een `.gcode.3mf`, om via microSD/USB of het
eigen printprogramma te printen. Optioneel: rechtstreeks naar een eigen Bambuddy-server ([BAMBUDDY.md](BAMBUDDY.md)).

Statisch: geen server, geen trackers, geen externe CDN. Licentie van deze map: **AGPL-3.0** (de rekenkern is AGPL;
onze code ook). Bronnen en licenties: [public/bron.html](public/bron.html).

## Keuze: Bambu Studio's rekenkern als WebAssembly

Vergeleken op 13-12-2026:

| | slicer-engine-wasm 0.2.0 (gekozen) | Kiri:Moto 4.7 | CuraEngine-WASM |
|---|---|---|---|
| Licentie | AGPL-3.0 | MIT | `cura-wasm` 1.5.2: MIT + LGPL + AGPL |
| Zelf gedraaid | ja, Node én headless Chrome, alle 14 printers | nee: `npm i` van grid-apps faalt (git-afhankelijkheid met installscript, geblokkeerd door npm's allow-scripts); alleen broncode en profielen bekeken | nee: laatste versie 2021, gearchiveerd |
| Worker zonder server | ja (één thread, geen COOP/COEP nodig) | ja (engine-API) | ja |
| Grootte | 9,8 MB wasm (2,2 MB brotli) + 4 MB Bambu-profielen | klein (JS) | ~15 MB |
| Printers uit de lijst | Bambu A1 mini, A1, P1S, P1P, X1C, P2S, H2S uit Bambu's eigen profielen; andere merken als volledige instelling (Orca-profielen) | wel A1, P1S, Ender 3, K1, Adventurer 5M, Prusa Mini; geen A1 mini, P2S, MK4, UltiMaker S | Cura 4-definities, geen Bambu |
| G-code | Bambu Studio's eigen uitvoer (volgens de maker byte-gelijk aan `BambuStudio --slice`), met Bambu's start/eind-code, kalibratie, plaattype | eigen start-code; het A1-profiel bevat volgens eerder onderzoek "Custom command (unknown function)" | - |
| `.gcode.3mf` | maken we zelf na (zie onder), met `slice_info` uit de kern | Kiri maakt er een (`export.js`, zonder printermodel) | - |
| Niet | H2D (twee spuitkoppen) weigert de kern | | |

Snelheid (Mac, headless Chrome, één thread): kubus 20 mm ≈ 0,6-1,5 s per printer; sleutelhanger van 20 cm³ op A1 mini
0,6-0,8 s; vier sleutelhangers op één plaat ≈ 2-3 s. Op een goedkope Chromebook niet gemeten.

## Hoe het werkt

1. Ontwerpen binnen: van de app via Leerbrug (`laad`), of slepen/kiezen als je de pagina los opent. 3MF (ook met
   meerdere delen en transformaties, zoals de 3D-editor ze schrijft) en STL (binair en tekst). `src/model.js`.
2. De printplaat (`src/plaat.js`): elk ontwerp van boven als convexe omhullende; **Zet alles erop** schikt de grootste
   eerst rond het midden (ook 90° gedraaid), met 3 mm tussenruimte (met rand 4 mm + 2 × 5 mm brim). Wat niet past
   blijft in de zijbalk ("Past niet meer: 3 ontwerpen ..."). Slepen uit de zijbalk, verschuiven, draaien (knop of R,
   Shift+R = 15°), van de plaat halen (Delete). Rood = botst of ligt buiten de plaat (ook de uitgesloten hoek van
   X1/P1 en de hoogte); dan kan **Maak printklaar** niet.
3. Een Bambu Studio-project (`src/project.js`): elk ontwerp een object met zijn naam en plek. Bambu: alleen de
   presetnamen (de kern lost ze op uit Bambu's profielen); andere merken: de volledige instelling uit
   `public/profielen/<id>.json`. Keuzes: PLA, standaard of fijn, ondersteuning (tree), rand (5 mm brim). Plaattype:
   Bambu structuur-PEI, andere merken "High Temp Plate" (anders neemt de kern de koude plaat, 35 °C).
4. Slicen in een worker met voortgang (`engine/bambu-engine.mjs`, ongewijzigd uit de release).
5. Uitkomst: tijd en gram (van de kern), lagenvoorbeeld met schuif, **Bewaar**. UltiMaker: de Griffin-kop wordt
   bovenaan gezet (`src/nabewerk.js`).

### `.gcode.3mf` (Bambu)

`src/gcode3mf.js` volgt Bambu Studio's export van een gesliced plaat (`bbs_3mf.cpp`, v02.08.02.61, `SkipModel |
WithGcode`): `Metadata/plate_1.gcode`, `plate_1.gcode.md5` (MD5 in hoofdletters-hex), `model_settings.config` (plaat met
`gcode_file`, plaatjes), `_rels/model_settings.config.rels` (type `.../package/2021/gcode`), `slice_info.config`
(printer_model_id, prediction, weight, filament, objecten met naam), `project_settings.config`, `plate_1.json`,
`plate_1.png` + `plate_1_small.png` (+ `plate_no_light_1.png`, `top_1.png`, `pick_1.png`), `3D/3dmodel.model` zonder
geometrie, `[Content_Types].xml` met `gcode` → `text/x.gcode`. Welke onderdelen de firmware echt eist, is nergens
gedocumenteerd; Kiri:Moto stuurt een vergelijkbaar maar kleiner bestand (zonder printer_model_id) naar Bambu-printers.
`project_settings.config` bevat alleen de keuzes en presetnamen, niet de volledige instelling zoals Bambu Studio die
schrijft (de kern geeft die niet terug; de volledige instelling staat wel in het CONFIG-blok van de G-code).

## Leerbrug (`editor: 'slicer'`)

| soort | velden | antwoord |
|---|---|---|
| `hallo` | | `{versie, editor, kan: ['hallo','laad','slice','bestand'], printers: [{id, naam, merk, inBrowser}]}` |
| `laad` | `bestanden: [{id, naam, titel?, data: ArrayBuffer, soort: '3mf'\|'stl'}]` of `bestand: {naam, data, soort}`; `opPlaat?: [id]`; `instellingen?: {printer, kwaliteit: 'standaard'\|'fijn', steun, rand}`; `erbij?: true` (niet leegmaken) | `{ontwerpen: [{id, naam, opPlaat}], opPlaat: [id], over: [id], fouten: [{id, naam, tekst}]}` |
| `slice` | `instellingen?` | `{tijd_s, gram, printer, lagen, ontwerpen: [id]}` (fout als iets botst of buiten de plaat ligt) |
| `bestand` | `soort?: 'gcode'` | `{naam, soort: 'gcode.3mf'\|'gcode', data: ArrayBuffer}` (overgedragen) |

Zonder `opPlaat` komen de ontwerpen alleen in de zijbalk (één los `bestand` gaat meteen op de plaat). Gebeurtenissen:
`gereed`, `gesliced {tijd_s, gram, printer}`, `bewaard {naam}`.

## Bouwen en testen

```sh
npm install
npm run bouw   # haalt bron/ op (engine v0.2.0 met SHA-256-controle, Orca-profielen v2.5.3), profielen, bundel
npm test       # bouwt en test in Chrome for Testing (ALLE=1: alle 14 printers)
node test/node-slice.mjs prusa-mk4s sleutelhanger fijn rand   # één slice in Node
```

`../scripts/slicer.sh` zet de bouw in `public/slicer/` (zoals de andere editors). **Nog te doen buiten deze map:**
`scripts/bouw-alles.sh` moet `slicer.sh` aanroepen. `/slicer/` valt nu onder de standaardregel van `vercel.json`
(CSP met `connect-src 'self'`, `wasm-unsafe-eval` en `worker-src 'self' blob:`): slicen werkt daarmee, maar
**Bambuddy niet** (zie BAMBUDDY.md). Daarvoor een eigen regel `/slicer/(.*)` met o.a.
`connect-src 'self' http: https:` en Cache-Control voor `engine/` (de wasm is 10 MB).

Test (13-12-2026): 14 printers × kubus + sleutelhanger, 4 sleutelhangers op A1 mini als `.gcode.3mf`, 12 op A1 mini
(9 erop, 3 over), slepen/botsing/buiten de plaat/draaien, 3MF met twee delen, Bambuddy tegen een nagebootste server.

## Alleen met een echte printer te bevestigen

- Dat de firmware het `.gcode.3mf` van SD/USB accepteert en start (per model: A1 mini, A1, P1S, X1C, P2S, H2S), en
  of het printermodel-veld klopt met wat de printer verwacht.
- Eerste laag, plaattype (structuur-PEI vs. glad), hechting, temperatuur; tijd- en gramschattingen.
- Andere merken: de G-code is Bambu Studio's kern met Orca-profielen, niet OrcaSlicer zelf. Prusa: `marlin2` →
  `marlin` en geen gewichtsafhankelijke versnelling (M201/M74 weg); MK4/MK4S lezen ASCII-G-code (geen `.bgcode`).
  UltiMaker S5: Griffin-kop met materiaal-GUID van Orca; S3/S7 niet apart. Flashforge AD5M: oorsprong in het midden.
  Creality Ender-3 V3 en K1: `START_PRINT`-macro van de Klipper-firmware.
- Bambuddy: upload en wachtrij met een echte server en printer.
- H2D: niet in de browser (twee spuitkoppen).
