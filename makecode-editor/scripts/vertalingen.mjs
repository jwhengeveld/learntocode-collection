// Haalt de goedgekeurde Nederlandse vertalingen van MakeCode micro:bit op (dezelfde bestanden die makecode.microbit.org
// in de browser ophaalt) en zet ze in locales/nl/, in de vorm die `pxt staticpkg --locs-src` verwacht. Ze staan in
// git, zodat de bouw ze niet van internet hoeft te halen en de editor in de klas niets bij Microsoft opvraagt.
// Alleen draaien om ze bij te werken: node scripts/vertalingen.mjs <map met pxt-microbit>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const doel = process.argv[2] || path.join(hier, 'bron', 'pxt-microbit');
const TALEN = ['nl'];
const doelcfg = JSON.parse(fs.readFileSync(path.join(doel, 'pxtarget.json'), 'utf8'));
const id = doelcfg.id; // 'microbit'

const bestanden = ['strings.json', 'webstrings.json', `${id}/target-strings.json`, `${id}/sim-strings.json`];
for (const dir of doelcfg.bundleddirs) {
  const loc = path.join(doel, dir, '_locales');
  if (fs.existsSync(loc)) for (const f of fs.readdirSync(loc)) if (f.endsWith('.json')) bestanden.push(`${id}/${f}`);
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
