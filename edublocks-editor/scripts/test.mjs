// Proef van de EduBlocks-editor via de brug, zoals de app hem gebruikt: een gastpagina op een ándere oorsprong
// (localhost:8641) zet de editor (localhost:8640) in een iframe en praat er via postMessage mee.
// Gebruik: npm run bouw, dan npm test. Start zelf scripts/serve.mjs als die nog niet draait.
// Schermafdrukken: SCHOTEN=<map> (standaard geen). EDU_URL: test een andere plek, bv. http://localhost:8610/edublocks.
// Aan het eind draait een tweede serve.mjs met BASIS=/edublocks op 8642: werkt alles ook onder een submap?
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import * as esbuild from 'esbuild';
import puppeteer from 'puppeteer-core';

const hier = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');
const EDITOR = (process.env.EDU_URL || 'http://localhost:8640').replace(/\/$/, '');
const EDITOR_ORIGIN = new URL(EDITOR).origin;
const GAST_ORIGIN = 'http://localhost:8641';
const SCHOTEN = process.env.SCHOTEN || '';

async function bereikbaar(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}
let server = null;
if (!(await bereikbaar(EDITOR + '/index.html'))) {
  server = spawn(process.execPath, [path.join(hier, 'serve.mjs')], { stdio: 'ignore', env: { ...process.env, PORT: '8640' } });
  for (let i = 0; i < 50 && !(await bereikbaar(EDITOR + '/index.html')); i++) await new Promise((r) => setTimeout(r, 100));
}

// De gastpagina: ?ed=<adres van de editor> (standaard EDITOR), ?modus=python|html, ?taal=… (gaat door naar de editor).
const GAST = `<!DOCTYPE html><html><head><link rel="icon" href="data:,"></head><body style="margin:0">
<iframe id="ed" style="width:100vw;height:100vh;border:0;display:block"></iframe>
<script>
  var q = new URLSearchParams(location.search);
  var ED = (q.get('ed') || '${EDITOR}').replace(/\\/$/, '');
  var ED_ORIGIN = new URL(ED).origin;
  var ed = document.getElementById('ed');
  ed.src = ED + '/?modus=' + (q.get('modus') || 'python') + (q.get('taal') ? '&taal=' + encodeURIComponent(q.get('taal')) : '');
  var n = 0, wacht = {}, gebeurtenissen = [];
  window.addEventListener('message', function (e) {
    if (e.origin !== ED_ORIGIN || !e.data || e.data.edublocks !== 1) return;
    if (e.data.id && wacht[e.data.id]) { wacht[e.data.id](e.data); delete wacht[e.data.id]; }
    else gebeurtenissen.push(e.data);
  });
  window.brug = function (soort, extra) {
    var id = 'v' + (++n);
    return new Promise(function (ok) {
      wacht[id] = ok;
      ed.contentWindow.postMessage(Object.assign({ edublocks: 1, soort: soort, id: id }, extra || {}), ED_ORIGIN);
    });
  };
  window.gebeurtenissen = gebeurtenissen;
</script></body></html>`;
const gast = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(GAST);
});
await new Promise((r) => gast.listen(8641, r));

/* ---------- de woordenboeken (src/talen) ---------- */
// Gebundeld met esbuild naar een tijdelijk bestand, zodat de test dezelfde teksten gebruikt als de editor.
const talenJs = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'edublocks-talen-')), 'talen.mjs');
await esbuild.build({ entryPoints: [path.join(hier, '../src/talen/index.ts')], bundle: true, format: 'esm', outfile: talenJs, logLevel: 'warning' });
const { WOORDENBOEKEN, TALEN } = await import(talenJs);
const NL = WOORDENBOEKEN.nl;
// Mag in een andere taal gelijk zijn aan het Nederlands (zelfde woord, of code).
const GELIJK_MAG = new Set(['Code', 'OK', 'Media', 'Label', 'Tekst', 'Text', 'Variables', 'Structure', 'Page', 'Hallo', ' Hallo ', '■ Stop', 'Logica', 'Rand', 'Een tabel', 'Een lijst', 'Tabellen']);

/* ---------- projecten (Blockly-XML zoals EduBlocks ze opslaat) ---------- */
const tekstArg = (s, soort = 'inline_string') =>
  `<value name="parameters"><shadow type="parameters"><mutation color="#F89621" items="1" limit="1" minimum="1" inputType="string"/>` +
  `<value name="input_1"><shadow type="${soort}"><field name="value">${s}</field></shadow></value></shadow></value>`;
const PY_HALLO = `<xml><block type="events_start_here" id="events_start_here" x="25" y="25" deletable="false" movable="false"><next>` +
  `<block type="print">${tekstArg('hallo')}</block></next></block></xml>`;
// print(input("Hoe heet je?"))
const PY_VRAAG = `<xml><block type="events_start_here" id="events_start_here" x="25" y="25" deletable="false" movable="false"><next>` +
  `<block type="print"><value name="parameters"><shadow type="parameters"><mutation color="#F89621" items="1" limit="1" minimum="1" inputType="string"/>` +
  `<value name="input_1"><block type="input">${tekstArg('Hoe heet je?')}</block></value></shadow></value></block></next></block></xml>`;
