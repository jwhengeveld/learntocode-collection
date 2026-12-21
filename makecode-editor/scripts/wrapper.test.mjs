// De wrapper van MakeCode (src/wrapper.js) met een nagemaakte editor, zonder bouw en zonder browser: de volgorde van
// opstarten, laden en bewaren, waar werk van een kind verloren kan gaan. Draai: node scripts/wrapper.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../src/wrapper.js', import.meta.url), 'utf8');
const rust = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const ORIGIN = 'https://programmeren.oefenen.app';

async function start({ compileert = true } = {}) {
  const naarEditor = [];
  let op;
  const element = () => ({ hidden: true, dataset: {}, style: {}, firstElementChild: { style: {} }, setAttribute() {}, addEventListener() {} });
  const delen = {};
  const paneel = Object.assign(element(), { querySelector: (s) => (delen[s] ??= element()) });
  const stuur = (data) => op({ source: frame.contentWindow, origin: ORIGIN, data: structuredClone(data) });
  const frame = {
    contentWindow: {
      postMessage(b) {
        naarEditor.push(structuredClone(b));
        if (b.type !== 'pxteditor') return;
        const goed = b.action !== 'compile' || compileert;
        setTimeout(() => stuur({ type: 'pxteditor', id: b.id, success: goed, error: goed ? undefined : 'kapot' }), 0);
      },
    },
  };
  const window = { addEventListener: (_s, f) => (op = f) };
  const document = { documentElement: {}, getElementById: (id) => (id === 'makecode' ? frame : paneel), querySelector: () => null };
  vm.runInNewContext(code, {
    window, document, location: { search: '', origin: ORIGIN }, URLSearchParams, crypto, setTimeout, clearTimeout, console,
    fetch: () => Promise.resolve({ ok: false }),
  });
  await rust();
  return {
    M: window.MakeCode, paneel, naarEditor, stuur,
    sync: () => stuur({ type: 'pxthost', action: 'workspacesync', id: 's' }),
    klaar: () => stuur({ type: 'pxthost', action: 'editorcontentloaded' }),
    bewaar: (id, ts) => stuur({ type: 'pxthost', action: 'workspacesave', project: { header: { id, name: 'x' }, text: { 'main.ts': ts } } }),
    acties: () => naarEditor.map((b) => b.action).filter(Boolean),
  };
}
const les = (ts) => ({ editor: 'makecode', data: { bestanden: { 'main.blocks': '<xml><block type="x"/></xml>', 'main.ts': ts } } });
const ts = (e) => e.M.project().data.bestanden['main.ts'];

/* Geladen vóór MakeCode zijn project ophaalt: hij krijgt het meteen, zonder import. */
{
  const e = await start();
  await e.M.laad(les('werk'));
  e.sync();
  assert.equal(e.naarEditor.at(-1).projects[0].text['main.ts'], 'werk');
  e.klaar();
  await e.M.gereed;
  assert.equal(e.acties().includes('importproject'), false);
}

/* Geladen tussen ophalen en klaar: alsnog importeren, en de bewaring van het lege beginproject telt niet. */
{
  const e = await start();
  e.sync();
  const leeg = e.naarEditor.at(-1).projects[0].header.id;
  await e.M.laad(les('werk van het kind'), { categorieen: ['basic'] });
  e.bewaar(leeg, 'leeg');
  assert.equal(ts(e), 'werk van het kind');
  e.klaar();
  await e.M.gereed;
  const imp = e.naarEditor.find((b) => b.action === 'importproject');
  assert.equal(imp.project.text['main.ts'], 'werk van het kind');
  assert.deepEqual(imp.filters.namespaces, { basic: 1 });
  e.bewaar(leeg, 'leeg'); // een late bewaring
  assert.equal(ts(e), 'werk van het kind');
  e.bewaar('nieuw', 'verder');
  assert.equal(ts(e), 'verder');
}

/* Een wachtende melding: `meldNu` stuurt hem één keer; `laad` laat hem vallen. */
{
  const e = await start();
  e.sync();
  e.klaar();
  await e.M.gereed;
  const gemeld = [];
  e.M.opGewijzigd((p) => gemeld.push(p.data.bestanden['main.ts']));
  e.bewaar('a', 'een');
  e.M.meldNu();
  e.M.meldNu();
  assert.deepEqual(gemeld, ['een']);
  e.bewaar('a', 'twee');
  await e.M.laad(les('volgende les'));
  await rust(900);
  assert.deepEqual(gemeld, ['een']);
}

/* Compileren mislukt: de volgende klik op Downloaden komt gewoon bij het paneel uit. */
{
  const e = await start({ compileert: false });
  e.sync();
  e.klaar();
  await e.M.gereed;
  await assert.rejects(e.M.compileer(), /kapot/);
  e.stuur({ name: 'x', download: ':00' });
  assert.equal(e.paneel.dataset.stand, 'geen-webusb');
}
console.log('makecode-wrapper: alles goed');
