// Antippen und Ziehen in der Ansicht, Einrasten, Ansicht umschalten
import * as THREE from 'three';
import { UEBERSTAND_MAX, ziehGruppe, stellplaetze, stufeSetzen, ueberschneidung } from '../aktionen.js';
import { fussabdruck, naechsterZurrpunkt } from '../modell.js';
import { aendere, aktualisiere, aktualisiereBald } from './anzeige.js';
import { fahrt } from './fahrtsim.js';
import { st } from './geteilt.js';
import { direktAbstand, kopfAbstand } from './leiste.js';
import { behaelter, groesse, kamera, mini, rahmeOben, renderer, setzeObenZiel, sonne, steuer3d, steuerOben, steuerung } from './szene.js';
import { platzAntippen } from './zeichnen.js';
import { fahrzeug, gewaehltesObjekt, gurt, objekt } from './zustand.js';

// ---------- Ziehen in der Ansicht ----------
export const strahl = new THREE.Raycaster();
export const zeiger = new THREE.Vector2();
export let ziehen = null;
export let druck = null;

export function treffe(ev, y) {
  const r = renderer.domElement.getBoundingClientRect();
  zeiger.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  strahl.setFromCamera(zeiger, kamera());
  return { treffer: strahl.intersectObjects(st.anklickbar, false)[0], punkt: strahl.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3()) };
}

export const RASTER = 0.05, MAGNET = 0.08;
export function einrasten(o, bewegt) {
  const { laenge: L, breite: B } = fahrzeug();
  if (st.platzMuster) {
    const naechster = stellplaetze(fahrzeug(), st.platzMuster).reduce((a, p) => (Math.hypot(p.x - o.x, p.z - o.z) < Math.hypot(a.x - o.x, a.z - o.z) ? p : a));
    if (Math.hypot(naechster.x - o.x, naechster.z - o.z) < 0.35) { o.x = naechster.x; o.z = naechster.z; return; }
  }
  o.x = Math.round(o.x / RASTER) * RASTER;
  o.z = Math.round(o.z / RASTER) * RASTER;
  let f = fussabdruck(o);
  const kandX = [[f.x1, L / 2], [f.x0, -L / 2]], kandZ = [[f.z1, B / 2], [f.z0, -B / 2]];
  for (const a of st.zustand.objekte) {
    if (bewegt.has(a.id)) continue;
    const fa = fussabdruck(a);
    if (o.x > fa.x0 && o.x < fa.x1 && o.z > fa.z0 && o.z < fa.z1) {
      // über einer Palette/Ladung: auf deren Mitte einrasten
      kandX.push([o.x, a.x]);
      kandZ.push([o.z, a.z]);
    } else {
      kandX.push([f.x1, fa.x0], [f.x0, fa.x1]);
      kandZ.push([f.z1, fa.z0], [f.z0, fa.z1]);
    }
  }
  const sprung = (kand) => kand.map(([ist, soll]) => soll - ist).filter((d) => Math.abs(d) < MAGNET).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 0;
  o.x += sprung(kandX);
  o.z += sprung(kandZ);
  f = fussabdruck(o);
  // vorne bis zur Stirnwand, hinten und seitlich darf Ladung überstehen
  const hinten = -L / 2 - UEBERSTAND_MAX.hinten, quer = B / 2 + UEBERSTAND_MAX.seitlich;
  o.x += Math.max(0, hinten - f.x0) - Math.max(0, f.x1 - L / 2);
  o.z += Math.max(0, Math.min(-quer - f.z0, 0)) - Math.max(0, f.z1 - quer);
}

// Erfasst den Druck vor der Kamerasteuerung, damit Ziehen die Ansicht nicht bewegt
// Nur das ausgewählte Teil lässt sich ziehen. Ein anderes Teil wird beim Loslassen (Antippen) ausgewählt;
// bis dahin bewegt die Geste die Ansicht. Kommt ein zweiter Finger dazu, wird das Ziehen abgebrochen.
export let tippZiel = null;
export const aktiveZeiger = new Set();
export function brichZiehenAb() {
  if (!ziehen) return;
  for (const [id, p] of ziehen.positionen) { const a = objekt(id); if (a) { a.x = p.x; a.z = p.z; } }
  const g = ziehen.ziel.art === 'gurt' ? gurt(ziehen.ziel.id) : null;
  if (g) { if (g.art === 'netzgurt') { if (ziehen.netzPunkt === 'unten') g.ankerX = ziehen.gurtX; else g.x = ziehen.gurtX; } else if (g.ankerX != null) g.ankerX = ziehen.gurtX; else if (g.art === 'kopf' || g.art === 'direkt') g.abstand = ziehen.gurtX; else g.x = ziehen.gurtX; }
  ziehen = null;
  steuerung().enabled = true;
  aktualisiere();
}