// print(x) -> NameError op regel 2
const PY_FOUT = `<xml><block type="events_start_here" id="events_start_here" x="25" y="25" deletable="false" movable="false"><next>` +
  `<block type="print">${tekstArg('x', 'inline_text')}</block></next></block></xml>`;
// from turtle import * ; tina = Turtle() ; tina.forward(100) ; tina.left(90) ; tina.forward(60) ; print("klaar")
const stap = (r, n) => `<block type="turtle_direction"><field name="turtle">tina</field><field name="direction">${r}</field>` +
  `<value name="parameters"><shadow type="parameters"><mutation color="#5b59a2" items="1" limit="1" minimum="1" inputType="number"/>` +
  `<value name="input_1"><shadow type="inline_number"><field name="value">${n}</field></shadow></value></shadow></value>`;
const PY_SCHILDPAD = `<xml><variables><variable>tina</variable></variables>` +
  `<block type="events_start_here" id="events_start_here" x="25" y="25" deletable="false" movable="false"><next>` +
  `<block type="import_turtle"><next><block type="turtle_init"><field name="turtle">tina</field><next>` +
  stap('forward', 100) + '<next>' + stap('left', 90) + '<next>' + stap('forward', 60) +
  `<next><block type="print">${tekstArg('klaar')}</block></next></block></next></block></next></block></next></block></next></block></next></block></xml>`;
const kop = (t) => `<block type="heading"><value name="type"><shadow type="heading_size_slider"><field name="slider">1</field></shadow></value>` +
  `<value name="content"><shadow type="textinline"><field name="text">${t}</field></shadow></value>`;
const alinea = (t) => `<block type="paragraph"><value name="content"><shadow type="textinline"><field name="text">${t}</field></shadow></value>`;
const HTML_KOP_ALINEA = `<xml><block type="html" x="25" y="25"><statement name="content">` +
  `<block type="head"><statement name="content"><block type="title"><value name="content"><shadow type="textinline"><field name="text">Mijn pagina</field></shadow></value></block></statement>` +
  `<next><block type="body"><statement name="content">${kop('Welkom op mijn site')}<next>${alinea('Ik leer HTML met blokken.')}</block></next></block></statement></block></next>` +
  `</block></statement></block></xml>`;

// Algemene voorbeelden voor de nieuwe dingen (geen lessen: die staan in de app).
const startblok = (inhoud) => `<xml><block type="events_start_here" id="events_start_here" x="25" y="25" deletable="false" movable="false"><next>${inhoud}</next></block></xml>`;
// Een tekst met " en \ erin (XML-ontsnapt): moet geldige Python geven en precies zo terugkomen.
const PY_AANHALING = startblok(`<block type="print">${tekstArg('Ze zei: &quot;hoi&quot; \\o/')}</block>`);
// parameters zonder color (en zonder limit/inputType): moet laden en draaien.
const PY_ZONDER_KLEUR = startblok(`<block type="print"><value name="parameters"><shadow type="parameters"><mutation items="1"/>` +
  `<value name="input_1"><shadow type="inline_string"><field name="value">zonder kleur</field></shadow></value></shadow></value></block>`);
// En helemaal zonder mutatie.
const PY_ZONDER_MUTATIE = startblok(`<block type="print"><value name="parameters"><shadow type="parameters">` +
  `<value name="input_1"><shadow type="inline_number"><field name="value">7</field></shadow></value></shadow></value></block>`);
const PY_DELEN = startblok(`<block type="print"><value name="parameters"><shadow type="parameters"><mutation color="#F89621" items="1" limit="1" minimum="1" inputType="text"/>` +
  `<value name="input_1"><block type="arithmetic"><field name="operator">/</field><value name="value_1"><shadow type="inline_number"><field name="value">1</field></shadow></value>` +
  `<value name="value_2"><shadow type="inline_number"><field name="value">0</field></shadow></value></block></value></shadow></value></block>`);

