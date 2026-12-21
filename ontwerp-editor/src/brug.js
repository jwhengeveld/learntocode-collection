/*
 * 3D-ontwerpen op de leerbrug (universal-bridge/LEERBRUG.md). De editor weet niets van lessen: hij laadt, bewaart,
 * beperkt de vormen en vertelt wat er op het werkvlak staat. Alles loopt via window.OntwerpKind.api (kind.js).
 */
(function () {
  'use strict';
  var k = window.OntwerpKind && window.OntwerpKind.api;
  if (!window.Leerbrug || !k) return;

  var gereed = false;
  var brug = window.Leerbrug.maak({
    editor: 'ontwerp',
    meldNu: k.meldNu,
    opEerste: function () {
      if (gereed) brug.meld('gereed', { ok: true });
    },
    kan: ['laad', 'project', 'beperk', 'instellingen', 'controleer', 'printbestand', 'plaatje', 'markeer'],
    hallo: function () {
      return { printen: k.printen(), vormen: k.VORMEN.slice(), alleVormen: k.alleVormen(), printers: k.PRINTERS.map(function (p) { return { id: p.id, naam: p.naam, x: p.x, y: p.y, z: p.z }; }) };
    },
    bij: {
      laad: function (b) {
        return k.klaar().then(function () {
          if (b.instellingen) k.instellingen(b.instellingen);
          /* Een les stuurt altijd `beperk` mee; zonder is het vrij gebruik en kiest het kind zelf zijn niveau. */
          k.vrijGebruik(b.beperk === undefined, b.instellingen);
          return k.laad(b.project || null);
        }).then(function () {
          if (b.beperk !== undefined) k.beperk(b.beperk && b.beperk.vormen);
          return {};
        });
      },
      project: function () {
        return k.klaar().then(function () {
          return { project: k.project() };
        });
      },
      beperk: function (b) {
        return k.klaar().then(function () {
          return k.beperk(b.vormen);
        });
      },
      instellingen: function (b) {
        return k.klaar().then(function () {
          return k.instellingen(b);
        });
      },
      controleer: function () {
        return k.klaar().then(function () {
          return k.uitkomst();
        });
      },
      /* "Laat zien waar": {palet: vorm-id of knop.<id>, hier?} → de tegel of knop gloeit; {gelukt}. */
      markeer: function (b) {
        return k.klaar().then(function () {
          var el = k.wijsElement(b.palet);
          return { gelukt: !!el && window.Leerbrug.wijs(el, b.hier) };
        });
      },
      /* Een klein beeld voor de galerij: {breed?, hoog?, kwaliteit?} → {plaatje: data-URL ≤ 4000 tekens}. */
      plaatje: function (b) {
        return k.klaar().then(function () {
          return { plaatje: k.plaatje(b).plaatje };
        });
      },
      printbestand: function () {
        return k.klaar().then(function () {
          return k.printbestand();
        }).then(function (pb) {
          return { naam: pb.naam, data: pb.data, bestand: pb.soort, __overdragen: [pb.data] };
        });
      },
    },
  });

  k.klaar().then(function () {
    gereed = true;
    brug.meld('gereed', { ok: true });
  });
  k.opWijziging(function () {
    brug.meld('gewijzigd', { project: k.project() });
  });
  k.melder(function (soort, extra) {
    brug.meld(soort, extra);
  });
})();
