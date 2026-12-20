// Proef van de MakeCode-editor via Leerbrug, zoals de app hem gebruikt: een gastpagina op een ándere oorsprong
// (localhost:8631) zet de editor (localhost:8610/makecode/, scripts/serve.mjs van de site, met dezelfde headers als
// productie) in een iframe. Elk verzoek naar een andere host dan localhost is een fout: de editor mag niets naar buiten.
// Gebruik: sh ../scripts/makecode.sh (of npm run bouw en public/ naar ../public/makecode/), dan npm test.
// Schermafdrukken: SCHOTEN=<map>.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const hier = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');
const EDITOR = (process.env.MAKECODE_URL || 'http://localhost:8610/makecode').replace(/\/$/, '');
const EDITOR_ORIGIN = new URL(EDITOR).origin;
const SCHOTEN = process.env.SCHOTEN || '';
if (SCHOTEN) fs.mkdirSync(SCHOTEN, { recursive: true });

async function bereikbaar(url) {
  try { return (await fetch(url)).ok; } catch { return false; }
}
let server = null;
if (!(await bereikbaar(EDITOR + '/index.html'))) {
  server = spawn(process.execPath, [path.join(hier, '..', '..', 'scripts', 'serve.mjs')], { stdio: 'ignore', env: { ...process.env, PORT: new URL(EDITOR).port || '8610' } });
  for (let i = 0; i < 50 && !(await bereikbaar(EDITOR + '/index.html')); i++) await new Promise((r) => setTimeout(r, 100));
}

const GAST = `<!DOCTYPE html><html><body style="margin:0">
<iframe id="ed" src="${EDITOR}/?lang=nl" allow="usb" style="width:1280px;height:760px;border:0"></iframe>
<script>
  var ed = document.getElementById('ed');
  var n = 0, wacht = {}, gebeurtenissen = [];
  window.addEventListener('message', function (e) {
    if (e.source !== ed.contentWindow || e.origin !== '${EDITOR_ORIGIN}' || !e.data || e.data.leerbrug !== 1) return;
    if (e.data.id && wacht[e.data.id]) { wacht[e.data.id](e.data); delete wacht[e.data.id]; }
    else gebeurtenissen.push(e.data);
  });
  window.brug = function (soort, extra) {
    var id = 'v' + (++n);
    return new Promise(function (ok) {
      wacht[id] = ok;
      ed.contentWindow.postMessage(Object.assign({ leerbrug: 1, editor: 'makecode', soort: soort, id: id }, extra || {}), '${EDITOR_ORIGIN}');
    });
  };
  window.gebeurtenissen = gebeurtenissen;
</script></body></html>`;
const gast = http.createServer((req, res) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(GAST); });
await new Promise((r) => gast.listen(8631, r));

