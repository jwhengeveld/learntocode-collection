// De kern van Leerbrug (leerbrug.js), zonder browser: wie mag praten, de envelop, en dat de app altijd antwoord krijgt.
// Draai: node universal-bridge/test/leerbrug.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../leerbrug.js', import.meta.url), 'utf8');
const APP = 'https://rekenen.oefenen.app';
const rust = () => new Promise((r) => setTimeout(r, 5));

/** Een editor in een iframe: `zeg` stuurt een bericht van de app, `uit` is wat de editor terugstuurde. */
function editor(opties) {
  const uit = [];
  const op = {};
  const doc = {};
  const parent = {
    postMessage(bericht, naar, over) {
      uit.push({ ...structuredClone(bericht), naar, over: over.length }); // zoals de browser: gooit als het niet te kopiëren is
    },
  };
  const window = { parent, addEventListener: (s, f) => (op[s] = f) };
  const document = { visibilityState: 'visible', addEventListener: (s, f) => (doc[s] = f) };
  vm.runInNewContext(code, { window, document, URL, Promise, setTimeout, clearTimeout, console: { error() {} } });
  const L = window.Leerbrug;
  const brug = L.maak(typeof opties === 'function' ? opties(L) : opties);
  const zeg = async (data, origin = APP, source = parent) => {
    op.message({ data, origin, source });
    await rust();
    return uit.at(-1);
  };
  const verberg = () => {
    document.visibilityState = 'hidden';
    doc.visibilitychange();
  };
  return { L, brug, uit, zeg, verberg };
}
const vraag = (soort, extra = {}) => ({ leerbrug: 1, editor: 'proef', soort, id: 'a1', ...extra });
const basis = { editor: 'proef', kan: ['project'], bij: { project: () => ({ project: 1 }) } };

/* Wie mag praten. */
{
  const { L } = editor(basis);
  for (const goed of ['https://oefenen.app', APP, 'https://xn--ben-goa.app', 'http://localhost:3000', 'http://learnbits.app.localhost:3230']) assert.equal(L.toegestaan(goed), true, goed);
  for (const kwaad of ['http://oefenen.app', 'https://evil-oefenen.app', 'https://oefenen.app.evil.com', 'null', '', undefined]) assert.equal(L.toegestaan(kwaad), false, String(kwaad));

  const e = editor(basis);
  await e.zeg(vraag('project'), 'https://evil.com');
  await e.zeg(vraag('project'), APP, {}); // een ander venster
  for (const rommel of [null, 'tekst', 5, {}, { leerbrug: 1 }, { soort: 'project' }]) await e.zeg(rommel);
  assert.equal(e.uit.length, 0);
  const a = await e.zeg(vraag('project'));
  assert.deepEqual([a.soort, a.id, a.project, a.naar, a.leerbrug, a.editor], ['antwoord', 'a1', 1, APP, 1, 'proef']);
  await e.zeg(vraag('project'), 'https://learnbits.app'); // de eerste oorsprong is de enige
  assert.equal(e.uit.length, 1);
}

/* hallo, een andere versie, een andere editor, een onbekend bericht (ook een naam uit Object.prototype). */
{
  const e = editor({ ...basis, oud: 'proefoud' });
  const h = await e.zeg(vraag('hallo', { leerbrug: 2 }));
  assert.deepEqual([h.versie, h.kan], [1, ['hallo', 'project']]);
  assert.match((await e.zeg(vraag('project', { leerbrug: 2 }))).tekst, /^versie:/);
  assert.equal((await e.zeg(vraag('project', { editor: 'hedy' }))).soort, 'fout');
  assert.equal((await e.zeg(vraag('bestaatniet'))).soort, 'fout');
  assert.equal((await e.zeg({ proefoud: 1, soort: 'toString', id: 'o' })).soort, 'fout');
}

/* De app krijgt altijd antwoord: gegooid, afgewezen, of een antwoord dat niet te versturen is. */
{
  const e = editor({
    editor: 'proef',
    kan: ['gooi', 'wijsaf', 'functie'],
    bij: {
      gooi() { throw new Error('g'); },
      wijsaf: () => Promise.reject(new Error('w')),
      functie: () => ({ f() {} }),
    },
  });
  assert.deepEqual([(await e.zeg(vraag('gooi'))).tekst, (await e.zeg(vraag('wijsaf'))).tekst], ['g', 'w']);
  const f = await e.zeg(vraag('functie', { id: 'f1' }));
  assert.deepEqual([f.soort, f.id], ['fout', 'f1']);
}

/* Het object van de editor blijft zoals het was; overgedragen buffers gaan mee; `soort` van een bestand blijft staan. */
{
  const vast = { ok: true };
  const buf = new ArrayBuffer(4);
  const e = editor({ editor: 'proef', kan: ['vast', 'bestand'], bij: { vast: () => vast, bestand: () => ({ soort: 'stl', data: buf, __overdragen: [buf] }) } });
  await e.zeg(vraag('vast'));
  assert.deepEqual(vast, { ok: true });
  const b = await e.zeg(vraag('bestand'));
  assert.deepEqual([b.soort, b.id, b.over, '__overdragen' in b], ['stl', 'a1', 1, false]);
}

/* Een wachtende `gewijzigd` gaat vóór het antwoord op `project`, en als het tabblad uit beeld gaat. */
{
  let brug;
  let wacht = true;
  const e = editor({ ...basis, meldNu() { if (wacht) { wacht = false; brug.meld('gewijzigd', { project: 'oud' }); } } });
  brug = e.brug;
  await e.zeg(vraag('project'));
  assert.deepEqual(e.uit.map((b) => b.soort), ['gewijzigd', 'antwoord']);
  assert.equal('id' in e.uit[0], false);
  await e.zeg(vraag('project'));
  assert.equal(e.uit.length, 3);
  wacht = true;
  e.verberg();
  assert.equal(e.uit.at(-1).soort, 'gewijzigd');

  const stuk = editor({ ...basis, meldNu() { throw new Error('stuk'); } });
  assert.equal((await stuk.zeg(vraag('project'))).soort, 'antwoord');
}
console.log('leerbrug: alles goed');
