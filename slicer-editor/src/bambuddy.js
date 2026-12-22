// "Stuur naar de printer via Bambuddy": voor scholen die Bambuddy (github.com/maziggy/bambuddy) zelf draaien, met
// Developer Mode op hun Bambu-printer. Nagekeken in de broncode van Bambuddy (commit 137a410, 13-12-2026):
//   POST {adres}/api/v1/library/files          multipart, veld "file" (ook .gcode.3mf); sleutel met "bibliotheek beheren"
//   POST {adres}/api/v1/queue/                 JSON {library_file_id, printer_id, plate_id, manual_start}; sleutel met "wachtrij"
//   GET  {adres}/api/v1/printers/              de printers; sleutel met "status lezen"
//   Sleutel in de kop X-API-Key. (Het oude POST /library/files/{id}/print geeft 410: weg.)
// Bambuddy zet zelf geen CORS-kop: een pagina van een andere oorsprong krijgt het antwoord alleen als er een
// reverse proxy voor staat die dat wel doet (zie BAMBUDDY.md). Lukt het niet, dan: bestand bewaren en Bambuddy openen.
// Adres en sleutel blijven in localStorage van deze browser; ze gaan nergens anders heen.
import { t, tn } from './talen.js';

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
    const fout = new Error(r.status === 401 || r.status === 403 ? 'sleutel' : `${t('bbAntwoord', { code: r.status })}${d ? ': ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`);
    fout.status = r.status;
    throw fout;
  }
  return r.json();
}

export function bambuddyPaneel(el, { bestand, meld }) {
  const s = lees();
  el.innerHTML = `
    <p class="hulp">${t('bbUitleg')}</p>
    <label>${t('bbAdres')}<input id="bb-adres" type="url" placeholder="http://192.168.1.20:8000" autocomplete="off"></label>
    <label>${t('bbSleutel')}<input id="bb-sleutel" type="password" placeholder="bb_..." autocomplete="off"></label>
    <button class="knop klein" id="bb-printers" type="button">${t('bbOphalen')}</button>
    <label>${t('printer')}<select id="bb-printer"><option value="">${t('bbEerst')}</option></select></label>
    <label class="schakel" style="flex-direction:row"><input type="checkbox" id="bb-meteen"> ${t('bbMeteen')}</label>
    <button class="knop hoofd" id="bb-stuur" type="button">${t('bbStuur')}</button>
    <p class="hulp" id="bb-uit" role="status"></p>
    <p class="hulp"><a id="bb-open" href="#" target="_blank" rel="noopener">${t('bbOpen')}</a> · <a href="https://github.com/maziggy/bambuddy" target="_blank" rel="noopener">${t('bbWat')}</a></p>`;
  const $ = (id) => el.querySelector('#' + id);
  $('bb-adres').value = s.adres || '';
  $('bb-sleutel').value = s.sleutel || '';
  $('bb-meteen').checked = !!s.meteen;
  if (s.printer) $('bb-printer').innerHTML = `<option value="${Number(s.printer)}">${String(s.printerNaam || t('bbPrinterNr', { n: s.printer })).replace(/</g, '&lt;')}</option>`;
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
  const uit = (tekst) => ($('bb-uit').textContent = tekst);
  const fout = (e, adres) => uit(e.message === 'geen-verbinding' ? t('bbVerbinding', { adres }) : e.message === 'sleutel' ? t('bbWeigert') : String(e.message || e));
  const adresOk = (a) => {
    if (!/^https?:\/\/[^/]+/.test(a)) {
      uit(t('bbVulIn'));
      return false;
    }
    return true;
  };

  $('bb-printers').addEventListener('click', async () => {
    const o = opslaan();
    if (!adresOk(o.adres)) return;
    uit(t('bbBezigOphalen'));
    try {
      const lijst = await vraag(o.adres, '/api/v1/printers/', {}, o.sleutel);
      const sel = $('bb-printer');
      sel.textContent = '';
      for (const p of Array.isArray(lijst) ? lijst : []) {
        const opt = document.createElement('option');
        opt.value = String(p.id);
        opt.textContent = `${p.name ?? t('bbPrinterNr', { n: p.id })}${p.model ? ' (' + p.model + ')' : ''}`;
        sel.appendChild(opt);
      }
      opslaan();
      uit(sel.options.length ? tn('bbGevonden', sel.options.length) : t('bbGeenPrinters'));
    } catch (e) {
      fout(e, o.adres);
    }
  });

  $('bb-stuur').addEventListener('click', async () => {
    const o = opslaan();
    if (!adresOk(o.adres)) return;
    if (!o.printer) return uit(t('bbKiesEerst'));
    try {
      uit(t('bbMaken'));
      const b = await bestand();
      const form = new FormData();
      form.append('file', new Blob([b.data], { type: 'application/octet-stream' }), b.naam);
      uit(t('bbUploaden'));
      const up = await vraag(o.adres, '/api/v1/library/files', { method: 'POST', body: form }, o.sleutel);
      const id = up.id ?? up.file_id ?? up.file?.id;
      if (id == null) throw new Error(t('bbGeenNummer'));
      uit(t('bbWachtrij'));
      await vraag(o.adres, '/api/v1/queue/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ library_file_id: id, printer_id: o.printer, plate_id: 1, manual_start: !o.meteen }) }, o.sleutel);
      uit(o.meteen ? t('bbKlaarMeteen') : t('bbKlaarWacht'));
      meld?.(t('bbVerstuurd'));
    } catch (e) {
      fout(e, o.adres);
    }
  });
}
