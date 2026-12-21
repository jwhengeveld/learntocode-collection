/*
 * Stroomkring-editor: de brug tussen een leeromgeving en de editor (window.StroomEditor, src/editor.ts), via
 * Leerbrug v1 (leerbrug.js, spec in universal-bridge/LEERBRUG.md). MIT.
 *
 * Leerbrug ({leerbrug: 1, editor: 'stroom', soort, id?}):
 *   hallo                          → {versie, editor, kan, soorten: [...], taal}   (taal uit ?taal= in het adres)
 *   laad {project, beperk?, labels?, namen?, weergave?, stand?, hulp?, voorbeelden?, meten?, niveau?}
 *                                  project = {editor: 'stroom', formaat: 'stroomkring', data: {breed, hoog, delen}};
 *                                  beperk = {bak?: {soort: aantal}, vast?: [plek], bouwen?: false,
 *                                            categorieen?: ['stroom','verbinden','schakelaars','licht','beweging','weerstand']};
 *                                  labels = {soort: tekst}; weergave = 'bouwplaat' | 'schema';
 *                                  stand = 'bouwen' | 'uitproberen'
 *                                  hulp = false: geen knop Zoek mee (standaard aan, behalve bij bouwen: false);
 *                                  meten = true: de knop Meet de stroom, ook in een opdracht;
 *                                  zonder bak, vast, categorieen en labels is het vrij bouwen: dan kiest het kind zelf
 *                                  een niveau ('basis' | 'verder' | 'gevorderd'; niveau = waar het mee begint) en zijn
 *                                  er voorbeelden (voorbeelden = false: niet)
 *   plaatje {breed?, hoog?, max?}  → {plaatje: data-URL} voor de galerij, standaard hooguit 4000 tekens
 *   project                        → {project, tekst}
 *   voeruit                        → stand Uitproberen (de stroom staat aan); {ok, kortsluiting, ledTeVeel}
 *   stop                           → stand Bouwen (de stroom staat uit); {}
 *   weergave {weergave?}           → wissel (of lees) de weergave; {weergave}
 *   controleer {doelen?}           → {ok, kring, doelen: [{tekst, gehaald}], veilig, kortsluiting, ledTeVeel, onderdelen}
 *   markeer {palet, hier?}         → "laat zien waar": de categorie in de bak gaat open en het onderdeel (bak-soort,
 *                                    `lamp`, `draad3`) gloeit met het label `hier`; {gelukt, categorie}
 * Gebeurtenissen: gewijzigd {project, tekst}, uitgevoerd {ok, fout?}.
 */
(function () {
  'use strict';

  var E = window.StroomEditor;
  var L = window.Leerbrug;
  if (!E || !L || window.parent === window) return;

  function envelop(data) {
    return { editor: 'stroom', formaat: 'stroomkring', data: data };
  }

  var brug = L.maak({
    editor: 'stroom',
    meldNu: E.meldNu,
    kan: ['laad', 'project', 'voeruit', 'stop', 'controleer', 'weergave', 'markeer', 'plaatje'],
    hallo: function () {
      return { soorten: E.soorten(), taal: E.taal() };
    },
    bij: {
      laad: function (b) {
        var p = b.project || {};
        if (typeof p !== 'object' || (p.editor && p.editor !== 'stroom') || (p.formaat && p.formaat !== 'stroomkring')) throw new Error('project hoort niet bij stroom');
        var beperk = b.beperk && typeof b.beperk === 'object' ? b.beperk : {};
        E.laad(p.data || { breed: 8, hoog: 6, delen: [] }, { bak: beperk.bak || null, vast: beperk.vast, categorieen: beperk.categorieen, bouwen: beperk.bouwen !== false, labels: b.labels, namen: b.namen, weergave: b.weergave, stand: b.stand, hulp: b.hulp, voorbeelden: b.voorbeelden, meten: b.meten, niveau: b.niveau });
        return {};
      },
      project: function () {
        return { project: envelop(E.project()), tekst: E.tekst() };
      },
      voeruit: function () {
        return E.stroomAan();
      },
      stop: function () {
        E.stroomUit();
        return {};
      },
      weergave: function (b) {
        return { weergave: E.weergave(b.weergave) };
      },
      controleer: function (b) {
        return E.controleer(b.doelen);
      },
      /* Een klein beeld voor de galerij: {breed?, hoog?, max?} → {plaatje: data-URL van standaard hooguit 4000 tekens}. */
      plaatje: function (b) {
        return E.plaatje({ breed: b.breed, hoog: b.hoog, max: b.max }).then(function (url) {
          return { plaatje: url };
        });
      },
      markeer: function (b) {
        var id = typeof b.palet === 'string' ? b.palet : null;
        if (!id) return { gelukt: false };
        /* Een verbindingsstuk van een vaste lengte (`draad3`) ligt sinds 18-12-2026 als losse verbinding in de bak. */
        if (/^draad\d?$/.test(id)) id = 'kabel';
        var kaart = document.querySelector('.bakdeel[data-bak="' + id.replace(/[^\w-]/g, '') + '"]');
        if (!kaart) return { gelukt: false };
        /* De categorie: het kopje boven het kaartje in de lijst; een tik op zijn knop scrolt erheen. */
        var kop = null;
        for (var x = kaart.previousElementSibling; x; x = x.previousElementSibling) if (x.classList.contains('bak-kop')) { kop = x; break; }
        var knop = kop && document.querySelector('.cat[data-cat="' + kop.getAttribute('data-kop') + '"]');
        if (knop) knop.click();
        kaart.scrollIntoView({ block: 'nearest' });
        return new Promise(function (goed) {
          setTimeout(function () {
            goed({ gelukt: L.wijs(kaart, b.hier), categorie: kop ? kop.textContent : null });
          }, 350);
        });
      },
    },
  });

  E.opGewijzigd(function (k) {
    brug.meld('gewijzigd', { project: envelop(k), tekst: E.tekst() });
  });
  E.opUitgevoerd(function (u) {
    brug.meld('uitgevoerd', u);
  });
})();