const HARTJE = {
  editor: 'makecode', formaat: 'makecode',
  data: {
    naam: 'Hartje',
    bestanden: {
      'main.blocks': '<xml xmlns="https://developers.google.com/blockly/xml"><block type="device_button_event" x="20" y="20"><field name="NAME">Button.A</field><statement name="HANDLER"><block type="basic_show_icon"><field name="i">IconNames.Heart</field></block></statement></block><block type="device_button_event" x="20" y="160"><field name="NAME">Button.B</field><statement name="HANDLER"><block type="basic_show_icon"><field name="i">IconNames.Happy</field></block></statement></block></xml>',
      'main.ts': 'input.onButtonPressed(Button.A, function () {\n    basic.showIcon(IconNames.Heart)\n})\ninput.onButtonPressed(Button.B, function () {\n    basic.showIcon(IconNames.Happy)\n})\n',
      'pxt.json': JSON.stringify({ name: 'Hartje', dependencies: { core: '*', radio: '*', microphone: '*' }, files: ['main.blocks', 'main.ts'] }),
    },
  },
};

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run', '--autoplay-policy=no-user-gesture-required'] });
let mislukt = 0;
function meld(goed, naam, detail) {
  if (!goed) mislukt++;
  console.log((goed ? 'GOED  ' : 'FOUT  ') + naam + (detail ? '  ' + detail : ''));
}
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 760 });
  const buiten = [];
  const verzoeken = new Map();
  let bytes = 0;
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['http:', 'https:', 'ws:', 'wss:'].includes(u.protocol)) return;
    if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') buiten.push(r.url());
    verzoeken.set(u.pathname, (verzoeken.get(u.pathname) || 0) + 1);
  });
  page.on('response', async (r) => { const l = Number(r.headers()['content-length'] || 0); bytes += l; });
  const fouten = [];
  page.on('pageerror', (e) => fouten.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') fouten.push(m.text()); });
  // ook de verzoeken in de iframes (de editor, de simulator, workers)
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent', (e) => {
    const u = new URL(e.request.url);
    if (['http:', 'https:'].includes(u.protocol) && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') buiten.push(e.request.url);
  });
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength || 0; });

  const t0 = Date.now();
  await page.goto('http://localhost:8631/', { waitUntil: 'load' });
  const brug = (soort, extra) => page.evaluate((s, x) => window.brug(s, x), soort, extra);

  const hallo = await brug('hallo');
  meld(hallo.soort === 'antwoord' && hallo.versie === 1 && hallo.editor === 'makecode', 'hallo', JSON.stringify(hallo.kan));

  let gereed = false;
  for (let i = 0; i < 120 && !gereed; i++) {
    gereed = await page.evaluate(() => window.gebeurtenissen.some((g) => g.soort === 'gereed' && g.ok));
    if (!gereed) await wacht(500);
  }
  meld(gereed, 'gereed', `${((Date.now() - t0) / 1000).toFixed(1)} s, ${(bytes / 1e6).toFixed(1)} MB over de lijn`);

  const laad = await brug('laad', { project: HARTJE });
  meld(laad.soort === 'antwoord', 'laad', laad.tekst || '');
  await wacht(3000);
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, '1-geladen.png') });

  const pr = await brug('project');
  const b = pr.project && pr.project.data && pr.project.data.bestanden;
  meld(!!b && /IconNames\.Happy/.test(b['main.ts'] || '') && /device_button_event/.test(b['main.blocks'] || ''), 'project', b ? Object.keys(b).join(', ') + ` (${JSON.stringify(b).length} tekens)` : '');

  const c = await brug('controleer');
  meld(c.soort === 'antwoord' && c.blokken.join(',') === 'device_button_event,basic_show_icon,device_button_event,basic_show_icon', 'controleer', c.blokken && c.blokken.join(','));

  const v = await brug('voeruit');
  meld(v.soort === 'antwoord', 'voeruit', v.tekst || '');
  await wacht(2500);
  // knop A in de simulator: geen eenvoudige klik in een geneste iframe, dus alleen de schermafdruk
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, '2-simulator.png') });

  const bp = await brug('beperk', { categorieen: ['basic', 'input'] });
  meld(bp.soort === 'antwoord', 'beperk categorieen basic+input', bp.tekst || '');
  await wacht(3000);
  const zichtbaar = await page.evaluate(() => {
    const d = document.getElementById('ed').contentDocument; // andere oorsprong: niet leesbaar
    return d ? null : 'n.v.t.';
  });
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, '3-beperkt.png') });

  const bp2 = await brug('beperk', { blokken: null, categorieen: null });
  meld(bp2.soort === 'antwoord', 'beperk weg');
  await wacht(2000);

  const t1 = Date.now();
  const f = await brug('flash');
  meld(f.soort === 'antwoord' && f.gelukt === false && (f.reden === 'koppelen' || f.reden === 'geen-webusb') && /^:/.test(f.hex || '') && f.hex.length > 100000,
    'flash (geen micro:bit): hex terug', `${f.reden}, ${f.naam}, ${Math.round((f.hex || '').length / 1024)} kB, ${((Date.now() - t1) / 1000).toFixed(1)} s`);
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, '4-flash-koppelen.png') });

  // "Laat zien waar" (sinds 13-12-2026): de categorie gaat open en het blok gloeit; een regel (tekstcode) kan niet.
  const regel = await brug('markeer', { regel: 1 });
  meld(regel.soort === 'antwoord' && regel.gelukt === false, 'markeer een regel: niet gelukt', JSON.stringify(regel));
  const palet = await brug('markeer', { palet: 'basic_show_icon', hier: 'Hier', categorie: 'Basis' });
  meld(palet.soort === 'antwoord' && palet.gelukt === true && palet.categorie === 'Basis', 'markeer basic_show_icon in Basis', JSON.stringify(palet));
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, '5-markeer.png') });

  meld(buiten.length === 0, 'geen verzoek naar buiten', buiten.length ? [...new Set(buiten)].slice(0, 8).join(' ') : `${verzoeken.size} paden, alles van localhost`);
  // Bekend en onschuldig: Chrome weigert `unload` (Permissions-Policy), en pxt kan zonder cloud geen regio bepalen.
  const echteFouten = fouten.filter((t) => !/favicon|serviceworker|service worker|unload is not allowed|Unable to determine region/i.test(t));
  meld(echteFouten.length === 0, 'geen fouten in de console', echteFouten.slice(0, 5).join(' | '));
  if (process.env.PADEN) fs.writeFileSync(process.env.PADEN, [...verzoeken.keys()].sort().join('\n'));
} finally {
  await browser.close();
  gast.close();
  if (server) server.kill();
}
console.log(mislukt ? `${mislukt} fout(en)` : 'alles goed');
process.exit(mislukt ? 1 : 0);
