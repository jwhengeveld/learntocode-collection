# Leerbrug v1

Het gedeelde brugprotocol tussen een leeromgeving (de app op oefenen.app) en een programmeer-editor die in een
iframe draait. Eén protocol voor alle editors op programmeren.oefenen.app: `/scratch/`, `/hedy/`, `/scratchjr/`,
`/edublocks/`, `/trinket/`, `/makecode/`, `/stroom/` en `/ontwerp/`. De editors zijn openbaar; de lessen, nakijkregels en lesprojecten blijven in de app.
De editor weet dus niets van lessen: hij laadt, bewaart, beperkt, licht op, voert uit en vertelt wat hij zag.

- **Kern:** `leerbrug.js` (deze map, MIT, zonder afhankelijkheden). Elke editor-build kopieert hem naast zijn eigen
  `brug.js` (`hedy-editor/scripts/bouw.mjs`, `edublocks-editor/scripts/bouw.mjs`, `trinket-editor/scripts/bouw.mjs`,
  `scratchjr-editor/scripts/bibliotheek.mjs`, `makecode-editor/scripts/bouw.mjs`, `stroom-editor/scripts/bouw.mjs`, `ontwerp-editor/scripts/bouw.mjs`, en `scripts/kopieer.sh` voor Scratch). `index.html` laadt eerst
  `leerbrug.js`, dan `brug.js`; die roept `Leerbrug.maak({...})` aan met alleen zijn eigen handelingen.
- **App-kant:** `sommie/src/scratch/leerbrug.ts` (één client met versiecheck).

## Veiligheid

- Alleen berichten van `window.parent`, en alleen van een toegestane oorsprong: `localhost`, `127.0.0.1`,
  `*.localhost` (elk protocol), en over https `oefenen.app`, `learnbits.app`, `xn--ben-goa.app`, `ueben.app`,
  `repasar.app`, `entrainer.app` en hun subdomeinen.
- De eerste geldige oorsprong is daarna de enige. Antwoorden en gebeurtenissen gaan alleen daarheen, nooit naar `'*'`.
- De app luistert alleen naar berichten van precies zijn iframe (`e.source`) én van de oorsprong van de editor.
- Een editor die los geopend wordt (geen ouder), luistert nergens naar.

## De envelop

```js
{ leerbrug: 1, editor: 'hedy', soort: 'laad', id: 'a7', ...velden }
```

- `leerbrug`: de versie van het protocol (nu 1). `editor`: voor wie het bericht is. Klopt `editor` niet, dan een fout.
- `id`: bij een vraag die een antwoord wil. Het antwoord heeft hetzelfde `id`:
  - gelukt: `{ leerbrug: 1, editor, soort: 'antwoord', id, ...velden }`
  - mislukt: `{ leerbrug: 1, editor, soort: 'fout', id, tekst }`
- Een gebeurtenis van de editor heeft geen `id`: `{ leerbrug: 1, editor, soort: 'gewijzigd', ...velden }`.
- Een bericht met een andere versie dan de editor spreekt, krijgt `soort: 'fout'` met een tekst die met `versie:`
  begint; `hallo` krijgt altijd antwoord, zodat de app de versie kan zien.

## Berichten van de app

| soort | velden | antwoord |
|---|---|---|
| `hallo` | | `{versie, editor, kan: [...]}`, plus wat de editor erbij zet |
| `laad` | `project`, soms `beperk` (stroom ook `labels`, `namen`, `weergave`, `stand`, `hulp`, `meten`, `voorbeelden`, `niveau`) | `{}` (ScratchJr: `{geladen: true}`, eventueel na een herlaadbeurt) |
| `project` | (Scratch: `formaat?: 'sb3' \| 'json'`) | `{project}` |
| `beperk` | `blokken?: string[] \| null`, `categorieen?: string[] \| null` | `{}` of de categorieën die nu te zien zijn |
| `markeer` | `regel?: number \| null`, `blok?: string \| null`, `bestand?`; of `palet: string`, `hier?: string`, `categorie?: string` (hieronder) | `{gelukt: boolean}`; bij `palet` ook `categorie?` |
| `voeruit` | | `{ok, fout?}` (zoals de knop) |
| `stop` | | `{}` |
| `controleer` | `antwoorden?`, `maxMs?`, `klik?`, `start?`, `duur?`, `toetsen?` | de uitkomst (hieronder) |
| `flash` | `vraag?` (makecode) | `{gelukt}`, of `{gelukt: false, reden, naam, hex}` (hieronder) |
| `plaatje` | `breed?`, `hoog?`, `kwaliteit?` (ontwerp, scratchjr); stroom: `breed?`, `hoog?`, `max?` | `{plaatje}`: een klein beeld als data-URL, voor de galerij (hieronder) |

