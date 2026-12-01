// Ladung, Gurte, Bänder, Stellplätze, Ladereihen, Maßkette, Schwerpunkt und Übermaß in die Szene zeichnen
import * as THREE from 'three';
import { bewegGruppe, platzFrei, stellplaetze } from '../aktionen.js';
import { HILFSMITTEL } from '../daten.js';
import { fussabdruck } from '../modell.js';
import { GRENZEN } from '../uebermass.js';
import { aendere, aktualisiere } from './anzeige.js';
import { kasten, leere, linie, mat } from './bausteine.js';
import { fahrt } from './fahrtsim.js';
import { feld, gurtMat, zurrmittel } from './fenster.js';
import { st } from './geteilt.js';
import { baueBucht, baueDirekt, baueGurt, baueKopf, baueNetz, baueNetzgurt, setzeKontext } from './gurtbau.js';
import { $, laenge } from './hilfen.js';
import { ohneUeberschneidung } from './leiste.js';
import { baueMarken } from './marken.js';
import { baueObjekt as baueObjektTeil, setzeObjektKontext } from './objektbau.js';
import { baueMini, groesse, ladungGruppe, objektGruppen } from './szene.js';
import { anzeige, fahrzeug, gewaehltesObjekt, neueId, reihenGruppe } from './zustand.js';

// Hochkant-Palette: Deckseite zeigt zur angrenzenden Ladung (Ladung dahinter = Deck nach −x)
export function deckNachMinus(p) {
  const f = fussabdruck(p);
  const ueberlapp = (e) => e.einheit.f.z0 < f.z1 && f.z0 < e.einheit.f.z1;
  const davor = st.ergebnis.ergebnisse.some((e) => ueberlapp(e) && Math.abs(e.einheit.f.x0 - f.x1) <= 0.05);
  const dahinter = st.ergebnis.ergebnisse.some((e) => ueberlapp(e) && Math.abs(e.einheit.f.x1 - f.x0) <= 0.05);
  return dahinter && !davor;
}

export const ECKEN = { vl: 'vorne links', vr: 'vorne rechts', hl: 'hinten links', hr: 'hinten rechts' };

// Ladung zeichnen: Teil bauen lassen und in die Szene hängen
export function baueObjekt(o, y, status, gewaehlt, deckNach = false) {
  const g = baueObjektTeil(o, y, status, gewaehlt, deckNach);
  ladungGruppe.add(g);
  objektGruppen.set(o.id, g);
}
// Kontext für die Bausteine (vor jedem Zeichnen, weil anklickbar neu angelegt wird)
export function zeichenKontext() {
  const k = { gruppe: ladungGruppe, anklickbar: st.anklickbar, f: fahrzeug(), ansicht: st.ansicht, ergebnis: st.ergebnis, gurtMat, zurrmittel };
  setzeKontext(k);
  setzeObjektKontext(k);
}
export function zeichne() {
  leere(ladungGruppe);
  objektGruppen.clear();
  st.anklickbar = [];
  zeichenKontext();
  const status = new Map();
  for (const e of st.ergebnis.ergebnisse) for (const m of e.einheit.mitglieder) status.set(m.id, e.ok);
  for (const m of st.uebermass.meldungen) if (m.id) status.set(m.id, false);
  for (const h of st.ergebnis.hinweise) if (h.art === 'lose') status.set(h.id, false);
  const reiheIds = new Set(reihenGruppe().map((a) => a.id));
  for (const o of st.zustand.objekte) {
    const gew = (st.auswahl?.art === 'objekt' && st.auswahl.id === o.id) || (st.auswahl?.art === 'reihe' && reiheIds.has(o.id));
    baueObjekt(o, st.ergebnis.lage.get(o.id).y, o.typ !== 'rhm' ? status.get(o.id) : undefined, gew, o.hochkant && deckNachMinus(o));
  }
  baueBaender();
  for (const g of st.zustand.gurte) {
    const info = st.ergebnis.gurte.find((i) => i.id === g.id), gew = st.auswahl?.art === 'gurt' && st.auswahl.id === g.id;
    const vorher = ladungGruppe.children.length;
    if (g.art === 'netz') baueNetz(g, info, gew); else if (g.art === 'netzgurt') baueNetzgurt(g, info, gew); else if (g.art === 'kopf') baueKopf(g, info, gew); else if (g.art === 'direkt') baueDirekt(g, info, gew); else if (g.art === 'bucht') baueBucht(g, info, gew); else baueGurt(g, info, gew);
    for (const k of ladungGruppe.children.slice(vorher)) k.userData.gurt = g.id; // Teile des Gurts merken
  }
  if (anzeige.reihen) baueReihen();
  if (anzeige.kette) baueMasskette();
  bauePlaetze();
  baueAchslast();
  baueUebermass();
  baueMarken();
  baueMini();
}

