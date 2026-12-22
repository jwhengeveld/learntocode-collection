/*
 * Blokkenlab: de brug tussen de app en de Scratch-editor.
 *
 * Copyright (C) 2026. Dit bestand valt onder de AGPL-3.0, net als de editor waar het mee samen draait
 * (@scratch/scratch-gui, ongewijzigd, zie README.md).
 *
 * De editor is het officiële, kant-en-klaar gebouwde @scratch/scratch-gui (`scratch-gui-standalone.js`). Dit script
 * start hem zelf op (`GUI.createStandaloneRoot`), zodat we de redux-store en de vm in handen hebben, en praat via
 * postMessage met de app. Het accepteert alleen berichten van het venster erboven, en alleen van een toegestane
 * oorsprong; het antwoordt alleen aan die oorsprong, nooit aan '*'.
 *
 * Leerbrug v1 (leerbrug.js naast dit bestand, spec in universal-bridge/LEERBRUG.md;
 * {leerbrug: 1, editor: 'scratch', soort, id?}), alles zodra de vm er is:
 *   hallo                          → {versie, editor, kan}
 *   laad {project}                 → project = {editor: 'scratch', formaat: 'sb3', data: ArrayBuffer}
 *   project {formaat?}             → {project: {editor, formaat: 'sb3', data: ArrayBuffer}} (overgedragen), of met
 *                                    formaat 'json' {project: {editor, formaat: 'json', data: project.json als tekst}}
 *   beperk {blokken: string[] | null} → alleen deze blokken (opcodes) in het palet (null = alles)
 *   markeer {blok}                 → het eerste blok met deze opcode (of dit id) gloeit 1,5 s; {gelukt}
 *   markeer {palet, hier?}         → "laat zien waar": de categorie met deze opcode gaat open (zoals een klik op de
 *                                    bol) en het blok in het palet gloeit met het label `hier`; {gelukt, categorie}
 *   controleer {start, duur, toetsen?} → laat het project kort draaien: {zegt, sprites: [{naam, reeks}], toetsen?, muis?}
 *   voeruit / stop                 → groene vlag / alles stoppen
 *   plaatje                        → {plaatje: jpeg als data-URL, 240 x 180}
 *   sprite {sprite3: ArrayBuffer}  → een sprite erbij
 * Gebeurtenissen: gewijzigd (1,2 s na de laatste wijziging).
 *
 * Tijdelijk ook het oude protocol ({blokkenlab: 1, ...}: laad {sb3}, vraag → {json}, sb3 → {sb3}, palet {opcodes},
 * controleer → {waarneming}, plaatje, sprite, stop; gebeurtenis veranderd).
 */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var SPELER = params.get('speler') === '1';
  var TAAL = /^[a-z]{2}(-[a-z]{2})?$/i.test(params.get('taal') || '') ? params.get('taal') : 'nl';
  document.documentElement.lang = TAAL.slice(0, 2);
  var bronLink = document.querySelector('a.brug-bron');
  var BRON = { nl: 'Broncode', en: 'Source code', de: 'Quellcode', fr: 'Code source', es: 'Código fuente' };
  if (bronLink) bronLink.textContent = BRON[TAAL.slice(0, 2)] || BRON.en;

  if (window.parent === window) {
    var ALLEEN = { nl: 'Deze editor werkt alleen in de app.', en: 'This editor only works in the app.', de: 'Dieser Editor funktioniert nur in der App.',
      fr: 'Cet éditeur fonctionne seulement dans l’application.', es: 'Este editor solo funciona en la aplicación.' };
    document.body.insertAdjacentHTML('afterbegin', '<p class="brug-alleen">' + (ALLEEN[TAAL.slice(0, 2)] || ALLEEN.en) + '</p>');
    return;
  }

  var brug = null; // Leerbrug, onderaan

  /* ---------- De editor opstarten ---------- */

  var app = document.getElementById('app');
  var storage = new GUI.ScratchStorage();
  /*
   * Het lege beginproject (id 0): alleen een wit speelveld, zonder de kat van Scratch (een merk van MIT). De app laadt
   * daarna meteen zijn eigen startproject. Zo doet LegacyStorage het met het standaardproject (`cacheDefaultProject`).
   */
  var WIT = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#ffffff"/></svg>';
  var WIT_MD5 = 'ff3f2e0196df3c7d286c4c13e441b003';
  var LEEG = {
    targets: [{
      isStage: true, name: 'Stage', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {}, currentCostume: 0,
      costumes: [{ name: 'wit', dataFormat: 'svg', assetId: WIT_MD5, md5ext: WIT_MD5 + '.svg', rotationCenterX: 240, rotationCenterY: 180 }],
      sounds: [], volume: 100, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'off', textToSpeechLanguage: null,
    }],
    monitors: [], extensions: [], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'blokkenlab' },
  };
  storage.builtinHelper._store(storage.AssetType.Project, storage.DataFormat.JSON, JSON.stringify(LEEG), 0);
  storage.builtinHelper._store(storage.AssetType.ImageVector, storage.DataFormat.SVG, new TextEncoder().encode(WIT), WIT_MD5);
  var config = function () {
    return {
      storage: {
        scratchStorage: storage,
        saveProject: function () {
          return Promise.resolve({ id: 0 });
        },
        /* Geen plaatjes van de Scratch-servers (de CSP laat ze ook niet toe). */
        getLibraryAssetUrl: function () {
          return new URL('leeg.svg', location.href).href; // naast de editor, onder /scratch/
        },
      },
    };
  };
  var staat = new GUI.EditorState({ locale: TAAL, isPlayerOnly: SPELER }, config);
  var store = staat.store;
  GUI.setAppElement(app);
  var root = GUI.createStandaloneRoot(staat, app);

  var vm = null;
  var wachtOpVm = [];
  root.render({
    menuBarHidden: true,
    isPlayerOnly: SPELER,
    canSave: false,
    canShare: false,
    canEditTitle: false,
    canCreateNew: false,
    canCreateCopy: false,
    canRemix: false,
    canManageFiles: false,
    canChangeLanguage: false,
    canChangeTheme: false,
    canChangeColorMode: false,
    canUseCloud: false,
    backpackVisible: false,
    showComingSoon: false,
    enableCommunity: false,
    hideTutorialProjects: true,
    showNewFeatureCallouts: false,
    onVmInit: function (v) {
      vm = v;
      window.vm = v; // handig bij het testen in de console; de app gebruikt dit niet
      var veranderd = null;
      vm.on('PROJECT_CHANGED', function () {
        clearTimeout(veranderd);
        veranderd = setTimeout(function () {
          if (brug) brug.meld('gewijzigd', {});
        }, 1200);
      });
      wachtOpVm.splice(0).forEach(function (f) {
        f();
      });
    },
  });
  function metVm(f) {
    if (vm) f();
    else wachtOpVm.push(f);
  }

  /* ---------- Het palet per stap ---------- */

  var TOOLBOX = 'scratch-gui/toolbox/UPDATE_TOOLBOX';
  var toegestaneBlokken = null; // null = alles
  var origineel = null; // het laatste palet dat de editor zelf maakte
  var gefilterd = null; // wat wij er daarna van maakten

  function filter(xml, opcodes) {
    var doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.getElementsByTagName('parsererror').length) return xml;
    var mag = {};
    opcodes.forEach(function (o) {
      mag[o] = true;
    });
    var heeftVoorvoegsel = function (v) {
      return opcodes.some(function (o) {
        return o.indexOf(v) === 0;
      });
    };
    var cats = Array.prototype.slice.call(doc.getElementsByTagName('category'));
    cats.forEach(function (cat) {
      var custom = cat.getAttribute('custom');
      if (custom) {
        var houd = (custom === 'VARIABLE' || custom === 'LIST') ? heeftVoorvoegsel('data_') : custom === 'PROCEDURE' ? heeftVoorvoegsel('procedures_') : false;
        if (!houd) cat.parentNode.removeChild(cat);
        return;
      }
      var kinderen = Array.prototype.slice.call(cat.childNodes);
      var over = 0;
      kinderen.forEach(function (k) {
        if (k.nodeType !== 1) return;
        if (k.tagName === 'block') {
          if (mag[k.getAttribute('type')]) over++;
          else cat.removeChild(k);
        } else if (k.tagName === 'label' || k.tagName === 'button') {
          cat.removeChild(k);
        }
      });
      if (!over) cat.parentNode.removeChild(cat);
    });
    return new XMLSerializer().serializeToString(doc);
  }

  function zetPalet() {
    if (!origineel) return;
    var nieuw = toegestaneBlokken ? filter(origineel, toegestaneBlokken) : origineel;
    gefilterd = nieuw;
    store.dispatch({ type: TOOLBOX, toolboxXML: nieuw });
  }

  store.subscribe(function () {
    var s = store.getState();
    var xml = s && s.scratchGui && s.scratchGui.toolbox && s.scratchGui.toolbox.toolboxXML;
    if (!xml || xml === gefilterd) return;
    /* De editor maakte een nieuw palet (andere sprite, taal, project): onthoud het en filter het opnieuw. */
    origineel = xml;
    if (toegestaneBlokken) zetPalet();
    else gefilterd = xml;
  });

  /* ---------- Gedrag nakijken ---------- */

  var SCRATCH_NAAR_TOETS = { 'right arrow': 'ArrowRight', 'left arrow': 'ArrowLeft', 'up arrow': 'ArrowUp', 'down arrow': 'ArrowDown', space: ' ' };

  function spritesVan(rt) {
    return rt.targets.filter(function (t) {
      return t.isOriginal && !t.isStage;
    });
  }
  function plek(t) {
    return { x: Math.round(t.x * 10) / 10, y: Math.round(t.y * 10) / 10, r: Math.round(t.direction), k: t.currentCostume };
  }
  function wacht(ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  }

  function controleer(opdracht) {
    var rt = vm.runtime;
    var duur = Math.min(Math.max(+opdracht.duur || 1000, 300), 3000);
    var bewaard = rt.targets.filter(function (t) {
      return t.isOriginal;
    }).map(function (t) {
      var vars = {};
      Object.keys(t.variables).forEach(function (id) {
        vars[id] = JSON.parse(JSON.stringify(t.variables[id].value));
      });
      return { t: t, x: t.x, y: t.y, r: t.direction, k: t.currentCostume, zichtbaar: t.visible, grootte: t.size, vars: vars };
    });
    var zegt = [];
    var opZeg = function (target, soort, tekst) {
      if (tekst !== '' && tekst != null) zegt.push(String(tekst));
    };
    rt.on('SAY', opZeg);
    var reeksen = {};
    var meet = function () {
      spritesVan(rt).forEach(function (t) {
        (reeksen[t.getName()] = reeksen[t.getName()] || []).push(plek(t));
      });
    };
    meet();
    var timer = setInterval(meet, 100);
    var uitkomst = { zegt: zegt };

    var afstandTotMuis = function () {
      var m = { x: 180, y: 120 };
      var d = Infinity;
      spritesVan(rt).forEach(function (t) {
        d = Math.min(d, Math.hypot(t.x - m.x, t.y - m.y));
      });
      return d;
    };

    var opruimen = function () {
      clearInterval(timer);
      rt.removeListener('SAY', opZeg);
      vm.stopAll();
      /* Alles terug zoals het kind het had. */
      bewaard.forEach(function (b) {
        var t = b.t;
        t.setXY(b.x, b.y, true);
        t.setDirection(b.r);
        t.setCostume(b.k);
        t.setVisible(b.zichtbaar);
        t.setSize(b.grootte);
        Object.keys(b.vars).forEach(function (id) {
          if (t.variables[id]) t.variables[id].value = b.vars[id];
        });
        rt.emit('SAY', t, 'say', '');
      });
    };

    /* Ook als het draaien misgaat: opruimen, anders blijft de meting lopen en staat het werk van het kind verschoven. */
    return Promise.resolve().then(function () {
      return laatDraaien();
    }).then(function () {
      meet();
      opruimen();
      uitkomst.sprites = Object.keys(reeksen).map(function (naam) {
        return { naam: naam, reeks: reeksen[naam] };
      });
      return uitkomst;
    }, function (err) {
      opruimen();
      throw err;
    });

    function laatDraaien() {
    var verloop;
    if (opdracht.start === 'klik') {
      spritesVan(rt).forEach(function (t) {
        rt.startHats('event_whenthisspriteclicked', null, t);
      });
      verloop = wacht(duur);
    } else if (opdracht.start === 'toetsen') {
      var toetsen = (opdracht.toetsen || []).slice(0, 6);
      var perToets = Math.max(250, Math.floor(duur / Math.max(toetsen.length, 1)));
      uitkomst.toetsen = {};
      verloop = toetsen.reduce(function (keten, scratchToets) {
        return keten.then(function () {
          var dom = SCRATCH_NAAR_TOETS[scratchToets] || (scratchToets.length === 1 ? scratchToets : null);
          if (!dom) return;
          var voor = spritesVan(rt).map(plek);
          vm.postIOData('keyboard', { key: dom, isDown: true });
          return wacht(perToets - 50).then(function () {
            vm.postIOData('keyboard', { key: dom, isDown: false });
            return wacht(50);
          }).then(function () {
            var na = spritesVan(rt).map(plek);
            var weg = 0;
            na.forEach(function (p, i) {
              if (voor[i]) weg += Math.hypot(p.x - voor[i].x, p.y - voor[i].y);
            });
            uitkomst.toetsen[scratchToets] = Math.round(weg);
          });
        });
      }, Promise.resolve());
    } else if (opdracht.start === 'muis') {
      /* De muis rechtsboven op het speelveld: (180, 120) in Scratch. */
      vm.postIOData('mouse', { x: 420, y: 60, canvasWidth: 480, canvasHeight: 360 });
      var voorMuis = afstandTotMuis();
      vm.greenFlag();
      verloop = wacht(duur).then(function () {
        uitkomst.muis = { voor: Math.round(voorMuis), na: Math.round(afstandTotMuis()) };
      });
    } else {
      vm.greenFlag();
      verloop = wacht(duur);
    }

    return verloop;
    }
  }

  /*
   * Nakijken laat het project echt draaien en zet daarna alles terug. Zolang dat loopt, wachten een tweede controle en
   * alles wat het project leest of vervangt: anders bewaart de app het werk met de sprites halverwege.
   */
  var proef = Promise.resolve();
  function naProef(f) {
    return function (b, c) {
      return proef.then(function () {
        return f(b, c);
      });
    };
  }
  function controleerOpBeurt(b) {
    var p = proef.then(function () {
      return controleer(b);
    });
    proef = p.catch(function () {});
    return p;
  }

  /* ---------- Berichten (Leerbrug, en tijdelijk het oude protocol) ---------- */

  var vmKlaar = new Promise(function (r) {
    metVm(r);
  });
  /* Elke handeling wacht op de vm. */
  function opVm(f) {
    return function (b, c) {
      return vmKlaar.then(function () {
        return f(b, c);
      });
    };
  }
  function met(a, overdragen) {
    a.__overdragen = overdragen;
    return a;
  }
  function sb3() {
    return vm.saveProjectSb3().then(function (blob) {
      return blob.arrayBuffer();
    });
  }
  function laadSb3(buf) {
    if (!(buf instanceof ArrayBuffer) && !ArrayBuffer.isView(buf)) throw new Error('project moet een sb3 (ArrayBuffer) zijn');
    return vm.loadProject(buf);
  }

  function zetBlokken(opcodes) {
    toegestaneBlokken = Array.isArray(opcodes)
      ? opcodes.filter(function (o) {
          return typeof o === 'string';
        })
      : null;
    /* Scratch zet de pen pas aan als er al een penblok in het project staat. Vraagt de stap om penblokken, dan
       zetten wij hem aan (de enige extensie die mag: TOEGESTANE_EXTENSIES in sommie). */
    var penNodig =
      toegestaneBlokken &&
      toegestaneBlokken.some(function (o) {
        return o.indexOf('pen_') === 0;
      });
    var em = vm.extensionManager;
    var klaarVoorPalet = penNodig && !em.isExtensionLoaded('pen') ? Promise.resolve(em.loadExtensionURL('pen')) : Promise.resolve();
    return klaarVoorPalet.then(function () {
      /* De editor werkt zijn palet niet altijd bij als wij de pen aanzetten: zet de categorie er dan zelf in. */
      if (penNodig && origineel && origineel.indexOf('pen_penDown') < 0) {
        var extra = (vm.runtime.getBlocksXML(vm.editingTarget) || [])
          .map(function (c) {
            return c.xml;
          })
          .join('');
        origineel = origineel.replace(/<\/xml>\s*$/, extra + '</xml>');
      }
      zetPalet();
      return {};
    });
  }

  function plaatje() {
    /* Een klein beeld van het speelveld (240 x 180, jpeg), voor het overzicht van de leerkracht en de galerij. */
    return new Promise(function (goed, fout) {
      vm.renderer.requestSnapshot(function (url) {
        var beeld = new Image();
        beeld.onload = function () {
          var doek = document.createElement('canvas');
          doek.width = 240;
          doek.height = 180;
          var pen = doek.getContext('2d');
          pen.fillStyle = '#ffffff';
          pen.fillRect(0, 0, 240, 180);
          pen.drawImage(beeld, 0, 0, 240, 180);
          goed({ plaatje: doek.toDataURL('image/jpeg', 0.8) });
        };
        beeld.onerror = function () {
          fout(new Error('plaatje lukt niet'));
        };
        beeld.src = url;
      });
    });
  }

  var gloeit = null;
  function markeer(blok) {
    var t = vm.editingTarget;
    if (gloeit) {
      vm.runtime.glowBlock(gloeit, false);
      gloeit = null;
    }
    if (!blok || !t) return { gelukt: false };
    var blokken = t.blocks._blocks || {};
    var id = blokken[blok]
      ? blok
      : Object.keys(blokken).find(function (k) {
          return blokken[k].opcode === blok && !blokken[k].shadow;
        });
    if (!id) return { gelukt: false };
    gloeit = id;
    vm.runtime.glowBlock(id, true);
    setTimeout(function () {
      if (gloeit === id) {
        vm.runtime.glowBlock(id, false);
        gloeit = null;
      }
    }, 1500);
    return { gelukt: true };
  }

  /* "Laat zien waar": de categorie van een opcode openen via het categoriemenu, en het blok in het palet laten gloeien. */
  function wijsInPalet(opcode, hier) {
    /* Het palet zoals het nu is (zonder `beperk` heeft de brug het nog niet gezien: dan uit de store). */
    var st = store.getState();
    var xml = gefilterd || origineel || (st && st.scratchGui && st.scratchGui.toolbox && st.scratchGui.toolbox.toolboxXML);
    if (!xml || !opcode) return { gelukt: false };
    var doc = new DOMParser().parseFromString(xml, 'text/xml');
    var cats = Array.prototype.slice.call(doc.getElementsByTagName('category'));
    var cat = cats.filter(function (c) {
      return Array.prototype.some.call(c.getElementsByTagName('block'), function (b) { return b.getAttribute('type') === opcode; });
    })[0];
    if (!cat) return { gelukt: false };
    var catId = cat.getAttribute('id') || cat.getAttribute('toolboxitemid');
    var naam = cat.getAttribute('name');
    var schoon = catId ? catId.replace(/[^\w-]/g, '') : '';
    /* scratch-blocks op Blockly (2025): `.blocklyToolboxCategory` met de id van de categorie; ouder: `.scratchCategoryId-<id>`. */
    var item = schoon && (document.querySelector('.blocklyToolboxCategory[id="' + schoon + '"]') || document.querySelector('[id="' + schoon + '"] .blocklyToolboxCategory') || document.querySelector('.scratchCategoryMenuItem.scratchCategoryId-' + schoon));
    /* Blockly kiest een categorie op pointerdown (een gewone klik doet niets). */
    /* Zonder id in het palet: de categorie aan haar naam. */
    if (!item && naam) {
      var labels = Array.prototype.slice.call(document.querySelectorAll('.blocklyToolboxCategoryLabel'));
      var l = labels.filter(function (x) { return (x.textContent || '').trim() === String(naam).trim(); })[0];
      item = l ? l.closest('.blocklyToolboxCategory') || l : null;
    }
    if (item) {
      ['pointerdown', 'pointerup'].forEach(function (t) {
        item.dispatchEvent(new PointerEvent(t, { bubbles: true, isPrimary: true }));
      });
    }
    return new Promise(function (goed) {
      /* Het palet scrolt even naar de categorie: kijk een paar keer tot het blok in beeld staat (hooguit 1,8 s). */
      var op = opcode.replace(/[^\w-]/g, '');
      var keer = 0;
      (function kijk() {
        var el = document.querySelector('.blocklyFlyout .blocklyBlockCanvas > g.' + op) || document.querySelector('.blocklyFlyout g[data-id="' + op + '"]');
        var fl = el && el.closest('.blocklyFlyout');
        var r = el && el.getBoundingClientRect();
        var f = fl && fl.getBoundingClientRect();
        var zichtbaar = !!(r && f && r.top >= f.top - 4 && r.bottom <= f.bottom + 4);
        if (!zichtbaar && ++keer < 12) return void setTimeout(kijk, 150);
        goed({ gelukt: zichtbaar && window.Leerbrug.wijs(el, hier), categorie: naam });
      })();
    });
  }

  brug = window.Leerbrug.maak({
    editor: 'scratch',
    oud: 'blokkenlab',
    oudeNamen: { gewijzigd: 'veranderd' },
    kan: ['laad', 'project', 'beperk', 'markeer', 'controleer', 'voeruit', 'stop', 'plaatje', 'sprite'],
    hallo: function () {
      return vmKlaar.then(function () {
        return {};
      });
    },
    bij: {
      laad: opVm(naProef(function (b, c) {
        var data = c.oud ? b.sb3 : b.project && typeof b.project === 'object' && (!b.project.editor || b.project.editor === 'scratch') ? b.project.data : null;
        return laadSb3(data).then(function () {
          return c.oud ? { soort: 'geladen' } : {};
        });
      })),
      vraag: opVm(naProef(function () {
        return { json: vm.toJSON() };
      })),
      sb3: opVm(naProef(function () {
        return sb3().then(function (buf) {
          return met({ sb3: buf }, [buf]);
        });
      })),
      project: opVm(naProef(function (b) {
        if (b.formaat === 'json') return { project: { editor: 'scratch', formaat: 'json', data: vm.toJSON() } };
        return sb3().then(function (buf) {
          return met({ project: { editor: 'scratch', formaat: 'sb3', data: buf } }, [buf]);
        });
      })),
      palet: opVm(function (b) {
        return zetBlokken(b.opcodes);
      }),
      beperk: opVm(function (b) {
        return zetBlokken(b.blokken);
      }),
      markeer: opVm(function (b) {
        if (typeof b.palet === 'string') return wijsInPalet(b.palet.split('.')[0], b.hier);
        return markeer(typeof b.blok === 'string' ? b.blok : null);
      }),
      controleer: opVm(function (b, c) {
        return controleerOpBeurt(b).then(function (w) {
          return c.oud ? { waarneming: w } : w;
        });
      }),
      voeruit: opVm(function () {
        vm.greenFlag();
        return {};
      }),
      plaatje: opVm(plaatje),
      sprite: opVm(function (b) {
        /* Een sprite erbij (een sprite3, zoals "sprite uploaden"): de wezentjes van de app. Daarna is hij gekozen. */
        return vm.addSprite(b.sprite3).then(function () {
          return {};
        });
      }),
      stop: opVm(function () {
        vm.stopAll();
        return {};
      }),
    },
  });
})();