`hallo` blijft de app herhalen tot er antwoord komt (de editor laadt). Een `soort` die niet in `kan` staat, geeft
een fout. Een editor mag eigen extra's hebben (Scratch: `plaatje`, `sprite`); die staan dan ook in `kan`.

### `plaatje`: een klein beeld voor de galerij

De app bewaart bij elk werk een plaatje van hooguit 4 kB (sommie: `docs/digitaal-ronde-2/galerij-spec.md`). Ontwerp en
ScratchJr maken het zelf zo klein: `plaatje {breed?, hoog?, kwaliteit?}` → `{plaatje}`, een data-URL (`image/webp`,
of `image/jpeg` als de browser geen webp maakt) van **hooguit 4000 tekens**. Standaard 160 × 120; past het niet, dan
gaat eerst de kwaliteit omlaag en daarna de maat (steeds × 0,8). Dus: vraag gerust groter, je krijgt nooit meer dan
4000 tekens, maar wel soms een kleiner beeld. Scratch geeft een jpeg van 240 × 180 (zonder grens).

### `markeer {palet}`: laat zien waar een blok staat

Voor "Laat zien waar" in de stappen van een les (sommie: `docs/digitaal-ronde-2/stappen-voorstel.md`, variant 3a): de
editor opent de categorie van een blok, zoals een klik op de bol of de lade, en laat het blok **in het palet** gloeien
met een label (`hier`, in de taal van de app, hooguit 24 tekens). `palet` is het id van het blok zoals in het manifest
van de app: een opcode (Scratch; een variant als `event_whenkeypressed.right-arrow` wijst het basisblok aan), een
bloktype (EduBlocks), een onderdeel uit de bak (Stroom: `lamp`, `draad3`), een vorm of knop (3D: `cylinder-hole`,
`knop.duplicate`). Antwoord `{gelukt, categorie?}`: `gelukt` is true als het blok gloeit; `categorie` is de naam van de
categorie in de taal van de editor, ook als het blok zelf niet te vinden was (de app zegt dan "zoek dit blok bij …").

- De gloed is een laag boven de editor die niets opvangt (`Leerbrug.wijs` in `leerbrug.js`), 4,5 s, zonder beweging bij
  `prefers-reduced-motion`. Een nieuwe `markeer` haalt de vorige weg.
- Scratch: de categorie via het categoriemenu van scratch-blocks (`.scratchCategoryId-<id>`), het blok in de flyout aan
  zijn `data-id` (= de opcode); alleen wat het palet van de les toont (`beperk`).
- Stroom: de knop van de categorie in de bak, het kaartje `[data-bak]`.
- 3D: de tegel in het vormpaneel (naam van de vorm) of de knop in de werkbalk; geen categorie (een les beperkt de vormen).
- MakeCode: de editor staat in een eigen iframe (`app/index.html`); de brug klikt daar de rij van de categorie in de
  werkbalk aan en laat het blok in de flyout gloeien (het bloktype staat als klasse op het blok). De naam van de
  categorie geeft de app mee (`categorie`, zoals in de werkbalk: "Basis"), want pxt zegt niet bij welke lade een blok hoort.
- EduBlocks opent de laden één voor één tot het blok in de flyout staat (Blockly van EduBlocks).
- ScratchJr kan het niet (eigen palet, geen ingang; `markeer` staat niet in `kan`); de app toont dan het blok met
  "zoek dit blok bij <categorie>".

### Het project: één vorm

```js
{ editor: 'trinket', formaat: 'bestanden', data: { modus: 'python', bestanden: { 'main.py': 'print(1)' } } }
```

