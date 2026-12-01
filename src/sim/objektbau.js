// Ladung und Hilfsmittel in 3D (Kisten, IBC, Fässer, Rollen, Maschine, Big Bag, EPAL, RHM, Füllmittel, Balken).
// Gibt die Gruppe zurück; antippbare Teile kommen in K.anklickbar (Kontext aus gurtbau.js).
import * as THREE from 'three';
import { mat, linie, kasten, europalette, FARBEN } from './bausteine.js';
import { istBalken, istLueckenfueller } from '../daten.js';

let K = null;
export function setzeObjektKontext(k) { K = k; }

export function baueObjekt(o, y, status, gewaehlt, deckNachMinus = false) {
  const g = new THREE.Group();
  g.position.set(o.x, K.f.hoehe + y, o.z);
  g.rotation.y = o.drehung === 90 ? Math.PI / 2 : 0;
  const { l, b, h } = o;
  if (o.art === 'europalette' && o.hochkant) {
    // liegend gebaute Palette um die Längsachse aufgestellt: Dicke in x, Breite in z, Höhe in y
    const p = europalette(h, b);
    // Deckseite zur Ladung, Klötze nach außen
    p.rotation.z = deckNachMinus ? Math.PI / 2 : -Math.PI / 2;
    p.position.set(deckNachMinus ? l / 2 : -l / 2, h / 2, 0);
    g.add(p);
  } else if (o.art === 'europalette') {
    g.add(europalette(l, b));
  } else if (o.typ === 'rhm') {
    g.add(kasten(l, h, b, mat(FARBEN.rhm), 0, h / 2, 0));
  } else if (o.art === 'kantholz') {
    g.add(kasten(l, h, b, mat(FARBEN.kantholz, { roughness: 0.8 }), 0, h / 2, 0));
  } else if (istLueckenfueller(o)) {
    // aufgeblasener Luftsack: weiches Kissen mit Steppnähten und Ventil
    const kissen = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), mat(FARBEN.staupolster, { roughness: 0.9 }));
    kissen.scale.set(l, h, b);
    kissen.position.y = h / 2;
    kissen.castShadow = kissen.receiveShadow = true;
    g.add(kissen);
    g.add(kasten(l * 0.9, h * 0.96, b * 0.96, mat(FARBEN.staupolster, { roughness: 0.9 }), 0, h / 2, 0));
    for (const z of [-b / 4, 0, b / 4]) g.add(kasten(l * 0.92, h * 0.9, 0.01, mat(0xc9c2ae), 0, h / 2, z));
    g.add(kasten(l * 0.6, 0.06, 0.06, mat(0xd23c2c), l * 0.2, h * 0.75, b * 0.3));
  } else if (istBalken(o)) {
    // Sperrbalken quer in den Seitenschienen, etwa auf halber Ladehöhe
    const y = o.art === 'klemmbalken' ? 1.2 : 0.9, metall = mat(FARBEN[o.art] ?? FARBEN.sperrbalken, { metalness: 0.6, roughness: 0.35 });
    g.add(kasten(0.06, 0.08, b - 0.04, metall, 0, y, 0));
    for (const s of [-1, 1]) g.add(kasten(0.1, 0.16, 0.03, mat(0x3a4148, { metalness: 0.5 }), 0, y, s * (b / 2 - 0.015)));
    g.add(kasten(0.06, 0.012, b - 0.04, mat(0x0, { transparent: true, opacity: 0.12, depthWrite: false }), 0, 0.006, 0)); // Schatten-/Greiffläche
  } else if (o.art === 'papierrolle_liegend' || o.art === 'kabeltrommel') {
    const r = b / 2, yc = h - r, achse = (geo) => geo.rotateZ(Math.PI / 2);
    if (o.art === 'papierrolle_liegend') {
      // liegende Papierrolle: geschlossener Wickel mit Hülse
      const rolle = new THREE.Mesh(achse(new THREE.CylinderGeometry(r, r, l, 40)), mat(FARBEN.papierrolle_liegend, { roughness: 0.85 }));
      rolle.position.y = yc;
      rolle.castShadow = rolle.receiveShadow = true;
      g.add(rolle);
      for (const s of [-1, 1]) {
        const huelse = new THREE.Mesh(new THREE.CircleGeometry(r * 0.12, 24).rotateY(s * Math.PI / 2), mat(0x6b5a44, { side: THREE.DoubleSide }));
        huelse.position.set(s * (l / 2 + 0.002), yc, 0);
        g.add(huelse);
      }
    }
    // Kabeltrommel liegend: zwei Holzscheiben, dazwischen das aufgewickelte Kabel; rollt wie ein Rohr
    for (const s of o.art === 'kabeltrommel' ? [-1, 1] : []) {
      const scheibe = new THREE.Mesh(achse(new THREE.CylinderGeometry(r, r, 0.06, 40)), mat(FARBEN.kabeltrommel, { roughness: 0.8 }));
      scheibe.position.set(s * (l / 2 - 0.03), yc, 0);
      scheibe.castShadow = true;
      g.add(scheibe);
    }
    if (o.art === 'kabeltrommel') {
      const kabel = new THREE.Mesh(achse(new THREE.CylinderGeometry(r * 0.78, r * 0.78, l - 0.12, 32)), mat(0x24282c, { roughness: 0.6 }));
      kabel.position.y = yc;
      g.add(kabel);
    }
    if (o.keile) {
      const keil = mat(0x7a5a36);
      for (const x of [-l / 2 + 0.03, l / 2 - 0.03]) for (const s of [-1, 1]) {
        const k = kasten(0.12, 0.14, 0.2, keil, x, 0.07, s * (r * 0.75));
        k.rotation.x = s * Math.PI / 5;
        g.add(k);
      }
    }
  } else if (o.form === 'rohr') {
    // liegendes Rohr, Achse in Längsrichtung des Objekts; auf Wunsch auf Kanthölzern mit Keilen
    const r = b / 2, yc = h - r;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 32, 1, true).rotateZ(Math.PI / 2), mat(FARBEN.rohr, { metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }));
    m.position.y = yc;
    m.castShadow = true; // kein eigener Schatten auf der offenen Röhre (sonst Streifen)
    g.add(m);
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.86, r, 32).rotateY(s * Math.PI / 2), mat(0x8a96a0, { metalness: 0.6, side: THREE.DoubleSide }));
      ring.position.set(s * l / 2, yc, 0);
      g.add(ring);
    }
    if (o.keile) {
      const holz = mat(0xa8865a), keil = mat(0x7a5a36);
      for (const x of [-l / 2 + Math.min(0.6, l / 4), l / 2 - Math.min(0.6, l / 4)]) {
        g.add(kasten(0.12, 0.1, b + 0.3, holz, x, 0.05, 0));
        for (const s of [-1, 1]) {
          const k = kasten(0.12, 0.1, 0.12, keil, x, 0.14, s * (r * 0.62));
          k.rotation.x = s * Math.PI / 4;
          g.add(k);
        }
      }
    }
  } else if (o.form === 'zylinder') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(l / 2, l / 2, h, 32), mat(FARBEN[o.art] ?? 0x888888, { metalness: o.material === 'stahl' ? 0.3 : 0 }));
    m.position.y = h / 2;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  } else if (o.art === 'ibc') {
    g.add(kasten(l, 0.13, b, mat(0x3a3f44), 0, 0.065, 0));
    g.add(kasten(l * 0.94, h - 0.16, b * 0.94, mat(0xf2f2ee, { transparent: true, opacity: 0.88 }), 0, 0.13 + (h - 0.16) / 2, 0));
    const gitter = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(l, h - 0.13, b, 4, 3, 4)), linie(0x8d969e));
    gitter.position.y = 0.13 + (h - 0.13) / 2;
    g.add(gitter);
  } else if (o.art === 'maschine') {
    // Maschine auf zwei Holzkufen
    for (const z of [-b / 2 + 0.08, b / 2 - 0.08]) g.add(kasten(l, 0.12, 0.14, mat(0x9a7448), 0, 0.06, z));
    g.add(kasten(l * 0.92, h - 0.12, b * 0.9, mat(FARBEN.maschine, { metalness: 0.3, roughness: 0.5 }), 0, 0.12 + (h - 0.12) / 2, 0));
    g.add(kasten(l * 0.3, 0.25, 0.02, mat(0xe8e8e8), l * 0.15, h * 0.7, b * 0.45 + 0.011));
  } else if (o.art === 'bigbag') {
    const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.48, 1, 4, 1).rotateY(Math.PI / 4), mat(FARBEN.bigbag, { roughness: 0.95 }));
    sack.scale.set(l * Math.SQRT1_2 * 2, h * 0.92, b * Math.SQRT1_2 * 2);
    sack.position.y = h * 0.46;
    sack.castShadow = true;
    g.add(sack);
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) g.add(kasten(0.05, 0.16, 0.05, mat(0x2f6fb0), x * (l / 2 - 0.08), h * 0.96, z * (b / 2 - 0.08)));
  } else if (o.art === 'schnittholz') {
    const lagen = Math.max(1, Math.round(h / 0.1));
    for (let i = 0; i < lagen; i++) {
      g.add(kasten(l, h / lagen - 0.025, b, mat(FARBEN.schnittholz, { roughness: 0.8 }), 0, (h / lagen) * (i + 0.5) + 0.012, 0));
      if (i) g.add(kasten(0.04, 0.025, b, mat(0x8a6a40), 0, (h / lagen) * i, 0));
    }
  } else if (o.art === 'kunststoffkisten') {
    const lagen = Math.max(1, Math.round(h / 0.25));
    for (let i = 0; i < lagen; i++) g.add(kasten(l - 0.01, h / lagen - 0.01, b - 0.01, mat(FARBEN.kunststoffkisten), 0, (h / lagen) * (i + 0.5), 0));
  } else {
    const extra = o.art === 'gitterbox' ? { metalness: 0.5, transparent: true, opacity: 0.75 } : {};
    g.add(kasten(l, h, b, mat(FARBEN[o.art] ?? 0xbbbbbb, extra), 0, h / 2, 0));
  }
  g.traverse((k) => { if (k.isMesh) { k.userData.ziel = { art: 'objekt', id: o.id }; K.anklickbar.push(k); } });
  // Umriss: gelb = ausgewählt, grün/rot = Prüfergebnis der Ladeeinheit
  if (gewaehlt || status !== undefined) {
    const geo = o.form === 'zylinder' ? new THREE.CylinderGeometry(l / 2 + 0.01, l / 2 + 0.01, h + 0.02, 24) : new THREE.BoxGeometry(l + 0.02, h + 0.02, b + 0.02);
    const umriss = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), linie(gewaehlt ? 0xffc400 : status ? 0x2f9d55 : 0xd2382c));
    geo.dispose();
    umriss.position.y = istBalken(o) ? (o.art === 'klemmbalken' ? 1.2 : 0.9) : h / 2;
    g.add(umriss);
  }
  if (gewaehlt) {
    g.add(kasten(l + 0.06, 0.012, b + 0.06, mat(0xffc400, { transparent: true, opacity: 0.7 }), 0, 0.006, 0));
    g.add(kasten(l + 0.02, 0.008, b + 0.02, mat(0xffc400, { transparent: true, opacity: 0.35, depthWrite: false }), 0, h + 0.012, 0));
  }
  return g;
}

