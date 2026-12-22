/*
 * Leerbrug v1: het gedeelde brugprotocol tussen een leeromgeving (de app op oefenen.app) en een programmeer-editor
 * in een iframe. Spec: LEERBRUG.md in deze map. Klein en zonder afhankelijkheden; elke editor-build kopieert dit
 * bestand naast zijn eigen brug.js (die het met `Leerbrug.maak` gebruikt).
 *
 * Dit bestand valt onder de MIT-licentie, zodat elke editor het kan meenemen, welke licentie die zelf ook heeft.
 *
 * Wat de kern regelt, zodat elke editor alleen nog zijn eigen handelingen hoeft te schrijven:
 *   - alleen berichten van het venster erboven, alleen van een toegestane oorsprong; de eerste geldige oorsprong is
 *     daarna de enige (antwoorden gaan alleen daarheen, nooit naar '*');
 *   - de envelop {leerbrug: 1, editor, soort, id?}, antwoorden {soort: 'antwoord', id, ...} en fouten
 *     {soort: 'fout', id, tekst};
 *   - `hallo` → {versie, editor, kan: [...]}; een bericht van een andere versie krijgt een nette fout;
 *   - tijdelijk de oude sleutel van de editor ({hedy: 1, ...}), zodat een oudere app blijft werken.
 */