| editor | formaat | data |
|---|---|---|
| scratch | `sb3` | `ArrayBuffer` (overgedragen) — of `json`: `project.json` als tekst |
| hedy | `hedy` | `{code, level}` |
| scratchjr | `scratchjr` | `{json, media}` (media: eigen tekeningen als base64) |
| edublocks | `blockly-xml` | `{modus: 'python' \| 'html', xml}` |
| trinket | `bestanden` | `{modus: 'python' \| 'html', bestanden: {naam: inhoud}}` |
| makecode | `makecode` | `{naam?, bestanden: {'main.blocks', 'main.ts', 'pxt.json', …}}` (alleen tekst, enkele kB) |
| stroom | `stroomkring` | `{breed, hoog, delen: [{soort, van: [kolom, rij], naar: [kolom, rij], stand}]}` (hieronder) |
| ontwerp | `dabble` | het ontwerp van DabbleCAD als object (`{app: 'DabbleCAD', version, name, nodes, workplane, …}`, enkele kB; hieronder) |

De app bewaart het project zoals het is; hij hoeft de data niet te begrijpen.

### De uitkomst van `controleer`: één vorm

Elk veld is optioneel; een editor vult wat hij kan zien.

| veld | betekenis | wie |
|---|---|---|
| `ok` | het programma liep tot het einde | hedy, edublocks, trinket |
| `fout` | `{regel: number \| null, tekst, code?, soort?}` | hedy, edublocks, trinket |
| `waarschuwing` | als `fout` | hedy |
| `code` | de code (gemaakt door de editor of getypt) | hedy, edublocks, makecode (`main.ts`) |
| `blokken` | de gebruikte blokken of commando's, op volgorde | hedy (commando's), edublocks, makecode (bloktypes) |
| `uitvoer` | de regels uitvoer (HTML: de tekstregels van de pagina) | hedy, edublocks, trinket |
| `vragen` | de vragen van `vraag`/`input`, op volgorde | hedy, edublocks, trinket |
| `getekend` | de tekenrobot tekende iets | hedy, trinket |
| `pad` | de punten van de tekenrobot | hedy |
| `elementen` | `[{tag, tekst?, attr?}]`, op volgorde | edublocks, trinket |
| `html`, `titel`, `tekst`, `tekstVoor`, `dom`, `geklikt`, `consolefouten` | de webpagina | edublocks, trinket |
| `paginas` | per pagina de figuren met plek en scripts (blokken als `{op, arg?, binnen?}`) | scratchjr |
| `sprites`, `zegt`, `toetsen`, `muis` | per sprite een reeks posities, wat ze zeiden, hoe ver ze bewogen per toets, en of ze de muis volgden | scratch |
| `modus` | `python` of `html` | edublocks, trinket |
| `bestanden` | alle tekstbestanden van het project (de app kijkt `main.ts` na) | makecode |
| `kring`, `doelen`, `veilig`, `kortsluiting`, `ledTeVeel`, `onderdelen` | de kring als tekst, per doel `{tekst, gehaald}`, en wat elk onderdeel doet | stroom |
| `vormen`, `aantal`, `soorten`, `gaten`, `gatGemaakt`, `teksten`, `maat`, `print` | wat er op het werkvlak staat (hieronder) | ontwerp |

### De stroomkring (stroom)

De editor (`stroom-editor/`, MIT) bouwt een kring op een grondplaat met drukknoppunten. Het model, de oplosser en de
doelen staan in `stroom-editor/src/kring.ts`, zonder browser; een app die zelf wil nakijken gebruikt precies die code.

- `data.delen[]`: `soort` is `draad`, `batterij`, `lamp`, `led`, `ledgroen`, `weerstand`, `schakelaar`, `knop`,
  `magneet`, `aanraak`, `sensor`, `motor` of `zoemer`. Een `draad` (verbindingsstuk) ligt 1 tot 5 stappen recht en
  verbindt elk punt eronder; een onderdeel ligt precies 2 stappen recht en raakt alleen zijn uiteinden. `stand`: `>`
  de plus aan `naar`, `<` aan `van` (batterij, LED, motor); `1`/`0` een schakelaar dicht/open; anders `.`.
- `laad.beperk`: `{bak?: {soort: aantal}, vast?: [plek]}`. In de bak heet een verbindingsstuk naar zijn aantal punten
  (`draad2` … `draad6`). Zonder `bak` is alles onbeperkt. Een `plek` is `kolom rij kolom rij` van de twee uiteinden
  (`0103`); een vaste plek kan het kind niet draaien of weghalen.
