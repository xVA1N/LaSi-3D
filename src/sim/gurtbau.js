// Zurrmittel in 3D: Niederzurrgurt, Kopfschlinge/Kopflashing, Direkt- und Buchtlashing, LaSi-Netz mit Netzgurten.
// Gezeichnet wird in den Kontext K (Gruppe, antippbare Flächen, Fahrzeug, Ansicht), den main.js vor dem Zeichnen setzt.
import * as THREE from 'three';
import { ankerZ } from '../modell.js';
import { mat, kasten, band, mangelMat, unsichtbar, FARBEN } from './bausteine.js';

let K = null;
/** Zeichen-Kontext setzen: { gruppe, anklickbar, f, ansicht, ergebnis, gurtMat, zurrmittel } */
export function setzeKontext(k) { K = k; }

/**
 * Gurtweg (Punkte [z, y] der oberen Hülle, von links nach rechts) um `e` nach außen versetzen, damit der Gurt
 * auf der Ladung liegt und nicht in ihr: jede Ecke entlang der mittleren Außennormale der angrenzenden Stücke.
 * Die Zurrpunkte (Anfang und Ende) bleiben, wo sie sind.
 */
export function aussen(weg, e) {
  const normale = (a, b) => { const dz = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dz, dy) || 1; return [-dy / n, dz / n]; };
  return weg.map(([z, y], i) => {
    if (i === 0 || i === weg.length - 1) return [z, y];
    const n1 = normale(weg[i - 1], weg[i]), n2 = normale(weg[i], weg[i + 1]);
    const nz = n1[0] + n2[0], ny = n1[1] + n2[1], n = Math.hypot(nz, ny) || 1;
    // an einer Ecke so weit, dass beide angrenzenden Stücke den Abstand e haben
    const k = e / Math.max(0.5, (nz * n1[0] + ny * n1[1]) / n);
    return [z + (nz / n) * k, y + (ny / n) * k];
  });
}

export function baueGurt(g, info, gewaehlt) {
  const { breite: B, hoehe: H } = K.f;
  const e = 0.012;
  const liegt = info.getroffen.length > 0;
  // straff über die Kanten (obere konvexe Hülle), knapp außerhalb der Ladung gezeichnet
  const punkte = liegt ? aussen(info.weg, e) : [[-B / 2, 0.02], [B / 2, 0.02]];
  const v = punkte.map(([z, y]) => new THREE.Vector3(g.x, H + y, z));
  const material = gewaehlt ? mat(0xffc400, { emissive: 0x664400 }) : info.mangel ? mangelMat : K.gurtMat(g);
  for (let i = 0; i < v.length - 1; i++) {
    const sichtbar = band(v[i], v[i + 1], material, K.ansicht === 'oben' ? 0.07 : 0.05);
    sichtbar.castShadow = true;
    K.gruppe.add(sichtbar);
    const treffer = band(v[i], v[i + 1], unsichtbar, 0.3, 0.2); // breitere Fläche zum Antippen
    treffer.userData.ziel = { art: 'gurt', id: g.id };
    K.anklickbar.push(treffer);
    K.gruppe.add(treffer);
  }
  const ratsche = (a, b) => { const r = a.clone().lerp(b, 0.35); K.gruppe.add(kasten(0.09, 0.13, 0.06, mat(0x8a949c, { metalness: 0.6, roughness: 0.4 }), r.x, r.y, r.z)); };
  if (liegt) { ratsche(v[0], v[1]); if (g.zweiRatschen) ratsche(v[3], v[2]); }
  // Kantenschutzwinkel an den oberen Kanten, über die der Gurt läuft
  if (liegt && g.kantenschutz) {
    const blau = mat(0x2d6fb0, { roughness: 0.5 });
    for (let i = 1; i < info.weg.length - 1; i++) {
      const [z, y] = info.weg[i], s2 = z < 0 ? -1 : 1;
      K.gruppe.add(kasten(0.12, 0.012, 0.1, blau, g.x, H + y + 0.006, z - s2 * 0.05));
      K.gruppe.add(kasten(0.12, 0.1, 0.012, blau, g.x, H + y - 0.05, z + s2 * 0.006));
    }
  }
}

