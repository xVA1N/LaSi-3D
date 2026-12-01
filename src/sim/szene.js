// Szene, Kameras (3D und Draufsicht), Fahrzeug, Übersicht der Fläche, Größe der Ansicht
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ladeflaeche } from '../daten.js';
import { fussabdruck } from '../modell.js';
import { FARBEN, css, leere } from './bausteine.js';
import { baueAufbau, baueFremdeLadung } from './fahrzeugbau.js';
import { st } from './geteilt.js';
import { fahrzeug } from './zustand.js';

// ---------- Szene und Kameras ----------
// Achsen: x = Fahrtrichtung (vorne = +x, Stirnwand), y = oben, z = quer (−z links, +z rechts)
export const behaelter = document.getElementById('szene');
export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
behaelter.prepend(renderer.domElement);

export const szene = new THREE.Scene();
szene.background = new THREE.Color(0xdfe6ea);

export const kamera3d = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
export const steuer3d = new OrbitControls(kamera3d, renderer.domElement);
steuer3d.enableDamping = true;
steuer3d.maxPolarAngle = Math.PI / 2 - 0.05;

// Draufsicht: Stirnwand oben, ein Finger verschiebt die Ansicht, zwei Finger zoomen
export const HOEHE_OBEN = 10; // sichtbare Höhe in m bei Zoom 1
export const kameraOben = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
kameraOben.up.set(1, 0, 0);
export const steuerOben = new OrbitControls(kameraOben, renderer.domElement);
steuerOben.enableRotate = false;
steuerOben.screenSpacePanning = true;
steuerOben.zoomToCursor = true;
steuerOben.minZoom = 0.4;
steuerOben.maxZoom = 8;
steuerOben.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
steuerOben.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };

export const kamera = () => (st.ansicht === '3d' ? kamera3d : kameraOben);
export const steuerung = () => (st.ansicht === '3d' ? steuer3d : steuerOben);

szene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f86, 1.6));
export const sonne = new THREE.DirectionalLight(0xffffff, 2.2);
sonne.position.set(6, 18, 10);
sonne.castShadow = true;
sonne.shadow.mapSize.set(2048, 2048);
Object.assign(sonne.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
szene.add(sonne);
export const boden = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: 0x9da39a }));
boden.rotation.x = -Math.PI / 2;
boden.receiveShadow = true;
szene.add(boden);

// Fahrzeug
// Welt: Fahrzeug und Ladung zusammen, damit sich der Zug bei der Fahrt neigen kann
export const welt = new THREE.Group();
szene.add(welt);
export const lkw = new THREE.Group();
welt.add(lkw);

export function baueFahrzeug(kameraNeu = true) {
  leere(lkw);
  const f = fahrzeug();
  const haupt = new THREE.Group();
  baueAufbau(f, haupt);
  lkw.add(haupt);
  // Zug: den anderen Teil (Motorwagen bzw. Anhänger) mit seiner Ladung daneben zeigen
  if (f.zug) {
    const anderer = f.zug.teile.find((t) => t.teil !== f.teil);
    const fo = ladeflaeche(f.zug, anderer.teil);
    const g2 = new THREE.Group();
    baueAufbau(fo, g2);
    baueFremdeLadung(fo, g2, st.zustand.teile?.[anderer.teil]?.objekte ?? []);
    g2.position.x = f.teil === 'mw' ? -(f.laenge / 2 + f.zug.abstand + fo.laenge / 2) : f.laenge / 2 + f.zug.abstand + fo.laenge / 2;
    lkw.add(g2);
  }
  if (!kameraNeu) return;
  const L = f.laenge, H = f.hoehe;
  kamera3d.position.set(-L * 0.45 - (f.zug ? 4 : 0), 4 + L * 0.35, 6 + L * 0.8);
  steuer3d.target.set(L * 0.05, H, 0);
  steuer3d.update();
  rahmeOben();
}

// Draufsicht so einrichten, dass die Breite gut lesbar ist und die Stirnwand oben steht
export function rahmeOben(mitteX) {
  const { laenge: L, breite: B } = fahrzeug();
  const { clientWidth: w, clientHeight: h } = behaelter;
  // Breite der Fläche plus Rand für Meterzahlen und Übersicht; auf breiten Bildschirmen höchstens 130 px/m
  const pxM = Math.min(w / (B + 1.1), 130);
  const zoom = Math.max(HOEHE_OBEN / (L + 1.5), (pxM * HOEHE_OBEN) / Math.max(h, 1));
  kameraOben.zoom = zoom;
  kameraOben.updateProjectionMatrix();
  const sichtbar = HOEHE_OBEN / zoom;
  const x = mitteX ?? L / 2 - sichtbar / 2 + 0.7;
  setzeObenZiel(x);
}
export function setzeObenZiel(x) {
  const { laenge: L, hoehe: H } = fahrzeug();
  const tx = Math.min(Math.max(x, -L / 2), L / 2 + 1);
  steuerOben.target.set(tx, H, 0.1);
  kameraOben.position.set(tx, H + 50, 0.1);
  kameraOben.lookAt(steuerOben.target);
  steuerOben.update();
}