- `markeer {palet: 'draad3'}` wijst de losse verbinding (`kabel`) aan: zo liggen verbindingsstukken in de bak.
- `laad.labels`: `{baksoort: tekst}`, hooguit 6 tekens, als klein label op elk onderdeel van dat soort (de editor
  heeft zelf geen nummers). `laad.namen`: `{plek of punt: tekst}` (`{'6163': 'A'}`).
- Twee standen: **Bouwen** (de bak is open; leggen, draaien, weghalen; de stroom staat uit) en **Uitproberen** (de
  opbouw staat vast, de stroom staat aan; een tik bedient een onderdeel: de drukknop zolang je hem vasthoudt, de
  schuifschakelaar, het magneetje slepen of tikken, een hand voor de lichtsensor, een vinger op de aanraakschakelaar).
  Terug naar Bouwen zet de stroom uit; de schakelaars blijven staan. `laad.stand`: `'bouwen'` (standaard) of
  `'uitproberen'`. `laad.beperk.bouwen: false`: alleen uitproberen, zonder knop Bouwen.
- In Bouwen kan het kind een onderdeel op de plaat verslepen (het snapt naar de nopjes, en veert terug waar het niet
  mag), draaien (R), spiegelen (F, plus en min om), kopiëren (zolang de bak er nog van heeft), weghalen (Delete) en
  ongedaan maken (Ctrl/Cmd+Z). Na elke wijziging komt `gewijzigd`, met debounce.
- **Vrij bouwen en niveaus** (21-12-2026): zonder `beperk.bak`, `beperk.vast`, `beperk.categorieen` en `labels` is het
  vrij bouwen. Het kind kiest dan zelf een niveau: `basis` (batterij, verbinding, lampje, schakelaar, drukknop, motor),
  `verder` (ook LED's, weerstand, zoemer en een groter bord) of `gevorderd` (alles, ook de sensoren en **Meet de
  stroom**). Standaard `gevorderd`, of `laad.niveau`; wat het kind koos gaat voor en blijft op het apparaat bewaard. Er
  zijn dan ook voorbeelden (`laad.voorbeelden: false`: niet). In een les is er geen niveau en geldt alleen wat de les geeft.
- **Zoek mee** in Uitproberen wijst één ding aan dat beter kan (los eind, open schakelaar, LED verkeerd om, korte weg);
  `src/hulp.ts`. `laad.hulp: false` haalt de knop weg; bij `beperk.bouwen: false` is hij standaard weg.
  `laad.meten: true` geeft de knop **Meet de stroom** ook in een les.
- De bak is een palet zoals bij Scratch: links de categorieën `stroom` (batterijhouder), `verbinden`
  (verbindingsstukken), `schakelaars` (schakelaar, drukknop, magneet-, aanraak- en lichtschakelaar), `licht` (lampje,
  LEDs), `beweging` (motor, zoemer) en `weerstand`; rechts één lijst met een kopje per categorie. Slepen naar de plaat
  of tik en tik. `laad.beperk.categorieen: ['stroom', 'verbinden', 'licht']` laat alleen die categorieën zien (zoals
  `categorieen` bij MakeCode); een categorie zonder onderdelen valt weg. Zonder `categorieen`: alle.
- Twee weergaven: de **Bouwplaat** (schuin van boven, blokjes met een kleur per soort) en het **Schema** (symbolen).
  `laad.weergave`: `'bouwplaat'` (standaard) of `'schema'`; het kind wisselt zelf. `weergave {weergave?}` wisselt of
  leest hem (`{weergave}`). In Uitproberen vloeit de stroom in beide weergaven als een lint van plus naar min, zo breed
  en zo snel als de stroom sterk is (een knop **Laat de stroom zien**, standaard aan); een LED die verkeerd om ligt is
  een dam. Een zoemer geeft een korte, zachte toon (knop **Geluid**).
- `voeruit` zet de stand op Uitproberen (`{ok, kortsluiting, ledTeVeel}`); `stop` op Bouwen.
- `controleer {doelen}`: elk doel is een regel uit `kring.ts` (`Doel`): `{soort: 'licht', wie, hoe: 'aan'|'fel'|'zwak'|'uit',
  bij?}`, `{soort: 'draait', wie, richting}`, `{soort: 'zoemt', wie, aan}`, `{soort: 'veilig'}`,
  `{soort: 'aantal', delen, min?, max?}`, `{soort: 'gelijk', bord}`. `wie` is een plek of `lampen`, `leds`,
  `motoren`, `zoemers`; `bij` zet de knop, magneet, vinger of het licht (`{knop: true}`). `ok` = alle doelen gehaald
  en nergens kortsluiting.
