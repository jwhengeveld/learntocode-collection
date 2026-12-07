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
   * o.opEerste   function (): het eerste geldige bericht kwam binnen (bv. om een gemiste gebeurtenis opnieuw te sturen)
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
      var b = extra && typeof extra === 'object' ? extra : {};
      if (b.soort == null) b.soort = 'antwoord';
      b.id = id;
      post(b, overdragen);
    }
    function fout(id, err) {
      post({ soort: 'fout', id: id, tekst: tekstVan(err) });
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
        } else if (typeof bij[soort] === 'function' && (oud || kan.indexOf(soort) >= 0)) {
          uit = bij[soort](b, ctx);
        } else {
          throw new Error('onbekend bericht: ' + soort);
        }
      } catch (err) {
        return fout(id, err);
      }
      if (uit === LATER) return;
      Promise.resolve(uit).then(
        function (a) {
          if (a === LATER) return;
          if (a && a.__overdragen) {
            var over = a.__overdragen;
            delete a.__overdragen;
            return antwoord(id, a, over);
          }
          antwoord(id, a);
        },
        function (err) {
          fout(id, err);
        },
      );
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
      if (eerste && typeof o.opEerste === 'function') setTimeout(o.opEerste, 0);
      if (nieuw && b.leerbrug !== VERSIE && b.soort !== 'hallo') {
        return fout(b.id, 'versie: deze editor spreekt leerbrug ' + VERSIE + ', de app ' + b.leerbrug);
      }
      if (nieuw && b.editor != null && b.editor !== editor) {
        return fout(b.id, 'andere editor: dit is ' + editor + ', niet ' + b.editor);
      }
      voerUit(b.soort, b, oud);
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

  function copy(x) {
    var u = {};
    if (x && typeof x === 'object') for (var k in x) if (Object.prototype.hasOwnProperty.call(x, k)) u[k] = x[k];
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

  window.Leerbrug = { VERSIE: VERSIE, LATER: LATER, maak: maak, toegestaan: toegestaan, tekstLijst: tekstLijst };
})();