// Ladung, Hilfsmittel, Gurte
export const ladungGruppe = new THREE.Group();
welt.add(ladungGruppe);
export const objektGruppen = new Map(); // Objekt-ID → gezeichnete Gruppe (für die Fahrt-Simulation)
st.anklickbar = [];

// Übersicht der ganzen Fläche in der Draufsicht; Antippen springt dorthin
export const mini = document.getElementById('mini');
export const MINI_BREITE = 30;
export function baueMini() {
  if (st.ansicht !== 'oben') return;
  const { laenge: L, breite: B } = fahrzeug();
  const k = MINI_BREITE / B;
  mini.style.height = `${L * k}px`;
  const reihenfolge = { rhm: 0, palette: 1, ladung: 2 };
  const objekte = [...st.zustand.objekte].sort((a, b) => reihenfolge[a.typ] - reihenfolge[b.typ]);
  mini.innerHTML = objekte.map((o) => {
    const f = fussabdruck(o);
    const farbe = st.auswahl?.id === o.id ? '#ffc400' : css(FARBEN[o.art] ?? 0x999999);
    return `<i style="top:${(L / 2 - f.x1) * k}px;left:${(f.z0 + B / 2) * k}px;width:${Math.max(f.lz * k - 1, 1)}px;height:${Math.max(f.lx * k - 1, 1)}px;background:${farbe}"></i>`;
  }).join('') + '<u id="mini-sicht"></u>';
}
export function setzeMiniSicht() {
  const u = document.getElementById('mini-sicht');
  if (!u) return;
  const { laenge: L, breite: B } = fahrzeug();
  const k = MINI_BREITE / B;
  const halb = HOEHE_OBEN / kameraOben.zoom / 2;
  const oben = Math.max(0, (L / 2 - (steuerOben.target.x + halb)) * k), unten = Math.min(L * k, (L / 2 - (steuerOben.target.x - halb)) * k);
  u.style.top = `${oben}px`;
  u.style.height = `${Math.max(unten - oben, 4)}px`;
}
export function miniSprung(ev) {
  const r = mini.getBoundingClientRect();
  const { laenge: L } = fahrzeug();
  setzeObenZiel(L / 2 - ((ev.clientY - r.top) / r.height) * L);
}
mini.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); mini.setPointerCapture(ev.pointerId); miniSprung(ev); });
mini.addEventListener('pointermove', (ev) => { if (mini.hasPointerCapture(ev.pointerId)) miniSprung(ev); });

export let letzteHoehe = 0;
export function groesse() {
  const { clientWidth: w, clientHeight: h } = behaelter;
  renderer.setSize(w, h, false);
  kamera3d.aspect = w / h;
  kamera3d.updateProjectionMatrix();
  const a = w / Math.max(h, 1);
  if (letzteHoehe && h && h !== letzteHoehe) kameraOben.zoom *= letzteHoehe / h;
  letzteHoehe = h;
  Object.assign(kameraOben, { left: (-HOEHE_OBEN * a) / 2, right: (HOEHE_OBEN * a) / 2, top: HOEHE_OBEN / 2, bottom: -HOEHE_OBEN / 2 });
  kameraOben.updateProjectionMatrix();
}
new ResizeObserver(groesse).observe(behaelter);
// Draufsicht: nur vor und zurück verschieben (quer fest), Zoom zwischen ganzer Fläche und Nahansicht
export function begrenzeOben() {
  const { laenge: L, hoehe: H } = fahrzeug();
  // ganz heraus: ganze Fläche samt Überstand in der Höhe sichtbar
  steuerOben.minZoom = HOEHE_OBEN / (L + 2 + (st.uebermass?.ueberHinten ?? 0));
  if (kameraOben.zoom < steuerOben.minZoom) { kameraOben.zoom = steuerOben.minZoom; kameraOben.updateProjectionMatrix(); }
  const halb = HOEHE_OBEN / kameraOben.zoom / 2;
  const vorn = L / 2 + 1.2 - halb, hinten = -L / 2 - 0.8 - (st.uebermass?.ueberHinten ?? 0) + halb;
  const x = vorn < hinten ? (vorn + hinten) / 2 : Math.min(Math.max(steuerOben.target.x, hinten), vorn);
  steuerOben.target.set(x, H, 0.1);
  kameraOben.position.set(x, H + 50, 0.1);
}
