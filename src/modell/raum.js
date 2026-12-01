// Platz und Kollision: Strecke durch Quader, freier Raum vor/hinter einer Einheit, Gurt durch andere Teile.
import { istBalken } from '../daten.js';
import { fussabdruck } from './grundlagen.js';

/** Schneidet die Strecke a→b den Quader q? (Slab-Verfahren) */
export function streckeTrifftQuader(a, b, q) {
  let t0 = 0, t1 = 1;
  for (const k of ['x', 'y', 'z']) {
    const d = b[k] - a[k], lo = q[`${k}0`], hi = q[`${k}1`];
    if (Math.abs(d) < 1e-12) { if (a[k] <= lo || a[k] >= hi) return false; continue; }
    let u = (lo - a[k]) / d, v = (hi - a[k]) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 >= t1) return false;
  }
  return true;
}

/**
 * Freier Raum vor (seite 'vorne') bzw. hinter der Einheit bis zum nächsten Teil oder zur Stirnwand.
 * Eine anliegende, hochkant stehende EPAL zählt als Lastverteiler zur Einheit.
 * @returns {{ abstand:number, hindernis:object|null, verteiler:object|null, stirnwand:boolean }}
 */
export function freiraum(objekte, lage, einheit, flaeche, seite) {
  const vorne = seite === 'vorne';
  const ids = new Set(einheit.mitglieder.map((m) => m.id));
  let kante = vorne ? einheit.f.x1 : einheit.f.x0, verteiler = null;
  const { z0, z1 } = einheit.f, y1 = einheit.hoehe;
  const davor = () => objekte
    .filter((o) => o.typ !== 'rhm' && !ids.has(o.id) && o !== verteiler)
    .map((o) => ({ o, f: fussabdruck(o), y: lage.get(o.id)?.y ?? 0 }))
    .filter(({ f, y }) => Math.min(f.z1, z1) - Math.max(f.z0, z0) > 0.02 && y < y1 - 0.02
      && (vorne ? f.x0 >= kante - 0.02 : f.x1 <= kante + 0.02))
    .map((a) => ({ ...a, abstand: vorne ? a.f.x0 - kante : kante - a.f.x1 }))
    .sort((a, b) => a.abstand - b.abstand)[0];
  let n = davor();
  if (n && n.o.typ === 'palette' && n.o.hochkant && n.abstand <= 0.03) {
    verteiler = n.o;
    kante = vorne ? n.f.x1 : n.f.x0;
    n = davor();
  }
  const wand = vorne ? flaeche.laenge / 2 - kante : Infinity;
  if (!n || wand < n.abstand) return { abstand: wand, hindernis: null, verteiler, stirnwand: vorne };
  return { abstand: n.abstand, hindernis: n.o, verteiler, stirnwand: false };
}

/** Erstes Objekt, durch das ein Gurtweg (Punktliste) läuft; RHM und ausgenommene Teile zählen nicht */
export function gurtKollision(punkte, objekte, lage, ausgenommen) {
  const rand = 0.02; // Berühren ist erlaubt
  for (const o of objekte) {
    if (o.typ === 'rhm' || istBalken(o) || ausgenommen.has(o.id)) continue;
    const f = fussabdruck(o), y = lage.get(o.id)?.y ?? 0;
    const q = { x0: f.x0 + rand, x1: f.x1 - rand, y0: y + rand, y1: y + o.h - rand, z0: f.z0 + rand, z1: f.z1 - rand };
    if (q.y1 <= q.y0) continue;
    for (let i = 0; i < punkte.length - 1; i++) if (streckeTrifftQuader(punkte[i], punkte[i + 1], q)) return o;
  }
  return null;
}