// Kopflashing wie in der Praxis: Endlosschlaufe (z. B. Rundschlinge) als geschlossener Ring –
// waagerecht um die Stirnfläche und ein Stück an beiden Seiten entlang, an den Seiten senkrecht nach oben und
// quer über die Oberseite zurück. Wo sich beide Teile an den Seiten treffen, greift je ein Spanngurt an.
export function baueKopflashing(g, info, gewaehlt) {
  const { hoehe: H } = K.f;
  const B = 2 * ankerZ(K.f);
  const r = info.richtung === 'rueckwaerts' ? -1 : 1, e = 0.012;
  // Geometrie wie in der Rechnung: Treffpunkt xJ an den Seiten, Ring über die Oberkante der Ladung
  const yS = H + info.y, oben = H + (info.ringOben ?? info.oben ?? info.y * 2) + e;
  const xF = info.x + r * e, xJ = info.xJ ?? info.x - r * 0.35, um = Math.abs(xF - xJ);
  const z0 = info.z0 - e, z1 = info.z1 + e;
  const farbe = gewaehlt ? mat(0xffc400, { emissive: 0x664400 }) : info.mangel ? mangelMat : K.gurtMat(g);
  const breit = 0.07, dick = 0.014;
  const ring = [
    kasten(dick, breit, z1 - z0, farbe, xF, yS, (z0 + z1) / 2),          // waagerecht über die Stirnfläche
    kasten(um, breit, dick, farbe, (xF + xJ) / 2, yS, z0),                 // an der linken Seite entlang
    kasten(um, breit, dick, farbe, (xF + xJ) / 2, yS, z1),                 // an der rechten Seite entlang
  ];
  if (oben - yS > 0.05) {
    ring.push(kasten(breit, oben - yS, dick, farbe, xJ, (oben + yS) / 2, z0)); // links senkrecht nach oben
    ring.push(kasten(breit, oben - yS, dick, farbe, xJ, (oben + yS) / 2, z1)); // rechts senkrecht nach oben
    ring.push(kasten(breit, dick, z1 - z0, farbe, xJ, oben, (z0 + z1) / 2));   // quer über die Oberseite
  }
  for (const t of ring) { t.castShadow = true; K.gruppe.add(t); }
  // Spanngurte vom Treffpunkt der Schlaufe schräg zum Zurrpunkt am Rahmen, mit Ratsche
  const gurt = gewaehlt ? mat(0xffc400, { emissive: 0x664400 }) : info.mangel ? mangelMat : mat(0x6f7866, { roughness: 0.6 });
  for (const [z, zA] of [[z0, -B / 2], [z1, B / 2]]) {
    const a = new THREE.Vector3(xJ, yS, z), b = new THREE.Vector3(info.ankerX, H, zA);
    const sichtbar = band(a, b, gurt, 0.05, 0.012);
    sichtbar.castShadow = true;
    K.gruppe.add(sichtbar);
    const r2 = a.clone().lerp(b, 0.6);
    K.gruppe.add(kasten(0.12, 0.08, 0.06, mat(0x2a2e30, { metalness: 0.5, roughness: 0.4 }), r2.x, r2.y, r2.z));
  }
  // Trefferflächen zum Antippen
  const treffer = [[new THREE.Vector3(xF, yS, info.z0), new THREE.Vector3(xF, yS, info.z1)],
    [new THREE.Vector3(xJ, yS, info.z0), new THREE.Vector3(info.ankerX, H, -B / 2)],
    [new THREE.Vector3(xJ, yS, info.z1), new THREE.Vector3(info.ankerX, H, B / 2)]];
  for (const [a, b] of treffer) {
    const t = band(a, b, unsichtbar, 0.2, 0.3);
    t.userData.ziel = { art: 'gurt', id: g.id };
    K.anklickbar.push(t);
    K.gruppe.add(t);
  }
}

