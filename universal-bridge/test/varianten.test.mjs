// Elke site van de app (oefenen.app en zijn vier talen) moet overal toegelaten zijn: bij Leerbrug (berichten), in
// vercel.json (het iframe) voor elke editor, en in de merkbalk. Mist er een, dan werkt een editor op één site niet.
// Draai: node universal-bridge/test/varianten.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { taalVanSite } from '../../slicer-editor/src/talen.js';

const SITES = { 'oefenen.app': 'nl', 'learnbits.app': 'en', 'xn--ben-goa.app': 'de', 'ueben.app': 'de', 'entrainer.app': 'fr', 'repasar.app': 'es' };
const lees = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const window = {};
vm.runInNewContext(lees('universal-bridge/leerbrug.js'), { window, URL, console });
const merkbalk = lees('universal-bridge/merkbalk.js');
const conf = JSON.parse(lees('vercel.json'));
const editors = ['', 'scratch', 'scratchjr', 'hedy', 'edublocks', 'trinket', 'makecode', 'stroom', 'ontwerp', 'slicer'];

for (const [site, taal] of Object.entries(SITES)) {
  for (const host of [site, 'rekenen.' + site]) {
    assert.equal(window.Leerbrug.toegestaan('https://' + host), true, 'Leerbrug: ' + host);
    assert.equal(window.Leerbrug.toegestaan('http://' + host), false, 'Leerbrug zonder https: ' + host);
    assert.equal(taalVanSite('https://' + host), taal, 'slicer: ' + host);
  }
  assert.ok(merkbalk.includes(`'${site}': {`), 'merkbalk: ' + site);
  for (const e of editors) {
    const pad = e ? `/${e}/index.html` : '/';
    const csp = conf.headers.filter((h) => new RegExp('^' + h.source + '$').test(pad)).flatMap((h) => h.headers).filter((h) => h.key === 'Content-Security-Policy').at(-1)?.value;
    const bronnen = csp?.match(/frame-ancestors ([^;]*)/)?.[1].split(' ') ?? [];
    for (const b of [`https://${site}`, `https://*.${site}`]) assert.ok(bronnen.includes(b), `vercel.json ${pad}: ${b}`);
  }
}
for (const kwaad of ['https://evil.com', 'https://learnbits.app.evil.com', 'https://evil-repasar.app']) {
  assert.equal(window.Leerbrug.toegestaan(kwaad), false, kwaad);
  assert.equal(taalVanSite(kwaad), null, kwaad);
}
console.log('varianten: alles goed');
