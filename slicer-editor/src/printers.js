// De printers van de slicer. Bambu Lab: de rekenkern zoekt de presets zelf op uit Bambu's eigen profielen
// (profiles.tar, alleen namen nodig). Andere merken: een volledige instelling, bij het bouwen platgeslagen uit de
// profielen van OrcaSlicer (scripts/profielen.mjs schrijft public/profielen/<id>.json).
//
// bed: [x, y] in mm (vanaf de oorsprong van de printer), hoog: maximale hoogte.
// bambu: de code in Bambu's presetnamen (A1M, A1, X1C, ...); fijn: de laaghoogte van "fijn".
// wissel: de filamentwisselaar die erbij kan (Bambu AMS, Creality CFS, Prusa MMU3): {naam, sloten per unit, units:
// hoeveel units er maximaal aan kunnen, aan: standaard aan (de printer heeft hem altijd)}.
// orca: {vendor, machine, standaard?, fijn?, fijnHoogte?, filament?}: presetnamen in OrcaSlicer's profielen; wat ontbreekt
// zoekt scripts/profielen.mjs zelf (passend bij de printer). Zonder fijn-preset: het standaardproces met fijnHoogte.

export const PRINTERS = [
  // Bambu Lab, één spuitkop van 0,4 mm
  { id: 'bambu-a1-mini', naam: 'Bambu Lab A1 mini', merk: 'Bambu Lab', bed: [180, 180], hoog: 180, wissel: { naam: 'AMS lite', sloten: 4, units: 1 }, bambu: { machine: 'Bambu Lab A1 mini 0.4 nozzle', standaard: '0.20mm Standard @BBL A1M', fijn: '0.12mm High Quality @BBL A1M', filament: 'Bambu PLA Basic @BBL A1M' } },
  { id: 'bambu-a1', naam: 'Bambu Lab A1', merk: 'Bambu Lab', bed: [256, 256], hoog: 256, wissel: { naam: 'AMS lite', sloten: 4, units: 1 }, bambu: { machine: 'Bambu Lab A1 0.4 nozzle', standaard: '0.20mm Standard @BBL A1', fijn: '0.12mm High Quality @BBL A1', filament: 'Bambu PLA Basic @BBL A1' } },
  { id: 'bambu-p1s', naam: 'Bambu Lab P1S', merk: 'Bambu Lab', bed: [256, 256], hoog: 256, wissel: { naam: 'AMS', sloten: 4, units: 4 }, bambu: { machine: 'Bambu Lab P1S 0.4 nozzle', standaard: '0.20mm Standard @BBL X1C', fijn: '0.12mm High Quality @BBL X1C', filament: 'Bambu PLA Basic @BBL P1S 0.4 nozzle' } },
  { id: 'bambu-p1p', naam: 'Bambu Lab P1P', merk: 'Bambu Lab', bed: [256, 256], hoog: 256, wissel: { naam: 'AMS', sloten: 4, units: 4 }, bambu: { machine: 'Bambu Lab P1P 0.4 nozzle', standaard: '0.20mm Standard @BBL P1P', fijn: '0.12mm High Quality @BBL P1P', filament: 'Bambu PLA Basic @BBL P1P' } },
  { id: 'bambu-x1c', naam: 'Bambu Lab X1 Carbon', merk: 'Bambu Lab', bed: [256, 256], hoog: 256, wissel: { naam: 'AMS', sloten: 4, units: 4 }, bambu: { machine: 'Bambu Lab X1 Carbon 0.4 nozzle', standaard: '0.20mm Standard @BBL X1C', fijn: '0.12mm High Quality @BBL X1C', filament: 'Bambu PLA Basic @BBL X1C' } },
  { id: 'bambu-p2s', naam: 'Bambu Lab P2S', merk: 'Bambu Lab', bed: [256, 256], hoog: 256, wissel: { naam: 'AMS 2 Pro', sloten: 4, units: 4 }, bambu: { machine: 'Bambu Lab P2S 0.4 nozzle', standaard: '0.20mm Standard @BBL P2S', fijn: '0.12mm High Quality @BBL P2S', filament: 'Bambu PLA Basic @BBL P2S' } },
  { id: 'bambu-h2s', naam: 'Bambu Lab H2S', merk: 'Bambu Lab', bed: [340, 320], hoog: 340, wissel: { naam: 'AMS 2 Pro', sloten: 4, units: 4 }, bambu: { machine: 'Bambu Lab H2S 0.4 nozzle', standaard: '0.20mm Standard @BBL H2S', fijn: '0.12mm High Quality @BBL H2S', filament: 'Bambu PLA Basic @BBL H2S' } },
  // H2D: twee spuitkoppen; de rekenkern weigert die (zie README). Wel in de lijst, met uitleg.
  { id: 'bambu-h2d', naam: 'Bambu Lab H2D', merk: 'Bambu Lab', bed: [325, 320], hoog: 325, nietInBrowser: 'De H2D heeft twee spuitkoppen; die kan deze slicer nog niet uitrekenen. Bewaar het ontwerp als 3MF en open het in Bambu Studio.' },

  // Andere merken (profielen van OrcaSlicer)
  { id: 'prusa-mk4s', naam: 'Prusa MK4S', merk: 'Prusa', bed: [250, 210], hoog: 220, orca: { vendor: 'Prusa', machine: 'Prusa MK4S 0.4 nozzle', standaard: '0.20mm STRUCTURAL @MK4S 0.4', fijn: '0.15mm STRUCTURAL @MK4S 0.4', filament: 'Generic PLA @Prusa MK4S' } },
  { id: 'prusa-mk4', naam: 'Prusa MK4', merk: 'Prusa', bed: [250, 210], hoog: 220, orca: { vendor: 'Prusa', machine: 'Prusa MK4 0.4 nozzle', standaard: '0.20mm Standard @MK4', fijnHoogte: 0.15, filament: 'Generic PLA @Prusa MK4' } },
  { id: 'prusa-mk4s-mmu3', naam: 'Prusa MK4S + MMU3', merk: 'Prusa', bed: [250, 210], hoog: 220, wissel: { naam: 'MMU3', sloten: 5, units: 1, aan: true }, orca: { vendor: 'Prusa', machine: 'Prusa MK4S MMU3 0.4 nozzle', standaard: '0.20mm SPEED @MK4 MMU3 0.4', fijnHoogte: 0.15 } },
  { id: 'prusa-mk4-mmu3', naam: 'Prusa MK4 + MMU3', merk: 'Prusa', bed: [250, 210], hoog: 220, wissel: { naam: 'MMU3', sloten: 5, units: 1, aan: true }, orca: { vendor: 'Prusa', machine: 'Prusa MK4 MMU3 0.4 nozzle', standaard: '0.20mm SPEED @MK4 MMU3 0.4', fijnHoogte: 0.15, filament: 'Generic PLA @Prusa MK4 MMU3' } },
  { id: 'prusa-mini', naam: 'Prusa MINI', merk: 'Prusa', bed: [180, 180], hoog: 180, orca: { vendor: 'Prusa', machine: 'Prusa MINI 0.4 nozzle', standaard: '0.20mm Standard @MINI', fijnHoogte: 0.15, filament: 'Generic PLA @Prusa' } },
  { id: 'creality-ender-3-v3', naam: 'Creality Ender-3 V3', merk: 'Creality', bed: [220, 220], hoog: 250, orca: { vendor: 'Creality', machine: 'Creality Ender-3 V3 0.4 nozzle', fijnHoogte: 0.12 } },
  { id: 'creality-k1', naam: 'Creality K1', merk: 'Creality', bed: [220, 220], hoog: 250, orca: { vendor: 'Creality', machine: 'Creality K1 (0.4 nozzle)', fijnHoogte: 0.12 } },
  { id: 'creality-k1-cfs', naam: 'Creality K1 + CFS', merk: 'Creality', bed: [220, 220], hoog: 250, wissel: { naam: 'CFS', sloten: 4, units: 4, aan: true }, orca: { vendor: 'Creality', machine: 'Creality K1_CFS-C 0.4 nozzle', fijnHoogte: 0.12, filament: 'CR-PLA @K1_CFS-C-all' } },
  { id: 'creality-k2', naam: 'Creality K2 (CFS)', merk: 'Creality', bed: [260, 260], hoog: 260, wissel: { naam: 'CFS', sloten: 4, units: 4, aan: true }, orca: { vendor: 'Creality', machine: 'Creality K2 0.4 nozzle', fijnHoogte: 0.12 } },
  { id: 'flashforge-ad5m', naam: 'Flashforge Adventurer 5M', merk: 'Flashforge', bed: [220, 220], hoog: 220, orca: { vendor: 'Flashforge', machine: 'Flashforge Adventurer 5M 0.4 Nozzle', fijnHoogte: 0.12, filament: 'Generic PLA @Flashforge' } },
  { id: 'ultimaker-s5', naam: 'UltiMaker S5', merk: 'UltiMaker', bed: [330, 240], hoog: 300, orca: { vendor: 'UltiMaker', machine: 'UltiMaker S5 0.4 nozzle - Single Extruder', standaard: '0.18mm Standard @UltiMaker S5', fijnHoogte: 0.1, filament: 'Generic PLA @System' } },
];

export const printerVan = (id) => PRINTERS.find((p) => p.id === id) || null;
