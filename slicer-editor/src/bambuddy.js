// "Stuur naar de printer via Bambuddy": voor scholen die Bambuddy (github.com/maziggy/bambuddy) zelf draaien, met
// Developer Mode op hun Bambu-printer. Nagekeken in de broncode van Bambuddy (commit 137a410, 13-12-2026):
//   POST {adres}/api/v1/library/files          multipart, veld "file" (ook .gcode.3mf); sleutel met "bibliotheek beheren"
//   POST {adres}/api/v1/queue/                 JSON {library_file_id, printer_id, plate_id, manual_start}; sleutel met "wachtrij"
//   GET  {adres}/api/v1/printers/              de printers; sleutel met "status lezen"
//   Sleutel in de kop X-API-Key. (Het oude POST /library/files/{id}/print geeft 410: weg.)
// Bambuddy zet zelf geen CORS-kop: een pagina van een andere oorsprong krijgt het antwoord alleen als er een
// reverse proxy voor staat die dat wel doet (zie BAMBUDDY.md). Lukt het niet, dan: bestand bewaren en Bambuddy openen.
// Adres en sleutel blijven in localStorage van deze browser; ze gaan nergens anders heen.
const OPSLAG = 'slicer.bambuddy.v1';

function lees() {
  try {
    return JSON.parse(localStorage.getItem(OPSLAG) || '{}');
  } catch {
    return {};
  }
}
function bewaar(o) {
  try {
    localStorage.setItem(OPSLAG, JSON.stringify(o));
  } catch {}
}

/** fetch naar het schoolnetwerk: met targetAddressSpace (Chrome 142+: toestemmingsvraag, en dan geen
 *  mixed-content-blokkade voor http://); andere browsers negeren de optie. */
/* Chrome weigert het verzoek als de opgegeven adresruimte niet klopt (getest: 'local' naar 127.0.0.1 faalt).
   Dus: loopback voor deze computer zelf, local voor een http-adres op het netwerk, niets voor https. */
function adresruimte(url) {
  const u = new URL(url);
  if (/^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(u.hostname)) return 'loopback';
  if (u.protocol === 'http:') return 'local';
  return undefined;
}

async function vraag(adres, pad, init = {}, sleutel = '') {
  const url = adres.replace(/\/+$/, '') + pad;
  const ruimte = adresruimte(url);
  const headers = { ...(init.headers || {}) };
  if (sleutel) headers['X-API-Key'] = sleutel;
  let r;
  try {
    r = await fetch(url, { ...init, headers, mode: 'cors', credentials: 'omit', ...(ruimte ? { targetAddressSpace: ruimte } : {}) });
  } catch (e) {
    const fout = new Error('geen-verbinding');
    fout.oorzaak = e;
    throw fout;
  }
  if (!r.ok) {
    let d = '';
    try {
      d = (await r.json()).detail;
    } catch {}
    const fout = new Error(r.status === 401 || r.status === 403 ? 'sleutel' : `Bambuddy antwoordde ${r.status}${d ? ': ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`);
    fout.status = r.status;
    throw fout;
  }
  return r.json();
}

const UITLEG_VERBINDING = (adres) =>
  `Deze browser kon Bambuddy op ${adres} niet bereiken. Mogelijke oorzaken: de computer zit niet op het schoolnetwerk; ` +
  `de browser blokkeert een http-adres vanaf deze https-pagina (Safari en Firefox doen dat altijd, Chrome vraagt eerst toestemming); ` +
  `of Bambuddy staat niet achter een proxy die deze pagina toelaat (CORS, zie de handleiding). ` +
  `Je kunt altijd het bestand bewaren en het in Bambuddy zelf uploaden.`;

