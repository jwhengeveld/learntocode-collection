// Lokaal serveren met dezelfde headers als vercel.json (zodat de CSP ook lokaal geldt). PORT=8610 standaard.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(hier, '..', 'public');
const conf = JSON.parse(fs.readFileSync(path.join(hier, '..', 'vercel.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.gif': 'image/gif', '.cur': 'image/x-icon', '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.zip': 'application/zip', '.whl': 'application/zip', '.map': 'application/json', '.woff2': 'font/woff2', '.hex': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.ttf': 'font/ttf', '.woff': 'font/woff', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
/* De rewrites van vercel.json (`/chunks/:pad*` -> `/scratch/chunks/:pad*`): scratch-gui laadt die vanaf de wortel. */
const omleidingen = (conf.rewrites ?? []).map((r) => ({ re: new RegExp('^' + r.source.replace(':pad*', '(.*)') + '$'), naar: r.destination.replace(':pad*', '$1') }));
const regels = conf.headers.map((h) => ({ re: new RegExp('^' + h.source.replace('(.*)', '.*') + '$'), headers: h.headers }));

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p;
  try { p = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  const headerPad = p;
  for (const o of omleidingen) if (o.re.test(p)) { p = p.replace(o.re, o.naar); break; }
  if (p.endsWith('/')) p += 'index.html';
  const bestand = path.join(pub, path.normalize(p));
  if (!bestand.startsWith(pub + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(bestand, (err, data) => {
    if (err) { res.writeHead(404); return res.end('niet gevonden'); }
    for (const r of regels) if (r.re.test(p) || r.re.test(headerPad)) for (const h of r.headers) res.setHeader(h.key, h.value);
    res.setHeader('Content-Type', TYPES[path.extname(bestand)] ?? 'application/octet-stream');
    res.end(data);
  });
}).listen(Number(process.env.PORT) || 8610, () => console.log('Blokkenlab op http://localhost:' + (Number(process.env.PORT) || 8610)));