behaelter.addEventListener('pointerdown', (ev) => {
  if (ev.target !== renderer.domElement || fahrt) return;
  aktiveZeiger.add(ev.pointerId);
  if (aktiveZeiger.size > 1) { brichZiehenAb(); tippZiel = null; druck = null; return; }
  druck = { x: ev.clientX, y: ev.clientY };
  tippZiel = null;
  const { treffer } = treffe(ev, fahrzeug().hoehe);
  if (!treffer) return;
  const ziel = treffer.object.userData.ziel;
  if (ziel.art === 'platz' || st.auswahl?.id !== ziel.id) { tippZiel = ziel; return; }
  steuerung().enabled = false;
  // Ladung löst sich beim Ziehen von ihrer Unterlage (außer verbändert); die Unterlage bleibt stehen
  let gruppe = [], wurzel = null, unterlage = [];
  if (ziel.art === 'objekt') ({ gruppe, wurzel, unterlage } = ziehGruppe(st.zustand.objekte, st.ergebnis.lage, objekt(ziel.id)));
  const frei = new Set(unterlage.map((a) => a.id));
  const yEbene = fahrzeug().hoehe + (wurzel ? st.ergebnis.lage.get(wurzel.id).y : 0);
  const { punkt } = treffe(ev, yEbene);
  // Netzgurt: den Punkt ziehen, der näher am Finger ist (oben am Netzrand oder unten am Zurrpunkt)
  let netzPunkt = null;
  if (ziel.art === 'gurt' && gurt(ziel.id).art === 'netzgurt') {
    const info = st.ergebnis.gurte.find((i) => i.id === ziel.id), H = fahrzeug().hoehe;
    const r = renderer.domElement.getBoundingClientRect();
    const bild = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(kamera()); return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height }; };
    const abstand = (p) => Math.hypot(p.x - ev.clientX, p.y - ev.clientY);
    const oben = Math.min(...info.seiten.map((sd) => abstand(bild(info.x, H + info.yRand, sd.zR))));
    const unten = Math.min(...info.seiten.map((sd) => abstand(bild(info.ankerX, H, sd.zA))));
    netzPunkt = unten < oben ? 'unten' : 'oben';
  }
  ziehen = { ziel, wurzel, yEbene, start: punkt, bewegt: false, netzPunkt, frei, schonUeberschnitten: gruppe.length > 0 && !!ueberschneidung(st.zustand.objekte, new Set(gruppe.map((a) => a.id)), frei), positionen: new Map(gruppe.map((a) => [a.id, { x: a.x, z: a.z }])), gurtX: netzPunkt === 'unten' ? st.ergebnis.gurte.find((i) => i.id === ziel.id).ankerX : ziel.art === 'gurt' ? (gurt(ziel.id).art === 'kopf' || gurt(ziel.id).art === 'direkt' ? gurt(ziel.id).ankerX ?? gurt(ziel.id).abstand : gurt(ziel.id).x) : 0 };
  renderer.domElement.setPointerCapture(ev.pointerId);
}, { capture: true });

