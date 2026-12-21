/*
 * MakeCode-wrapper: houdt de eigen bouw van MakeCode micro:bit (app/, controllermodus) in een iframe en praat het
 * pxt-controllerprotocol (berichten pxthost/pxteditor). API op window.MakeCode, voor brug.js (Leerbrug v1):
 *
 *   gereed                       Promise<true>: de editor is geladen en heeft een project open
 *   laad(project, beperk?)       project = {editor: 'makecode', formaat: 'makecode', data: {naam?, bestanden}}
 *   project()                    het project zoals het nu is (alleen de tekstbestanden: main.blocks, main.ts, pxt.json, …)
 *   beperk({blokken?, categorieen?})   alleen deze blokken (blok-id's) of categorieën (namespaces) in de gereedschapskist
 *   voeruit() / stop()           de simulator
 *   compileer()                  Promise<{naam, hex}>
 *   zetOpMicrobit({vraag})       compileren en via WebUSB flitsen (Flitser); anders {gelukt: false, reden, hex, naam}
 *   opGewijzigd(fn), opGereed(fn)
 *
 * Dit bestand valt onder de MIT-licentie.
 */
(function () {
  'use strict';

  var frame = document.getElementById('makecode');
  var paneel = document.getElementById('flits');
  var params = new URLSearchParams(location.search);
  // De taal: ?lang= (zoals MakeCode zelf) of ?taal= (zoals de andere editors); de app kiest. Standaard Nederlands.
  var taal = /^[a-z]{2}(-[A-Z]{2})?$/.test(params.get('lang') || '') ? params.get('lang') : /^(nl|en|de|fr|es)$/.test(params.get('taal') || '') ? params.get('taal') : 'nl';

  /* De teksten van de wrapper zelf (het paneel bij het op de micro:bit zetten). MakeCode heeft zijn eigen vertalingen. */
  var TEKSTEN = {
    nl: {
      naam: 'Mijn programma', kies: 'Kies je micro:bit', bewaar: 'Bewaar als bestand', sluit: 'Sluiten', bron: 'Bron en licenties',
      geenUsb: 'Deze browser kan niet zelf met een micro:bit praten. Bewaar het programma en sleep het naar de micro:bit.',
      bezig: 'Het programma gaat naar de micro:bit…', gelukt: 'Het programma staat op de micro:bit.',
      koppelen: 'Sluit de micro:bit aan met een usb-kabel en kies hem.',
      fout: 'Dat lukte niet. Haal de kabel eruit, steek hem er weer in en probeer het opnieuw.',
    },
    en: {
      naam: 'My program', kies: 'Choose your micro:bit', bewaar: 'Save as file', sluit: 'Close', bron: 'Source and licences',
      geenUsb: 'This browser cannot talk to a micro:bit by itself. Save the program and drag it onto the micro:bit.',
      bezig: 'The program is going to the micro:bit…', gelukt: 'The program is on the micro:bit.',
      koppelen: 'Connect the micro:bit with a USB cable and choose it.',
      fout: 'That did not work. Unplug the cable, plug it in again and try again.',
    },
    de: {
      naam: 'Mein Programm', kies: 'Wähle deinen micro:bit', bewaar: 'Als Datei speichern', sluit: 'Schließen', bron: 'Quellcode und Lizenzen',
      geenUsb: 'Dieser Browser kann nicht selbst mit einem micro:bit sprechen. Speichere das Programm und zieh es auf den micro:bit.',
      bezig: 'Das Programm kommt auf den micro:bit…', gelukt: 'Das Programm ist auf dem micro:bit.',
      koppelen: 'Schließ den micro:bit mit einem USB-Kabel an und wähle ihn aus.',
      fout: 'Das hat nicht geklappt. Zieh das Kabel heraus, steck es wieder ein und versuch es noch einmal.',
    },
    fr: {
      naam: 'Mon programme', kies: 'Choisis ta micro:bit', bewaar: 'Enregistrer le fichier', sluit: 'Fermer', bron: 'Code source et licences',
      geenUsb: 'Ce navigateur ne peut pas parler tout seul à une micro:bit. Enregistre le programme et fais-le glisser sur la micro:bit.',
      bezig: 'Le programme part vers la micro:bit…', gelukt: 'Le programme est sur la micro:bit.',
      koppelen: 'Branche la micro:bit avec un câble USB et choisis-la.',
      fout: 'Ça n’a pas marché. Débranche le câble, rebranche-le et réessaie.',
    },
    es: {
      naam: 'Mi programa', kies: 'Elige tu micro:bit', bewaar: 'Guardar como archivo', sluit: 'Cerrar', bron: 'Código fuente y licencias',
      geenUsb: 'Este navegador no puede hablar solo con una micro:bit. Guarda el programa y arrástralo a la micro:bit.',
      bezig: 'El programa va a la micro:bit…', gelukt: 'El programa está en la micro:bit.',
      koppelen: 'Conecta la micro:bit con un cable USB y elígela.',
      fout: 'No ha funcionado. Desconecta el cable, vuelve a conectarlo e inténtalo otra vez.',
    },
  };
  var T = TEKSTEN[taal.slice(0, 2)] || TEKSTEN.en;
  document.documentElement.lang = taal.slice(0, 2);
  paneel.querySelector('.kies').textContent = T.kies;
  paneel.querySelector('.bewaar').textContent = T.bewaar;
  paneel.querySelector('.sluit').textContent = T.sluit;
  paneel.querySelector('.sluit').setAttribute('aria-label', T.sluit);
  var bronLink = document.querySelector('a.bron');
  if (bronLink) bronLink.textContent = T.bron;

  var sjabloon = null; // het lege blokkenproject van de micro:bit (sjabloon.json, uit de bouw)
  var huidig = null; // {header, text}: het project zoals de editor het laatst bewaarde
  var filters = null;
  var geladen = false;
  var gesynct = false; // MakeCode haalde zijn eerste project op (workspacesync), maar staat misschien nog niet klaar
  var moetImporteren = false; // na die eerste keer kwam er een ander project of palet: alsnog zetten zodra hij klaar is
  var gewijzigdFns = [];
  var gereedFns = [];
  var wachtend = {}; // id → {ok, nee}
  var volgnummer = 0;
  var hexWachters = [];
  var gereedOk;
  var gereed = new Promise(function (ok) { gereedOk = ok; });

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  function kopVoor(naam, bestanden) {
    var nu = Date.now();
    return {
      target: 'microbit', targetVersion: '', name: naam || T.naam, meta: {},
      editor: bestanden['main.blocks'] != null ? 'blocksprj' : 'tsprj',
      pubId: '', pubCurrent: false, _rev: null, id: uuid(), recentUse: Math.floor(nu / 1000),
      modificationTime: Math.floor(nu / 1000), cloudUserId: null, cloudCurrent: false, cloudVersion: null,
      cloudLastSyncTime: 0, isDeleted: false, githubCurrent: false, saveId: null,
    };
  }

  /** Alleen de tekstbestanden die het programma maken; geen verborgen bestanden (.simstate.json). */
  function bestandenVan(text) {
    var uit = {};
    Object.keys(text || {}).forEach(function (k) {
      if (k.charAt(0) !== '.' && typeof text[k] === 'string') uit[k] = text[k];
    });
    return uit;
  }

  function leegProject() {
    var s = sjabloon || { config: { dependencies: { core: '*', radio: '*', microphone: '*' }, files: ['main.blocks', 'main.ts', 'README.md'] }, files: { 'main.blocks': '<xml xmlns="http://www.w3.org/1999/xhtml">\n  <block type="pxt-on-start"></block>\n  <block type="device_forever"></block>\n</xml>', 'main.ts': '\n', 'README.md': '' } };
    var cfg = JSON.parse(JSON.stringify(s.config));
    cfg.name = T.naam;
    var b = Object.assign({}, s.files, { 'pxt.json': JSON.stringify(cfg, null, 4) });
    return { header: kopVoor(cfg.name, b), text: b };
  }

  /** Een Leerbrug-project → {header, text} voor de editor. */
  function vanProject(p) {
    if (!p || typeof p !== 'object') throw new Error('project ontbreekt');
    if (p.editor && p.editor !== 'makecode') throw new Error('project hoort niet bij makecode');
    var d = p.data || {};
    var b = bestandenVan(d.bestanden);
    if (b['main.blocks'] == null && b['main.ts'] == null) throw new Error('project zonder main.blocks of main.ts');
    var naam = typeof d.naam === 'string' && d.naam ? d.naam.slice(0, 60) : T.naam;
    var cfg;
    try { cfg = JSON.parse(b['pxt.json'] || 'null'); } catch (e) { cfg = null; }
    if (!cfg || typeof cfg !== 'object') cfg = JSON.parse(JSON.stringify(sjabloon ? sjabloon.config : { dependencies: { core: '*', radio: '*', microphone: '*' } }));
    cfg.name = naam;
    // Alleen de ingebouwde pakketten: een uitbreiding van GitHub laadt hier niet (en mag niet naar buiten).
    var deps = {};
    Object.keys(cfg.dependencies || { core: '*' }).forEach(function (k) {
      if (cfg.dependencies[k] === '*') deps[k] = '*';
    });
    if (!deps.core) deps.core = '*';
    cfg.dependencies = deps;
    cfg.files = Object.keys(b).filter(function (k) { return k !== 'pxt.json'; });
    if (b['main.ts'] == null) { b['main.ts'] = '\n'; cfg.files.push('main.ts'); }
    b['pxt.json'] = JSON.stringify(cfg, null, 4);
    return { header: kopVoor(naam, b), text: b };
  }

  function naarProject(h) {
    var b = bestandenVan(h && h.text);
    return { editor: 'makecode', formaat: 'makecode', data: { naam: (h && h.header && h.header.name) || T.naam, bestanden: b } };
  }

  function stuur(bericht) {
    frame.contentWindow.postMessage(bericht, location.origin);
  }

  /** Een vraag aan de editor (pxteditor), met antwoord. */
  function vraag(action, velden) {
    return new Promise(function (ok, nee) {
      var id = 'w' + ++volgnummer;
      wachtend[id] = { ok: ok, nee: nee };
      stuur(Object.assign({ type: 'pxteditor', action: action, id: id, response: true }, velden || {}));
      setTimeout(function () {
        if (wachtend[id]) { delete wachtend[id]; nee(new Error(action + ': geen antwoord van de editor')); }
      }, 60000);
    });
  }

  var laatsteTekst = null;
  var meldTimer = 0;
  var verlaten = {}; // id's van projecten die de editor niet meer open heeft (een vorige les)
  var open = null; // het id van het project dat de editor het laatst bewaarde
  function meldGewijzigd() {
    clearTimeout(meldTimer);
    meldTimer = setTimeout(meldNu, 800);
  }
  function wisMelding() {
    clearTimeout(meldTimer);
    meldTimer = 0;
  }
  /** Een wachtende melding meteen sturen (ook Leerbrug `meldNu`). */
  function meldNu() {
    if (!meldTimer) return;
    wisMelding();
    var p = naarProject(huidig);
    var t = JSON.stringify(p.data.bestanden);
    if (t === laatsteTekst) return;
    laatsteTekst = t;
    gewijzigdFns.forEach(function (fn) { fn(p); });
  }

  window.addEventListener('message', function (e) {
    if (e.source !== frame.contentWindow || e.origin !== location.origin) return;
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    // Controllermodus "App": Downloaden stuurt de hex naar ons ({name, download}).
    if (typeof m.download === 'string') {
      var hex = { naam: String(m.name || 'microbit'), hex: m.download };
      var w = hexWachters; hexWachters = [];
      if (w.length) w.forEach(function (fn) { fn(hex); });
      else zetOpMicrobitNaKlik(hex); // het kind klikte zelf op Downloaden: er was net een klik, dus mag koppelen
      return;
    }
    if (m.type === 'pxthost') {
      if (m.action === 'workspacesync') {
        huidig = huidig || leegProject();
        laatsteTekst = JSON.stringify(bestandenVan(huidig.text));
        gesynct = true;
        moetImporteren = false;
        open = (huidig.header && huidig.header.id) || open;
        stuur({ type: 'pxthost', id: m.id, success: true, projects: [huidig], editor: { filters: filters || undefined } });
      } else if (m.action === 'workspacesave' && m.project) {
        /*
         * MakeCode houdt één project open, maar geeft het soms een eigen id (na `importproject`, of als hij bij het openen
         * zijn eigen nieuwe project maakte): neem elke bewaring aan, behalve van een project dat we net verlieten (een
         * late bewaring van de vorige les). Anders bleef `project()` het startproject en zag de app nooit een wijziging
         * (13-12-2026).
         */
        var id = m.project.header && m.project.header.id;
        if (moetImporteren) {
          /* Het project van het opstarten; dat van de app komt zo. Deze bewaring zou het werk van het kind vervangen. */
          if (id && id !== (huidig && huidig.header && huidig.header.id)) verlaten[id] = true;
        } else if (!id || !verlaten[id]) {
          open = id || open;
          huidig = { header: m.project.header || (huidig && huidig.header), text: m.project.text };
          meldGewijzigd();
        }
      } else if (m.action === 'editorcontentloaded') {
        if (!geladen) {
          geladen = true;
          // Het eerste project kwam via workspacesync, niet via importeer(): ook dan in Blokken beginnen.
          var t0 = huidig && huidig.text;
          var eerst = Promise.resolve();
          if (moetImporteren) eerst = importeer().catch(function (e) { console.error(e); });
          else if (t0 && !String(t0['main.blocks'] || '').trim()) vraag('switchblocks').catch(function () {});
          eerst.then(function () {
            gereedOk(true);
            gereedFns.forEach(function (fn) { fn(); });
          });
        }
      }
      return;
    }
    if (m.type === 'pxteditor' && m.id && wachtend[m.id]) {
      var w2 = wachtend[m.id];
      delete wachtend[m.id];
      if (m.success === false) w2.nee(new Error(String(m.error || 'mislukt')));
      else w2.ok(m.resp);
    }
  });

  function importeer() {
    // Alleen main.ts (een les die de app als tekst bewaart): MakeCode opent dan JavaScript. Zet hem op Blokken; dan
    // maakt hij de blokken zelf uit de code (en bewaart ze bij de eerste wijziging).
    var t = huidig && huidig.text;
    // Ook een leeg project (vrij bouwen) begint in Blokken: zonder main.blocks kiest MakeCode anders JavaScript.
    var alleenCode = t && !String(t['main.blocks'] || '').trim();
    /* Het project dat nu openstaat, verlaten we: een late bewaring daarvan hoort niet bij het nieuwe project. */
    if (open && open !== (huidig && huidig.header && huidig.header.id)) verlaten[open] = true;
    moetImporteren = false;
    return vraag('importproject', { project: huidig, filters: filters || undefined }).then(function () {
      laatsteTekst = JSON.stringify(bestandenVan(huidig.text));
      if (alleenCode) return vraag('switchblocks').catch(function () {});
    });
  }

  /** MakeCode staat nog niet klaar: hij krijgt het project bij zijn eerste vraag, of (als die al was) zodra hij klaar is. */
  function straks() {
    if (gesynct) moetImporteren = true;
    return Promise.resolve({});
  }

  function laad(project, beperk) {
    huidig = vanProject(project);
    wisMelding(); // een melding die nog wacht, hoort bij het vorige project
    if (beperk !== undefined) filters = filtersVan(beperk);
    if (!geladen) return straks();
    return importeer().then(function () { return {}; });
  }

  function filtersVan(b) {
    if (!b || (!b.blokken && !b.categorieen)) return null;
    var f = { defaultState: 0 }; // 0 verborgen, 1 zichtbaar
    if (Array.isArray(b.blokken)) {
      f.blocks = {};
      b.blokken.forEach(function (id) { if (typeof id === 'string') f.blocks[id] = 1; });
    }
    if (Array.isArray(b.categorieen)) {
      f.namespaces = {};
      b.categorieen.forEach(function (ns) { if (typeof ns === 'string') f.namespaces[ns] = 1; });
    }
    return f;
  }

  function beperk(b) {
    filters = filtersVan(b);
    if (!geladen) return straks();
    huidig = huidig || leegProject();
    return importeer().then(function () { return {}; });
  }

  function compileer() {
    return new Promise(function (ok, nee) {
      var klok = 0;
      var wachter = function (h) { clearTimeout(klok); ok(h); };
      /* Mislukt: ook niet meer wachten, anders pakt deze wachter de hex van de volgende klik op Downloaden af. */
      var mis = function (e) {
        clearTimeout(klok);
        hexWachters = hexWachters.filter(function (w) { return w !== wachter; });
        nee(e);
      };
      hexWachters.push(wachter);
      klok = setTimeout(function () { mis(new Error('compileren duurde te lang')); }, 60000);
      vraag('compile').catch(mis);
    });
  }

  /* ---------- Op de micro:bit zetten: het paneel ---------- */

  var laatsteHex = null;
  function toon(stand, tekst, voortgang) {
    paneel.hidden = !stand;
    paneel.dataset.stand = stand || '';
    paneel.querySelector('.tekst').textContent = tekst || '';
    var balk = paneel.querySelector('.balk');
    balk.hidden = voortgang == null;
    if (voortgang != null) balk.firstElementChild.style.width = Math.round(voortgang * 100) + '%';
    paneel.querySelector('.kies').hidden = stand !== 'koppelen';
    paneel.querySelector('.bewaar').hidden = !(stand === 'koppelen' || stand === 'fout' || stand === 'geen-webusb');
  }

  function flits(hex, vraagOmApparaat) {
    laatsteHex = hex;
    if (!window.Flitser || !window.Flitser.kan) {
      toon('geen-webusb', T.geenUsb);
      return Promise.resolve({ gelukt: false, reden: 'geen-webusb' });
    }
    toon('bezig', T.bezig, 0);
    return window.Flitser.flits(hex.hex, {
      vraag: vraagOmApparaat,
      opVoortgang: function (p) { toon('bezig', T.bezig, p); },
    }).catch(function (e) {
      return { gelukt: false, reden: 'fout', tekst: String((e && e.message) || e) };
    }).then(function (r) {
      if (r.gelukt) {
        toon('gelukt', T.gelukt);
        setTimeout(function () { if (paneel.dataset.stand === 'gelukt') toon(null); }, 4000);
      } else if (r.reden === 'koppelen') {
        toon('koppelen', T.koppelen);
      } else {
        toon('fout', T.fout);
      }
      return r;
    });
  }

  function zetOpMicrobitNaKlik(hex) {
    flits(hex, true);
  }

  /** Vanuit de app (Leerbrug `flash`): er was geen klik in dit venster, dus alleen een micro:bit die al gekozen is. */
  function zetOpMicrobit(o) {
    return compileer().then(function (hex) {
      return flits(hex, !!(o && o.vraag)).then(function (r) {
        var a = { gelukt: !!r.gelukt };
        if (!r.gelukt) { a.reden = r.reden; a.naam = hex.naam; a.hex = hex.hex; if (r.tekst) a.tekst = r.tekst; }
        return a;
      });
    });
  }

  paneel.querySelector('.kies').addEventListener('click', function () {
    if (laatsteHex) flits(laatsteHex, true);
  });
  paneel.querySelector('.bewaar').addEventListener('click', function () {
    if (!laatsteHex) return;
    var url = URL.createObjectURL(new Blob([laatsteHex.hex], { type: 'application/x-microbit-hex' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = (laatsteHex.naam || 'microbit').replace(/[^\w.-]+/g, '-') + '.hex';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  });
  paneel.querySelector('.sluit').addEventListener('click', function () { toon(null); });

  /* ---------- Opstarten ---------- */

  fetch('sjabloon.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (s) {
    sjabloon = s;
    /* Meteen met #editor: MakeCode zet die hash na het laden zelf, en een nieuwe hash is een extra stap in de
       geschiedenis van de pagina erboven; de terugknop van de browser bleef dan op de editor staan (19-12-2026). */
    frame.src = 'app/index.html?controller=2&lang=' + encodeURIComponent(taal) + '#editor';
  });

  window.MakeCode = {
    gereed: gereed,
    laad: laad,
    project: function () { return naarProject(huidig || leegProject()); },
    beperk: beperk,
    voeruit: function () { return vraag('startsimulator'); },
    stop: function () { return vraag('stopsimulator'); },
    compileer: compileer,
    zetOpMicrobit: zetOpMicrobit,
    opGewijzigd: function (fn) { gewijzigdFns.push(fn); },
    meldNu: meldNu,
    opGereed: function (fn) { if (geladen) fn(); else gereedFns.push(fn); },
  };
})();