// Verbänderte EPAL: zwei Umreifungsbänder um Palette und Ladung
export const bandMat = new THREE.MeshStandardMaterial({ color: 0x1fa25a, roughness: 0.5 });
export function baueBaender() {
  const H = fahrzeug().hoehe, lage = st.ergebnis.lage;
  for (const p of st.zustand.objekte) {
    if (p.typ !== 'palette' || !p.verbaendert || p.hochkant) continue;
    const ueber = st.zustand.objekte.filter((o) => { for (let t = lage.get(o.id)?.traeger; t; t = lage.get(t.id)?.traeger) if (t.id === p.id) return true; return false; });
    if (!ueber.some((o) => o.typ === 'ladung')) continue;
    const fs = [p, ...ueber].map(fussabdruck);
    const f = { x0: Math.min(...fs.map((a) => a.x0)), x1: Math.max(...fs.map((a) => a.x1)), z0: Math.min(...fs.map((a) => a.z0)), z1: Math.max(...fs.map((a) => a.z1)) };
    const y0 = H + lage.get(p.id).y + 0.02, y1 = H + Math.max(...ueber.map((o) => lage.get(o.id).y + o.h)) + 0.006;
    const laengs = f.x1 - f.x0 >= f.z1 - f.z0; // Bänder quer zur langen Seite
    const [a0, a1, q0, q1] = laengs ? [f.x0, f.x1, f.z0 - 0.006, f.z1 + 0.006] : [f.z0, f.z1, f.x0 - 0.006, f.x1 + 0.006];
    for (const t of [0.25, 0.75]) {
      const a = a0 + (a1 - a0) * t, d = 0.032, dick = 0.008;
      const teile = [[q1 - q0, dick, (q0 + q1) / 2, y1], [dick, y1 - y0, q0, (y0 + y1) / 2], [dick, y1 - y0, q1, (y0 + y1) / 2]];
      for (const [lq, hy, q, y] of teile) {
        const m = laengs ? kasten(d, hy, lq, bandMat, a, y, q) : kasten(lq, hy, d, bandMat, q, y, a);
        m.castShadow = false;
        ladungGruppe.add(m);
      }
    }
  }
}

