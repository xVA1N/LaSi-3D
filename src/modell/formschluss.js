// Formschluss (ein Schritt von pruefe): nach vorne an der Stirnwand, in beide Richtungen an Sperr- und
// Klemmbalken, seitlich an Bordwänden – und weiter über alles, was selbst formschlüssig steht
// (andere Einheit, hochkant stehende EPAL, Staupolster, Kantholz).
// Eine Lücke ist erlaubt, solange sich die Ladung darin nicht herausdrehen kann (höchstens 15 cm).
import { istLueckenfueller, istBalken } from '../daten.js';
import { fussabdruck, ABSTAND_FORMSCHLUSS, MIN_ANLAGE, drehLuecke } from './grundlagen.js';

/** Lücke, die noch als Anlage zählt (bis `max`, Standard 3 cm; leichte Überschneidung erlaubt) */
export const luecke = (d, max = ABSTAND_FORMSCHLUSS) => d >= -0.01 && d <= max + 1e-9;

/**
 * Erlaubte Lücke eines Glieds in Längs- (laengs) und Querrichtung (quer): Ladeeinheiten so weit, wie sie sich nicht
 * herausdrehen können (drehLuecke); runde Ladung, Füllmittel und hochkant EPAL nur 3 cm.
 */
export function erlaubteLuecke(e) {
  const lx = e.f.x1 - e.f.x0, lz = e.f.z1 - e.f.z0;
  if (!e.mitglieder || e.rund || e.mitglieder.some((m) => m.form === 'zylinder')) return { laengs: ABSTAND_FORMSCHLUSS, quer: ABSTAND_FORMSCHLUSS };
  return { laengs: drehLuecke(lx, lz), quer: drehLuecke(lz, lx) };
}

/** Anlage quer: mindestens die halbe Breite des schmaleren Teils und auf gleicher Höhe (eine Ecke reicht nicht) */
export function anlageQuer(a, b) {
  const anlage = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
  const hoehe = a.y0 == null || b.y0 == null ? 1 : Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return anlage >= MIN_ANLAGE * Math.min(a.z1 - a.z0, b.z1 - b.z0) - 1e-9 && hoehe > 0.05;
}
/** Anlage längs (für Bordwände): mindestens die halbe Länge des kürzeren Teils, auf gleicher Höhe */
export function anlageLaengs(a, b) {
  const anlage = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const hoch = a.y0 == null || b.y0 == null ? 1 : Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return anlage >= MIN_ANLAGE * Math.min(a.x1 - a.x0, b.x1 - b.x0) - 1e-9 && hoch > 0.05;
}

/**
 * Formschluss aller Glieder (Einheiten, hochkant EPAL, Staupolster/Kantholz).
 * vorne/hinten: Map Glied-ID → Anschlag ('stirnwand' oder ID des Balkens), an dem es am Ende hängt;
 *   .ueber: Map Glied-ID → Nachbar, über den die Kraft weiterläuft.
 * bordLinks/bordRechts: Glieder, die (über Nachbarn) an der Bordwand anliegen.
 */
export function formschluss({ objekte, einheiten, verteiler, lage, flaeche }) {
  const L = flaeche.laenge, B = flaeche.breite;
  const staupolster = objekte.filter(istLueckenfueller);
  const sperrbalken = objekte.filter(istBalken);
  const hoch = (o) => ({ y0: lage.get(o.id)?.y ?? 0, y1: (lage.get(o.id)?.y ?? 0) + o.h });
  const glieder = [
    ...einheiten.map((e) => ({ id: e.id, f: { ...e.f, y0: e.y0, y1: e.hoehe }, ...erlaubteLuecke(e) })),
    ...[...verteiler, ...staupolster].map((v) => ({ id: v.id, f: { ...fussabdruck(v), ...hoch(v) }, laengs: ABSTAND_FORMSCHLUSS, quer: ABSTAND_FORMSCHLUSS })),
  ];
  const kette = (nachVorne) => {
    const anschlag = new Map(), ueber = new Map();
    let weiter = true;
    while (weiter) {
      weiter = false;
      for (const e of glieder) {
        if (anschlag.has(e.id)) continue;
        let a = null;
        if (nachVorne && luecke(L / 2 - e.f.x1, e.laengs)) a = 'stirnwand';
        const balken = sperrbalken.find((b) => { const fb = fussabdruck(b); return anlageQuer(e.f, fb) && luecke(nachVorne ? fb.x0 - e.f.x1 : e.f.x0 - fb.x1, e.laengs); });
        if (!a && balken) a = balken.id;
        const n = !a && glieder.find((n) => anschlag.has(n.id) && anlageQuer(e.f, n.f) && luecke(nachVorne ? n.f.x0 - e.f.x1 : e.f.x0 - n.f.x1, e.laengs));
        if (n) { a = anschlag.get(n.id); ueber.set(e.id, n.id); }
        if (a) { anschlag.set(e.id, a); weiter = true; }
      }
    }
    anschlag.ueber = ueber; // Glied → Nachbar, über den die Kraft weitergeht
    return anschlag;
  };
  // Bordwände: seitlicher Formschluss, wenn Ladung (unterhalb der Bordwandoberkante) an der Bordwand oder an
  // Ladung anliegt, die selbst an der Bordwand steht. Anlage längs über mindestens die halbe Länge.
  const bord = flaeche.bord ?? 0;
  const seitKette = (links) => {
    const an = new Set();
    if (!bord) return an;
    let weiter = true;
    while (weiter) {
      weiter = false;
      for (const e of glieder) {
        if (an.has(e.id)) continue;
        const anWand = (e.f.y0 ?? 0) < bord - 0.05 && luecke(links ? e.f.z0 + B / 2 : B / 2 - e.f.z1, e.quer);
        const anNachbar = glieder.some((n) => an.has(n.id) && anlageLaengs(e.f, n.f) && luecke(links ? e.f.z0 - n.f.z1 : n.f.z0 - e.f.z1, e.quer));
        if (anWand || anNachbar) { an.add(e.id); weiter = true; }
      }
    }
    return an;
  };
  return { glieder, staupolster, sperrbalken, vorne: kette(true), hinten: kette(false), bordLinks: seitKette(true), bordRechts: seitKette(false) };
}
