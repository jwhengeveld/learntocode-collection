// Haalt de goedgekeurde vertalingen van MakeCode micro:bit op (dezelfde bestanden die makecode.microbit.org in de
// browser ophaalt) en zet ze in locales/<taal>/, in de vorm die `pxt staticpkg --locs-src` verwacht. Ze staan in git,
// zodat de bouw ze niet van internet hoeft te halen en de editor in de klas niets bij Microsoft opvraagt.
// Engels is de brontaal van MakeCode en heeft geen locale nodig.
// Alleen draaien om ze bij te werken: node scripts/vertalingen.mjs [map met pxt-microbit] [taal ...]
// Zonder checkout van pxt-microbit neemt het de bestandenlijst van locales/nl/ over.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const doel = (args[0] && !/^[a-z]{2}(-[A-Z]{2})?$/.test(args[0]) ? args.shift() : null) || path.join(hier, 'bron', 'pxt-microbit');
// De talen van de app: nl, en, de, fr, es. 'en' staat erbij voor de volledigheid, maar wordt overgeslagen (brontaal).
const TALEN = (args.length ? args : ['nl', 'en', 'de', 'fr', 'es']).filter((t) => t !== 'en');

let bestanden;
if (fs.existsSync(path.join(doel, 'pxtarget.json'))) {
  const doelcfg = JSON.parse(fs.readFileSync(path.join(doel, 'pxtarget.json'), 'utf8'));
  const id = doelcfg.id; // 'microbit'
  bestanden = ['strings.json', 'webstrings.json', `${id}/target-strings.json`, `${id}/sim-strings.json`];
  for (const dir of doelcfg.bundleddirs) {
    const loc = path.join(doel, dir, '_locales');
    if (fs.existsSync(loc)) for (const f of fs.readdirSync(loc)) if (f.endsWith('.json')) bestanden.push(`${id}/${f}`);
  }
} else {
  const nl = path.join(hier, 'locales', 'nl');
  bestanden = fs.readdirSync(nl, { recursive: true }).filter((f) => f.endsWith('.json')).map((f) => f.split(path.sep).join('/')).sort();
}

for (const taal of TALEN) {
  let n = 0;
  for (const f of bestanden) {
    const url = `https://makecode.com/api/translations?lang=${encodeURIComponent(taal)}&filename=${encodeURIComponent(f)}&approved=true`;
    const r = await fetch(url, { headers: { 'User-Agent': 'makecode-editor-build' } });
    if (!r.ok) { console.log(`  ${f}: ${r.status}`); continue; }
    const json = await r.json();
    const schoon = {};
    for (const k of Object.keys(json).sort()) if (typeof json[k] === 'string' && json[k].trim()) schoon[k] = json[k].trim();
    if (!Object.keys(schoon).length) continue;
    const uit = path.join(hier, 'locales', taal, f);
    fs.mkdirSync(path.dirname(uit), { recursive: true });
    fs.writeFileSync(uit, JSON.stringify(schoon, null, 2) + '\n');
    n++;
  }
  console.log(`${taal}: ${n} van ${bestanden.length} bestanden`);
}
