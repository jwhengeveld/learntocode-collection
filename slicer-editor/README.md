# slicer-editor

De slicer van programmeren.oefenen.app/slicer/: de **leerkracht** maakt van een of meer 3D-ontwerpen van leerlingen
een printklaar bestand, in de browser. Uitkomst: G-code, voor Bambu Lab een `.gcode.3mf`, om via microSD/USB of het
eigen printprogramma te printen. Optioneel: rechtstreeks naar een eigen Bambuddy-server ([BAMBUDDY.md](BAMBUDDY.md)).

Statisch: geen server, geen trackers, geen externe CDN. Licentie van deze map: **AGPL-3.0** (de rekenkern is AGPL;
onze code ook). Bronnen en licenties: [public/bron.html](public/bron.html).

## Talen

Alle teksten staan in `src/talen.js`, per zin in nl, en, de, fr en es. De taal komt uit `?taal=`; zonder die parameter
uit de site van de app waar de slicer in staat (ook los geopend: `?van=` of de herkomst), anders Nederlands. Een nieuwe
zin: een sleutel in `T`, in de code `t('sleutel')`, in `index.html` `data-t="sleutel"`. `test/talen.mjs` controleert dat
elke taal alles heeft; `scripts/talen-check.mjs slicer` (vanuit de hoofdmap) opent hem in elke taal en vanaf elke site.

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

## Meerkleurig (filamentwisselaar, 13-12-2026)

De kern van Bambu Studio slicet zelf met meer filamenten en één spuitkop: wissels, spoelvolumes uit de kleuren
(`flush_volumes_matrix`, zoals Bambu Studio, als het project er geen heeft) en een prime tower. Getest in
`test/kleuren.mjs` (sleutelhanger met naam in 3 kleuren):

| Printer | wisselaar | wissel in de G-code | 3 kleuren: wissels, extra (spoelen + toren) |
|---|---|---|---|
| Bambu A1 (mini) | AMS lite, 4 sloten | `M620 S<n>A` … `T<n>` … `M621 S<n>A` (change_filament_gcode van Bambu) | 12, 5,4 g, ~20 min |
| Bambu P1S / P1P / X1C | AMS, 1-4 units (4-16 sloten) | idem | 12, 6,4 g, ~22 min |
| Bambu P2S / H2S | AMS 2 Pro, 1-4 units | idem | niet apart getest |
| Creality K1 + CFS, K2 (CFS) | CFS, 1-4 units | `T<n>` (Klipper-macro van de CFS) met de wisselcode uit het Orca-profiel | 12, 1,6-2,0 g |
| Prusa MK4S / MK4 + MMU3 | MMU3, 5 sloten | `T<n>` (Prusa-firmware), startcode met MMU-instellingen | 12, 2,0 g |

- **Kleuren lezen** (`src/model.js`): `m:colorgroup` en `basematerials` (per object `pid`/`pindex`, per driehoek
  `pid`/`p1`), `Metadata/model_settings.config` (per object en onderdeel `extruder`) met `filamenten.json` (3D-ontwerpen)
  of `filament_colour` (Bambu Studio-/OrcaSlicer-project), en `paint_color` (niet opgedeelde driehoeken). Een 3MF of STL
  zonder kleuren blijft één kleur.
- **Sloten** (`src/app.js`): de leerkracht kiest de wisselaar (per printer bewaard) en ziet per slot de kleur en naam
  (te wijzigen), per ontwerp per kleur het slot (te wijzigen), of "alles in slot n". Dezelfde kleur = hetzelfde slot.
