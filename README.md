# learntocode-collection

Eight browser-based coding and design editors for primary school, as used by
[oefenen.app](https://oefenen.app) under the subject *Digitaal*. They are served together, one folder per
editor, at **programmeren.oefenen.app**:

| Path | Editor | Based on | Licence of the folder |
|---|---|---|---|
| `/scratchjr/` | Picture blocks, ages 5–8 | [ScratchJr Desktop Reborn](https://github.com/richiesamlie/ScratchJr-Desktop-Reborn) / [ScratchJr](https://github.com/scratchfoundation/scratchjr) | BSD-3-Clause |
| `/scratch/` | Block programming | [Scratch GUI](https://github.com/scratchfoundation/scratch-editor) 15.4.0, unmodified, from npm | AGPL-3.0 (Scratch GUI) |
| `/hedy/` | Gradual text programming, levels 1–12 | [Hedy](https://github.com/hedyorg/hedy) | EUPL-1.2 |
| `/edublocks/` | Blocks to Python and HTML | [EduBlocks](https://github.com/hanyeah/edublocks) V5 | AGPL-3.0 |
| `/trinket/` | Real Python and HTML/CSS/JS | parts of [trinket-oss](https://github.com/trinketapp/trinket-oss) | CC0 parts, own code MIT |
| `/makecode/` | Blocks and JavaScript for the BBC micro:bit, with simulator and flashing over WebUSB | our own build of [Microsoft MakeCode for micro:bit](https://github.com/microsoft/pxt-microbit) 9.1.2 (pxt 13.2.17), Copyright (c) Microsoft Corporation, MIT licence; [dapjs](https://github.com/ARMmbed/dapjs) 2.3.0 (Arm, MIT) | MIT |
| `/stroom/` | Build electric circuits on a pegboard: battery, wires, lamps, LEDs, switches, motor, buzzer; a solver shows what lights up, spins or buzzes, and a schematic view | own code | MIT |
| `/ontwerp/` | 3D design for children (a key ring, a name tag): a small set of shapes, holes, text, a print check in plain words and one button that saves a 3MF file for the 3D printer | [DabbleCAD](https://github.com/DJMcNewgent/DabbleCAD) 2.4.4 (pinned commit), only the 3D workspace, with our child layer | Apache-2.0 |
| `/slicer/` | For the teacher: turn one or more 3D designs into a print-ready file (G-code, and `.gcode.3mf` for Bambu Lab) in the browser, with plates for Bambu Lab, Prusa, Creality, Flashforge and UltiMaker; drag designs onto the plate; optional sending to a school's own Bambuddy | [slicer-engine-wasm](https://github.com/gantry3d/slicer-engine-wasm) 0.2.0 (the Bambu Studio engine as WebAssembly, unmodified) and printer profiles from [OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer) 2.5.3 | AGPL-3.0 |

Each editor runs fully static in the browser: no accounts, no cloud storage, no trackers, no external CDNs.
Camera and microphone are off. Every folder has a `bron.html` page with sources and licences.

## Repository layout

| Folder | What |
|---|---|
| `scratch-editor/` | Our wrapper around Scratch GUI (bridge, service worker, credits). `scripts/kopieer.sh` fetches Scratch GUI 15.4.0 from npm. |
| `scratchjr-editor/` | ScratchJr Desktop Reborn v2.17.0 with our own characters and backgrounds (`figuren/`). |
| `hedy-editor/` | The Hedy transpiler in Pyodide, Skulpt runner, CodeMirror 6 editor. |
| `edublocks-editor/` | EduBlocks V5 blocks (Python and HTML) with our own shell. |
| `trinket-editor/` | Python (Skulpt) and HTML/CSS/JS with a sandboxed preview. |
| `makecode-editor/` | A reproducible build of MakeCode for micro:bit (pinned commit, telemetry and cloud removed, Dutch built in) plus a wrapper that speaks Leerbrug and flashes over WebUSB. |
| `stroom-editor/` | Our own circuit editor and solver (`src/kring.ts`), no dependencies at runtime. |
| `slicer-editor/` | The slicer page: our own shell around the Bambu Studio engine in a worker, plate layout, printer profiles flattened from OrcaSlicer, `.gcode.3mf` packaging and the optional Bambuddy connection (`BAMBUDDY.md`). |
| `ontwerp-editor/` | A reproducible build of DabbleCAD (pinned commit, fetched into `bron/`): Vite with a small plug-in that leaves out laser, CNC and the AI depth model, lays a few checked seams and translates what a child sees; plus `kind.js` (shapes, print check, one main button) and `brug.js` (Leerbrug). |
| `universal-bridge/` | **Leerbrug**, the shared postMessage bridge between an editor and the app that embeds it: load, save, restrict the palette, highlight, run, stop, check. Every editor build copies `leerbrug.js` next to its own `brug.js`. Spec: [`LEERBRUG.md`](universal-bridge/LEERBRUG.md). Next to it, `merkbalk.js`: an editor opened on its own (not in an iframe) shows a small bar saying which site it belongs to, with a link back (`?van=` or the referrer, only from a fixed list of our domains; nothing is tracked). |
| `site/` | The landing page. |
| `scripts/` | One build script per editor, `bouw-alles.sh` for the whole site, and `serve.mjs` (local server with the same headers as production). |
| `vercel.json` | Headers per folder (each editor has its own Content Security Policy) and rewrites. |

The editors contain no lessons. Lessons, instructions, checking rules and saved work live in the app that
embeds them.

## Build and run

```sh
sh scripts/bouw-alles.sh   # builds every editor into public/ (not in git)
node scripts/serve.mjs     # http://localhost:8610, same headers as production
```

One editor only: `sh scripts/hedy.sh` (or `scratch`, `scratchjr`, `edublocks`, `trinket`, `makecode`, `stroom`, `ontwerp`, `slicer`). Each editor folder
also has its own `npm test` (headless Chrome).

The contract with the app: `npm test` in the root checks the bridge itself (no build needed), and `npm run test:brug`
talks to every built editor the way oefenen.app does. Set `CHROME` to the path of your browser.

## Trademarks

Scratch and ScratchJr are trademarks of the Massachusetts Institute of Technology, which does not sponsor,
endorse or authorise this work. EduBlocks and Trinket are names of their respective owners, who are not
connected to this project. Microsoft and MakeCode are trademarks of Microsoft Corporation, and micro:bit is a
trademark of the Micro:bit Educational Foundation; neither sponsors or endorses this work. No logos of these projects are used.

## Licence

Each folder keeps the licence of the project it is based on (see the table and the folder's `bron.html`).
Our own code that is not part of such a folder's licence is available under the MIT licence.

---

*Nederlands:* zes programmeer-editors voor de basisschool, zoals oefenen.app ze gebruikt onder het vak
Digitaal. Elke editor heeft een eigen map en licentie; de lessen staan niet hier maar in de app.
