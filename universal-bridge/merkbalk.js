/*
 * Merkbalk (8-12-2026): wie een editor los opent (niet in een iframe van de site), ziet waar hij bij hoort en kan
 * terug: "Hedy · een editor van oefenen.app" met een link naar de site.
 *
 * Welke site: `?van=<host>` als die op de lijst staat (ook een subdomein, rekenen.oefenen.app), anders de site waar
 * de bezoeker vandaan kwam (document.referrer, ook alleen van de lijst), anders de site van de taal in het adres
 * (`?taal=de`), anders oefenen.app. Wat gekozen is, blijft voor dit tabblad bewaard (sessionStorage), zodat een
 * herlaad het niet vergeet. Geen tracking: er gaat niets weg.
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
    slicer: 'Slicer',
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
      return keuze;
    }
    /* Niets bekend: de site van de taal waarin de editor open staat (?taal=de: üben.app). Niet bewaren, het is een gok. */
    var taal = null;
    try {
      var p = new URLSearchParams(location.search);
      taal = p.get('taal') || p.get('lang');
    } catch (e) {}
    for (var d in SITES) if (SITES[d].taal === taal) return vanLijst(d);
    return vanLijst('oefenen.app');
  }

  function editorNaam(taal) {
    var deel = location.pathname.split('/').filter(Boolean)[0] || 'scratch';
    /* Een editor die hier nog niet in staat, krijgt zijn eigen pad als naam en nooit de naam van een ander. */
    var n = EDITORS[deel] || deel.charAt(0).toUpperCase() + deel.slice(1);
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

  /*
   * In de balk van de editor zelf (8-12-2026, 3D-ontwerpen): zet de editor `data-merkbalk="in-balk"` op <html> en
   * een leeg element met `data-merkplek` in zijn eigen bovenbalk, dan komt het merk dáár, klein maar zichtbaar, in
   * plaats van als pil over de editor heen. Komt de plek er niet binnen tien tellen, dan toch de pil.
   */
  function inBalk(plek) {
    if (plek.getAttribute('data-merk-gezet')) return;
    var site = kies();
    var zin = ZIN[site.taal] || ZIN.nl;
    plek.setAttribute('data-merk-gezet', '1');
    plek.setAttribute('data-van', site.basis);
    var a = document.createElement('a');
    a.href = site.basis + '/';
    a.setAttribute('data-qa', 'merkbalk-terug');
    a.title = zin.terug + ' ' + site.naam;
    var as = a.style;
    as.display = 'inline-flex';
    as.alignItems = 'center';
    as.gap = '8px';
    as.padding = '5px 12px 5px 6px';
    as.borderRadius = '999px';
    as.background = '#1f2a44';
    as.color = '#fff';
    as.textDecoration = 'none';
    as.font = '700 13px/1.1 system-ui, -apple-system, "Segoe UI", sans-serif';
    as.whiteSpace = 'nowrap';
    var bol = document.createElement('span');
    bol.setAttribute('aria-hidden', 'true');
    bol.textContent = '\u2190';
    var bs = bol.style;
    bs.display = 'grid';
    bs.placeItems = 'center';
    bs.width = '22px';
    bs.height = '22px';
    bs.borderRadius = '999px';
    bs.background = '#fff';
    bs.color = '#1f2a44';
    bs.fontSize = '13px';
    var naam = document.createElement('span');
    naam.textContent = site.naam;
    a.appendChild(bol);
    a.appendChild(naam);
    plek.textContent = '';
    plek.appendChild(a);
  }
  /*
   * Boven de editor (8-12-2026, de eigenaar: "de paarse Digitaal-balk met oefenen.app en het logo van Digitaal, in de
   * stijl van de website, in de taal van de bezoeker met de juiste branding"): `data-merkbalk="boven"` op <html>. Een
   * balk in de vakkleur van Digitaal over de hele breedte, met het teken van het vak, de vaknaam en de editor, en rechts
   * het woordmerk van de site (het gele teken en de naam), als link terug. De editor zelf schuift eronder
   * (`body.merkbalk-boven`: een kolom; de editor zet zijn eigen hoogte op de rest). Lettertype: Outfit, als de editor
   * `merkbalk-outfit.woff2` meelevert; anders het systeemlettertype.
   */
  var VAK = { nl: 'Digitaal', en: 'Digital', de: 'Digitales', fr: 'Numérique', es: 'Digital' };
  function boven() {
    if (document.getElementById('merkbalk')) return;
    var site = kies();
    var zin = ZIN[site.taal] || ZIN.nl;
    var stijl = document.createElement('style');
    /*
     * Een witte balk zoals de kop van de website (8-12-2026, de eigenaar): links het officiële logo van de site in de
     * kleur van het vak (paars voor Digitaal), daarnaast de vaknaam en de editor.
     */
    stijl.textContent =
      "@font-face{font-family:'MerkOutfit';src:url('merkbalk-outfit.woff2') format('woff2');font-weight:100 900;font-display:swap}" +
      'body.merkbalk-boven{display:flex;flex-direction:column;height:100%}' +
      '#merkbalk{flex:none;display:flex;align-items:center;gap:14px;height:56px;padding:0 16px;background:#fff;color:#172c49;border-bottom:1px solid #e3e8ef;' +
      "font:600 14px/1.15 'MerkOutfit',system-ui,-apple-system,'Segoe UI',sans-serif;box-sizing:border-box;user-select:none}" +
      '#merkbalk .mb-site{display:inline-flex;align-items:center;border-radius:10px;padding:5px 6px;margin-left:-6px;flex:none}' +
      '#merkbalk .mb-site:hover{background:#f1f4f9}' +
      '#merkbalk .mb-site:focus-visible{outline:3px solid #172c49;outline-offset:2px}' +
            '#merkbalk .mb-streep{width:1px;height:28px;background:#e3e8ef;flex:none}' +
      '#merkbalk .mb-vak{display:inline-flex;align-items:center;gap:9px;min-width:0}' +
      '#merkbalk .mb-vaknaam{font-size:17px;font-weight:700;white-space:nowrap}' +
      '#merkbalk .mb-vaknaam{color:#5b46bd}' +
      '#merkbalk .mb-editor{font-size:15px;font-weight:500;color:#5b6b82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '@media (max-width:560px){#merkbalk{gap:10px;padding:0 12px}#merkbalk .mb-site img{height:24px!important}#merkbalk .mb-editor{display:none}}';
    document.head.appendChild(stijl);
    var balk = document.createElement('header');
    balk.id = 'merkbalk';
    balk.setAttribute('data-van', site.basis);
    /*
     * Het merk van de site: het officiële logo (de lockup van `public/brand/logos` in de app) in de kleur van het vak,
     * als link terug. Paars voor Digitaal: `universal-bridge/merk/<site>-digitaal.svg`, naast de editor gezet.
     */
    var a = document.createElement('a');
    a.className = 'mb-site';
    /* Terug naar het vak Digitaal op de eigen site (alleen oefenen.app heeft het als subdomein), anders de site. */
    a.href = site.taal === 'nl' && /^https:\/\/oefenen\.app$/.test(site.basis) ? 'https://digitaal.oefenen.app/' : site.basis + '/';
    a.title = zin.terug + ' ' + site.naam;
    a.setAttribute('data-qa', 'merkbalk-terug');
    var logo = document.createElement('img');
    var merk = { 'oefenen.app': 'oefenen', 'learnbits.app': 'learnbits', 'üben.app': 'ueben', 'entrainer.app': 'entrainer', 'repasar.app': 'repasar' }[site.naam] || 'oefenen';
    logo.src = 'merk/' + merk + '-digitaal.svg';
    logo.alt = site.naam;
    logo.height = 30;
    logo.style.height = '30px';
    logo.style.width = 'auto';
    logo.style.display = 'block';
    a.appendChild(logo);
    var streep = document.createElement('span');
    streep.className = 'mb-streep';
    streep.setAttribute('aria-hidden', 'true');
    /* Het vak met zijn eigen teken, en de editor erachter. */
    var vak = document.createElement('span');
    vak.className = 'mb-vak';
    var vaknaam = document.createElement('span');
    vaknaam.className = 'mb-vaknaam';
    vaknaam.textContent = VAK[site.taal] || VAK.nl;
    var ed = document.createElement('span');
    ed.className = 'mb-editor';
    ed.textContent = '· ' + editorNaam(site.taal);
    vak.appendChild(vaknaam);
    vak.appendChild(ed);
    balk.appendChild(a);
    balk.appendChild(streep);
    balk.appendChild(vak);
    document.body.classList.add('merkbalk-boven');
    document.body.insertBefore(balk, document.body.firstChild);
  }

  function start() {
    var html = document.documentElement;
    if (html && html.getAttribute('data-merkbalk') === 'boven') return boven();
    if (!html || html.getAttribute('data-merkbalk') !== 'in-balk') return teken();
    var plek = document.querySelector('[data-merkplek]');
    if (plek) return inBalk(plek);
    var obs = new MutationObserver(function () {
      var p = document.querySelector('[data-merkplek]');
      if (p) {
        obs.disconnect();
        clearTimeout(klok);
        inBalk(p);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    var klok = setTimeout(function () {
      obs.disconnect();
      teken();
    }, 10000);
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