- **Project** (`src/project.js`): per ontwerp een object met per kleur een onderdeel (extruder = slot); een samengevoegde
  vorm met meer kleuren in één mesh krijgt `paint_color` per driehoek. Bambu: per slot dezelfde PLA-preset met eigen
  `filament_colour`. Andere merken: elke instelling per filament (`PER_FILAMENT`, uit het CONFIG-blok van de kern
  afgeleid) herhaald per slot; wat niet in het profiel staat komt uit `filamentStandaard` (scripts/profielen.mjs slicet
  daarvoor een blokje met één filament). Daarbij: `wall/sparse/solid_infill_filament = 0` (Orca zet 1),
  `prime_volume` weg (de kern vertaalt het naar één `filament_prime_volume`), `inherits_group` per filament.
- **Toren**: achteraan links (`src/plaat.js › torenPlek`), op de plaat getekend en vrijgehouden bij schikken en botsen.
- **Uitkomst**: wissels, gram en tijd voor spoelen en toren (`flush_g`, `tower_g`, `feature_times_s`), gram per slot,
  het lagenvoorbeeld in de kleuren van de sloten. Keuze **Spoelen in de vulling** (`flush_into_infill`).
- **`.gcode.3mf`**: `slice_info.config` met per gebruikt filament id, `tray_info_idx`, kleur, `used_m`/`used_g`,
  `used_for_object`, laad-/lostijd; `filament_maps`; `plate_1.json` met `filament_ids`/`filament_colors` van de gebruikte
  filamenten en `first_extruder` (zoals Plater.cpp ze vult); `project_settings.config` met de kleuren per slot.
- **Eenkleurig blijft gelijk**: zonder wisselaar (of alles in slot 1) is het project byte voor byte hetzelfde als voor
  deze wijziging (test: kleuren-3MF vs. dezelfde vorm zonder kleuren).
- **Zonder wisselaar**: de kleuren blijven zichtbaar (zijbalk, plaat), de slicer zegt dat het in één kleur wordt. Een
  pauze per kleurwissel (M600) zit er niet in.

## Leerbrug (`editor: 'slicer'`)

| soort | velden | antwoord |
|---|---|---|
| `hallo` | | `{versie, editor, kan: ['hallo','laad','slice','bestand'], printers: [{id, naam, merk, inBrowser, wisselaar: {naam, sloten: [4, 8, …]} \| null}]}` |
| `laad` | `bestanden: [{id, naam, titel?, data: ArrayBuffer, soort: '3mf'\|'stl'}]` of `bestand: {naam, data, soort}`; `opPlaat?: [id]`; `instellingen?: {printer, kwaliteit: 'standaard'\|'fijn', steun, rand, spoelInVulling, wisselaar: sloten (0 = geen), sloten: [{kleur, naam}], koppel: {ontwerpId: {'#RRGGBB': slot} \| slot}}`; `erbij?: true` (niet leegmaken) | `{ontwerpen: [{id, naam, opPlaat, kleuren: [{kleur, naam, slot}]}], opPlaat: [id], over: [id], fouten: [{id, naam, tekst}]}` |
| `slice` | `instellingen?` | `{tijd_s, gram, printer, lagen, ontwerpen: [id], kleuren: {wissels, spoelGram, spoelTijd_s, sloten: [{slot, kleur, naam, gram}]} \| null}` (fout als iets botst of buiten de plaat ligt) |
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

Test (13-12-2026): `test/kleuren.mjs` (meerkleurig, zie boven) en in de browser A1 met/zonder AMS lite, P1S met 2 AMS en
sloten van de leerkracht, MK4S + MMU3. Eerder: 14 printers × kubus + sleutelhanger, 4 sleutelhangers op A1 mini als `.gcode.3mf`, 12 op A1 mini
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
- Meerkleurig: dat de AMS/AMS lite bij het starten van SD de juiste sloten toont en wisselt; spoelhoeveelheden (de kern
  rekent ze uit de kleuren, zonder Bambu's gemeten tabel); de CFS-wissel (`T<n>` als Klipper-macro) en de MMU3 (startcode
  van Orca met de MMU-instellingen); dat de toren achteraan links vrij blijft van klemmen en de veeglijn.
