/*
 * ScratchJr in de browser, als editor in de app: de verbinding met de app via postMessage.
 *
 * De motor is ScratchJr Desktop Reborn (BSD-3-Clause, gebouwd door scripts/bouw.sh). Zijn browser-host
 * (`browserClient.js`, sql.js plus IndexedDB) maken we hier zelf aan (brug-voor.js zorgt dat hij dat niet zelf doet),
 * met een paar verschillen:
 *   - alles alleen in het geheugen: geen IndexedDB, geen Web Lock; de app bewaart het project zelf;
 *   - opnemen, camera, delen, importeren en exporteren uit; geen sneltoetsen voor nieuw/openen;
 *   - de taal uit het adres (?taal=nl); de editor opent meteen project 1 (geen lobby).
 *
 * Leerbrug v1 (leerbrug.js, spec in universal-bridge/LEERBRUG.md; {leerbrug: 1, editor: 'scratchjr', soort, id?}):
 *   hallo                       → {versie, editor, kan} (zodra de database er is)
 *   laad {project}              → project = {editor: 'scratchjr', formaat: 'scratchjr', data: {json, media}};
 *                                 antwoord {geladen: true} zodra de editor klaar is (na een herlaadbeurt als er al een project open was)
 *   project                     → {project: {editor, formaat: 'scratchjr', data: {json, media}}}
 *   controleer                  → {paginas: [...]} met de figuren, hun plek en hun blokken
 *   voeruit / stop              → groene vlag / alles stoppen
 *   plaatje {breed?, hoog?, kwaliteit?} → {plaatje}: het podium van de huidige pagina als webp/jpeg-data-URL van
 *                                 hooguit 4000 tekens (standaard 160×120), voor de galerij van de app
 * Gebeurtenissen: gewijzigd {project} (na een wijziging, 800 ms rust, met het project erbij als dat klein genoeg is;
 * hooguit één keer per 2 s, zodat de app het niet zelf hoeft op te vragen). Geen `beperk` en geen `markeer`: ScratchJr
 * kan dat niet.
 * Tijdelijk ook het oude protocol ({scratchjr: 1, ...}: laad {project: {json, media}}, project → {project: {json, media}},
 * start in plaats van voeruit).
 */