- `gewijzigd` stuurt `{project, tekst}` (300 ms na de laatste wijziging).

### 3D-ontwerpen (ontwerp)

De editor (`ontwerp-editor/`, Apache-2.0) is DabbleCAD met een kinderlaag (`src/kind.js`): alleen de 3D-werkplaats,
een kleine set vormen, Nederlands, één knop **Naar de printer** (eerst een controle in kindertaal, dan een 3MF-bestand;
in de klas: **Stuur naar je leerkracht**, zie `printen`). Het ontwerp blijft in de browser; zonder app bewaart de editor
het in `localStorage`.

- `data`: het ontwerp als object (`serializeDoc` van DabbleCAD, zonder laser en CNC). Bewaar het zoals het is. `laad`
  zonder `project`, of met `nodes: []`, begint een leeg ontwerp ("Mijn ontwerp").
- Vormen: de catalogus-id's van DabbleCAD. De basis (`hallo.vormen`): `box`, `cylinder`, `sphere`, `cone`, `box-hole`,
  `cylinder-hole`, `text`, `heart`, `star`, `roof`, `pyramid`, `halfsphere`, `tube`, `ring`, `torus`, `wedge`, `polygon`,
  `roundroof`. Alle andere (`hallo.alleVormen`, ruim 100: `gear`, `stairs`, `gen-hinge`, `st-keyring`, `char-A`, …) staan
  in categorieën die het kind zelf kiest. Niet: `scribble`, `sketch`, `relief` (tekenvensters).
- `beperk {vormen}` (of `laad.beperk.vormen`): alleen die vormen in het paneel, in die volgorde, ook van buiten de basis;
  de categoriekeuze verdwijnt dan. `null` of leeg = alle. Antwoord `{vormen}`.
- **Werkvlak op een vorm** (22-12-2026): kies Werkvlak (W), klik op een kant van een vorm en zet met Neerzetten (D) een
  andere vorm daarop. Bij vrij gebruik op elk niveau, in een les vanaf Verder.
- **Niveaus** (`modus`, 21-12-2026): `basis`, `verder` (ook Lagen, Binnenin kijken, Op een vorm, werkvlak, liniaal en
  stapgrootte) en `gevorderd` (ook schetsen, patroon, overlap, meten, randen). Een les (elke `laad` mét `beperk`, ook
  `{vormen: null}`) houdt het niveau uit `instellingen.modus`. `laad` zonder `beperk` is vrij gebruik: het kind kiest
  boven in beeld, `modus` is waar het begint, en zijn keuze blijft op het apparaat bewaard. `instellingen.niveaus`
  (`true` of `false`, bij `laad`) gaat voor. Een verborgen vorm telt niet mee in `controleer` en in de print:
  `controleer` geeft `verborgen` (aantal) en de printcontrole zegt het tegen het kind.
- `instellingen {printer?, bestand?, modus?, niveaus?, filamenten?, printen?}` (of `laad.instellingen`), van de leerkracht: `printer` is een id uit
  `hallo.printers` (`bambu-a1-mini`, `prusa-mk4`, `ender-3`, …, standaard `standaard` = 18 × 18 × 18 cm) of eigen maten
  `{naam, x, y, z}` in mm (50 tot 1000). Het werkvlak krijgt de maat van de plaat en de controle kijkt of het past; het
  kind kan de printer dan niet zelf wisselen (los geopend wel, of met `?printer=<id>`). `bestand`: `3mf` (standaard) of
  `stl`. `filamenten`: de kleuren die de klas heeft, `[{naam, kleur: '#RRGGBB'}]`, hooguit 16 (Bambu AMS met 4 units;
  een AMS of CFS heeft er 4, de MMU3 5); standaard wit, zwart, rood, blauw; een lege lijst = de standaard. Het kind kiest
  per vorm een kleur uit dit palet (met naam, geen eigen kleur); een nieuwe vorm krijgt de dichtstbijzijnde klaskleur;
  Samenvoegen houdt per deel zijn kleur ("Elk deel zijn eigen kleur" staat aan); een gat heeft geen kleur. Filament `n`
  is de `n`-de kleur van de lijst. `printen` (13-12-2026, besluit eigenaar: alleen de leerkracht exporteert of print een
  3D-ontwerp): `'zelf'` (standaard, ook los geopend: de openbare editor) of `'leerkracht'`. Bij `'leerkracht'` maakt het
  kind geen printbestand: **Naar de printer** doet de controle in kindertaal en eindigt met **Stuur naar je leerkracht**,
  dat de gebeurtenis `insturen {naam}` stuurt (de app doet het echte insturen). Het ontwerpbestand (`.dabble`) bewaren
  via het menu Bestand mag wel; `printbestand` via de brug blijft werken (voor de leerkracht en de slicer). Antwoord
  `{printer, bestand, modus, printen, printers, filamenten}`; `hallo` heeft ook `printen`.
