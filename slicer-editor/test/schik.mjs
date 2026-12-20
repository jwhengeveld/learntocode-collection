// Schikken zonder browser (20-12-2026): "Zet alles erop" mocht niet het grootste in het midden zetten als daardoor
// de rest niet meer paste. Elk geval: hoeveel er op moet, en niets mag botsen of buiten de plaat vallen.
import assert from 'node:assert/strict';
import { schik, controleer } from '../src/plaat.js';

const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const mini = { min: [0, 0], max: [180, 180], hoog: 180 };
const reeks = (n, w, h, p = 's') => Array.from({ length: n }, (_, i) => ({ id: p + i, hull: rect(w, h) }));
const gevallen = [
  ['vier blokjes van 70 mm op de A1 mini', mini, reeks(4, 70, 70), {}, 4],
  ['groot blok met drie middelgrote ernaast', mini, [{ id: 'g', hull: rect(100, 100) }, ...reeks(3, 60, 60, 'm')], {}, 4],
  ['één ontwerp ligt in het midden', mini, [{ id: 'a', hull: rect(50, 30) }], {}, 1],
  ['groot met zes kleine, met rand', mini, [{ id: 'g', hull: rect(110, 90) }, ...reeks(6, 40, 40, 'k')], {}, 7],
  ['klas van 40 op de H2S, met rand', { min: [0, 0], max: [340, 320] }, reeks(40, 45, 45), { rand: true }, 25],
];
for (const [naam, bed, stukken, opt, moet] of gevallen) {
  const t = Date.now();
  const { geplaatst, over } = schik(stukken, bed, opt);
  assert.equal(geplaatst.length + over.length, stukken.length, naam);
  assert.ok(geplaatst.length >= moet, `${naam}: ${geplaatst.length} van de ${moet} op de plaat`);
  const fout = Object.entries(controleer(geplaatst, bed, opt)).filter(([, c]) => !c.ok);
  assert.equal(fout.length, 0, `${naam}: botst of valt buiten: ${fout.map(([id]) => id)}`);
  if (stukken.length === 1) assert.deepEqual([geplaatst[0].x, geplaatst[0].y], [90, 90], naam);
  console.log(`ok  ${naam}: ${geplaatst.length} op de plaat (${Date.now() - t} ms)`);
}
