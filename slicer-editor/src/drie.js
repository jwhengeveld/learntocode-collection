// De printplaat in 3D (17-12-2026, de eigenaar: "dat je ook in de slicer alles kunt bekijken van alle hoeken").
// Een los bestand (public/drie.js) dat pas laadt als de leerkracht het tabblad 3D opent: three.js is groot, en wie
// alleen van boven schikt heeft het niet nodig. Draaien met slepen, zoomen met scrollen of knijpen, verschuiven met de
// rechtermuisknop of twee vingers. Dezelfde maten als de plaat: mm, z omhoog, een ontwerp draait om z en staat op (x, y).
import {
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
  GridHelper,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const ZONDER_KLEUR = '#9fb3e0';
const FOUT = '#e57373';

/** Een vorm van een ontwerp: driehoeken met per driehoek de kleur (of één kleur), en de normalen. */
function vorm(model, fout) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(model.tri, 3));
  const kleuren = new Float32Array(model.tri.length);
  const c = new Color();
  const n = model.tri.length / 9;
  for (let i = 0; i < n; i++) {
    const k = model.kleur?.[i];
    c.set(fout ? FOUT : k == null || k === 255 ? ZONDER_KLEUR : model.kleuren[k].kleur);
    for (let j = 0; j < 3; j++) kleuren.set([c.r, c.g, c.b], i * 9 + j * 3);
  }
  g.setAttribute('color', new BufferAttribute(kleuren, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Zet de 3D-weergave in `houder`. `toon({ bed, ontwerpen, fout })` tekent de plaat en wat erop ligt opnieuw (fout: de
 * ids die rood moeten); `toonLagen({ bed, lagen, kleuren, tot, vak })` de geslicete lagen tot en met laag `tot` (vak: waar ze liggen). De camera
 * blijft waar de leerkracht hem liet. `weg()` ruimt alles op.
 */
export function maakDrie(houder, teksten) {
  const scene = new Scene();
  scene.background = new Color('#f5f7fa');
  const camera = new PerspectiveCamera(40, 1, 1, 5000);
  camera.up.set(0, 0, 1);
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  houder.appendChild(renderer.domElement);
  const bediening = new OrbitControls(camera, renderer.domElement);
  bediening.enableDamping = true;
  bediening.dampingFactor = 0.12;
  bediening.screenSpacePanning = true;
  /* Niet onder de plaat: van bovenaf tot net boven de rand, zodat je de plaat altijd ziet liggen. */
  bediening.maxPolarAngle = Math.PI * 0.48;
  bediening.minDistance = 20;
  bediening.maxDistance = 2500;

  /* Een korte uitleg en een knop terug naar het beginbeeld. */
  const hulp = document.createElement('div');
  hulp.className = 'drie-hulp';
  const terug = document.createElement('button');
  terug.type = 'button';
  terug.className = 'knop klein drie-terug';
  /* De teksten komen van de pagina: dit bestand wordt apart gebouwd en kent de talen niet. */
  const zetTeksten = (x) => {
    renderer.domElement.setAttribute('aria-label', x.label);
    hulp.textContent = x.hulp;
    terug.textContent = x.terug;
  };
  zetTeksten(teksten);
  houder.append(hulp, terug);
  scene.add(new HemisphereLight('#ffffff', '#c9d2e0', 1.6));
  scene.add(new AmbientLight('#ffffff', 0.35));
  const zon = new DirectionalLight('#ffffff', 1.6);
  zon.position.set(-150, -250, 400);
  scene.add(zon);

  const wereld = new Group();
  scene.add(wereld);
  let eersteKeer = true;
  let loopt = true;

  const maat = () => {
    const r = houder.getBoundingClientRect();
    const w = Math.max(10, Math.round(r.width)), h = Math.max(10, Math.round(r.height));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const kijker = new ResizeObserver(maat);
  kijker.observe(houder);
  maat();

  const lus = () => {
    if (!loopt) return;
    bediening.update();
    renderer.render(scene, camera);
    requestAnimationFrame(lus);
  };
  requestAnimationFrame(lus);

  function leeg() {
    for (const kind of [...wereld.children]) {
      wereld.remove(kind);
      kind.traverse?.((d) => {
        d.geometry?.dispose?.();
        d.material?.dispose?.();
      });
    }
  }

  /** De plaat: een dunne plaat net onder z = 0, met een raster van 10 mm, een rand en de uitgesloten vakken. */
  function zetPlaat(bed) {
    const bw = bed.max[0] - bed.min[0], bh = bed.max[1] - bed.min[1];
    const mx = (bed.min[0] + bed.max[0]) / 2, my = (bed.min[1] + bed.max[1]) / 2;
    const plaat = new Mesh(new BoxGeometry(bw, bh, 1.5), new MeshStandardMaterial({ color: '#e3e7ee', roughness: 0.9 }));
    plaat.position.set(mx, my, -0.76);
    wereld.add(plaat);
    const raster = new GridHelper(Math.max(bw, bh), Math.round(Math.max(bw, bh) / 10), '#c4cbd8', '#d6dce6');
    raster.rotation.x = Math.PI / 2;
    raster.position.set(mx, my, 0.02);
    raster.scale.set(bw / Math.max(bw, bh), 1, bh / Math.max(bw, bh));
    wereld.add(raster);
    const rand = new LineSegments(new EdgesGeometry(new BoxGeometry(bw, bh, 1.5)), new LineBasicMaterial({ color: '#8a93a6' }));
    rand.position.copy(plaat.position);
    wereld.add(rand);
    // Waar niets mag liggen (de uitgesloten hoek, de prime tower): donkerder vakken.
    for (const [x0, y0, x1, y1] of bed.uitsluiten || []) {
      const vak = new Mesh(new BoxGeometry(x1 - x0, y1 - y0, 0.4), new MeshStandardMaterial({ color: '#c3c9d4', roughness: 1 }));
      vak.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.2);
      wereld.add(vak);
    }
  }

  /**
   * De eerste keer (of na Beginbeeld): schuin van voren en wat van links, met de hele plaat en de hoogte in beeld.
   * Met `vak` [x0, y0, x1, y1] (wat er geprint wordt): daarop ingezoomd, met wat plaat eromheen.
   */
  function richtCamera(bed, hoogste, vak = null) {
    if (!eersteKeer) return;
    let [bx0, by0, bx1, by1] = [bed.min[0], bed.min[1], bed.max[0], bed.max[1]];
    if (vak) {
      const m = Math.max(25, Math.max(vak[2] - vak[0], vak[3] - vak[1]) * 0.35);
      [bx0, by0, bx1, by1] = [Math.max(bx0, vak[0] - m), Math.max(by0, vak[1] - m), Math.min(bx1, vak[2] + m), Math.min(by1, vak[3] + m)];
    }
    const bw = bx1 - bx0, bh = by1 - by0;
    const mx = (bx0 + bx1) / 2, my = (by0 + by1) / 2;
    const d = Math.max(bw, bh, hoogste * 1.4);
    bediening.target.set(mx, my, Math.min(hoogste, d / 3) / 3);
    camera.position.set(mx - d * 0.45, my - d * 1.45, d * 1.15);
    camera.lookAt(new Vector3(mx, my, 0));
    bediening.update();
    eersteKeer = false;
  }

  function toon(gegevens) {
    laatste = () => toon(gegevens);
    lagenVan = null;
    const { bed, ontwerpen, fout = new Set() } = gegevens;
    leeg();
    zetPlaat(bed);
    // De ontwerpen op de plaat.
    let hoogste = 0;
    for (const o of ontwerpen) {
      const m = new Mesh(vorm(o.model, fout.has(o.id)), new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 }));
      m.rotation.z = ((o.rot || 0) * Math.PI) / 180;
      m.position.set(o.x, o.y, 0);
      wereld.add(m);
      /* Donkere randen langs de hoeken van de vorm: zo lees je de vorm ook als het licht er vlak op valt. */
      const lijnen = new LineSegments(new EdgesGeometry(m.geometry, 28), new LineBasicMaterial({ color: fout.has(o.id) ? '#8e2424' : '#3d4a66', transparent: true, opacity: 0.55 }));
      lijnen.rotation.z = m.rotation.z;
      lijnen.position.copy(m.position);
      wereld.add(lijnen);
      hoogste = Math.max(hoogste, o.model.max[2]);
    }
    richtCamera(bed, hoogste);
  }

  /*
   * De lagen in 3D (20-12-2026): de banen uit de G-code als lijnen op hun hoogte, tot en met laag `tot`. Elke laag
   * iets lichter of donkerder dan de vorige (zo zie je de lagen), hoger iets lichter; de bovenste laag donker (één
   * kleur) of vol van kleur. Met dezelfde `lagen` als de vorige keer verschuift alleen wat er getekend wordt.
   */
  let lagenVan = null, alleLagen = null, bovenste = null, begin = null;
  function toonLagen(gegevens) {
    const { bed, lagen, kleuren, tot, vak } = gegevens;
    laatste = () => {
      lagenVan = null;
      toonLagen(gegevens);
    };
    const n = Math.max(1, Math.min(tot, lagen.length));
    if (lagenVan !== lagen) {
      leeg();
      zetPlaat(bed);
      lagenVan = lagen;
      let totaal = 0;
      for (const l of lagen) totaal += l.stukken.length / 4;
      const pos = new Float32Array(totaal * 6), kl = new Float32Array(totaal * 6);
      begin = new Uint32Array(lagen.length + 1);
      const basis = (kleuren?.length ? kleuren : ['#5873b8']).map((k) => new Color(k));
      const hoogste = lagen[lagen.length - 1].z;
      let v = 0;
      lagen.forEach((l, i) => {
        begin[i] = v;
        const licht = 0.62 + 0.3 * (l.z / (hoogste || 1)) + (i % 2 ? 0.06 : 0);
        const s = l.stukken, f = l.filament;
        for (let j = 0, t = 0; j < s.length; j += 4, t++) {
          const c = basis[Math.min(basis.length - 1, f?.[t] ?? 0)];
          pos.set([s[j], s[j + 1], l.z, s[j + 2], s[j + 3], l.z], v * 3);
          const r = Math.min(1, c.r * licht), g = Math.min(1, c.g * licht), b = Math.min(1, c.b * licht);
          kl.set([r, g, b, r, g, b], v * 3);
          v += 2;
        }
      });
      begin[lagen.length] = v;
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(pos, 3));
      geo.setAttribute('color', new BufferAttribute(kl, 3));
      alleLagen = new LineSegments(geo, new LineBasicMaterial({ vertexColors: true }));
      wereld.add(alleLagen);
      // De bovenste laag: dezelfde punten, met eigen kleuren (donker bij één kleur, vol bij meer kleuren).
      const top = new Float32Array(kl.length);
      if (kleuren?.length) for (let i = 0; i < v; i++) {
        const k = i * 3;
        const c = new Color(kl[k], kl[k + 1], kl[k + 2]);
        const hsl = {};
        c.getHSL(hsl);
        c.setHSL(hsl.h, Math.min(1, hsl.s * 1.1), Math.max(0, hsl.l * 0.82));
        top.set([c.r, c.g, c.b], k);
      }
      else {
        const d = new Color('#1d2b4f');
        for (let i = 0; i < v; i++) top.set([d.r, d.g, d.b], i * 3);
      }
      const geoTop = new BufferGeometry();
      geoTop.setAttribute('position', geo.getAttribute('position'));
      geoTop.setAttribute('color', new BufferAttribute(top, 3));
      bovenste = new LineSegments(geoTop, new LineBasicMaterial({ vertexColors: true }));
      bovenste.position.z = 0.05; // net boven de laag zelf, zodat hij er niet in wegvalt
      wereld.add(bovenste);
      richtCamera(bed, hoogste, vak);
    }
    alleLagen.geometry.setDrawRange(0, begin[n - 1]);
    bovenste.geometry.setDrawRange(begin[n - 1], begin[n] - begin[n - 1]);
  }

  function weg() {
    loopt = false;
    kijker.disconnect();
    leeg();
    bediening.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    hulp.remove();
    terug.remove();
  }

  /** Terug naar het beginbeeld: bij de volgende `toon` (meteen, met de laatste gegevens). */
  let laatste = null;
  function beginbeeld() {
    eersteKeer = true;
    if (laatste) laatste();
  }
  terug.addEventListener('click', beginbeeld);

  return { toon, toonLagen, weg, beginbeeld, zetTeksten };
}
