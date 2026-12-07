// Lokaal serveren onder /scratchjr/ (zoals straks op programmeren.oefenen.app), met dezelfde soort headers. PORT=8630.
// Logt welke bestanden de editor opvraagt als LOG=1 (om te zien wat er echt nodig is).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(hier, '..', 'public');
const testmap = path.join(hier, '..', 'test');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.gif': 'image/gif', '.jpg': 'image/jpeg' };
const CSP = "default-src 'self'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self' https://*.oefenen.app https://oefenen.app https://*.learnbits.app https://*.xn--ben-goa.app https://*.ueben.app https://*.repasar.app https://*.entrainer.app http://localhost:* http://*.localhost:*";

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  let basis = pub;
  if (p.startsWith('/scratchjr/')) p = p.slice('/scratchjr'.length);
  else if (p.startsWith('/test/')) { basis = testmap; p = p.slice('/test'.length); }
  else if (p === '/scratchjr') { res.writeHead(301, { Location: '/scratchjr/' }); return res.end(); }
  else { res.writeHead(404); return res.end('niet gevonden'); }
  if (p.endsWith('/')) p += 'index.html';
  const bestand = path.join(basis, path.normalize(p));
  if (!bestand.startsWith(basis)) { res.writeHead(403); return res.end(); }
  fs.readFile(bestand, (err, data) => {
    if (process.env.LOG) console.log(err ? '404' : '200', url.pathname);
    if (err) { res.writeHead(404); return res.end('niet gevonden'); }
    if (basis === pub) {
      res.setHeader('Content-Security-Policy', CSP);
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), usb=(), serial=(), bluetooth=(), hid=()');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
    res.setHeader('Content-Type', TYPES[path.extname(bestand)] ?? 'application/octet-stream');
    res.end(data);
  });
}).listen(Number(process.env.PORT) || 8630, () => console.log('ScratchJr op http://localhost:' + (Number(process.env.PORT) || 8630) + '/scratchjr/'));
