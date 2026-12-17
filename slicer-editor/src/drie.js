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
 * ids die rood moeten); de camera blijft waar de leerkracht hem liet. `weg()` ruimt alles op.
 */
export function maakDrie(houder) {
  const scene = new Scene();
  scene.background = new Color('#f5f7fa');
  const camera = new PerspectiveCamera(40, 1, 1, 5000);
  camera.up.set(0, 0, 1);
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  houder.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'De printplaat in 3D: sleep om te draaien, scroll om te zoomen');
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
  hulp.textContent = 'Sleep om te draaien · scroll of knijp om te zoomen · rechts slepen om te schuiven';
  const terug = document.createElement('button');
  terug.type = 'button';
  terug.className = 'knop klein drie-terug';
  terug.textContent = 'Beginbeeld';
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

  function toon(gegevens) {
    laatste = gegevens;
    const { bed, ontwerpen, fout = new Set() } = gegevens;
    leeg();
    const bw = bed.max[0] - bed.min[0], bh = bed.max[1] - bed.min[1];
    const mx = (bed.min[0] + bed.max[0]) / 2, my = (bed.min[1] + bed.max[1]) / 2;
    // De plaat: een dunne plaat net onder z = 0, met een raster van 10 mm en een rand.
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
    // De eerste keer: schuin van voren, zodat de hele plaat en de hoogte in beeld zijn.
    if (eersteKeer) {
      /* Schuin van voren en wat van links, zo ver weg dat de hele plaat en de hoogste vorm in beeld zijn. */
      const d = Math.max(bw, bh, hoogste * 1.4);
      bediening.target.set(mx, my, Math.min(hoogste, d / 3) / 3);
      camera.position.set(mx - d * 0.45, my - d * 1.45, d * 1.15);
      camera.lookAt(new Vector3(mx, my, 0));
      bediening.update();
      eersteKeer = false;
    }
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
    if (laatste) toon(laatste);
  }
  terug.addEventListener('click', beginbeeld);

  return { toon, weg, beginbeeld };
}