// EPAL-Stellplätze: freie Plätze als helle Felder zum Antippen
export const platzMat = new THREE.MeshBasicMaterial({ color: 0x7fd3a8, transparent: true, opacity: 0.45, depthWrite: false });
export const platzRand = new THREE.LineBasicMaterial({ color: 0x2e8a5c });
export function freiePlaetze() {
  return st.platzMuster ? stellplaetze(fahrzeug(), st.platzMuster).filter((p) => platzFrei(p, st.zustand.objekte)) : [];
}
export function bauePlaetze() {
  const H = fahrzeug().hoehe;
  for (const p of freiePlaetze()) {
    const feld = new THREE.Mesh(new THREE.BoxGeometry(p.lx - 0.06, 0.006, p.lz - 0.06), platzMat);
    feld.position.set(p.x, H + 0.004, p.z);
    feld.userData.ziel = { art: 'platz', id: `platz-${p.nr}`, nr: p.nr };
    st.anklickbar.push(feld);
    ladungGruppe.add(feld);
    const rand = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(p.lx - 0.06, 0.006, p.lz - 0.06)), platzRand);
    rand.position.copy(feld.position);
    ladungGruppe.add(rand);
  }
}
export const epalVorlage = () => HILFSMITTEL.find((v) => v.art === 'europalette');
export function neueEpal(p) {
  const o = { ...epalVorlage(), id: neueId('o'), x: p.x, z: p.z, drehung: p.drehung, mu: 0 };
  st.zustand.objekte.push(o);
  return o;
}
// Platz angetippt: ausgewähltes Teil dorthin, sonst eine EPAL hinstellen
export function platzAntippen(nr) {
  const p = stellplaetze(fahrzeug(), st.platzMuster).find((x) => x.nr === nr);
  if (!p) return;
  const sel = gewaehltesObjekt();
  if (sel && sel.typ !== 'rhm') {
    const { wurzel, gruppe } = bewegGruppe(st.zustand.objekte, st.ergebnis.lage, sel);
    // leere EPAL dreht sich passend zum Platz, sonst bleibt die Drehung
    if (wurzel.art === 'europalette' && !wurzel.hochkant && gruppe.length === 1) wurzel.drehung = p.drehung;
    const dx = p.x - wurzel.x, dz = p.z - wurzel.z;
    ohneUeberschneidung(gruppe, () => { for (const a of gruppe) { a.x = Math.round((a.x + dx) * 1000) / 1000; a.z = Math.round((a.z + dz) * 1000) / 1000; } });
  } else neueEpal(p);
  aendere();
}
export function zeigePlatzleiste() {
  const bar = $('platzleiste');
  if (!st.platzMuster || fahrt) { bar.hidden = true; return; }
  const alle = stellplaetze(fahrzeug(), 'laengs').length, quer = stellplaetze(fahrzeug(), 'quer').length;
  const frei = freiePlaetze().length;
  bar.hidden = false;
  bar.innerHTML = `<div class="platzzeile"><b>Stellplätze</b>
      <div class="chips"><button type="button" data-muster="laengs" class="${st.platzMuster === 'laengs' ? 'an' : ''}">längs ${alle}</button><button type="button" data-muster="quer" class="${st.platzMuster === 'quer' ? 'an' : ''}">quer ${quer}</button></div>
      <span class="werte">${frei} frei</span></div>
    <div class="platzzeile"><span class="werte">Platz antippen: EPAL hin (Ausgewähltes dorthin)</span>
      <button type="button" data-platz-aktion="fuellen" ${frei ? '' : 'disabled'}>Alle füllen</button><button type="button" class="leise" data-platz-aktion="fertig">Fertig</button></div>`;
}
export function setzePlatzMuster(m) {
  st.platzMuster = m;
  try { localStorage.setItem('lasi3d-plaetze', m ?? ''); } catch { /* egal */ }
  aktualisiere();
}