export function bambuddyPaneel(el, { bestand, meld }) {
  const s = lees();
  el.innerHTML = `
    <p class="hulp">Voor scholen met een eigen Bambuddy-server en Developer Mode op de printer. Adres en sleutel blijven op deze computer.</p>
    <label>Adres van Bambuddy<input id="bb-adres" type="url" placeholder="http://192.168.1.20:8000" autocomplete="off"></label>
    <label>API-sleutel<input id="bb-sleutel" type="password" placeholder="bb_..." autocomplete="off"></label>
    <button class="knop klein" id="bb-printers" type="button">Printers ophalen</button>
    <label>Printer<select id="bb-printer"><option value="">(eerst ophalen)</option></select></label>
    <label class="schakel" style="flex-direction:row"><input type="checkbox" id="bb-meteen"> Meteen starten als de printer vrij is</label>
    <button class="knop hoofd" id="bb-stuur" type="button">Stuur naar Bambuddy</button>
    <p class="hulp" id="bb-uit" role="status"></p>
    <p class="hulp"><a id="bb-open" href="#" target="_blank" rel="noopener">Bambuddy openen</a> · <a href="https://github.com/maziggy/bambuddy" target="_blank" rel="noopener">Wat is Bambuddy?</a></p>`;
  const $ = (id) => el.querySelector('#' + id);
  $('bb-adres').value = s.adres || '';
  $('bb-sleutel').value = s.sleutel || '';
  $('bb-meteen').checked = !!s.meteen;
  if (s.printer) $('bb-printer').innerHTML = `<option value="${Number(s.printer)}">${String(s.printerNaam || 'printer ' + s.printer).replace(/</g, '&lt;')}</option>`;
  const opslaan = () => {
    const o = { ...lees(), adres: $('bb-adres').value.trim(), sleutel: $('bb-sleutel').value.trim(), meteen: $('bb-meteen').checked };
    const p = $('bb-printer').selectedOptions[0];
    if (p && p.value) Object.assign(o, { printer: Number(p.value), printerNaam: p.textContent });
    bewaar(o);
    $('bb-open').href = /^https?:\/\//.test(o.adres) ? o.adres : '#';
    return o;
  };
  for (const id of ['bb-adres', 'bb-sleutel', 'bb-meteen', 'bb-printer']) $(id).addEventListener('change', opslaan);
  opslaan();
  const uit = (t) => ($('bb-uit').textContent = t);
  const fout = (e, adres) => uit(e.message === 'geen-verbinding' ? UITLEG_VERBINDING(adres) : e.message === 'sleutel' ? 'Bambuddy weigert de sleutel. Maak in Bambuddy (Instellingen › API-sleutels) een sleutel met: Status lezen, Wachtrij beheren en Bibliotheek beheren.' : String(e.message || e));
  const adresOk = (a) => {
    if (!/^https?:\/\/[^/]+/.test(a)) {
      uit('Vul het adres in, bijvoorbeeld http://192.168.1.20:8000');
      return false;
    }
    return true;
  };

  $('bb-printers').addEventListener('click', async () => {
    const o = opslaan();
    if (!adresOk(o.adres)) return;
    uit('Printers ophalen…');
    try {
      const lijst = await vraag(o.adres, '/api/v1/printers/', {}, o.sleutel);
      const sel = $('bb-printer');
      sel.textContent = '';
      for (const p of Array.isArray(lijst) ? lijst : []) {
        const opt = document.createElement('option');
        opt.value = String(p.id);
        opt.textContent = `${p.name ?? 'Printer ' + p.id}${p.model ? ' (' + p.model + ')' : ''}`;
        sel.appendChild(opt);
      }
      opslaan();
      uit(sel.options.length ? `${sel.options.length} printer(s) gevonden.` : 'Bambuddy kent nog geen printers.');
    } catch (e) {
      fout(e, o.adres);
    }
  });

  $('bb-stuur').addEventListener('click', async () => {
    const o = opslaan();
    if (!adresOk(o.adres)) return;
    if (!o.printer) return uit('Kies eerst een printer (Printers ophalen).');
    try {
      uit('Bestand maken…');
      const b = await bestand();
      const form = new FormData();
      form.append('file', new Blob([b.data], { type: 'application/octet-stream' }), b.naam);
      uit('Uploaden naar Bambuddy…');
      const up = await vraag(o.adres, '/api/v1/library/files', { method: 'POST', body: form }, o.sleutel);
      const id = up.id ?? up.file_id ?? up.file?.id;
      if (id == null) throw new Error('Bambuddy gaf geen bestandsnummer terug.');
      uit('In de wachtrij zetten…');
      await vraag(o.adres, '/api/v1/queue/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ library_file_id: id, printer_id: o.printer, plate_id: 1, manual_start: !o.meteen }) }, o.sleutel);
      uit(o.meteen ? 'Verstuurd. Bambuddy start de print zodra de printer vrij is. Kijk of de plaat leeg en schoon is.' : 'Verstuurd. De print staat klaar in de wachtrij van Bambuddy; start hem daar als de plaat leeg en schoon is.');
      meld?.('Verstuurd naar Bambuddy.');
    } catch (e) {
      fout(e, o.adres);
    }
  });
}
