// Fahrzeuge in 3D: Aufbau (Ladefläche, Bordwände, Achsen, Anhänger, Tieflader, Fahrerhaus) und die Ladung
// der anderen Ladefläche eines Zugs. Koordinaten wie auf der Ladefläche: x Fahrtrichtung, y oben, z quer.
import * as THREE from 'three';
import { stapeln, ankerZ } from '../modell.js';
import { mat, kasten, band, achse, FARBEN } from './bausteine.js';

// Höhe der Stirnwand (auch für die Fahrt-Simulation)
export const stirnwandHoehe = (f) => (f.tief ? 0.8 : f.haus ? (f.id === 'transporter' ? 1.0 : 1.3) : 1.6);

// Ladung auf der anderen Ladefläche eines Zugs: nur zum Ansehen, einfache Körper
export function baueFremdeLadung(f, gruppe, objekte) {
  const lage = stapeln(objekte);
  for (const o of objekte) {
    const y = f.hoehe + (lage.get(o.id)?.y ?? 0);
    const breitL = o.drehung === 90 ? o.b : o.l, breitB = o.drehung === 90 ? o.l : o.b;
    const m = o.form === 'zylinder'
      ? new THREE.Mesh(new THREE.CylinderGeometry(o.l / 2, o.l / 2, o.h, 20), mat(FARBEN[o.art] ?? 0x999999))
      : new THREE.Mesh(new THREE.BoxGeometry(breitL, o.h, breitB), mat(FARBEN[o.art] ?? 0x999999));
    m.position.set(o.x, y + o.h / 2, o.z);
    m.castShadow = true;
    gruppe.add(m);
  }
}


