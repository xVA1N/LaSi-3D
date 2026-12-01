// Beschriftungen über der Ansicht (Meter, Namen, Abstände, Warnungen)
import * as THREE from 'three';
import { abstandSeiten, abstandVorne, bewegGruppe, vereinigung } from '../aktionen.js';
import { fussabdruck } from '../modell.js';
import { GRENZEN } from '../uebermass.js';
import { einzelachsen } from './anzeige.js';
import { st } from './geteilt.js';
import { esc, laenge, zahl } from './hilfen.js';
import { HOEHE_OBEN, behaelter, kamera, kameraOben } from './szene.js';
import { SCHWERPUNKT_SVG, masskettenPunkte } from './zeichnen.js';
import { anzeige, fahrzeug, gewaehltesObjekt } from './zustand.js';

// ---------- Beschriftungen über der Ansicht ----------
export const markenFeld = document.getElementById('marken');
export let marken = [];
export const pxProMeter = () => (st.ansicht === 'oben' ? (behaelter.clientHeight * kameraOben.zoom) / HOEHE_OBEN : Infinity);

export function marke(klasse, html, punkt, nurOben = false) {
  const el = document.createElement('div');
  el.className = `marke ${klasse}`;
  el.innerHTML = html;
  markenFeld.append(el);
  marken.push({ el, punkt, nurOben, klasse });
}
export function baueMarken() {
  markenFeld.textContent = '';
  marken = [];
  const { laenge: L, breite: B, hoehe: H } = fahrzeug();
  if (st.ansicht === 'oben') {
    for (let m = 0; m <= Math.floor(L); m++) marke('meter', `${m} m`, new THREE.Vector3(L / 2 - m, H, -B / 2 - 0.12), true);
    marke('wand', '▲ Stirnwand · Fahrtrichtung', new THREE.Vector3(L / 2 + 0.9, H + 3.5, 0), true);
    if (anzeige.kette) for (const t of masskettenPunkte()) {
      marke(`kette ${t.reihe ? 'reihe' : 'luecke'}`, `${t.reihe ? `LR${t.reihe.nr} ` : ''}${laenge(t.laenge)}`, new THREE.Vector3((t.x0 + t.x1) / 2, H, B / 2 + 0.24), true);
    }
    for (const o of st.zustand.objekte) {
      if (o.typ !== 'ladung') continue;
      const kurz = o.name.split(/[ ,]/)[0];
      marke('name', `${esc(kurz)}<small>${zahl(o.masse, 0)} kg</small>`, new THREE.Vector3(o.x, H + st.ergebnis.lage.get(o.id).y + o.h, o.z), true);
    }
  }
  // Schild in der vorderen rechten Ecke der Reihe, damit es die Namen in der Mitte nicht verdeckt
  if (anzeige.reihen) for (const r of st.reihen) marke(`reihe r${(r.nr - 1) % 2}`, `LR${r.nr}`, new THREE.Vector3(r.x1 - 0.1, H, B / 2 - 0.05));
  if (st.uebermass.ueberHinten > 0.005) {
    const z = Math.min(Math.max(st.uebermass.fahne?.z ?? 0, -B / 2), B / 2);
    marke(st.uebermass.ueberHinten > GRENZEN.kennzeichnungAb ? 'warnung' : 'mass', `Überstand ${laenge(st.uebermass.ueberHinten)}`, new THREE.Vector3(-L / 2 - st.uebermass.ueberHinten / 2, H, z));
  }
  const seitlich = Math.max(st.uebermass.ueberLinks, st.uebermass.ueberRechts);
  if (seitlich > 0.005) {
    // am Teil, das am weitesten übersteht
    const rechts = st.uebermass.ueberRechts >= st.uebermass.ueberLinks;
    const teil = st.zustand.objekte.reduce((a, b) => {
      const fa = fussabdruck(a), fb = fussabdruck(b);
      return (rechts ? fb.z1 > fa.z1 : fb.z0 < fa.z0) ? b : a;
    });
    const f = fussabdruck(teil);
    marke(st.uebermass.zuBreit ? 'warnung' : 'mass', `seitlich ${laenge(seitlich)} · Breite ${zahl(st.uebermass.breite, 2)} m`,
      new THREE.Vector3(teil.x, H + st.ergebnis.lage.get(teil.id).y + teil.h, rechts ? f.z1 : f.z0));
  }
  if (st.achs.schwerpunkt.masse > 0 && st.zeigeSchwerpunkt && st.ansicht === '3d') marke('mass', `${SCHWERPUNKT_SVG(14)} Schwerpunkt`, new THREE.Vector3(st.achs.schwerpunkt.x, H + Math.max(0.6, ...st.zustand.objekte.map((o) => (st.ergebnis.lage.get(o.id)?.y ?? 0) + o.h)) + 0.85, st.achs.schwerpunkt.z));
  for (const a of st.achs.achsen) if (!a.ok) marke('warnung', `${a.name}: ${zahl(a.last / 1000, 1)} t`, new THREE.Vector3(a.x, 1.3, B / 2));
  if (anzeige.achsen) for (const a of einzelachsen()) marke(`achsnr ${a.last > a.max + 1e-6 ? 'zu' : ''}`, a.nr, new THREE.Vector3(a.x, 0.5, B / 2 + 0.05));
  if (anzeige.achsen && st.achs.zapfen) marke('achsnr zapfen', '⊙', new THREE.Vector3(st.achs.zapfen.x, H - 0.3, B / 2 + 0.05));
  if (st.uebermass.zuHoch) marke('warnung', `Höhe ${zahl(st.uebermass.hoehe, 2)} m`, new THREE.Vector3(0, GRENZEN.hoehe, 0));
  const o = gewaehltesObjekt();
  if (o) {
    const a = abstandVorne(st.zustand.objekte, st.ergebnis.lage, o, fahrzeug());
    const u = vereinigung(bewegGruppe(st.zustand.objekte, st.ergebnis.lage, o).gruppe);
    const davor = a.bis && (a.bis.typ === 'ladung' ? a.bis : st.zustand.objekte.find((x) => x.typ === 'ladung' && bewegGruppe(st.zustand.objekte, st.ergebnis.lage, x).gruppe.includes(a.bis)) ?? a.bis);
    const text = a.bis
      ? `↑ ${laenge(a.abstand)} bis ${esc(davor.name.split(/[ ,]/)[0])}<br>${laenge(a.stirnwand)} bis Stirnwand`
      : `↑ ${laenge(a.stirnwand)} bis Stirnwand`;
    marke('abstand', text, new THREE.Vector3(u.x1, H + st.ergebnis.lage.get(o.id).y + o.h, (u.z0 + u.z1) / 2));
    // Abstand zur linken und rechten Bordkante, mittig in der Lücke
    const s = abstandSeiten(st.zustand.objekte, st.ergebnis.lage, o, fahrzeug());
    const xm = (u.x0 + u.x1) / 2;
    const seite = (v, z) => marke('seite', v >= 0 ? `↔ ${laenge(v)}` : `${laenge(-v)} über`, new THREE.Vector3(xm, H + 0.02, z));
    seite(s.links, s.links >= 0 ? (-B / 2 + u.z0) / 2 : u.z0);
    seite(s.rechts, s.rechts >= 0 ? (B / 2 + u.z1) / 2 : u.z1);
  }
  setzeMarken();
}
export const projektion = new THREE.Vector3();
export function setzeMarken() {
  const w = behaelter.clientWidth, h = behaelter.clientHeight;
  const klein = pxProMeter() < 45;
  for (const m of marken) {
    projektion.copy(m.punkt).project(kamera());
    const x = ((projektion.x + 1) / 2) * w, y = ((1 - projektion.y) / 2) * h;
    const weg = projektion.z > 1 || x < -100 || x > w + 100 || y < -50 || y > h + 50 || (m.nurOben && st.ansicht !== 'oben') || (klein && m.klasse === 'name');
    m.el.style.display = weg ? 'none' : '';
    if (weg) continue;
    const halb = m.el.offsetWidth / 2;
    const links = m.klasse === 'abstand' ? Math.min(Math.max(x, 8), w - m.el.offsetWidth - 8)
      : m.klasse === 'warnung' || m.klasse === 'mass' ? Math.min(Math.max(x, halb + 8), w - halb - 8) : x;
    m.el.style.left = `${links}px`;
    m.el.style.top = `${m.klasse === 'abstand' ? Math.max(y, m.el.offsetHeight + 56) : y}px`;
  }
}
