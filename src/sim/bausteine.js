// 3D-Grundbausteine: Materialien, Kästen, Bänder, Räder und Achsen, Europalette, Farben
import * as THREE from 'three';

const materialien = new Map();
export function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!materialien.has(key)) materialien.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra }));
  return materialien.get(key);
}
const linienMat = new Map();
export const linie = (color) => {
  if (!linienMat.has(color)) linienMat.set(color, new THREE.LineBasicMaterial({ color }));
  return linienMat.get(color);
};
export function kasten(l, h, b, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, b), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function leere(gruppe) {
  gruppe.traverse((o) => o.geometry?.dispose());
  gruppe.clear();
}

// Rad mit Reifen, Felge und Nabe; aussen = +1/−1 (Felge zur Außenseite)
export function rad(gruppe, x, y, z, r, breite, aussen) {
  const reifen = new THREE.Mesh(new THREE.CylinderGeometry(r, r, breite, 32).rotateX(Math.PI / 2), mat(0x1b1b1b, { roughness: 0.9 }));
  reifen.position.set(x, y, z);
  reifen.castShadow = true;
  gruppe.add(reifen);
  const flanke = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r * 0.97, 0.01, 32).rotateX(Math.PI / 2), mat(0x2a2a2a, { roughness: 0.95 }));
  flanke.position.set(x, y, z + aussen * (breite / 2 + 0.001));
  gruppe.add(flanke);
  const felge = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, 0.02, 24).rotateX(Math.PI / 2), mat(0xb9c0c6, { metalness: 0.7, roughness: 0.35 }));
  felge.position.set(x, y, z + aussen * (breite / 2 + 0.005));
  gruppe.add(felge);
  const nabe = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.06, 16).rotateX(Math.PI / 2), mat(0x7d858c, { metalness: 0.7, roughness: 0.4 }));
  nabe.position.set(x, y, z + aussen * (breite / 2 + 0.03));
  gruppe.add(nabe);
}

// Achse: Achsrohr und je Seite ein Rad oder Zwillingsräder
export function achse(gruppe, x, r, B, zwilling) {
  const rohr = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, B - 0.5, 12).rotateX(Math.PI / 2), mat(0x2b2f33, { metalness: 0.5 }));
  rohr.position.set(x, r, 0);
  gruppe.add(rohr);
  for (const s of [-1, 1]) {
    if (zwilling) { rad(gruppe, x, r, s * (B / 2 - 0.14), r, 0.27, s); rad(gruppe, x, r, s * (B / 2 - 0.43), r, 0.27, s); }
    else rad(gruppe, x, r, s * (B / 2 - 0.21), r, 0.38, s);
  }
}

export const FARBEN = { rohr: 0x6f7c86, holzkiste: 0xc89b5f, gitterbox: 0x9aa3ab, ibc: 0xf2f2ee, fass: 0x1f5fa8, papierrolle: 0xd9c39a, kunststoffkisten: 0x2f7fd0, mauersteine: 0xd98a5a, europalette: 0xd2b48c, rhm: 0x23272a, staupolster: 0xe9e4d6, sperrbalken: 0x9aa6b0, klemmbalken: 0xc9b14a, kantholz: 0xb08452, kartons: 0xc9a46b, saecke: 0xe3dcc6, bigbag: 0xf1f1ec, schnittholz: 0xdcb478, betonplatte: 0xa7a9a6, maschine: 0x3b7d4a, kabeltrommel: 0xb5864f, papierrolle_liegend: 0xe6dcc3, holzkeile: 0x7a5a36, lasinetz: 0x2e7d32 };
export const css = (farbe) => `#${farbe.toString(16).padStart(6, '0')}`;
// Europalette liegend (dx × dz, 144 mm hoch): 5 Deckbretter und 3 Bodenbretter längs der 1,2-m-Seite,
// 3 Querbretter, 9 Klötze
export function europalette(dx, dz) {
  const holz = mat(FARBEN.europalette), klotz = mat(0xb8956a);
  const lang = Math.max(dx, dz), kurz = Math.min(dx, dz), T = 0.022, H = 0.144;
  const p = new THREE.Group();
  const reihen = [-kurz / 2 + 0.0725, 0, kurz / 2 - 0.0725];
  const spalten = [-lang / 2 + 0.0725, 0, lang / 2 - 0.0725];
  for (const [z, w] of [[reihen[0], 0.145], [-kurz * 0.205, 0.1], [0, 0.145], [kurz * 0.205, 0.1], [reihen[2], 0.145]]) p.add(kasten(lang, T, w, holz, 0, H - T / 2, z));
  for (const x of spalten) p.add(kasten(0.145, T, kurz, holz, x, H - 1.5 * T, 0));
  for (const x of spalten) for (const z of reihen) p.add(kasten(0.145, H - 3 * T, z === 0 ? 0.145 : 0.1, klotz, x, T + (H - 3 * T) / 2, z));
  for (const z of reihen) p.add(kasten(lang, T, z === 0 ? 0.145 : 0.1, holz, 0, T / 2, z));
  if (dz <= dx) return p;
  // Längsseite in z: in eigener Gruppe drehen, damit spätere Drehungen sich nicht überlagern
  p.rotation.y = Math.PI / 2;
  const huelle = new THREE.Group();
  huelle.add(p);
  return huelle;
}

export const mangelMat = new THREE.MeshStandardMaterial({ color: 0xff2d2d, emissive: 0xb00000, transparent: true, opacity: 1, depthTest: false });
export const unsichtbar = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
// mangelhafte Gurte blinken rot (Deckkraft wird in der Zeichenschleife geändert)
// ohne Tiefentest: auch sichtbar, wenn der Gurt durch Ladung läuft
export function band(a, b, material, breite = 0.05, dicke = 0.012) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(breite, a.distanceTo(b), dicke), material);
  if (material === mangelMat) m.renderOrder = 10;
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}
