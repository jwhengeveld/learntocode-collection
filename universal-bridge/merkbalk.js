/*
 * Merkbalk (8-12-2026): wie een editor los opent (niet in een iframe van de site), ziet waar hij bij hoort en kan
 * terug: "Hedy · een editor van oefenen.app" met een link naar de site.
 *
 * Welke site: `?van=<host>` als die op de lijst staat (ook een subdomein, rekenen.oefenen.app), anders de site waar
 * de bezoeker vandaan kwam (document.referrer, ook alleen van de lijst), anders oefenen.app. Wat gekozen is, blijft
 * voor dit tabblad bewaard (sessionStorage), zodat een herlaad het niet vergeet. Geen tracking: er gaat niets weg.
 *
 * In een iframe (de site zelf, het digibord) doet dit niets: daar staat het merk van de site er al omheen.
 */
(function () {
  'use strict';
  if (window.top !== window) return;

  /* De koepeldomeinen, met hoe ze in beeld staan en de taal van de balk. */
  var SITES = {
    'oefenen.app': { naam: 'oefenen.app', taal: 'nl' },
    'learnbits.app': { naam: 'learnbits.app', taal: 'en' },
    'xn--ben-goa.app': { naam: 'üben.app', taal: 'de' },
    'ueben.app': { naam: 'üben.app', taal: 'de', domein: 'xn--ben-goa.app' },
    'entrainer.app': { naam: 'entrainer.app', taal: 'fr' },
    'repasar.app': { naam: 'repasar.app', taal: 'es' },
  };
  var ZIN = {
    nl: { van: 'een editor van', terug: 'Naar' },
    en: { van: 'an editor by', terug: 'Go to' },
    de: { van: 'ein Editor von', terug: 'Zu' },
    fr: { van: 'un éditeur de', terug: 'Aller sur' },
    es: { van: 'un editor de', terug: 'Ir a' },
  };
  var EDITORS = {
    scratch: 'Scratch',
    scratchjr: 'ScratchJr',
    hedy: 'Hedy',
    edublocks: 'EduBlocks',
    trinket: { nl: 'Python en web', en: 'Python and web', de: 'Python und Web', fr: 'Python et web', es: 'Python y web' },
    makecode: 'MakeCode',
    stroom: { nl: 'Stroom', en: 'Circuits', de: 'Stromkreis', fr: 'Circuits', es: 'Circuitos' },
    ontwerp: { nl: '3D-ontwerpen', en: '3D design', de: '3D-Design', fr: 'Conception 3D', es: 'Diseño 3D' },
  };
  var LOKAAL = /^(localhost|127\.0\.0\.1|([a-z0-9-]+\.)*localhost)$/;
  var eigenLokaal = LOKAAL.test(location.hostname);

  /* Een host van de lijst: { domein, naam, taal, basis }; anders null. Lokaal alleen als de editor zelf lokaal draait. */
  function vanLijst(ruw) {
    if (!ruw || typeof ruw !== 'string' || ruw.length > 100) return null;
    var host = ruw.toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    var kaal = host.split(':')[0];
    if (!/^[a-z0-9.-]+$/.test(kaal)) return null;
    if (eigenLokaal && LOKAAL.test(kaal) && /^[a-z0-9.-]+(:\d{2,5})?$/.test(host)) {
      /* learnbits.app.localhost: de taal van de koepel ervoor. */
      var voor = kaal.replace(/\.?localhost$/, '');
      var k = koepel(voor);
      var s = k ? SITES[k] : SITES['oefenen.app'];
      return { naam: s.naam, taal: s.taal, basis: 'http://' + host };
    }
    var d = koepel(kaal);
    if (!d) return null;
    var site = SITES[d];
    return { naam: site.naam, taal: site.taal, basis: 'https://' + (site.domein || d) };
  }
  function koepel(kaal) {
    for (var d in SITES) if (kaal === d || kaal.slice(-(d.length + 1)) === '.' + d) return d;
    return null;
  }

  function kies() {
    var q = null;
    try {
      q = new URLSearchParams(location.search).get('van');
    } catch (e) {}
    var uitAdres = vanLijst(q);
    var bewaard = null;
    try {
      bewaard = vanLijst(sessionStorage.getItem('merkbalk-van'));
    } catch (e) {}
    var uitHerkomst = null;
    try {
      uitHerkomst = document.referrer ? vanLijst(new URL(document.referrer).host) : null;
    } catch (e) {}
    var keuze = uitAdres || bewaard || uitHerkomst;
    if (keuze) {
      try {
        sessionStorage.setItem('merkbalk-van', keuze.basis.replace(/^https?:\/\//, ''));
      } catch (e) {}
    }
    return keuze || vanLijst('oefenen.app');
  }

  function editorNaam(taal) {
    var deel = location.pathname.split('/').filter(Boolean)[0] || 'scratch';
    var n = EDITORS[deel] || EDITORS.scratch;
    return typeof n === 'string' ? n : n[taal] || n.nl;
  }

  function teken() {
    if (document.getElementById('merkbalk')) return;
    var site = kies();
    var zin = ZIN[site.taal] || ZIN.nl;

    var balk = document.createElement('div');
    balk.id = 'merkbalk';
    balk.setAttribute('role', 'note');
    balk.setAttribute('data-van', site.basis);
    var st = balk.style;
    st.position = 'fixed';
    st.left = '12px';
    st.bottom = '12px';
    st.zIndex = '2147483000';
    st.display = 'flex';
    st.alignItems = 'center';
    st.gap = '10px';
    st.padding = '6px 6px 6px 12px';
    st.borderRadius = '999px';
    st.background = '#1f2a44';
    st.color = '#fff';
    st.font = '600 13px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif';
    st.boxShadow = '0 4px 14px rgba(0,0,0,.22)';
    st.maxWidth = 'calc(100vw - 24px)';

    var tekst = document.createElement('span');
    tekst.textContent = editorNaam(site.taal) + ' · ' + zin.van + ' ' + site.naam;
    tekst.style.whiteSpace = 'nowrap';
    tekst.style.overflow = 'hidden';
    tekst.style.textOverflow = 'ellipsis';

    var link = document.createElement('a');
    link.href = site.basis + '/';
    link.textContent = zin.terug + ' ' + site.naam;
    link.setAttribute('data-qa', 'merkbalk-terug');
    var ls = link.style;
    ls.display = 'inline-flex';
    ls.alignItems = 'center';
    ls.minHeight = '28px';
    ls.padding = '0 12px';
    ls.borderRadius = '999px';
    ls.background = '#fff';
    ls.color = '#1f2a44';
    ls.textDecoration = 'none';
    ls.whiteSpace = 'nowrap';

    balk.appendChild(tekst);
    balk.appendChild(link);
    document.body.appendChild(balk);
  }

  if (document.body) teken();
  else document.addEventListener('DOMContentLoaded', teken);
})();