/* ---------- proef ---------- */
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
let mislukt = 0;
function meld(goed, naam, detail) {
  if (!goed) mislukt++;
  console.log((goed ? 'GOED  ' : 'FOUT  ') + naam + (detail ? '  ' + detail : ''));
}

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  const fouten = [];
  const extern = [];
  page.on('console', (m) => {
    if (m.type() === 'error') fouten.push(m.text());
  });
  page.on('pageerror', (e) => fouten.push(String(e)));
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('about:')) return;
    const o = new URL(u).origin;
    if (o !== EDITOR_ORIGIN && o !== GAST_ORIGIN) extern.push(u);
  });
  page.on('requestfailed', (r) => fouten.push('mislukt verzoek: ' + r.url()));
  page.on('response', (r) => {
    if (r.status() >= 400) fouten.push(`HTTP ${r.status()} ${r.url()}`);
  });

  const t0 = Date.now();
  await page.goto(GAST_ORIGIN + '/', { waitUntil: 'networkidle0' });
  const brug = (soort, extra) => page.evaluate((s, x) => window.brug(s, x), soort, extra);
  const frame = page.frames().find((f) => f.url().startsWith(EDITOR + '/'));
  await frame.waitForFunction(() => window.EduEditor);
  const hallo = await brug('hallo');
  meld(hallo.soort === 'klaar' && hallo.modus === 'python', 'hallo -> klaar', `${Date.now() - t0} ms na openen`);
  meld(Array.isArray(hallo.categorieen) && hallo.categorieen.length === 11 && hallo.categorieen.some((c) => c.id === 'Statements' && c.naam === 'Opdrachten'),
    'hallo noemt de categorieën', JSON.stringify(hallo.categorieen));

  // Nederlands: startblok, standaardteksten in de werkbalk, tooltips
  const nl = await frame.evaluate(async () => {
    const ws = window.Blockly.getMainWorkspace();
    const start = ws.getAllBlocks(false).find((b) => b.type === 'events_start_here');
    const tb = ws.getToolbox();
    const opdr = tb.getToolboxItems().find((i) => i.getName && i.getName() === 'Opdrachten');
    tb.setSelectedItem(opdr);
    await new Promise((r) => setTimeout(r, 200));
    const fly = ws.getFlyout().getWorkspace();
    const teksten = fly.getAllBlocks(false).filter((b) => b.type === 'inline_string').map((b) => b.getFieldValue('value'));
    const print = fly.getTopBlocks(true).find((b) => b.type === 'print');
    const tip = typeof print.tooltip === 'function' ? print.tooltip() : print.tooltip;
    tb.clearSelection();
    return { start: start.inputList[0].fieldRow.map((f) => f.getText()).join(''), teksten, tip, code: window.EduEditor.project().code };
  });
  meld(nl.start === '# Begin hier' && nl.code.startsWith('# Begin hier'), 'startblok in het Nederlands', JSON.stringify(nl.start));
  meld(nl.teksten.includes('Hallo wereld') && nl.teksten.includes('Hoe heet je?') && !nl.teksten.some((t) => /Hello|What is/.test(t)), 'standaardteksten in het Nederlands', JSON.stringify(nl.teksten));
  meld(nl.tip === 'Laat iets zien bij Uitvoer', 'tooltip in het Nederlands', JSON.stringify(nl.tip));

  // Python
  await brug('laad', { modus: 'python', project: PY_HALLO });
  let r = await brug('controleer');
  meld(r.ok && r.uitvoer.join('|') === 'hallo' && r.blokken.includes('print') && /print\("hallo"\)/.test(r.code), 'Python print -> hallo', JSON.stringify({ code: r.code, uitvoer: r.uitvoer, blokken: r.blokken }));

  await brug('laad', { modus: 'python', project: PY_VRAAG });
  r = await brug('controleer', { antwoorden: ['Sam'] });
  meld(r.ok && r.uitvoer.join('|') === 'Sam' && r.vragen[0] === 'Hoe heet je?', 'Python input met antwoorden', JSON.stringify({ code: r.code, uitvoer: r.uitvoer, vragen: r.vragen }));

  await brug('laad', { modus: 'python', project: PY_FOUT });
  r = await brug('controleer');
  meld(!r.ok && r.fout && /NameError/.test(r.fout.tekst) && r.fout.regel === 2, 'Python fout met regel', JSON.stringify(r.fout));
  meld(r.fout && /^Python kent 'x' niet\./.test(r.fout.tekst) && r.fout.soort === 'NameError', 'Python-fout met Nederlandse uitleg ervoor', JSON.stringify(r.fout));
  await brug('laad', { modus: 'python', project: PY_DELEN });
  r = await brug('controleer');
  meld(!r.ok && r.fout && /^Je deelt door nul/.test(r.fout.tekst) && /ZeroDivisionError/.test(r.fout.tekst), 'delen door nul: Nederlandse uitleg', JSON.stringify(r.fout));

  // Tekst met " en \ geeft geldige Python
  await brug('laad', { modus: 'python', project: PY_AANHALING });
  r = await brug('controleer');
  meld(r.ok && r.uitvoer.join('|') === 'Ze zei: "hoi" \\o/' && r.code.includes('print("Ze zei: \\"hoi\\" \\\\o/")'), 'aanhalingstekens in tekst ontsnapt', JSON.stringify({ code: r.code, uitvoer: r.uitvoer, fout: r.fout }));

  // parameters zonder kleur, en zonder mutatie
  await brug('laad', { modus: 'python', project: PY_ZONDER_KLEUR });
  r = await brug('controleer');
  const kleur = await frame.evaluate(() => window.Blockly.getMainWorkspace().getAllBlocks(false).find((b) => b.type === 'parameters').getColour());
  meld(r.ok && r.uitvoer.join('|') === 'zonder kleur' && /^#[0-9a-f]{6}$/i.test(kleur), 'parameters zonder color laadt (kleur van het blok erboven)', JSON.stringify({ uitvoer: r.uitvoer, kleur, fout: r.fout }));
  await brug('laad', { modus: 'python', project: PY_ZONDER_MUTATIE });
  r = await brug('controleer');
  meld(r.ok && r.uitvoer.join('|') === '7', 'parameters zonder mutatie laadt', JSON.stringify({ uitvoer: r.uitvoer, fout: r.fout, code: r.code }));
  const heen = await brug('project');
  meld(/<mutation[^>]*color="#/.test(heen.project), 'opgeslagen project heeft weer een kleur', heen.project.slice(0, 200));

  // Werkbalk beperken
  let lb = await brug('laad', { modus: 'python', project: PY_HALLO, categorieen: ['Opdrachten', 'loops'] });
  let rijen = await frame.evaluate(() => window.Blockly.getMainWorkspace().getToolbox().getToolboxItems().filter((i) => i.isSelectable()).map((i) => i.getName()));
  meld(rijen.join('|') === 'Opdrachten|Herhalen' && lb.categorieen.map((c) => c.naam).join('|') === 'Opdrachten|Herhalen', 'laad met categorieen beperkt de werkbalk', JSON.stringify({ rijen, lb: lb.categorieen }));
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'python-beperkt-1366.png') });
  lb = await brug('laad', { modus: 'python', project: PY_HALLO });
  rijen = await frame.evaluate(() => window.Blockly.getMainWorkspace().getToolbox().getToolboxItems().filter((i) => i.isSelectable()).length);
  meld(rijen === 11 && lb.categorieen.length === 11, 'laad zonder categorieen: weer alles', String(rijen));
  lb = await brug('laad', { modus: 'python', project: PY_HALLO, categorieen: ['Statements', 'Loops', 'Turtle'] });
  meld(lb.categorieen.map((c) => c.id).join('|') === 'Statements|Loops|Turtle' && lb.categorieen.map((c) => c.naam).join('|') === 'Opdrachten|Herhalen|Schildpad',
    "laad met Engelse id's beperkt de werkbalk", JSON.stringify(lb.categorieen));
  await brug('laad', { modus: 'python', project: PY_HALLO });
  const onbekend = await brug('laad', { project: PY_HALLO, categorieen: 'Opdrachten' });
  meld(onbekend.soort === 'fout', 'categorieen die geen lijst is: fout', JSON.stringify(onbekend));

  // Nieuwe variabele: een eigen venster in plaats van window.prompt
  await frame.evaluate(() => window.Blockly.Variables.createVariableButtonHandler(window.Blockly.getMainWorkspace()));
  await frame.waitForSelector('#venster:not([hidden])', { timeout: 3000 });
  const vraagTekst = await frame.$eval('#venster-tekst', (e) => e.textContent);
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'python-venster-1366.png') });
  await frame.type('#venster-veld', 'punten');
  await frame.click('#venster-ja');
  await new Promise((ok) => setTimeout(ok, 300));
  const vars = await frame.evaluate(() => window.Blockly.getMainWorkspace().getAllVariables().map((v) => v.name));
  meld(vars.includes('punten') && vraagTekst.length > 3, 'nieuwe variabele via het eigen venster', JSON.stringify({ vraagTekst, vars }));

  await brug('laad', { modus: 'python', project: PY_SCHILDPAD });
  r = await brug('controleer');
  meld(r.ok && r.uitvoer.join('|') === 'klaar' && r.blokken.filter((b) => b === 'turtle_direction').length === 3, 'Python schildpad draait (nakijken)', JSON.stringify({ code: r.code, uitvoer: r.uitvoer, fout: r.fout }));
  const zs = await brug('voeruit');
  await new Promise((ok) => setTimeout(ok, 1500));
  const canvassen = await frame.evaluate(() => document.querySelectorAll('#schildpad canvas').length);
  meld(zs.ok && canvassen > 0, 'Python schildpad zichtbaar', `canvassen: ${canvassen}`);
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'python-schildpad-1366.png') });

  await brug('laad', { modus: 'python', project: PY_HALLO });
  const u = await brug('voeruit');
  const zichtbaar = await frame.evaluate(() => document.getElementById('uitvoer').textContent);
  meld(u.ok && zichtbaar.trim() === 'hallo', 'voeruit toont uitvoer', JSON.stringify(zichtbaar));
  if (SCHOTEN) {
    fs.mkdirSync(SCHOTEN, { recursive: true });
    await page.screenshot({ path: path.join(SCHOTEN, 'python-1366.png') });
    await page.setViewport({ width: 1024, height: 768 });
    await new Promise((ok) => setTimeout(ok, 300));
    await page.screenshot({ path: path.join(SCHOTEN, 'python-1024.png') });
    await page.setViewport({ width: 1366, height: 768 });
  }

  // project teruglezen en opnieuw laden geeft dezelfde code
  const p1 = await brug('project');
  await brug('laad', { project: p1.project });
  const p2 = await brug('project');
  meld(p1.modus === 'python' && p1.code === p2.code && /<xml/.test(p1.project), 'project heen en terug', JSON.stringify(p1.code));

  // gewijzigd: een veld echt veranderen in de werkruimte
  await frame.evaluate(() => {
    const b = window.Blockly.getMainWorkspace().getAllBlocks(false).find((x) => x.type === 'inline_string');
    b.setFieldValue('hoi', 'value');
  });
  await new Promise((ok) => setTimeout(ok, 1200));
  const gew = await page.evaluate(() => window.gebeurtenissen.filter((g) => g.soort === 'gewijzigd').pop());
  meld(gew && /print\("hoi"\)/.test(gew.code) && /hoi/.test(gew.project), 'gewijzigd na wijziging', JSON.stringify(gew && gew.code));

  // Klik op Voer uit -> uitgevoerd
  await frame.click('#voeruit');
  await page.waitForFunction(() => window.gebeurtenissen.some((g) => g.soort === 'uitgevoerd'), { timeout: 10000 });
  meld(true, 'uitgevoerd na klik op Voer uit');

  // HTML
  await brug('laad', { modus: 'html', project: HTML_KOP_ALINEA });
  r = await brug('controleer');
  const okHtml = /<h1\s*>Welkom op mijn site<\/h1>/.test(r.html) && /<p\s*>Ik leer HTML met blokken.<\/p>/.test(r.html) && /<title>Mijn pagina<\/title>/.test(r.html);
  meld(okHtml && r.uitvoer.join('|') === 'Welkom op mijn site|Ik leer HTML met blokken.' && r.titel === 'Mijn pagina', 'HTML kop + alinea -> juiste HTML en tekst', JSON.stringify({ html: r.html, uitvoer: r.uitvoer }));
  meld(r.blokken.includes('heading') && r.blokken.includes('paragraph') && r.elementen.some((e) => e.tag === 'h1' && e.tekst === 'Welkom op mijn site'), 'HTML blokken en elementen', JSON.stringify({ blokken: r.blokken, elementen: r.elementen }));
  await new Promise((ok) => setTimeout(ok, 300));
  const vf = page.frames().find((f) => f.parentFrame() === frame);
  const voorbeeld = vf ? await vf.evaluate(() => ({ h1: document.querySelector('h1')?.textContent, p: document.querySelector('p')?.textContent, hoogte: document.querySelector('h1')?.getBoundingClientRect().height })) : null;
  meld(voorbeeld && voorbeeld.h1 === 'Welkom op mijn site' && voorbeeld.p === 'Ik leer HTML met blokken.' && voorbeeld.hoogte > 20, 'HTML voorvertoning toont kop en alinea', JSON.stringify(voorbeeld));
  if (SCHOTEN) {
    await page.screenshot({ path: path.join(SCHOTEN, 'html-1366.png') });
    await page.setViewport({ width: 1024, height: 768 });
    await new Promise((ok) => setTimeout(ok, 300));
    await page.screenshot({ path: path.join(SCHOTEN, 'html-1024.png') });
    // Code-tab
    await frame.click('[data-tab="code"]');
    await page.screenshot({ path: path.join(SCHOTEN, 'html-code-1024.png') });
    await frame.click('[data-tab="voorbeeld"]');
    await page.setViewport({ width: 1366, height: 768 });
  }

  // Een " in een kenmerk breekt de HTML niet
  const HTML_AANHALING = `<xml><block type="paragraph" x="25" y="25"><value name="attributes"><block type="attributes_join"><mutation color="#00CA4D" items="1" limit="100" minimum="1"/>` +
    `<value name="input_1"><block type="id_attribute"><value name="content"><shadow type="inline_string"><field name="value">a&quot;b</field></shadow></value></block></value></block></value>` +
    `<value name="content"><shadow type="textinline"><field name="text">tekst</field></shadow></value></block></xml>`;
  await brug('laad', { modus: 'html', project: HTML_AANHALING });
  r = await brug('controleer');
  meld(r.elementen.some((e) => e.tag === 'p' && e.attr && e.attr.id === 'a"b' && e.tekst === 'tekst'), 'HTML: aanhalingsteken in een kenmerk ontsnapt', JSON.stringify(r.elementen));
  await brug('laad', { modus: 'html', project: HTML_KOP_ALINEA });

  // Script in de voorvertoning loopt niet (sandbox + CSP)
  const scriptProef = await frame.evaluate(() => {
    const f = document.getElementById('voorbeeld');
    return f.getAttribute('sandbox');
  });
  meld(scriptProef === '', 'voorvertoning zit in een sandbox zonder scripts');

  // Aanraken: categorie tikken opent de lade (Chromebook/iPad)
  await page.setViewport({ width: 1024, height: 768, hasTouch: true, isMobile: false });
  // (hasTouch laadt de pagina opnieuw: editor opnieuw zoeken en het HTML-project opnieuw laden)
  await page.waitForFunction(() => document.getElementById('ed'));
  await new Promise((ok) => setTimeout(ok, 500));
  const frame2 = page.frames().find((f) => f.url().startsWith(EDITOR + '/') && !f.isDetached());
  await frame2.waitForFunction(() => window.EduEditor && window.Blockly);
  await brug('laad', { modus: 'html', project: HTML_KOP_ALINEA });
  const rij = await frame2.$('.blocklyTreeRow');
  const box = await rij.boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await new Promise((ok) => setTimeout(ok, 500));
  const lade = await frame2.evaluate(() => window.Blockly.getMainWorkspace().getFlyout().isVisible());
  meld(lade, 'tikken op een categorie opent de lade');
  // en een blok eruit slepen met een vinger
  const voor = await frame2.evaluate(() => window.Blockly.getMainWorkspace().getTopBlocks(false).length);
  const blok = await frame2.evaluate(() => {
    const ws = window.Blockly.getMainWorkspace();
    const fly = ws.getFlyout().getWorkspace().getTopBlocks(true)[0];
    const r = fly.getSvgRoot().getBoundingClientRect();
    return { x: r.left + 15, y: r.top + 12 };
  });
  const fb = await (await frame2.frameElement()).boundingBox();
  const sx = fb.x + blok.x, sy = fb.y + blok.y;
  await page.touchscreen.touchStart(sx, sy);
  for (let i = 1; i <= 10; i++) await page.touchscreen.touchMove(sx + i * 30, sy + i * 15);
  await page.touchscreen.touchEnd();
  await new Promise((ok) => setTimeout(ok, 500));
  const na = await frame2.evaluate(() => window.Blockly.getMainWorkspace().getTopBlocks(false).length);
  meld(na === voor + 1, 'blok slepen met een vinger', `${voor} -> ${na}`);
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'html-aanraken-1024.png') });

  // HTML-modus laadt Skulpt niet
  const pH = await browser.newPage();
  const verzoeken = [];
  pH.on('request', (rq) => verzoeken.push(rq.url()));
  pH.on('pageerror', (e) => fouten.push(String(e)));
  await pH.goto(GAST_ORIGIN + '/?modus=html', { waitUntil: 'networkidle0' });
  const fH = pH.frames().find((f) => f.url().startsWith(EDITOR + '/'));
  await fH.waitForFunction(() => window.EduEditor);
  const hH = await pH.evaluate(() => window.brug('hallo'));
  meld(hH.modus === 'html' && !verzoeken.some((u) => /skulpt/.test(u)), 'HTML-modus laadt Skulpt niet', verzoeken.filter((u) => /skulpt/.test(u)).join(' '));
  await pH.evaluate((x) => window.brug('laad', { modus: 'python', project: x }), PY_HALLO);
  const rH = await pH.evaluate(() => window.brug('controleer'));
  meld(rH.ok && rH.uitvoer.join('|') === 'hallo' && verzoeken.some((u) => /skulpt\.min\.js/.test(u)), 'wissel naar Python laadt Skulpt alsnog', JSON.stringify(rH.fout));
  await pH.close();

  // Dekking: elke taal heeft precies de sleutels van nl.ts, niets leeg, dezelfde {plekken}.
  for (const taal of TALEN) {
    const W = WOORDENBOEKEN[taal];
    const mis = [];
    for (const vak of Object.keys(NL)) {
      for (const k of Object.keys(NL[vak])) {
        const w = W[vak] && W[vak][k];
        if (typeof w !== 'string' || !w.trim()) mis.push(`${vak}.${k}`);
        else if ((NL[vak][k].match(/\{\w+\}/g) || []).join() !== (w.match(/\{\w+\}/g) || []).join()) mis.push(`${vak}.${k} (plekken)`);
      }
      for (const k of Object.keys(W[vak] || {})) if (!(k in NL[vak])) mis.push(`${vak}.${k} (extra)`);
    }
    const overgenomen = taal === 'nl' ? [] : Object.keys(NL).flatMap((v) => Object.keys(NL[v]).filter((k) => W[v][k] === NL[v][k] && !GELIJK_MAG.has(NL[v][k]) && !/^brug/.test(k)).map((k) => `${v}.${k}`));
    const totaal = Object.values(NL).reduce((n, v) => n + Object.keys(v).length, 0);
    meld(mis.length === 0 && overgenomen.length === 0, `dekking ${taal}: 100% (${totaal} zinnen)`, [...mis, ...overgenomen.map((o) => 'gelijk aan nl: ' + o)].slice(0, 8).join(' '));
  }

  // Per taal: knoppen, tabs, werkbalk, tooltips, standaardteksten, startblok, foutuitleg en Blockly-berichten.
  // Nergens mag een Nederlandse tekst staan die in die taal anders hoort.
  const blocklyMsg = (t) => /Blockly\.Msg\["NEW_VARIABLE_TITLE"\] = "([^"]*)"/.exec(fs.readFileSync(path.join(hier, '../public/blockly/msg/' + t + '.js'), 'utf8'))[1];
  const restanten = new Map();
  for (const taal of ['nl', 'en', 'de', 'fr', 'es']) {
    const W = WOORDENBOEKEN[taal];
    const nlWaarden = new Set();
    for (const v of Object.keys(NL)) for (const k of Object.keys(NL[v])) if (W[v][k] !== NL[v][k]) nlWaarden.add(NL[v][k].trim());
    for (const modusT of ['python', 'html']) {
      const pT = await browser.newPage();
      const fT = [];
      pT.on('pageerror', (e) => fT.push(String(e)));
      pT.on('console', (m) => m.type() === 'error' && fT.push(m.text()));
      await pT.goto(`${GAST_ORIGIN}/?modus=${modusT}&taal=${taal}`, { waitUntil: 'networkidle0' });
      const fr = pT.frames().find((f) => f.url().startsWith(EDITOR + '/'));
      await fr.waitForFunction(() => window.EduEditor);
      const h = await pT.evaluate(() => window.brug('hallo'));
      const zicht = await fr.evaluate(async () => {
        const ws = window.Blockly.getMainWorkspace();
        const tb = ws.getToolbox();
        const ui = [document.title, ...[...document.querySelectorAll('[data-t]')].map((e) => e.textContent),
          ...[...document.querySelectorAll('[data-t-title]')].map((e) => e.title), ...[...document.querySelectorAll('[data-t-aria]')].map((e) => e.getAttribute('aria-label'))];
        const rijen = tb.getToolboxItems().filter((i) => i.getName).map((i) => i.getName());
        const tips = [], velden = [], labels = [];
        for (const item of tb.getToolboxItems().filter((i) => i.isSelectable && i.isSelectable())) {
          tb.setSelectedItem(item);
          await new Promise((r) => setTimeout(r, 30));
          const fl = ws.getFlyout();
          for (const b of fl.getWorkspace().getAllBlocks(false)) {
            const tip = typeof b.tooltip === 'function' ? b.tooltip() : b.tooltip;
            if (tip) tips.push(String(tip));
            for (const inp of b.inputList) for (const f of inp.fieldRow) {
              const tx = f.getText && f.getText();
              if (tx && (b.type === 'inline_string' || b.type === 'textinline' || f.labelText_ || !f.EDITABLE)) velden.push(tx);
              if (typeof f.labelText_ === 'string') labels.push(f.labelText_);
            }
          }
          for (const k of fl.buttons_ || []) labels.push(k.getButtonText ? k.getButtonText() : k.text_);
        }
        tb.clearSelection();
        const start = ws.getAllBlocks(false).find((b) => b.type === 'events_start_here');
        return { lang: document.documentElement.lang, ui, rijen, tips: [...new Set(tips)], velden: [...new Set(velden)], labels: [...new Set(labels)],
          start: start ? start.inputList[0].fieldRow.map((f) => f.getText()).join('') : null, msg: window.Blockly.Msg.NEW_VARIABLE_TITLE,
          verborgen: document.documentElement.classList.contains('vertaalt') };
      });
      const alles = [...zicht.ui, ...zicht.rijen, ...zicht.tips, ...zicht.velden, ...zicht.labels, ...h.categorieen.map((c) => c.naam)];
      const nlRest = taal === 'nl' ? [] : alles.filter((x) => x && nlWaarden.has(String(x).trim()));
      const namenGoed = h.categorieen.every((c) => c.naam === W.namen[c.id]) && h.categorieen.length === (modusT === 'python' ? 11 : 9);
      meld(zicht.lang === taal && h.taal === taal && !zicht.verborgen && zicht.ui.includes(W.ui.voeruit) && zicht.ui.includes(W.ui.tabCode) && zicht.msg === blocklyMsg(taal),
        `${taal} ${modusT}: lang, knoppen, tabs en Blockly-berichten`, JSON.stringify({ lang: zicht.lang, ui: zicht.ui, msg: zicht.msg }));
      meld(namenGoed && zicht.rijen.includes(W.namen[h.categorieen[0].id]), `${taal} ${modusT}: categorienamen in die taal`, JSON.stringify(h.categorieen));
      meld(nlRest.length === 0 && zicht.tips.length > 25, `${taal} ${modusT}: geen Nederlandse tekst in knoppen/tabs/werkbalk/tooltips`,
        `${zicht.tips.length} tooltips, ${zicht.labels.length} labels, ${zicht.rijen.length} rijen bekeken ` + [...new Set(nlRest)].slice(0, 8).join(' | '));
      // Tooltips die geen vertaling kregen (Engels uit EduBlocks of Blockly): alleen melden.
      const bekend = new Set([...Object.values(W.tooltips), ...Object.values(W.perBlok)]);
      for (const tip of zicht.tips) if (!bekend.has(tip)) restanten.set(tip, [...(restanten.get(tip) || []), `${taal}/${modusT}`]);
      if (modusT === 'python') {
        meld(zicht.start === W.velden['# Start code here'] && zicht.velden.includes(W.standaard['Hello World']) && zicht.velden.includes(W.standaard['What is your name?']),
          `${taal}: startblok en standaardteksten`, JSON.stringify({ start: zicht.start, velden: zicht.velden.slice(0, 12) }));
        await pT.evaluate((x) => window.brug('laad', { modus: 'python', project: x }), PY_DELEN);
        const rd = await pT.evaluate(() => window.brug('controleer'));
        const code = (await pT.evaluate(() => window.brug('project'))).code;
        meld(rd.fout && rd.fout.tekst.startsWith(W.fout.ZeroDivisionError) && /\(ZeroDivisionError/.test(rd.fout.tekst) && code.startsWith(W.velden['# Start code here']),
          `${taal}: Python-foutuitleg en startcommentaar in die taal`, JSON.stringify({ fout: rd.fout, code }));
        await pT.evaluate((x) => window.brug('laad', { modus: 'python', project: x }), PY_FOUT);
        const rn = await pT.evaluate(() => window.brug('controleer'));
        meld(rn.fout && rn.fout.tekst.startsWith(W.fout.NameError.replace('{naam}', 'x')) && rn.fout.soort === 'NameError', `${taal}: NameError met naam`, JSON.stringify(rn.fout));
        const fb = await pT.evaluate(() => window.brug('laad', { project: '<xml></xml>', categorieen: 'Statements' }));
        meld(fb.soort === 'fout' && fb.tekst === W.ui.brugLijst, `${taal}: foutmelding van de brug in die taal`, JSON.stringify(fb));
      }
      meld(fT.length === 0, `${taal} ${modusT}: geen fouten in de console`, fT.slice(0, 3).join(' || '));
      if (SCHOTEN) await pT.screenshot({ path: path.join(SCHOTEN, `taal-${taal}-${modusT}-1366.png`) });
      await pT.close();
    }
  }
  if (restanten.size) console.log('INFO  tooltips zonder eigen vertaling (uit EduBlocks/Blockly): ' + [...restanten].map(([k, v]) => `${JSON.stringify(k)} [${v.length}x]`).join(', '));
  // Een onbekende taal wordt nl.
  const pX = await browser.newPage();
  await pX.goto(`${GAST_ORIGIN}/?modus=python&taal=xx`, { waitUntil: 'networkidle0' });
  const hX = await pX.evaluate(() => window.brug('hallo'));
  meld(hX.taal === 'nl' && hX.categorieen.some((c) => c.naam === 'Opdrachten'), 'onbekende taal (xx) wordt nl', JSON.stringify({ taal: hX.taal }));
  await pX.close();

  // Bron en licenties: elke link werkt
  const bron = await (await fetch(EDITOR + '/bron.html')).text();
  const links = [...bron.matchAll(/href="(\.\/licenties\/[^"]+)"/g)].map((m) => m[1]);
  const kapot = [];
  for (const l of links) if (!(await fetch(new URL(l, EDITOR + '/bron.html')).then((a) => a.ok))) kapot.push(l);
  meld(links.length >= 12 && kapot.length === 0 && bron.includes('https://github.com/jwhengeveld/learntocode-collection') && /niet verbonden aan EduBlocks of Anaconda/.test(bron),
    'bron.html: bronlink, vermelding en alle licenties', `${links.length} links, kapot: ${kapot.join(' ')}`);

  // Onder een submap (zoals programmeren.oefenen.app/edublocks/): alles relatief
  const sub = spawn(process.execPath, [path.join(hier, 'serve.mjs')], { stdio: 'ignore', env: { ...process.env, PORT: '8642', BASIS: '/edublocks' } });
  try {
    const SUB = 'http://localhost:8642/edublocks';
    for (let i = 0; i < 50 && !(await bereikbaar(SUB + '/index.html')); i++) await new Promise((ok) => setTimeout(ok, 100));
    const p3 = await browser.newPage();
    const mis = [];
    p3.on('response', (a) => a.status() >= 400 && mis.push(`${a.status()} ${a.url()}`));
    p3.on('pageerror', (e) => mis.push(String(e)));
    await p3.goto(`${GAST_ORIGIN}/?ed=${encodeURIComponent(SUB)}&modus=python`, { waitUntil: 'networkidle0' });
    const f3 = p3.frames().find((f) => f.url().startsWith(SUB + '/'));
    await f3.waitForFunction(() => window.EduEditor);
    const h3 = await p3.evaluate(() => window.brug('hallo'));
    await p3.evaluate((x) => window.brug('laad', { modus: 'python', project: x }), PY_SCHILDPAD);
    const r3 = await p3.evaluate(() => window.brug('controleer'));
    await p3.evaluate((x) => window.brug('laad', { modus: 'html', project: x }), HTML_KOP_ALINEA);
    const r4 = await p3.evaluate(() => window.brug('controleer'));
    const plaatjes = await f3.evaluate(() => [...document.querySelectorAll('image')].map((i) => i.getAttribute('xlink:href') || i.getAttribute('href')).filter((h) => h && !h.startsWith('data:')));
    meld(h3.soort === 'klaar' && r3.ok && r3.uitvoer.join('|') === 'klaar' && r4.titel === 'Mijn pagina' && mis.length === 0,
      'onder /edublocks/: laden, Python, schildpad en HTML zonder 404', mis.slice(0, 5).join(' ') + ' ' + plaatjes.slice(0, 3).join(' '));
    if (SCHOTEN) await p3.screenshot({ path: path.join(SCHOTEN, 'submap-html-1366.png') });
    await p3.close();
  } finally {
    sub.kill();
  }

  const csp = (await fetch(EDITOR + '/')).headers.get('content-security-policy') || '';
  meld(/frame-ancestors/.test(csp) && /connect-src 'self'/.test(csp), 'CSP met frame-ancestors en connect-src self');
  meld(extern.length === 0, 'geen verzoeken buiten de eigen oorsprong', extern.slice(0, 5).join(' '));
  meld(fouten.length === 0, 'geen fouten in de console', fouten.slice(0, 5).join(' || '));
} finally {
  await browser.close();
  gast.close();
  if (server) server.kill();
}

console.log(mislukt ? `\n${mislukt} mislukt` : '\nAlles goed');
process.exit(mislukt ? 1 : 0);
