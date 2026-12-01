// Belastung der Zurrpunkte (ein Schritt von pruefe): mehrere Gurte am selben Punkt teilen sich seine Zugkraft;
// nach EN 12640 sind höchstens 3 belegte Positionen je Meter und Seite abgedeckt.
import { naechsterZurrpunkt, ZURRPUNKTE_JE_METER } from './grundlagen.js';

const SEITE = { l: 'links', r: 'rechts' };

/**
 * Fasst die Belegungen (`lauf.anker`) zu Zurrpunkten zusammen, meldet Überlastung und zu dichte Belegung
 * und markiert die betroffenen Gurte als mangelhaft.
 * @returns {{ x:number, seite:'l'|'r', auslastung:number, gurte:Set<string> }[]}
 */
export function zurrpunktLast(lauf, gurtInfo) {
  const { anker, zp, hinweise } = lauf, L = lauf.flaeche.laenge;
  const ab = (x) => (Math.round((L / 2 - x) * 100) / 100).toLocaleString('de-DE');
  // Einzelne Zurrpunkte liegen im Raster; an einer Zurrschiene kann jede Stelle belegt werden
  const stelle = (x) => (zp.art === 'schiene' ? Math.round(x * 20) / 20 : naechsterZurrpunkt(L, x));
  const punkte = new Map();
  for (const a of anker) {
    const x = stelle(a.x), key = `${a.seite}${x}`;
    if (!punkte.has(key)) punkte.set(key, { x, seite: a.seite, auslastung: 0, gurte: new Set() });
    const p = punkte.get(key);
    p.auslastung += a.last / a.zul;
    p.gurte.add(a.gurt);
  }
  const liste = [...punkte.values()];
  const neu = [];
  for (const p of liste) {
    if (p.auslastung > 1 + 1e-9) neu.push({ art: 'zurrpunkt', ids: [...p.gurte], text: `${zp.art === 'schiene' ? 'Schienenposition' : 'Zurrpunkt'} ${SEITE[p.seite]} bei ${ab(p.x)} m ab Stirnwand überlastet (${Math.round(p.auslastung * 100)} %): mehrere Gurte an einem Punkt.` });
  }
  for (const seite of ['l', 'r']) {
    const xs = anker.filter((a) => a.seite === seite).map((a) => ({ x: stelle(a.x), gurt: a.gurt })).sort((p, q) => q.x - p.x);
    for (let i = 0; i < xs.length; i++) {
      const im = xs.filter((a) => a.x <= xs[i].x + 1e-6 && a.x >= xs[i].x - 1 - 1e-6);
      if (im.length > ZURRPUNKTE_JE_METER) {
        neu.push({ art: 'zurrpunkt', ids: [...new Set(im.map((a) => a.gurt))], text: `${im.length} Gurte auf einem Meter Rahmen (${SEITE[seite]}, ${ab(xs[i].x)}–${ab(xs[i].x - 1)} m ab Stirnwand); nach EN 12640 sind nur ${ZURRPUNKTE_JE_METER} Positionen je Meter abgedeckt.` });
        break;
      }
    }
  }
  hinweise.push(...neu);
  // betroffene Gurte als mangelhaft markieren (blinken im Bild)
  for (const h of hinweise) if (h.art === 'zurrpunkt') for (const id of h.ids) { const i = gurtInfo.find((x) => x.id === id); if (i && !i.mangel) i.mangel = h.text; }
  return liste;
}