(function () {
  'use strict';

  var VERSIE = 1;

  /* De app op oefenen.app (en zijn talen), en lokaal tijdens het bouwen. */
  var APP_DOMEINEN = ['oefenen.app', 'learnbits.app', 'xn--ben-goa.app', 'ueben.app', 'repasar.app', 'entrainer.app'];

  function toegestaan(oorsprong) {
    var u;
    try {
      u = new URL(oorsprong);
    } catch (e) {
      return false;
    }
    var h = u.hostname;
    if (h === 'localhost' || h === '127.0.0.1' || /\.localhost$/.test(h)) return true;
    if (u.protocol !== 'https:') return false;
    return APP_DOMEINEN.some(function (d) {
      return h === d || h.slice(-(d.length + 1)) === '.' + d;
    });
  }

  /** Een handeling die zelf (later) antwoordt, bv. na het herladen van de editor. */
  var LATER = { later: true };

  function tekstVan(err) {
    return String((err && err.message) || err || 'fout');
  }

  /*
   * o.editor     naam van de editor ('scratch', 'hedy', 'scratchjr', 'edublocks', 'trinket')
   * o.kan        wat de editor kan, naast hallo: ['laad', 'project', 'beperk', 'markeer', 'voeruit', 'stop', 'controleer', …]
   * o.bij        {soort: function (bericht, ctx) → object | Promise<object> | Leerbrug.LATER}
   *              ctx = {oud: boolean, id, antwoord(extra, overdragen), fout(err)}
   * o.oud        de oude berichtsleutel ('hedy' voor {hedy: 1}); weg = geen oud protocol
   * o.oudeNamen  gebeurtenissen die in het oude protocol anders heetten: {gewijzigd: 'veranderd'}
   * o.ouder      een oorsprong die al bekend is (de editor herlaadde zichzelf), met o.protocol 'leerbrug' | 'oud'
   * o.hallo      function (oud) → extra velden bij het antwoord op hallo (mag een Promise zijn)
   * o.opEerste   function (oorsprong): het eerste geldige bericht kwam binnen (bv. om een gemiste gebeurtenis opnieuw te sturen)
   * o.meldNu     function (): stuur een `gewijzigd` die nog wacht (debounce) meteen. De kern roept dit aan vóór `project`
   *              (de app wisselt daarna vaak van les: een late melding zou bij de verkeerde les komen) en als het
   *              tabblad uit beeld gaat (anders gaan de laatste tellen verloren).
   */
  function maak(o) {
    if (!o || typeof o.editor !== 'string') throw new Error('leerbrug: editor ontbreekt');
    var editor = o.editor;
    var bij = o.bij || {};
    var kan = ['hallo'].concat((o.kan || []).filter(function (k) {
      return k !== 'hallo';
    }));
    var ouder = o.ouder || null;
    var protocol = o.protocol || 'leerbrug';
    var oudeNamen = o.oudeNamen || {};

    function post(bericht, overdragen) {
      if (!ouder || window.parent === window) return;
      if (protocol === 'oud' && o.oud) bericht[o.oud] = 1;
      else {
        bericht.leerbrug = VERSIE;
        bericht.editor = editor;
      }
      window.parent.postMessage(bericht, ouder, overdragen || []);
    }

    function antwoord(id, extra, overdragen) {
      var b = copy(extra); // nooit het object van de editor zelf aanpassen
      if (b.soort == null) b.soort = 'antwoord';
      b.id = id;
      post(b, overdragen);
    }
    function fout(id, err) {
      post({ soort: 'fout', id: id, tekst: tekstVan(err) });
    }
    /* Een wachtende `gewijzigd` meteen sturen; een fout daarin mag het antwoord nooit tegenhouden. */
    function meldNu() {
      if (typeof o.meldNu !== 'function') return;
      try {
        o.meldNu();
      } catch (e) {
        console.error(e);
      }
    }

    /* Een handeling uitvoeren en antwoorden; een fout (gegooid of afgewezen) wordt een foutbericht. */
    function voerUit(soort, b, oud) {
      var id = b.id;
      var ctx = {
        oud: oud,
        id: id,
        antwoord: function (extra, overdragen) {
          antwoord(id, extra, overdragen);
        },
        fout: function (err) {
          fout(id, err);
        },
      };
      var uit;
      try {
        if (soort === 'hallo') {
          uit = Promise.resolve(o.hallo ? o.hallo(oud) : null).then(function (extra) {
            var a = extra && typeof extra === 'object' ? extra : {};
            if (oud) {
              a.soort = a.soort || 'klaar';
              return a;
            }
            a.versie = VERSIE;
            a.editor = editor;
            a.kan = kan.slice();
            return a;
          });
        } else if (heeft(bij, soort) && typeof bij[soort] === 'function' && (oud || kan.indexOf(soort) >= 0)) {
          if (soort === 'project') meldNu();
          uit = bij[soort](b, ctx);
        } else {
          throw new Error('onbekend bericht: ' + soort);
        }
      } catch (err) {
        return fout(id, err);
      }
      if (uit === LATER) return;
      /* De fout ook vangen als het versturen zelf mislukt (een antwoord dat niet te kopiëren is): anders hoort de app niets. */
      Promise.resolve(uit)
        .then(function (a) {
          if (a === LATER) return;
          if (a && a.__overdragen) {
            var over = a.__overdragen;
            a = copy(a);
            delete a.__overdragen;
            return antwoord(id, a, over);
          }
          antwoord(id, a);
        })
        .catch(function (err) {
          fout(id, err);
        });
    }

    window.addEventListener('message', function (e) {
      if (e.source !== window.parent || window.parent === window || !toegestaan(e.origin)) return;
      var b = e.data;
      if (!b || typeof b !== 'object' || typeof b.soort !== 'string') return;
      var nieuw = typeof b.leerbrug === 'number';
      var oud = !nieuw && !!o.oud && b[o.oud] === 1;
      if (!nieuw && !oud) return;
      if (ouder && e.origin !== ouder) return;
      var eerste = !ouder;
      ouder = e.origin;
      protocol = nieuw ? 'leerbrug' : 'oud';
      if (eerste && typeof o.opEerste === 'function') setTimeout(function () {
        o.opEerste(ouder);
      }, 0);
      if (nieuw && b.leerbrug !== VERSIE && b.soort !== 'hallo') {
        return fout(b.id, 'versie: deze editor spreekt leerbrug ' + VERSIE + ', de app ' + b.leerbrug);
      }
      if (nieuw && b.editor != null && b.editor !== editor) {
        return fout(b.id, 'andere editor: dit is ' + editor + ', niet ' + b.editor);
      }
      voerUit(b.soort, b, oud);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') meldNu();
    });

    return {
      /** Een gebeurtenis aan de app (zonder id). `oudeExtra`: de velden in het oude protocol (weg = dezelfde; null = niet sturen). */
      meld: function (soort, extra, oudeExtra, overdragen) {
        if (protocol === 'oud') {
          if (oudeExtra === null) return;
          var naam = Object.prototype.hasOwnProperty.call(oudeNamen, soort) ? oudeNamen[soort] : soort;
          if (!naam) return;
          var a = oudeExtra === undefined ? copy(extra) : copy(oudeExtra);
          a.soort = naam;
          return post(a, overdragen);
        }
        var n = copy(extra);
        n.soort = soort;
        post(n, overdragen);
      },
      /** Antwoorden op een eerder bericht (na Leerbrug.LATER). */
      antwoord: antwoord,
      fout: fout,
      ouder: function () {
        return ouder;
      },
      protocol: function () {
        return protocol;
      },
      kan: function () {
        return kan.slice();
      },
    };
  }

  function heeft(x, k) {
    return Object.prototype.hasOwnProperty.call(x, k);
  }
  function copy(x) {
    var u = {};
    if (x && typeof x === 'object') for (var k in x) if (heeft(x, k)) u[k] = x[k];
    return u;
  }

  /** Een tekstlijst uit een bericht: alleen tekst, hooguit `max` stuks. */
  function tekstLijst(a, max) {
    return Array.isArray(a)
      ? a.slice(0, max || 100).map(function (x) {
          return String(x);
        })
      : undefined;
  }

  /*
   * "Laat zien waar" (markeer {palet}): een gloeiende rand om een element in het palet, met een label erbij ("Hier", in
   * de taal van de app). Een laag boven de editor die niets opvangt (pointer-events: none) en na `ms` weer weg is; een
   * nieuwe wijs haalt de vorige weg. Geen beweging als de gebruiker dat niet wil (prefers-reduced-motion).
   */
  var wijsLaag = null;
  var wijsKlok = null;
  function wijs(el, tekst, ms) {
    if (wijsLaag) wijsLaag.remove();
    clearTimeout(wijsKlok);
    wijsLaag = null;
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    if (!document.getElementById('lb-wijs-stijl')) {
      var st = document.createElement('style');
      st.id = 'lb-wijs-stijl';
      st.textContent =
        '@keyframes lb-gloei{0%,100%{box-shadow:0 0 0 3px #fff,0 0 0 6px #9d84ee}50%{box-shadow:0 0 0 3px #fff,0 0 0 11px rgba(157,132,238,.55)}}' +
        '.lb-wijs{position:fixed;z-index:2147483646;pointer-events:none;border-radius:10px;animation:lb-gloei 1.1s ease-in-out infinite}' +
        '.lb-wijs-label{position:absolute;left:100%;top:50%;transform:translate(10px,-50%);background:#6b52c9;color:#fff;font:700 14px/1.2 system-ui,sans-serif;padding:5px 10px;border-radius:999px;white-space:nowrap}' +
        '@media (prefers-reduced-motion:reduce){.lb-wijs{animation:none;box-shadow:0 0 0 3px #fff,0 0 0 7px #9d84ee}}';
      document.head.appendChild(st);
    }
    var laag = document.createElement('div');
    laag.className = 'lb-wijs';
    laag.setAttribute('aria-hidden', 'true');
    var zet = function (q) {
      laag.style.left = q.left - 3 + 'px';
      laag.style.top = q.top - 3 + 'px';
      laag.style.width = q.width + 6 + 'px';
      laag.style.height = q.height + 6 + 'px';
    };
    zet(r);
    if (tekst) {
      var l = document.createElement('span');
      l.className = 'lb-wijs-label';
      l.textContent = String(tekst).slice(0, 24);
      /* Past het label rechts niet, dan links ervan. */
      if (r.right + 90 > window.innerWidth) {
        l.style.left = 'auto';
        l.style.right = '100%';
        l.style.transform = 'translate(-10px,-50%)';
      }
      laag.appendChild(l);
    }
    document.body.appendChild(laag);
    wijsLaag = laag;
    /* Meeschuiven: het palet scrolt (een categorie kiezen) of zoomt; elke frame opnieuw de plek van het blok. */
    (function volg() {
      if (wijsLaag !== laag) return;
      if (el.isConnected === false) return void wijs(null); // het blok is weg (ander palet, andere les)
      var q = el.getBoundingClientRect();
      if (q.width && q.height) zet(q);
      requestAnimationFrame(volg);
    })();
    wijsKlok = setTimeout(function () {
      if (wijsLaag === laag) {
        laag.remove();
        wijsLaag = null;
      }
    }, ms || 4500);
    return true;
  }

  window.Leerbrug = { VERSIE: VERSIE, LATER: LATER, maak: maak, toegestaan: toegestaan, tekstLijst: tekstLijst, wijs: wijs };
})();
