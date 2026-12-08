// Lokaal serveren met dezelfde headers als vercel.json (zodat de CSP ook lokaal geldt). PORT=8670 standaard.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(hier, '..', 'public');
const conf = JSON.parse(fs.readFileSync(path.join(hier, '..', 'vercel.json'), 'utf8'));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.zip': 'application/zip', '.whl': 'application/zip', '.map': 'application/json',
};
const regels = conf.headers.map((h) => ({ re: new RegExp('^' + h.source.replace('(.*)', '.*') + '$'), headers: h.headers }));
const poort = Number(process.env.PORT) || 8670;

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const bestand = path.join(pub, path.normalize(p));
  if (!bestand.startsWith(pub)) { res.writeHead(403); return res.end(); }
  fs.readFile(bestand, (err, data) => {
    if (err) { res.writeHead(404); return res.end('niet gevonden'); }
    for (const r of regels) if (r.re.test(p)) for (const h of r.headers) res.setHeader(h.key, h.value);
    res.setHeader('Content-Type', TYPES[path.extname(bestand)] ?? 'application/octet-stream');
    res.end(data);
  });
}).listen(poort, () => console.log('Stroomkring-editor op http://localhost:' + poort));