// Ladereihen: Streifen im Wechsel auf der Ladefläche unter der Ladung
export const REIHENFARBEN = [0x4f9dde, 0x58c08a];
// Maßkette links neben der Fläche: Stirnwand – Ladereihen – Lücken – Heck
export function masskettenPunkte() {
  const L = fahrzeug().laenge / 2;
  const punkte = [{ x: L, name: 'Stirnwand' }];
  for (const r of [...st.reihen].sort((a, b) => b.x1 - a.x1)) punkte.push({ x: Math.min(r.x1, L), reihe: r }, { x: Math.max(r.x0, -L), ende: r });
  punkte.push({ x: -L, name: 'Heck' });
  const teile = [];
  for (let i = 0; i < punkte.length - 1; i++) {
    const a = punkte[i], b = punkte[i + 1], laenge = a.x - b.x;
    if (laenge < 0.005) continue;
    teile.push({ x0: b.x, x1: a.x, laenge, reihe: a.reihe });
  }
  return teile;
}
export function baueMasskette() {
  const { breite: B, hoehe: H } = fahrzeug();
  const z = B / 2 + 0.3, m = mat(0x1d2420);
  for (const t of masskettenPunkte()) {
    ladungGruppe.add(kasten(t.laenge, 0.01, 0.015, m, (t.x0 + t.x1) / 2, H + 0.02, z));
    for (const x of [t.x0, t.x1]) ladungGruppe.add(kasten(0.015, 0.01, 0.16, m, x, H + 0.02, z));
  }
}
export function baueReihen() {
  const { breite: B, hoehe: H } = fahrzeug();
  for (const r of st.reihen) {
    const farbe = REIHENFARBEN[(r.nr - 1) % 2];
    const streifen = kasten(r.x1 - r.x0 - 0.04, 0.004, B - 0.04, mat(farbe, { transparent: true, opacity: 0.45, depthWrite: false }), (r.x0 + r.x1) / 2, H + 0.003, 0);
    streifen.castShadow = false;
    ladungGruppe.add(streifen);
    // farbiger Balken auf beiden Außenrahmen, damit die Reihe auch unter der Ladung sichtbar ist
    for (const seite of [-1, 1]) ladungGruppe.add(kasten(r.x1 - r.x0 - 0.06, 0.03, 0.07, mat(farbe), (r.x0 + r.x1) / 2, H + 0.015, seite * (B / 2 + 0.035)));
  }
}

// Schwerpunkt der Ladung und überladene Achsen (rot um die Räder)
// Schwerpunkt-Kennzeichen (Verpackungskennzeichen nach ISO 7000-0627): Kreis aus vier Bogenstücken mit Fadenkreuz
export function zeichneSchwerpunktZeichen(ctx, g, farbe = '#000') {
  const c = g / 2, r = g * 0.27, dicke = g * 0.095;
  ctx.strokeStyle = farbe;
  ctx.lineWidth = dicke;
  ctx.lineCap = 'butt';
  for (let k = 0; k < 4; k++) {
    const mitte = (k * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(c, c, r, mitte - Math.PI * 0.19, mitte + Math.PI * 0.19);
    ctx.stroke();
  }
  ctx.lineWidth = g * 0.04;
  ctx.beginPath();
  ctx.moveTo(c - g * 0.42, c); ctx.lineTo(c + g * 0.42, c);
  ctx.moveTo(c, c - g * 0.42); ctx.lineTo(c, c + g * 0.42);
  ctx.stroke();
}
export const SCHWERPUNKT_SVG = (groesse = 16) => `<svg class="sp-zeichen" width="${groesse}" height="${groesse}" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor"><path stroke-width="14" d="M36.5 26.6A27 27 0 0 1 63.5 26.6M73.4 36.5A27 27 0 0 1 73.4 63.5M63.5 73.4A27 27 0 0 1 36.5 73.4M26.6 63.5A27 27 0 0 1 26.6 36.5"/><path stroke-width="6" d="M6 50H94M50 6V94"/></g></svg>`;
export let schwerpunktTextur = null;
export function spTextur() {
  if (schwerpunktTextur) return schwerpunktTextur;
  const g = 256, leinwand = document.createElement('canvas');
  leinwand.width = leinwand.height = g;
  const ctx = leinwand.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, g, g);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, g - 6, g - 6);
  zeichneSchwerpunktZeichen(ctx, g);
  schwerpunktTextur = new THREE.CanvasTexture(leinwand);
  schwerpunktTextur.colorSpace = THREE.SRGBColorSpace;
  return schwerpunktTextur;
}