- `controleer` → `{ok, vormen, aantal, soorten, gaten, gatGemaakt, teksten, maat, print, printer, kleuren}`:
  - `vormen`: per vorm bovenaan `{soort, naam, gat, kleur, filament, maat: [x, y, z] mm, onder: mm boven de plaat, tekst?,
    delen?}` (`soort` is de soort van DabbleCAD, of `groep` met `delen`; `filament`: nummer van de klaskleur, `null` bij
    een gat);
  - `kleuren`: de klaskleuren die het ontwerp gebruikt, `[{nr, naam, kleur}]`;
  - `soorten`: alle soorten, ook binnen groepen; `gaten`: hoeveel gaten; `gatGemaakt`: een gat zit samengevoegd in een vorm;
  - `teksten`: de tekst van elke tekstvorm; `maat`: het hele ontwerp in mm;
  - `print`: `{ok, problemen, gram}`, met `problemen` uit `leeg`, `zweeft`, `onder`, `los`, `dun` (onder 1,2 mm),
    `overhang`, `te-groot` (groter dan de plaat van de printer) en `open`. `ok` = niets wat het printen tegenhoudt;
  - `printer`: `{id, naam, x, y, z}` waarop gecontroleerd is.
- `printbestand` → `{naam, data, bestand}`: het 3MF- of STL-bestand als `ArrayBuffer` (overgedragen), naam uit de naam
  van het ontwerp; `bestand` is `'3mf'` of `'stl'` (niet `soort`: dat is van de envelop). Het 3MF heeft de kleuren: één object met per vorm een onderdeel, `m:colorgroup` (3MF-materialen) met
  de klaskleuren en per onderdeel `pid`/`pindex` (per driehoek `p1` bij een samengevoegde vorm met meer kleuren),
  `Metadata/model_settings.config` met per onderdeel het filament (`extruder`, zoals Bambu Studio en OrcaSlicer lezen)
  en `Metadata/filamenten.json` (`[{nr, naam, kleur}]`). Wie geen kleuren leest, krijgt gewoon de vorm. STL heeft geen
  kleuren.
- `plaatje {breed?, hoog?, kwaliteit?}` → `{plaatje}` (zie boven): de massieve vormen in een vaste schuine kijkhoek (zoals
  de tegels in het vormpaneel), strak ingekaderd op een lichte achtergrond, zonder raster, plaat, gaten of knoppen. Een
  eigen renderer, los van het werkvlak: de kijkhoek van het kind verandert niets. Leeg ontwerp: alleen de achtergrond.
- Het rechtermuismenu heeft alleen wat een kind gebruikt (kopiëren, plakken, samenvoegen, gat maken, uitlijnen, …).
- `instellingen.eigenWerk: true`: het kind heeft Mijn werk; het menu Bestand kan dan de gebeurtenis `open-eigen` sturen.
- Gebeurtenissen: `gereed` (de editor staat), `open-eigen`, `gewijzigd {project}` (600 ms na de laatste wijziging), `geprint {naam}`
  (het kind bewaarde zelf het bestand via Naar de printer, bij `printen: 'zelf'`), `insturen {naam}` (het kind koos
  Stuur naar je leerkracht, bij `printen: 'leerkracht'`; `naam` is de naam van het ontwerp).

### ScratchJr (scratchjr)