(function () {
  'use strict';

  window.scratchJrPage = 'editor'; // (stond in editor.html; inline scripts mogen niet door de CSP)

  var params = new URLSearchParams(location.search);
  /* De editor leest het project-id en de modus uit de adresbalk: altijd project 1, bewerken. */
  if (params.get('pmd5') !== '1' || params.get('mode') !== 'edit') {
    params.set('pmd5', '1');
    params.set('mode', 'edit');
    history.replaceState(null, '', location.pathname + '?' + params.toString());
  }
  var LOS = params.get('los') === '1'; // alleen om lokaal zonder app te testen: begint meteen met een leeg project
  var TAAL = /^[a-z]{2}(-[a-z]{2})?$/i.test(params.get('taal') || '') ? params.get('taal').toLowerCase() : 'nl';
  document.documentElement.lang = TAAL.slice(0, 2);

  /* ---------- Taal: ScratchJr kiest via een cookie of navigator.language ---------- */
  try {
    Object.defineProperty(navigator, 'language', { get: function () { return TAAL; } });
    document.cookie = 'localization=' + TAAL + '; path=' + location.pathname.replace(/[^/]*$/, '') + '; SameSite=None; Secure';
  } catch (e) { /* geen ramp: dan de browsertaal */ }

  var SESSIE = 'scratchjr-laad';
  var overdracht = null; // een project dat vóór een herlaadbeurt werd doorgegeven
  try { overdracht = JSON.parse(sessionStorage.getItem(SESSIE) || 'null'); sessionStorage.removeItem(SESSIE); } catch (e) {}
  var brug = null; // Leerbrug, onderaan

  /* ---------- De host van Reborn, met opslag in het geheugen ---------- */
  var createBrowserClient = window.module && window.module.exports && window.module.exports.createBrowserClient;
  try { delete window.module; } catch (e) { window.module = undefined; }
  if (!createBrowserClient) throw new Error('brug: browserClient.js niet geladen');

  var geheugen = new Map(); // 'winkel/sleutel' → waarde (in plaats van IndexedDB)
  var MEDIA = 'media_store';
  var client = createBrowserClient({
    idbGet: function (w, k) { return Promise.resolve(geheugen.get(w + '/' + k)); },
    idbPut: function (w, k, v) { geheugen.set(w + '/' + k, v); return Promise.resolve(); },
    idbDelete: function (w, k) { geheugen.delete(w + '/' + k); return Promise.resolve(); },
    initSqlJs: function () { return window.initSqlJs({ locateFile: function (f) { return f; } }); },
    registerWindowListeners: false, // geen sneltoetsen voor openen, nieuw project of opslaan
  });
  var host = client.browserHost;
  /* Geen opnemen en geen camera; de taal uit het adres; delen, importeren en exporteren doen niets. */
  host.io_getsettings = function () { return Promise.resolve('browser,false,NO,NO'); };
  host.io_getLang = function () { return Promise.resolve(TAAL); };
  host.recordsound_recordstart = function () { return Promise.resolve('error'); };
  host.scratchjr_cameracheck = function () { return Promise.resolve(false); };
  host.scratchjr_startfeed = function () { return Promise.resolve('error'); };
  ['sendExportedSjr', 'sendExportedPng', 'sendSjrUsingShareDialog', 'openImportSjrDialog', 'triggerExportProject', 'analyticsEvent'].forEach(function (k) {
    host[k] = function () { return Promise.resolve(); };
  });

  var bibliotheek = {}; // namen uit media.json (die serveren we zelf, ze horen niet in een project)
  fetch('media.json').then(function (r) { return r.json(); }).then(function (m) {
    m.sprites.concat(m.backgrounds).forEach(function (a) { bibliotheek[a.md5] = 1; });
    (m.sounds || []).forEach(function (s) { bibliotheek[s] = 1; });
  });

  /* Project 1 staat altijd klaar; de editor krijgt het pas als de app het stuurde (of meteen, bij ?los=1). */
  var dbKlaar = client.initDatabase().then(function () {
    return client.executeIntent({ op: 'insert', table: 'projects', row: { id: 1, name: 'Project', version: 'desktop-v2.17.0', deleted: 'NO', mtime: String(Date.now()), isgift: 0 } });
  });
  var projectGezet;
  var projectKlaar = new Promise(function (r) { projectGezet = r; });
  var editorVroeg = false; // heeft de editor het project al opgehaald?

  function zetProject(p) {
    var m = (p && p.media) || {};
    Object.keys(m).forEach(function (k) {
      if (/^[\w.-]+$/.test(k)) { geheugen.set(MEDIA + '/' + k, m[k]); client.putMediaCache(k, m[k]); }
    });
    var json = p && p.json ? (typeof p.json === 'string' ? p.json : JSON.stringify(p.json)) : null;
    return dbKlaar.then(function () {
      return client.executeIntent({ op: 'update', table: 'projects', id: 1, row: { json: json, name: (p && p.naam) || 'Project', thumbnail: null } });
    }).then(function () { projectGezet(); });
  }
  if (overdracht) zetProject(overdracht.project);
  else if (LOS || window.parent === window) projectGezet();

  /* De editor leest project 1 pas als het project er is. */
  var vraag = host.database_query;
  host.database_query = function (raw) {
    var intent;
    try { intent = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { intent = null; }
    var isProject = intent && intent.table === 'projects' && Array.isArray(intent.where) && intent.where.some(function (w) { return w && w.col === 'id'; });
    if (!isProject) return vraag(raw);
    return projectKlaar.then(function () { editorVroeg = true; return vraag(raw); });
  };
  /* Een eigen tekening of plaatje in het project: de inhoud. */
  function mediaVan(naam) {
    var v = geheugen.get(MEDIA + '/' + naam);
    if (v == null) v = client.getMediaCache(naam);
    return v == null ? null : v;
  }

  window.tablet = host;
  window.scratchjr = host;

  /* ---------- Het project lezen ---------- */
  function sj() { return window.ScratchJr; }
  function geladen() {
    var b = document.getElementById('backdrop');
    return !!(editorVroeg && sj() && sj().stage && sj().stage.currentPage && b && b.style.display === 'none');
  }
  function wachtTotGeladen() {
    return new Promise(function (r) {
      (function kijk() { if (geladen()) r(); else setTimeout(kijk, 50); })();
    });
  }

  function leesProject() {
    var stage = sj().stage;
    var json = { pages: stage.getPagesID(), currentPage: stage.currentPage.id };
    stage.pages.forEach(function (p) { json[p.id] = p.encodePage(); });
    var nodig = {};
    json.pages.forEach(function (pid) {
      var p = json[pid];
      if (p.md5) nodig[p.md5] = 1;
      p.sprites.forEach(function (s) {
        var sp = p[s];
        if (sp.md5) nodig[sp.md5] = 1;
        (sp.sounds || []).forEach(function (n) { nodig[n] = 1; });
      });
    });
    var m = {};
    Object.keys(nodig).forEach(function (n) { var v = bibliotheek[n] ? null : mediaVan(n); if (v) m[n] = v; });
    return { json: json, media: m };
  }

  function blokken(strip) {
    return strip.map(function (b) {
      var o = { op: b[0] };
      if (b[1] !== 'null' && b[1] != null) o.arg = b[1];
      if (b[4]) o.binnen = blokken(b[4]);
      return o;
    });
  }
  function controleer() {
    var json = leesProject().json;
    return json.pages.map(function (pid, i) {
      var p = json[pid];
      return {
        pagina: i + 1,
        id: pid,
        achtergrond: p.md5 || null,
        sprites: p.sprites.map(function (s) {
          var sp = p[s];
          return {
            id: s,
            naam: sp.name,
            soort: sp.type, // 'sprite' of 'text'
            kostuum: sp.md5 || null,
            x: sp.xcoor, y: sp.ycoor, thuis: { x: sp.homex, y: sp.homey }, zichtbaar: sp.shown,
            scripts: (sp.scripts || []).map(blokken),
          };
        }),
      };
    });
  }

  /* ---------- 'plaatje': het podium van de huidige pagina als klein beeld ---------- */
  /*
   * ScratchJr tekent het podium zelf op een canvas (Page.renderStageToCanvas: achtergrond en zichtbare figuren, zonder
   * knoppen of raster). Wij verkleinen dat en pakken het in tot het in `max` tekens past: eerst de kwaliteit omlaag,
   * dan kleiner. Webp waar de browser dat kan, anders jpeg.
   */
  var PLAATJE_MAX = 4000;
  function plaatje(opt) {
    opt = opt || {};
    var breed = Math.max(32, Math.min(480, Math.round(Number(opt.breed) || 160)));
    var hoog = Math.max(24, Math.min(360, Math.round(Number(opt.hoog) || 120)));
    var kwaliteit = Math.max(0.1, Math.min(0.95, Number(opt.kwaliteit) || 0.72));
    var bron = sj().stage.currentPage.renderStageToCanvas(1); // 480 × 360
    var c = document.createElement('canvas');
    var w = breed, h = hoog, uit = null;
    for (var ronde = 0; ronde < 8 && !uit; ronde++) {
      c.width = w; c.height = h;
      var ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      /* zelfde verhouding als het podium (4:3): bijsnijden in het midden als er een andere maat gevraagd is */
      var s = Math.max(w / bron.width, h / bron.height), dw = bron.width * s, dh = bron.height * s;
      ctx.drawImage(bron, (w - dw) / 2, (h - dh) / 2, dw, dh);
      var mime = c.toDataURL('image/webp', 0.5).indexOf('data:image/webp') === 0 ? 'image/webp' : 'image/jpeg';
      for (var q = kwaliteit; q >= 0.2 && !uit; q -= 0.1) {
        var d = c.toDataURL(mime, q);
        if (d.length <= PLAATJE_MAX) uit = d;
      }
      w = Math.max(24, Math.round(w * 0.8)); h = Math.max(18, Math.round(h * 0.8));
    }
    return uit;
  }

  /* ---------- 'gewijzigd': ScratchJr zet ScratchJr.changed = true bij elke wijziging ---------- */
  /* Het project gaat mee als het klein is (eigen tekeningen en geluiden tellen mee); anders vraagt de app het op. */
  var MEE_MAX = 1500000; // tekens
  var laatsteMelding = 0;
  var meldKlok = null;
  function meldGewijzigd() {
    if (!brug || !geladen()) return;
    clearTimeout(meldKlok);
    meldKlok = null;
    laatsteMelding = Date.now();
    var extra = {};
    try {
      var p = leesProject();
      var maat = JSON.stringify(p.json).length;
      Object.keys(p.media).forEach(function (k) { maat += String(p.media[k]).length; });
      if (maat <= MEE_MAX) extra.project = envelop(p);
    } catch (e) { /* dan zonder project */ }
    brug.meld('gewijzigd', extra);
  }
  function koppelWijzigingen() {
    var S = sj();
    var d = Object.getOwnPropertyDescriptor(S, 'changed');
    if (!d || !d.set || S.__brug) return;
    S.__brug = 1;
    Object.defineProperty(S, 'changed', {
      configurable: true,
      get: d.get,
      set: function (v) {
        d.set.call(S, v);
        if (v && geladen()) {
          clearTimeout(meldKlok);
          /* 800 ms rust, en hooguit één melding per 2 s */
          meldKlok = setTimeout(function wacht() {
            var nog = laatsteMelding + 2000 - Date.now();
            if (nog > 0) meldKlok = setTimeout(wacht, nog); else meldGewijzigd();
          }, 800);
        }
      },
    });
  }
  (function wachtOpEditor() { if (sj()) koppelWijzigingen(); else setTimeout(wachtOpEditor, 50); })();

  /* ---------- Berichten van de app (Leerbrug, en tijdelijk het oude protocol) ---------- */
  function envelop(p) {
    return { editor: 'scratchjr', formaat: 'scratchjr', data: { json: p.json, media: p.media } };
  }
  brug = window.Leerbrug.maak({
    editor: 'scratchjr',
    oud: 'scratchjr',
    kan: ['laad', 'project', 'controleer', 'voeruit', 'stop', 'plaatje'],
    meldNu: function () { if (meldKlok) meldGewijzigd(); },
    ouder: overdracht ? overdracht.ouder : null,
    protocol: overdracht && overdracht.protocol === 'leerbrug' ? 'leerbrug' : overdracht ? 'oud' : undefined,
    hallo: function (oud) {
      return dbKlaar.then(function () { return oud ? { soort: 'antwoord', klaar: true } : {}; });
    },
    bij: {
      laad: function (m, c) {
        var p = m.project || null;
        if (!c.oud && p) {
          if (typeof p !== 'object' || (p.editor && p.editor !== 'scratchjr')) throw new Error('project hoort niet bij scratchjr');
          p = p.data ? { json: p.data.json, media: p.data.media } : {};
        }
        if (!editorVroeg) return zetProject(p).then(wachtTotGeladen).then(function () { return { geladen: true }; });
        /* De editor kan maar één keer een project openen: herladen en het project meegeven. */
        sessionStorage.setItem(SESSIE, JSON.stringify({ project: p || null, id: c.id, ouder: brug.ouder(), protocol: brug.protocol() }));
        location.reload();
        return window.Leerbrug.LATER;
      },
      project: function (m, c) {
        return wachtTotGeladen().then(function () { var p = leesProject(); return { project: c.oud ? p : envelop(p) }; });
      },
      controleer: function () {
        return wachtTotGeladen().then(function () { return { paginas: controleer() }; });
      },
      voeruit: function () {
        return wachtTotGeladen().then(function () { sj().runStrips({ preventDefault: function () {}, stopPropagation: function () {}, target: document.body }); return {}; });
      },
      start: function () {
        return wachtTotGeladen().then(function () { sj().runStrips({ preventDefault: function () {}, stopPropagation: function () {}, target: document.body }); return {}; });
      },
      stop: function () {
        return wachtTotGeladen().then(function () { sj().stopStrips(); return {}; });
      },
      plaatje: function (m) {
        return wachtTotGeladen().then(function () { return { plaatje: plaatje(m) }; });
      },
    },
  });
  if (overdracht && overdracht.id != null) {
    wachtTotGeladen().then(function () { brug.antwoord(overdracht.id, { geladen: true }); });
  }

  /* Alleen om te testen (puppeteer, console); de app gebruikt dit niet. */
  window.__jrBrug = { plaatje: plaatje, leesProject: function () { return leesProject(); }, controleer: controleer, geladen: geladen, zetProject: zetProject, geheugen: geheugen };
})();