export function baueAchslast() {
  const { breite: B, hoehe: H } = fahrzeug();
  const sp = st.achs.schwerpunkt;
  if (sp.masse > 0 && st.zeigeSchwerpunkt) {
    // Aufkleber flach auf der Ladefläche und ein Schild darüber, das immer zur Kamera zeigt
    const aufkleber = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spTextur() }));
    aufkleber.position.set(sp.x, H + 0.006, sp.z);
    ladungGruppe.add(aufkleber);
    // roter Strich senkrecht vom Schwerpunkt bis über die höchste Ladung, auch durch die Ladung sichtbar
    const oben = Math.max(0.6, ...st.zustand.objekte.map((o) => (st.ergebnis.lage.get(o.id)?.y ?? 0) + o.h)) + 0.35;
    const strich = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, oben, 12), new THREE.MeshBasicMaterial({ color: 0xe53935, depthTest: false, transparent: true }));
    strich.position.set(sp.x, H + oben / 2, sp.z);
    strich.renderOrder = 8;
    ladungGruppe.add(strich);
    const schild = new THREE.Sprite(new THREE.SpriteMaterial({ map: spTextur(), depthTest: false }));
    schild.scale.set(0.45, 0.45, 1);
    schild.position.set(sp.x, H + oben + 0.2, sp.z);
    schild.renderOrder = 9;
    ladungGruppe.add(schild);
  }
  const rot = mat(0xe53935, { transparent: true, opacity: 0.35, depthWrite: false });
  for (const a of st.achs.achsen) if (!a.ok) for (const x of a.raeder) ladungGruppe.add(kasten(1.15, 1.15, B + 0.2, rot, x, 0.55, 0));
}

// Markierungen bei Übermaß: Fahne am Überstand, Maßlinie, rote Grenzflächen für Breite und Höhe
export function baueUebermass() {
  const { laenge: L, breite: B, hoehe: H } = fahrzeug();
  const rot = mat(0xd32f2f, { roughness: 0.6 });
  const grenze = mat(0xe53935, { transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
  const u = st.uebermass;
  if (u.ueberHinten > 0.005) {
    // Maßlinie auf Höhe der Ladefläche von der Kante bis zum Ende der Ladung
    const z = Math.min(Math.max(u.fahne?.z ?? 0, -B / 2), B / 2);
    ladungGruppe.add(kasten(u.ueberHinten, 0.02, 0.04, rot, -L / 2 - u.ueberHinten / 2, H - 0.05, z));
    for (const x of [-L / 2, -L / 2 - u.ueberHinten]) ladungGruppe.add(kasten(0.02, 0.18, 0.04, rot, x, H - 0.05, z));
  }
  if (u.fahne) {
    const { x, y, z } = u.fahne;
    ladungGruppe.add(kasten(0.02, 0.5, 0.02, mat(0x444444), x - 0.03, H + y + 0.05, z)); // Stab
    ladungGruppe.add(kasten(0.01, 0.3, 0.3, mat(0xff3b30, { emissive: 0x551010 }), x - 0.04, H + y + 0.13, z + 0.16)); // Fahne 30 × 30 cm
  }
  const x0 = -L / 2 - u.ueberHinten, laengeZone = L + u.ueberHinten;
  // Grenzlinien für Breite, auch in der Draufsicht sichtbar (immer obenauf gezeichnet)
  if (u.zuBreit) {
    const linie = new THREE.LineBasicMaterial({ color: 0xe53935, depthTest: false });
    for (const s of [-1, 1]) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x0, H + 0.02, s * GRENZEN.breite / 2), new THREE.Vector3(L / 2, H + 0.02, s * GRENZEN.breite / 2)]);
      const l = new THREE.Line(geo, linie);
      l.renderOrder = 10;
      ladungGruppe.add(l);
    }
  }
  if (u.zuBreit) {
    for (const s of [-1, 1]) {
      const ebene = new THREE.Mesh(new THREE.PlaneGeometry(laengeZone, GRENZEN.hoehe - 0.3), grenze);
      ebene.position.set(x0 + laengeZone / 2, (GRENZEN.hoehe + 0.3) / 2, s * GRENZEN.breite / 2);
      ladungGruppe.add(ebene);
    }
  }
  if (u.zuHoch) {
    const ebene = new THREE.Mesh(new THREE.PlaneGeometry(laengeZone, GRENZEN.breite), grenze);
    ebene.rotation.x = -Math.PI / 2;
    ebene.position.set(x0 + laengeZone / 2, GRENZEN.hoehe, 0);
    ladungGruppe.add(ebene);
  }
}