De editor (`scratchjr-editor/`, BSD-3-Clause) is ScratchJr Desktop Reborn met een eigen host (`public/brug.js`): alles
in het geheugen, geen opnemen, camera, delen, importeren of exporteren; de taal uit `?taal=`.

- `laad {project}` → `{geladen: true}` zodra de editor klaar is; stond er al een project open, dan herlaadt de editor
  zichzelf eerst (ScratchJr opent maar één project per keer) en antwoordt daarna.
- `project` → `{project: {editor: 'scratchjr', formaat: 'scratchjr', data: {json, media}}}`; `media` heeft alleen eigen
  tekeningen en geluiden (base64), niet wat uit de bibliotheek komt.
- `controleer` → `{paginas}`: per pagina de figuren met naam, soort, kostuum, plek, thuisplek en scripts.
- `voeruit` / `stop`: de groene vlag / alles stoppen.
- `plaatje {breed?, hoog?, kwaliteit?}` → `{plaatje}` (zie boven): het podium van de huidige pagina (achtergrond en
  zichtbare figuren, getekend door ScratchJr zelf, `Page.renderStageToCanvas`), zonder knoppen of raster. Een andere
  verhouding dan 4:3 wordt in het midden bijgesneden.
- Gebeurtenissen: `gewijzigd {project?}`: 800 ms na de laatste wijziging, **hooguit één keer per 2 s**, met het project
  erbij (dezelfde envelop als `project`) zolang dat kleiner is dan 1,5 miljoen tekens; anders zonder, en vraagt de app
  het zelf op.

### Slicer (slicer)

De slicer (`slicer-editor/`, AGPL-3.0) is voor de leerkracht; de berichten staan in `slicer-editor/README.md`. Voor
meerkleurig printen (13-12-2026): `laad.instellingen` en `slice.instellingen` mogen `wisselaar` (aantal sloten van de
AMS/CFS/MMU3, 0 = geen), `sloten` (`[{kleur, naam}]`, wat in slot 1, 2, … zit) en `koppel` (`{ontwerpId: {'#RRGGBB':
slot} | slot}`: een kleur van een ontwerp in een slot, of het hele ontwerp in één slot) bevatten. `laad` geeft per
ontwerp `kleuren: [{kleur, naam, slot}]`, `slice` geeft `kleuren: {wissels, spoelGram, spoelTijd_s, sloten}` (of `null`
als er in één kleur geprint wordt), `hallo.printers[].wisselaar` zegt welke wisselaar er kan (`{naam, sloten: [4, 8, …]}`).

Taal (22-12-2026): `?taal=nl|en|de|fr|es` in het adres, net als de andere editors. Zonder die parameter (zoals de app hem
nu opent) kiest de slicer de taal van de site: bij het eerste bericht kijkt hij naar de oorsprong van de app
(learnbits.app = en, üben.app = de, entrainer.app = fr, repasar.app = es, anders nl). `hallo` antwoordt met `taal`.

## Gebeurtenissen van de editor

| soort | velden |
|---|---|
| `gewijzigd` | `project?` (als dat goedkoop is: hedy, edublocks, trinket, ontwerp, scratchjr (hooguit 1× per 2 s); anders vraagt de app het zelf op) |
| `insturen` | `{naam}`: het kind stuurt zijn werk naar de leerkracht (ontwerp, bij `printen: 'leerkracht'`); de app doet het insturen |
| `uitgevoerd` | `{ok, fout?}`: het kind klikte zelf op uitvoeren |
| `gereed` | `{ok, tekst?}`: een zware onderdeel is geladen (hedy: Pyodide; makecode: de editor) |

### Een wijziging hoort bij de les die openstaat

`gewijzigd` komt pas na wat rust. De app zet hem bij de les die op dat moment openstaat, dus een late melding zou werk
bij de verkeerde les bewaren. Daarom, in elke editor die het project meestuurt:

- vóór het antwoord op `project` gaat een wachtende `gewijzigd` er meteen uit (`meldNu` in `Leerbrug.maak`);
- `laad` laat een wachtende melding van het vorige project vallen;
- gaat het tabblad uit beeld, dan gaat een wachtende melding er ook meteen uit.

De app vraagt bij een leswissel dus eerst `project` en stuurt dan pas `laad`. In Scratch wachten `project`, `laad` en een
tweede `controleer` tot een lopende `controleer` alles heeft teruggezet (hooguit ruim 3 s).

