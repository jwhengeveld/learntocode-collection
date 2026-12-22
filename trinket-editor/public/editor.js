/*
 * Trinket-editor: tekst-editor (CodeMirror 6, vendor/cm.js) met bestand-tabs, Python (Skulpt + schildpad) en
 * HTML/CSS/JS met voorvertoning in een sandbox-iframe. Geen server, geen opslag, geen verzoeken naar buiten.
 * Skulpt (bijna 1 MB) wordt alleen geladen in de Python-modus. API op window.TrinketEditor (gebruikt door brug.js).
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  // Teksten in de taal van ?taal= (talen.js); de statische HTML krijgt ze via data-t-attributen.
  var TT = window.TrinketTaal;
  var T = TT.T;
  TT.vertaalPagina(document);
  document.title = T('titel');
  // De teksten in de voorbeeldcode volgen de taal; de code zelf (Python, HTML, CSS, JS) niet.
  var VOORBEELDEN = {
    python: { 'main.py': T('vb.pyBegin') + "\n\nimport turtle\nt = turtle.Turtle()\nt.color('blue')\nfor i in range(4):\n    t.forward(100)\n    t.left(90)\n" },
    html: {
      'index.html': '<!DOCTYPE html>\n<html lang="' + TT.taal + '">\n<head>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>' + T('vb.kop') + '</h1>\n  <p>' + T('vb.alinea') + '</p>\n  <script src="script.js"></script>\n</body>\n</html>\n',
      'style.css': 'body {\n  font-family: sans-serif;\n  background: #eef6ff;\n}\nh1 {\n  color: navy;\n}\n',
      'script.js': "document.querySelector('p').textContent += '" + T('vb.metJs') + "';\n",
    },
  };
  var CV = window.CodeVeld;
  var view = CV.maakView($('code'), { opVoerUit: function () { $('voeruit').click(); } });

  /* Skulpt pas laden als het nodig is: de HTML-modus heeft het niet nodig. */
  var skulptBelofte = null;
  function laadScript(src) {
    return new Promise(function (ok, nee) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = function () { nee(new Error(T('fout.pythonLaden'))); };
      document.head.appendChild(s);
    });
  }
  function laadSkulpt() {
    if (!skulptBelofte) {
      skulptBelofte = laadScript('vendor/skulpt/skulpt.min.js').then(function () { return laadScript('vendor/skulpt/skulpt-stdlib.js'); });
      skulptBelofte.catch(function () { skulptBelofte = null; });
    }
    return skulptBelofte;
  }
  /* Het verborgen nakijk-venster (eigen Skulpt) komt er ook pas in de Python-modus. */
  var stilBelofte = null;
  function stilVenster() {
    if (!stilBelofte) {
      stilBelofte = new Promise(function (ok, nee) {
        var f = document.createElement('iframe');
        f.id = 'stil';
        f.title = T('titel.nakijken');
        f.setAttribute('aria-hidden', 'true');
        f.tabIndex = -1;
        f.addEventListener('load', function () {
          var w = f.contentWindow;
          if (w && w.nakijken) ok(w);
          else { stilBelofte = null; f.remove(); nee(new Error(T('fout.nakijkenLaden'))); }
        }, { once: true });
        f.src = 'stil.html?taal=' + TT.taal; // foutuitleg bij nakijken in dezelfde taal
        document.body.appendChild(f);
      });
    }
    return stilBelofte;
  }

  var modus = 'python';
  var sessies = {}; // naam → CodeMirror EditorState (bewaard per tab)
  var actief = null;
  var gewijzigdLuisteraars = [];
  var laden = false;
  var draait = false;
  var stopVlag = false;
  var wachtOpInvoer = null;
  var timerGewijzigd = null;
  var timerAutorun = null;

  function bestanden() {
    var uit = {};
    bewaarActief();
    Object.keys(sessies).forEach(function (n) { uit[n] = CV.tekst(sessies[n]); });
    return uit;
  }

  function bewaarActief() {
    if (actief && sessies[actief]) sessies[actief] = view.state;
  }

  function maakTabs() {
    var tabs = $('tabs');
    tabs.innerHTML = '';
    Object.keys(sessies).forEach(function (naam) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', naam === actief ? 'true' : 'false');
      b.textContent = naam;
      b.addEventListener('click', function () { kiesBestand(naam); });
      tabs.appendChild(b);
    });
  }

  function kiesBestand(naam) {
    if (!sessies[naam]) return;
    bewaarActief();
    actief = naam;
    view.setState(sessies[naam]);
    maakTabs();
  }

  function zet(nieuweModus, nieuweBestanden) {
    if (nieuweModus !== 'python' && nieuweModus !== 'html') throw new Error(T('fout.modus'));
    var namen = Object.keys(nieuweBestanden || {});
    if (!namen.length) nieuweBestanden = VOORBEELDEN[nieuweModus];
    stop();
    /* Een melding die nog wacht, hoort bij het vorige project. */
    clearTimeout(timerGewijzigd);
    timerGewijzigd = null;
    laden = true;
    modus = nieuweModus;
    document.body.className = 'modus-' + modus;
    Object.keys(nieuweBestanden).forEach(function (naam) {
      if (!/^[\w.\- ]{1,60}$/.test(naam)) { laden = false; throw new Error(T('fout.bestandsnaam', { naam: naam })); }
    });
    sessies = {};
    actief = null;
    Object.keys(nieuweBestanden).forEach(function (naam) {
      sessies[naam] = CV.maakState(String(nieuweBestanden[naam]), naam, opWijziging);
    });
    var eerste = modus === 'python'
      ? (sessies['main.py'] ? 'main.py' : Object.keys(sessies).find(function (n) { return /\.py$/.test(n); }))
      : window.HtmlLoper.hoofdpagina(bestanden());
    kiesBestand(eerste || Object.keys(sessies)[0]);
    wisUitvoer();
    laden = false;
    if (modus === 'html') voerUitHtml();
    else { laadSkulpt().catch(function () {}); stilVenster().catch(function () {}); }
  }

  function meldGewijzigd() {
    clearTimeout(timerGewijzigd);
    timerGewijzigd = null;
    var b = bestanden();
    gewijzigdLuisteraars.forEach(function (f) { f(b); });
  }

  function opWijziging() {
    if (laden) return;
    clearTimeout(timerGewijzigd);
    timerGewijzigd = setTimeout(meldGewijzigd, 800);
    if (modus === 'html') {
      clearTimeout(timerAutorun);
      timerAutorun = setTimeout(voerUitHtml, 700); // trinket's "Autorun"
    }
  }

  function wisUitvoer() {
    $('tekst').textContent = '';
    $('melding').textContent = '';
    $('webfouten').textContent = '';
    $('invoer').hidden = true;
    $('tekenveld').hidden = true;
    $('tekenveld').innerHTML = '';
    var oud = $('voorbeeldplek').querySelector('iframe');
    if (oud && oud._weg) oud._weg();
  }

  /* ---------- Python ---------- */

  function hoofdPy(b) {
    return b['main.py'] !== undefined ? 'main.py' : Object.keys(b).find(function (n) { return /\.py$/.test(n); }) || 'main.py';
  }

  function vraag(prompt) {
    return new Promise(function (ok, nee) {
      $('vraagtekst').textContent = prompt;
      $('invoer').hidden = false;
      $('invoerveld').value = '';
      $('invoerveld').focus({ preventScroll: true });
      wachtOpInvoer = { ok: ok, nee: nee, prompt: prompt };
    });
  }
  $('invoer').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!wachtOpInvoer) return;
    var w = wachtOpInvoer;
    wachtOpInvoer = null;
    var a = $('invoerveld').value;
    $('invoer').hidden = true;
    $('tekst').textContent += w.prompt + a + '\n';
    w.ok(a);
  });

  function voerUitPython() {
    if (draait) return Promise.resolve({ ok: false, fout: { regel: null, tekst: T('fout.draaitAl') } });
    wisUitvoer();
    draait = true;
    $('voeruit').disabled = true;
    return laadSkulpt().then(draaiPython, function (e) {
      draait = false;
      $('voeruit').disabled = false;
      $('melding').textContent = e.message;
      return { ok: false, fout: { regel: null, tekst: e.message, soort: 'Laadfout' } };
    });
  }

  function draaiPython() {
    var b = bestanden();
    var hoofd = hoofdPy(b);
    var turtle = window.PythonLoper.gebruiktTurtle(Object.values(b).join('\n'));
    $('tekenveld').hidden = !turtle;
    stopVlag = false;
    $('stop').hidden = false;
    return window.PythonLoper.draai({
      bestanden: b,
      hoofd: hoofd,
      tekenDoel: $('tekenveld'),
      animeer: true,
      maxMs: null,
      gestopt: function () { return stopVlag; },
      schrijf: function (t) { $('tekst').textContent += t; $('console').scrollTop = 1e9; },
      vraag: vraag,
    }).then(function (r) {
      draait = false;
      $('stop').hidden = true;
      $('voeruit').disabled = false;
      $('invoer').hidden = true;
      if (r.fout) {
        if (r.fout.soort === 'KeyboardInterrupt') $('melding').textContent = T('melding.gestopt');
        else metCode($('melding'), r.fout.regel ? T('melding.regel', { regel: r.fout.regel, tekst: r.fout.tekst }) : r.fout.tekst);
        if (r.fout.regel && actief === hoofd) CV.foutRegel(view, r.fout.regel);
      }
      return r;
    });
  }

  /* Woorden uit de code staan in de foutuitleg tussen backticks: toon ze als code, zonder innerHTML. */
  function metCode(el, tekst) {
    el.textContent = '';
    String(tekst).split('`').forEach(function (deel, i) {
      if (i % 2) { var c = document.createElement('code'); c.textContent = deel; el.appendChild(c); }
      else el.appendChild(document.createTextNode(deel));
    });
  }

  function stop() {
    stopVlag = true;
    if (wachtOpInvoer) {
      var w = wachtOpInvoer;
      wachtOpInvoer = null;
      w.ok(''); // laat input() teruggeven zodat het programma bij de volgende stap stopt
    }
  }

  /* ---------- HTML ---------- */

  function samengevoegd(b) {
    var pagina = window.HtmlLoper.hoofdpagina(b, actief);
    return pagina ? window.HtmlLoper.inlineLocalFiles(b[pagina], b) : '';
  }

  function voerUitHtml() {
    $('webfouten').textContent = '';
    var html = samengevoegd(bestanden());
    window.HtmlLoper.toon($('voorbeeldplek'), html, {
      modals: true,
      opFout: function (t) { $('webfouten').textContent += t + '\n'; },
    });
    return Promise.resolve({ ok: true });
  }

  /* ---------- Nakijken (zonder het scherm te veranderen) ---------- */

  function controleer(o) {
    o = o || {};
    var maxMs = Math.max(200, Math.min(20000, Number(o.maxMs) || 3000));
    var b = bestanden();
    if (modus === 'python') {
      return stilVenster().then(function (stil) {
        return stil.nakijken(b, hoofdPy(b), o.antwoorden || [], maxMs);
      });
    }
    var html = samengevoegd(b);
    return new Promise(function (ok) {
      var fouten = [];
      var plek = document.createElement('div');
      document.body.appendChild(plek);
      var klaarTimer;
      var f;
      function af(data) {
        clearTimeout(klaarTimer);
        f._weg();
        plek.remove();
        ok({
          ok: fouten.length === 0,
          html: html,
          tekst: data ? String(data.tekst || '').trim() : '',
          tekstVoor: data ? String(data.tekstVoor || '').trim() : '',
          geklikt: data ? Number(data.geklikt) || 0 : 0,
          dom: data ? String(data.dom || '') : '',
          elementen: window.HtmlLoper.elementen(html),
          consolefouten: fouten,
        });
      }
      f = window.HtmlLoper.toon(plek, html, {
        klasse: 'nakijk',
        wacht: Math.min(maxMs / 2, 300),
        klik: o.klik || [],
        opFout: function (t) { fouten.push(t); },
        opKlaar: af,
      });
      klaarTimer = setTimeout(function () { af(null); }, maxMs);
    });
  }

  $('voeruit').addEventListener('click', function () {
    var p = modus === 'python' ? voerUitPython() : voerUitHtml();
    p.then(function (r) { uitgevoerdLuisteraars.forEach(function (f) { f(r); }); });
  });
  $('stop').addEventListener('click', stop);

  var uitgevoerdLuisteraars = [];

  window.TrinketEditor = {
    laad: zet,
    bestanden: bestanden,
    modus: function () { return modus; },
    controleer: controleer,
    voerUit: function () { return modus === 'python' ? voerUitPython() : voerUitHtml(); },
    stop: stop,
    opGewijzigd: function (f) { gewijzigdLuisteraars.push(f); },
    /** Een wachtende melding meteen sturen (Leerbrug `meldNu`). */
    meldNu: function () { if (timerGewijzigd) meldGewijzigd(); },
    opUitgevoerd: function (f) { uitgevoerdLuisteraars.push(f); },
    skulptGeladen: function () { return !!window.Sk; },
    naarEinde: function () { CV.naarEinde(view); },
    /** Leerbrug `markeer`: regel `regel` van `bestand` (standaard het open bestand) licht op. */
    markeer: function (regel, bestand) {
      if (bestand && sessies[bestand] && bestand !== actief) kiesBestand(bestand);
      return CV.markeerRegel(view, regel == null ? null : Math.floor(regel));
    },
  };

  // Los geopend: ?modus=html laat het HTML-voorbeeld zien.
  var m = new URLSearchParams(location.search).get('modus');
  zet(m === 'html' ? 'html' : 'python', {});
})();