export function baueKopf(g, info, gewaehlt) {
  if (!info?.getroffen.length) return;
  if (K.zurrmittel(g)?.art !== 'kette') { baueKopflashing(g, info, gewaehlt); return; }
  const { hoehe: H } = K.f;
  const B = 2 * ankerZ(K.f);
  const e = 0.03, richtung = info.richtung === 'rueckwaerts' ? -1 : 1, aussen = richtung * e;
  const v = [[info.ankerX, 0, -B / 2], [info.x + aussen, info.y, info.z0 - e], [info.x + aussen, info.y, info.z1 + e], [info.ankerX, 0, B / 2]]
    .map(([x, y, z]) => new THREE.Vector3(x, H + y, z));
  const material = gewaehlt ? mat(0xffc400, { emissive: 0x664400 }) : info.mangel ? mangelMat : K.gurtMat(g);
  for (let i = 0; i < v.length - 1; i++) {
    const sichtbar = band(v[i], v[i + 1], material, 0.012, K.ansicht === 'oben' ? 0.07 : 0.05);
    sichtbar.castShadow = true;
    K.gruppe.add(sichtbar);
    const treffer = band(v[i], v[i + 1], unsichtbar, 0.2, 0.3);
    treffer.userData.ziel = { art: 'gurt', id: g.id };
    K.anklickbar.push(treffer);
    K.gruppe.add(treffer);
  }
  const r = v[0].clone().lerp(v[1], 0.4);
  K.gruppe.add(kasten(0.13, 0.09, 0.06, mat(0x8a949c, { metalness: 0.6, roughness: 0.4 }), r.x, r.y, r.z));
  // Kantenschoner: Winkelprofil an beiden senkrechten Kanten, um die die Schlinge läuft
  const schoner = mat(0x2d6fb0, { roughness: 0.5 });
  const arm = 0.13, dick = 0.015, hoch = 0.16, yS = H + info.y;
  for (const [zEcke, nachInnen] of [[info.z0, 1], [info.z1, -1]]) {
    const xAussen = info.x + richtung * (dick / 2 + 0.002);
    K.gruppe.add(kasten(dick, hoch, arm, schoner, xAussen, yS, zEcke + nachInnen * (arm / 2 - dick)));
    K.gruppe.add(kasten(arm, hoch, dick, schoner, info.x - richtung * (arm / 2 - dick), yS, zEcke - nachInnen * (dick / 2 + 0.002)));
  }
}

export function baueDirekt(g, info, gewaehlt) {
  if (!info?.getroffen.length) return;
  const { hoehe: H } = K.f;
  const p = new THREE.Vector3(info.p.x, H + info.p.y, info.p.z), a = new THREE.Vector3(info.a.x, H, info.a.z);
  const material = gewaehlt ? mat(0xffc400, { emissive: 0x664400 }) : info.mangel ? mangelMat : K.gurtMat(g);
  const sichtbar = band(p, a, material, 0.05, 0.012);
  sichtbar.castShadow = true;
  K.gruppe.add(sichtbar);
  const treffer = band(p, a, unsichtbar, 0.25, 0.25);
  treffer.userData.ziel = { art: 'gurt', id: g.id };
  K.anklickbar.push(treffer);
  K.gruppe.add(treffer);
  K.gruppe.add(kasten(0.06, 0.06, 0.06, mat(0x30363b, { metalness: 0.6 }), p.x, p.y, p.z)); // Zurrpunkt an der Ladung
  const r = p.clone().lerp(a, 0.65);
  K.gruppe.add(kasten(0.09, 0.13, 0.06, mat(0x8a949c, { metalness: 0.6, roughness: 0.4 }), r.x, r.y, r.z));
  if (gewaehlt) K.gruppe.add(kasten(0.12, 0.12, 0.12, mat(0xffc400, { emissive: 0x664400 }), a.x, a.y - 0.05, a.z)); // genutzter Zurrpunkt
}