## Wat elke editor `kan`

| editor | laad | project | beperk | markeer | voeruit | stop | controleer | extra |
|---|---|---|---|---|---|---|---|---|
| scratch | ja | ja (sb3, json) | `blokken` (opcodes) | blok (opcode of id) gloeit; `palet` | ja | ja | gedrag | plaatje, sprite |
| hedy | ja | ja | nee (het level beperkt) | regel | ja | ja | ja | |
| scratchjr | ja | ja | nee | nee | ja | ja | blokken en plekken | plaatje |
| edublocks | ja | ja | `categorieen` | blok (type of id); `palet` | ja | ja | ja | |
| trinket | ja | ja | nee | regel (en bestand) | ja | ja | ja | |
| stroom | ja (`beperk`, `labels`, `namen`, `weergave`, `stand`, `hulp`, `meten`, `voorbeelden`, `niveau` mogen mee) | ja | bij `laad`: `bak`, `vast`, `bouwen`, `categorieen` | `palet` | Uitproberen | Bouwen | doelregels | `weergave`, plaatje |
| ontwerp | ja (`beperk`, `instellingen` mogen mee) | ja | `vormen` | `palet` | nee | nee | vormen, gaten, tekst, print | instellingen (`printen`), printbestand, plaatje |
| makecode | ja (`beperk` mag mee) | ja | `blokken` (blok-id's) of `categorieen` (namespaces: `basic`, `input`, `led`, …) | `palet` (met `categorie`) | simulator | simulator | blokken en `main.ts` | flash |

### `flash`: het programma op de micro:bit (makecode)

De editor compileert (de hexcache zit in de bouw; niets gaat naar een server) en zet de hex via WebUSB op de
micro:bit (DAPLink, met `dapjs`). De app moet het iframe `allow="usb"` geven; `/makecode/` heeft
`Permissions-Policy: usb=(self)`.

- Een browser vraagt alleen om een apparaat direct na een klik **in dat venster**. Een `flash` van de app (een klik
  in de app) mag dus alleen een micro:bit gebruiken die al eerder gekozen is. Is die er niet, dan antwoordt de editor
  `{gelukt: false, reden: 'koppelen', naam, hex}` en toont hij zelf een paneel met **Kies je micro:bit** en **Bewaar
  als bestand**. De app kan de hex ook zelf als bestand aanbieden.
- `reden`: `koppelen` (nog geen micro:bit gekozen), `geen-webusb` (de browser kan het niet, bv. Safari of Firefox:
  bewaar de hex en sleep hem naar het MICROBIT-station), `fout` (met `tekst`).
- Klikt het kind zelf op **Downloaden** in MakeCode, dan doet de editor hetzelfde, en mag hij wel om een micro:bit vragen.

## Het oude protocol (tijdelijk)

Elke editor verstaat tijdelijk nog zijn oude sleutel (`{blokkenlab: 1}`, `{hedy: 1}`, `{scratchjr: 1}`,
`{edublocks: 1}`, `{trinket: 1}`) met de oude berichten en antwoorden, zodat een app die nog niet op Leerbrug draait
blijft werken. Gebeurtenissen gaan in het protocol dat de app het laatst sprak. Weg zodra alle apps over zijn
(`oud` in `Leerbrug.maak` weglaten).

## Een editor erbij

1. Laad `leerbrug.js` vóór je eigen `brug.js`.
2. `Leerbrug.maak({ editor: 'naam', kan: [...], bij: { laad(b) {...}, project() {...}, ... } })`. Een handeling
   geeft een object (of een Promise) terug; dat is het antwoord. Een fout gooien wordt een foutbericht.
   `Leerbrug.LATER` als je zelf later antwoordt (`brug.antwoord(id, {...})`).
3. Gebeurtenissen met `brug.meld('gewijzigd', {project})`. Wacht je daarmee tot het rustig is, geef dan `meldNu` mee en
   laat de melding bij `laad` vallen (zie boven).
4. Zet de editor in `scripts/brug-check.mjs`.

## Testen

- `npm test` (in de hoofdmap): de kern (`test/leerbrug.test.mjs`), de merkbalk en de wrapper van MakeCode; zonder bouw.
- `npm run test:brug [editor ...]`: elke gebouwde editor in Chrome, aangesproken zoals de app het doet.