// Aufbau eines Fahrzeugteils in die Gruppe zeichnen (Koordinaten der eigenen Ladefläche)
export function baueAufbau(f, ziel) {
  const { laenge: L, breite: B, hoehe: H } = f;
  const al = f.achslast;
  const add = (m) => ziel.add(m);
  const rahmen = mat(0x2b2f33, { metalness: 0.4, roughness: 0.6 });
  const grau = mat(0x9aa3aa, { metalness: 0.5, roughness: 0.5 });
  const lack = mat(0x30577a, { metalness: 0.3 });
  const alu = mat(0xc9cfd4, { metalness: 0.5, roughness: 0.35 });
  const sattel = al.art === 'sattel', anh = f.anhaenger;
  // Tieflader: Schwanenhals vorne (hoch) und Hinterwagen hinter dem Tiefbett
  const hG = 1.45, hR = 1.05, xG = sattel ? al.zapfen.x + 0.6 : 0, hinten = f.tief ? -L / 2 - 3.4 : -L / 2;
  // Ladefläche: Holzboden, Außenrahmen mit Zurrpunkten
  add(kasten(L, 0.06, B, mat(0x6b4f35), 0, H - 0.03, 0));
  for (const s of [-1, 1]) {
    add(kasten(L, 0.18, 0.06, lack, 0, H - 0.09, s * (B / 2 + 0.03)));
    // Zurrpunkte: außen am Rahmen, bei Bordwänden als Zurrmulden innen im Boden
    for (let x = -L / 2 + 0.25; x < L / 2; x += 0.5) add(f.bord ? kasten(0.08, 0.012, 0.05, mat(0x15191c), x, H + 0.004, s * ankerZ(f)) : kasten(0.05, 0.05, 0.03, mat(0x15191c), x, H - 0.09, s * (B / 2 + 0.065)));
  }
  if (f.tief) {
    // Stufe zum Schwanenhals als Stirnseite, Deck über der Zugmaschine; Stufe hinten zum Hinterwagen
    add(kasten(0.12, hG - H, B, lack, L / 2 + 0.06, (hG + H) / 2, 0));
    add(kasten(xG - L / 2, 0.22, B, lack, (xG + L / 2) / 2, hG - 0.11, 0));
    add(kasten(xG - L / 2, 0.04, B, mat(0x6b4f35), (xG + L / 2) / 2, hG + 0.02, 0));
    add(kasten(0.12, hR - H, B, lack, -L / 2 - 0.06, (hR + H) / 2, 0));
    add(kasten(-L / 2 - hinten, 0.22, B, lack, (hinten - L / 2) / 2, hR - 0.11, 0));
    add(kasten(-L / 2 - hinten, 0.04, B, mat(0x6b4f35), (hinten - L / 2) / 2, hR + 0.02, 0));
    for (const s of [-1, 1]) add(kasten(L, 0.3, 0.14, rahmen, 0, H - 0.25, s * 0.55));
  } else {
    add(kasten(0.08, stirnwandHoehe(f), B, mat(0x56616b, { metalness: 0.4 }), L / 2 + 0.04, H + stirnwandHoehe(f) / 2, 0)); // Stirnwand
  }
  // Bordwände: Alu, seitlich und hinten, mit Scharnierpfosten
  if (f.bord) {
    for (const s of [-1, 1]) {
      add(kasten(L, f.bord, 0.04, alu, 0, H + f.bord / 2, s * (B / 2 + 0.02)));
      for (let x = -L / 2; x <= L / 2 + 1e-6; x += L / Math.max(1, Math.round(L / 2.45))) add(kasten(0.06, f.bord + 0.02, 0.06, grau, x, H + f.bord / 2, s * (B / 2 + 0.03)));
    }
    add(kasten(0.04, f.bord, B, alu, -L / 2 - 0.02, H + f.bord / 2, 0));
  }
  const rHinten = f.rad?.hinten ?? (f.id === 'klein' ? 0.4 : sattel ? 0.53 : 0.5);
  // Längsträger: beim Auflieger vorne als flacher Schwanenhals über der Zugmaschine
  if (!f.tief) {
    const hals = sattel ? 3.0 : 0;
    for (const s of [-1, 1]) {
      const traegerH = f.traegerH ?? (f.id === 'klein' ? 0.2 : 0.38);
      add(kasten(L - hals, traegerH, 0.12, rahmen, -hals / 2, H - 0.06 - traegerH / 2, s * 0.5));
      if (hals) add(kasten(hals, 0.16, 0.12, rahmen, L / 2 - hals / 2, H - 0.14, s * 0.5));
    }
  }
  // Achsen des Aufbaus, Kotflügel und Luftfederbälge
  const hintere = sattel || al.art === 'zentral' ? al.aggregat.raeder : anh === 'deichsel' ? [...al.vorn.raeder, ...al.hinten.raeder] : al.hinten.raeder;
  const bodenAchse = f.tief ? hR : H;
  for (const x of hintere) {
    achse(ziel, x, rHinten, B, !sattel && !anh);
    for (const s of [-1, 1]) add(kasten(0.22, 0.2, 0.22, mat(0x1d1f21), x, bodenAchse - 0.55, s * 0.5));
  }
  const gruppen = anh === 'deichsel' ? hintere.map((x) => [x]) : [hintere];
  for (const gr of gruppen) {
    const x0 = Math.min(...gr) - rHinten - 0.12, x1 = Math.max(...gr) + rHinten + 0.12;
    for (const s of [-1, 1]) add(kasten(x1 - x0, 0.04, 0.5, mat(0x1d1f21), (x0 + x1) / 2, 2 * rHinten + 0.1, s * (B / 2 - 0.25)));
  }
  // seitlicher Unterfahrschutz zwischen Stützwinden bzw. Fahrerhaus und Achsen
  const xAchsenVorn = Math.max(...hintere) + rHinten + 0.22;
  const schutzVorn = sattel && !f.tief ? L / 2 - 3.2 : anh === 'zentral' ? L / 2 - 0.2 : !anh && !f.tief ? L / 2 - 0.3 : -Infinity;
  if (schutzVorn > xAchsenVorn) {
    for (const s of [-1, 1]) {
      for (const y of [0.45, 0.8]) add(kasten(schutzVorn - xAchsenVorn, 0.1, 0.03, grau, (schutzVorn + xAchsenVorn) / 2, y, s * (B / 2 - 0.04)));
      for (let x = xAchsenVorn + 0.3; x < schutzVorn; x += 1.6) add(kasten(0.05, H - 0.4, 0.04, grau, x, (H - 0.1) / 2 + 0.2, s * (B / 2 - 0.08)));
    }
  }
  // Heck: Unterfahrschutz, Leuchten
  const hHeck = f.tief ? hR : H;
  add(kasten(0.12, 0.12, B - 0.25, grau, hinten + 0.2, 0.5, 0));
  for (const s of [-1, 1]) {
    add(kasten(0.06, Math.max(0.1, hHeck - 0.6), 0.08, grau, hinten + 0.2, (hHeck - 0.6) / 2 + 0.5, s * 0.7));
    add(kasten(0.05, 0.13, 0.36, mat(0xd32f2f, { emissive: 0x400000 }), hinten - 0.01, hHeck - 0.3, s * (B / 2 - 0.3)));
    add(kasten(0.06, 0.06, 0.04, mat(0xffa000, { emissive: 0x402000 }), 0, H - 0.2, s * (B / 2 + 0.02))); // Seitenmarkierung
  }
  if (sattel) {
    // Stützwinden mit Fußplatten, Königszapfen
    const xW = f.tief ? L / 2 + 0.6 : L / 2 - 2.6, hW = f.tief ? hG : H;
    for (const s of [-1, 1]) {
      add(kasten(0.12, hW - 0.5, 0.12, grau, xW, (hW - 0.5) / 2 + 0.1, s * 0.62));
      add(kasten(0.3, 0.05, 0.3, rahmen, xW, 0.08, s * 0.62));
    }
    add(kasten(0.1, 0.1, 1.24, grau, xW, hW - 0.55, 0));
    const zapfen = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), grau);
    zapfen.position.set(al.zapfen.x, hW - 0.28, 0);
    add(zapfen);
  }
  // Anhänger: Deichsel nach vorne bis zur Kupplung am Motorwagen
  if (anh) {
    const lang = f.zug?.abstand ?? 1.2, yD = 0.75;
    if (anh === 'deichsel') {
      // Zuggabel vom Drehschemel (Vorderachse) bis zur Zugöse
      const xV = al.vorn.x, ende = L / 2 + lang;
      for (const s of [-1, 1]) add(band(new THREE.Vector3(xV, yD, s * 0.45), new THREE.Vector3(ende - 0.3, yD, 0), rahmen, 0.08, 0.08));
      add(kasten(0.3, 0.08, 0.08, rahmen, ende - 0.15, yD, 0));
      const dreh = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 24), rahmen);
      dreh.position.set(xV, H - 0.25, 0);
      add(dreh);
    } else {
      // starre Deichsel (A-Form) vom Rahmen bis zur Zugöse
      const ende = L / 2 + lang;
      for (const s of [-1, 1]) add(band(new THREE.Vector3(L / 2 - 0.6, H - 0.2, s * 0.5), new THREE.Vector3(ende - 0.2, yD, 0), rahmen, 0.1, 0.1));
    }
    const oese = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 16), grau);
    oese.position.set(L / 2 + lang, yD, 0);
    oese.rotation.x = Math.PI / 2;
    add(oese);
    return;
  }
  // Zugmaschine bzw. Fahrgestell vorn
  const vorn = al.vorn.x;
  const rVorn = f.rad?.vorn ?? (f.id === 'klein' ? 0.4 : 0.52);
  const hausL = f.kabine?.l ?? (f.id === 'klein' ? 2.0 : 2.3), hausH = f.kabine?.h ?? (f.id === 'klein' ? 2.3 : 2.8);
  const hausHinten = f.hausHinten ?? (sattel ? L / 2 + 0.45 : L / 2 + 0.15), hausVorn = hausHinten + hausL;
  const boden = sattel ? 1.05 : rVorn * 2 - 0.05;
  const rahmenHinten = sattel ? al.antrieb.x - 1.5 : L / 2 - 0.5;
  for (const s of [-1, 1]) add(kasten(hausVorn - rahmenHinten, 0.26, 0.1, rahmen, (hausVorn + rahmenHinten) / 2, rVorn + 0.25, s * 0.45));
  achse(ziel, vorn, rVorn, B, false);
  if (sattel) {
    achse(ziel, al.antrieb.x, 0.52, B, true);
    add(kasten(0.95, 0.08, 0.95, rahmen, al.zapfen.x, (f.tief ? hG : H) - 0.27, 0)); // Sattelkupplung
    for (const s of [-1, 1]) add(kasten(1.3, 0.04, 0.55, mat(0x1d1f21), al.antrieb.x, 1.16, s * (B / 2 - 0.27)));
  }
  const weiss = mat(0xe6e9ec, { metalness: 0.15, roughness: 0.45 });
  add(kasten(hausL, hausH, B, weiss, (hausVorn + hausHinten) / 2, boden + hausH / 2, 0)); // Fahrerhaus
  add(kasten(0.04, hausH * 0.33, B - 0.25, mat(0x1c2a36, { roughness: 0.15, metalness: 0.3 }), hausVorn + 0.01, boden + hausH * 0.7, 0)); // Frontscheibe
  for (const s of [-1, 1]) add(kasten(hausL * 0.4, hausH * 0.28, 0.04, mat(0x1c2a36, { roughness: 0.15 }), hausVorn - hausL * 0.25, boden + hausH * 0.7, s * (B / 2 + 0.01))); // Seitenfenster
  add(kasten(0.05, hausH * 0.22, B - 0.6, mat(0x3a4047), hausVorn + 0.02, boden + hausH * 0.32, 0)); // Kühlergrill
  add(kasten(0.18, 0.42, B + 0.02, rahmen, hausVorn + 0.06, boden - 0.05, 0)); // Stoßfänger
  for (const s of [-1, 1]) {
    add(kasten(0.04, 0.14, 0.32, mat(0xfff6d5, { emissive: 0x504a30 }), hausVorn + 0.16, boden + 0.02, s * (B / 2 - 0.32))); // Scheinwerfer
    add(kasten(0.06, 0.06, 0.28, rahmen, hausVorn - 0.15, boden + hausH * 0.78, s * (B / 2 + 0.14))); // Spiegelarm
    add(kasten(0.08, 0.38, 0.06, rahmen, hausVorn - 0.15, boden + hausH * 0.7, s * (B / 2 + 0.28))); // Spiegel
    add(kasten(0.5, 0.16, 0.08, rahmen, hausVorn - 0.55, boden - 0.25, s * (B / 2 - 0.02))); // Trittstufe
  }
  add(kasten(0.25, 0.1, B - 0.1, weiss, hausVorn - 0.1, boden + hausH + 0.05, 0)); // Sonnenblende
  if (sattel) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.1, 20).rotateZ(Math.PI / 2), mat(0xc9ced3, { metalness: 0.8, roughness: 0.3 }));
    tank.position.set(hausHinten - 0.2, 0.75, -(B / 2 - 0.35));
    add(tank);
  }
  // Motorwagen eines Zugs: Anhängekupplung am Heck
  if (f.zug) add(kasten(0.3, 0.15, 0.3, rahmen, -L / 2 - 0.15, 0.75, 0));
}