export function baueBucht(g, info, gewaehlt) {
  if (!info?.getroffen.length) return;
  const { hoehe: H } = K.f;
  const e = K.ergebnis.ergebnisse.find((x) => x.id === info.getroffen[0])?.einheit;
  const links = g.seite === 'l', zc = (info.z0 + info.z1) / 2;
  let punkte;
  if (e?.rund) {
    // um den runden Querschnitt herum: von der nahen Oberseite über die Kuppe, die ferne Seite und unten zurück
    const r = (info.z1 - info.z0) / 2 + 0.015, yc = info.hoehe - r + 0.015;
    punkte = [];
    for (let i = 0; i <= 15; i++) {
      const w = (links ? 135 - i * 15 : 45 + i * 15) * Math.PI / 180;
      punkte.push([zc + r * Math.cos(w), Math.max(yc + r * Math.sin(w), 0.02)]);
    }
  } else {
    const n = links ? info.z0 - 0.015 : info.z1 + 0.015, w = links ? info.z1 + 0.015 : info.z0 - 0.015;
    punkte = [[n, info.hoehe + 0.015], [w, info.hoehe + 0.015], [w, 0.02], [zc, 0.02]];
  }
  const a = new THREE.Vector3(g.x, H, info.a.z);
  const v = [a, ...punkte.map(([z, y]) => new THREE.Vector3(g.x, H + y, z)), a];
  const material = gewaehlt ? mat(0xffc400, { emissive: 0x664400 }) : info.mangel ? mangelMat : K.gurtMat(g);
  for (let i = 0; i < v.length - 1; i++) {
    if (v[i].distanceTo(v[i + 1]) < 1e-4) continue;
    K.gruppe.add(band(v[i], v[i + 1], material, 0.05, 0.012));
    const treffer = band(v[i], v[i + 1], unsichtbar, 0.25, 0.2);
    treffer.userData.ziel = { art: 'gurt', id: g.id };
    K.anklickbar.push(treffer);
    K.gruppe.add(treffer);
  }
  const r = a.clone().lerp(v[1], 0.35);
  K.gruppe.add(kasten(0.09, 0.13, 0.06, mat(0x8a949c, { metalness: 0.6, roughness: 0.4 }), r.x, r.y, r.z));
}

// Netzgurt: links und rechts vom unteren Netzrand zum Zurrpunkt am Rahmen, mit Haken und Ratsche
export function baueNetzgurt(g, info, gewaehlt) {
  if (!info?.seiten) return;
  const H = K.f.hoehe;
  const m = gewaehlt ? mat(0xffc400, { emissive: 0x664400 }) : info.mangel ? mangelMat : K.gurtMat(g);
  for (const s of info.seiten) {
    const a = new THREE.Vector3(g.x, H + info.yRand, s.zR), b = new THREE.Vector3(info.ankerX ?? g.x, H, s.zA);
    const sichtbar = band(a, b, m, 0.05, 0.012);
    sichtbar.castShadow = true;
    K.gruppe.add(sichtbar);
    K.gruppe.add(kasten(0.05, 0.05, 0.03, mat(0x8a949c, { metalness: 0.6 }), a.x, a.y, a.z)); // Haken am Netzrand
    const r = a.clone().lerp(b, 0.55);
    K.gruppe.add(kasten(0.12, 0.08, 0.06, mat(0x8a949c, { metalness: 0.6, roughness: 0.4 }), r.x, r.y, r.z));
    const t = band(a, b, unsichtbar, 0.2, 0.3);
    t.userData.ziel = { art: 'gurt', id: g.id };
    K.anklickbar.push(t);
    K.gruppe.add(t);
  }
}

// Netz: Maschen über die Oberseite, an den Rändern ein Stück herunter
export function baueNetz(g, info, gewaehlt) {
  const H = K.f.hoehe, y = H + (info.oben || 0) + 0.012, haeng = 0.3;
  const m = gewaehlt ? mat(0xffc400, { emissive: 0x664400 }) : info.mangel ? mangelMat : mat(FARBEN.lasinetz, { roughness: 0.7 });
  const x0 = g.x - g.l / 2, x1 = g.x + g.l / 2, z0 = g.z - g.b / 2, z1 = g.z + g.b / 2, d = 0.012, w = 0.018, a = 0.2;
  for (let x = x0; x <= x1 + 1e-6; x += Math.max(a, 0.01)) {
    K.gruppe.add(kasten(w, d, g.b, m, x, y, g.z));
    for (const z of [z0, z1]) K.gruppe.add(kasten(w, haeng, d, m, x, y - haeng / 2, z));
  }
  for (let z = z0; z <= z1 + 1e-6; z += a) {
    K.gruppe.add(kasten(g.l, d, w, m, g.x, y, z));
    for (const x of [x0, x1]) K.gruppe.add(kasten(d, haeng, w, m, x, y - haeng / 2, z));
  }
  for (const z of [z0, z1]) K.gruppe.add(kasten(g.l, 0.04, d, m, g.x, y - haeng, z)); // Randband
  for (const x of [x0, x1]) K.gruppe.add(kasten(d, 0.04, g.b, m, x, y - haeng, g.z));
  const t = kasten(g.l, 0.05, g.b, unsichtbar, g.x, y, g.z);
  t.userData.ziel = { art: 'gurt', id: g.id };
  K.anklickbar.push(t);
  K.gruppe.add(t);
}