renderer.domElement.addEventListener('pointermove', (ev) => {
  if (!ziehen || !ziehen.start) return;
  if (!ziehen.bewegt && Math.hypot(ev.clientX - druck.x, ev.clientY - druck.y) < 4) return; // Antippen nicht als Ziehen werten
  ziehen.bewegt = true;
  const { punkt } = treffe(ev, ziehen.yEbene);
  if (!punkt) return;
  const dx = punkt.x - ziehen.start.x, dz = punkt.z - ziehen.start.z;
  if (ziehen.ziel.art === 'gurt' && gurt(ziehen.ziel.id).ankerX != null) {
    gurt(ziehen.ziel.id).ankerX = naechsterZurrpunkt(fahrzeug().laenge, ziehen.gurtX + dx);
  } else if (ziehen.ziel.art === 'gurt' && gurt(ziehen.ziel.id).art === 'direkt') {
    const g = gurt(ziehen.ziel.id);
    g.abstand = direktAbstand(Math.round((ziehen.gurtX + dx * (g.ecke[0] === 'v' ? 1 : -1)) / RASTER) * RASTER);
  } else if (ziehen.ziel.art === 'gurt' && gurt(ziehen.ziel.id).art === 'kopf') {
    const g = gurt(ziehen.ziel.id);
    g.abstand = kopfAbstand(Math.round((ziehen.gurtX + dx * (g.seite === 'vorne' ? -1 : 1)) / RASTER) * RASTER);
  } else if (ziehen.ziel.art === 'gurt' && ziehen.netzPunkt === 'unten') {
    const L = fahrzeug().laenge;
    gurt(ziehen.ziel.id).ankerX = Math.min(Math.max(Math.round((ziehen.gurtX + dx) / RASTER) * RASTER, -L / 2), L / 2);
  } else if (ziehen.ziel.art === 'gurt') {
    const L = fahrzeug().laenge;
    gurt(ziehen.ziel.id).x = Math.min(Math.max(Math.round((ziehen.gurtX + dx) / RASTER) * RASTER, -L / 2), L / 2);
  } else {
    const w = ziehen.wurzel, s = ziehen.positionen.get(w.id);
    w.x = s.x + dx; w.z = s.z + dz;
    const ids = new Set(ziehen.positionen.keys());
    einrasten(w, ids);
    let vx = w.x - s.x, vz = w.z - s.z;
    const setze = (x, z) => { for (const [id, p] of ziehen.positionen) { const a = objekt(id); a.x = p.x + x; a.z = p.z + z; } };
    setze(vx, vz);
    // nicht in andere Teile hineinschieben: sonst nur längs oder nur quer weiter (an der Kante entlang), sonst stehen bleiben
    if (!ziehen.schonUeberschnitten && ueberschneidung(st.zustand.objekte, ids, ziehen.frei)) {
      const l = ziehen.letzt ?? { vx: 0, vz: 0 };
      const frei = [[vx, l.vz], [l.vx, vz], [l.vx, l.vz]].find(([x, z]) => { setze(x, z); return !ueberschneidung(st.zustand.objekte, ids, ziehen.frei); }) ?? [l.vx, l.vz];
      [vx, vz] = frei;
      setze(vx, vz);
    }
    ziehen.letzt = { vx, vz };
  }
  aktualisiereBald();
});

export function zeigerHoch(ev) {
  aktiveZeiger.delete(ev.pointerId);
  if (ziehen) {
    const bewegt = ziehen.bewegt;
    if (bewegt && ziehen.wurzel) stufeSetzen(st.zustand.objekte, [...ziehen.positionen.keys()].map(objekt).filter(Boolean), ziehen.wurzel);
    ziehen = null;
    steuerung().enabled = true;
    if (bewegt) aendere();
  } else if (druck && Math.hypot(ev.clientX - druck.x, ev.clientY - druck.y) < 6) {
    // Antippen: anderes Teil auswählen, ins Leere tippen hebt die Auswahl auf
    if (tippZiel?.art === 'platz') platzAntippen(tippZiel.nr);
    else if (tippZiel) { st.auswahl = { ...tippZiel }; aktualisiere(); }
    else if (st.auswahl) { st.auswahl = null; aktualisiere(); }
  }
  druck = null;
  tippZiel = null;
}
renderer.domElement.addEventListener('pointerup', zeigerHoch);
renderer.domElement.addEventListener('pointercancel', (ev) => { aktiveZeiger.delete(ev.pointerId); brichZiehenAb(); druck = null; tippZiel = null; });

// ---------- Ansicht umschalten ----------
export function setzeAnsicht(neu, erstesMal = false) {
  st.ansicht = neu;
  try { localStorage.setItem('lasi3d-ansicht', neu); } catch { /* egal */ }
  steuer3d.enabled = neu === '3d';
  steuerOben.enabled = neu === 'oben';
  sonne.castShadow = neu === '3d';
  document.body.classList.toggle('oben', neu === 'oben');
  mini.hidden = neu !== 'oben';
  for (const b of document.querySelectorAll('[data-ansicht]')) b.classList.toggle('an', b.dataset.ansicht === neu);
  // nach der Größenänderung der Ansicht neu einrichten
  requestAnimationFrame(() => {
    groesse();
    if (neu === 'oben') {
      const o = gewaehltesObjekt();
      if (erstesMal) rahmeOben(); else if (o) setzeObenZiel(o.x);
    }
    aktualisiere();
  });
}
document.querySelector('.ansicht').addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-ansicht]')?.dataset.ansicht;
  if (a && a !== st.ansicht) setzeAnsicht(a);
});
