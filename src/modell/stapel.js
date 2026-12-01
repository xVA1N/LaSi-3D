// Stapeln, Reibung der Fugen, Ladeeinheiten und Ladereihen.
// Gestapelte Ladung bildet nur verbändert eine Einheit, sonst ist jede Lage eine eigene Einheit (`unten`/`oben`).
import { fussabdruck, enthaelt, MU_RHM, MU_LADUNG_AUF_LADUNG, REIBWERTE } from './grundlagen.js';

const RANG = { rhm: 0, fuell: 1, palette: 1, ladung: 2 };

/**
 * Stapelt die Objekte: jedes steht auf dem höchsten Objekt unter seiner Mitte.
 * Reihenfolge: RHM, dann Paletten, dann Ladung (in der Reihenfolge der Liste).
 * @returns {Map<string, {y:number, traeger:object|null}>}
 */
export function stapeln(objekte) {
  const lage = new Map();
  // Stufe: abgestellte Lage im Stapel (z. B. beladene EPAL auf beladener EPAL); innerhalb einer Stufe RHM, EPAL, Ladung
  // RHM mit `oben` liegt zwischen EPAL und Ladung (auf der Palette)
  const rang = (o) => (o.typ === 'rhm' && o.oben ? 1.5 : RANG[o.typ]);
  const reihenfolge = objekte.map((o, i) => [o, i]).sort((a, b) => (a[0].stufe ?? 0) - (b[0].stufe ?? 0) || rang(a[0]) - rang(b[0]) || a[1] - b[1]);
  const platziert = [];
  for (const [o] of reihenfolge) {
    let y = 0, traeger = null;
    if ((o.typ !== 'rhm' || o.oben) && o.typ !== 'fuell') {
      for (const s of platziert) {
        const top = lage.get(s.id).y + s.h;
        if (!s.hochkant && s.typ !== 'fuell' && enthaelt(fussabdruck(s), o.x, o.z) && top > y - 1e-9) { y = top; traeger = s; }
      }
    }
    lage.set(o.id, { y, traeger });
    platziert.push(o);
  }
  return lage;
}

/** Reibbeiwert der Fuge unter einem Objekt */
export function fugenReibung(o, traeger) {
  if (o.mu > 0) return o.mu; // von Hand festgelegt
  if (traeger?.typ === 'rhm' || o.typ === 'rhm') return MU_RHM; // RHM wirkt auf beiden Seiten
  if (traeger?.typ === 'ladung') return MU_LADUNG_AUF_LADUNG;
  const werte = REIBWERTE[o.material] ?? REIBWERTE.holz;
  return traeger?.typ === 'palette' ? werte.holz : werte.boden;
}

/** Fasst Stapel zu Ladeeinheiten zusammen. Einheiten ohne Ladegut (leere Palette) entfallen. */
export function ladeeinheiten(objekte) {
  const lage = stapeln(objekte);
  const traeger = (o) => lage.get(o.id).traeger;
  const kinder = new Map(objekte.map((o) => [o.id, []]));
  for (const o of objekte) { const t = traeger(o); if (t) kinder.get(t.id).push(o); }
  // verbänderte EPAL: alles darüber ist fest mit ihr verbunden
  const fest = (o) => { for (let t = traeger(o); t; t = traeger(t)) if (t.typ === 'palette' && t.verbaendert && !t.hochkant) return true; return false; };
  // Was trägt das Teil (RHM überspringen)?
  const unterlageVon = (o) => { let t = traeger(o); while (t && t.typ === 'rhm') t = traeger(t); return t; };
  // Eigene Einheit beginnt auf der Fläche – und bei gestapelter Ladung auf jeder Lage, die nicht verbändert ist
  // (Ladung auf Ladung, EPAL auf Ladung, EPAL auf EPAL). Ladung auf ihrer eigenen EPAL gehört zu deren Einheit.
  const istWurzel = (o) => {
    if (o.typ === 'rhm' || o.typ === 'fuell') return false;
    const t = unterlageVon(o);
    if (!t) return true;
    if (fest(o)) return false;
    return t.typ === 'ladung' || (t.typ === 'palette' && o.typ === 'palette');
  };
  const wurzeln = objekte.filter(istWurzel);
  const einheitVon = new Map();
  const einheiten = [];
  for (const w of wurzeln) {
    const mitglieder = [];
    const sammle = (o) => { mitglieder.push(o); for (const k of kinder.get(o.id)) if (!istWurzel(k)) sammle(k); };
    sammle(w);
    // leere liegende Paletten sind selbst Ladung (Leergut); hochkant stehende sind Lastverteiler/Füllmittel
    if (!mitglieder.some((o) => o.typ === 'ladung') && (w.typ !== 'palette' || w.hochkant)) continue;
    const masse = mitglieder.reduce((s, o) => s + o.masse, 0);
    const mu = Math.min(...mitglieder.filter((o) => !fest(o)).map((o) => fugenReibung(o, traeger(o))));
    const verbaendert = mitglieder.some((o) => o.typ === 'palette' && o.verbaendert && !o.hochkant && mitglieder.some((m) => m.typ === 'ladung' && fest(m)));
    const fs = mitglieder.map(fussabdruck);
    const f = { x0: Math.min(...fs.map((a) => a.x0)), x1: Math.max(...fs.map((a) => a.x1)), z0: Math.min(...fs.map((a) => a.z0)), z1: Math.max(...fs.map((a) => a.z1)) };
    const y0 = lage.get(w.id).y;
    const hoehe = Math.max(...mitglieder.map((o) => lage.get(o.id).y + o.h));
    const schwerpunkt = mitglieder.reduce((s, o) => s + o.masse * (lage.get(o.id).y + o.h / 2), 0) / masse;
    const basis = fussabdruck(w);
    // liegende Rohre ohne Keile rollen quer zu ihrer Achse
    const rund = mitglieder.filter((o) => o.form === 'rohr');
    const rollt = rund.length && !rund.every((o) => o.keile) ? (rund[0].drehung === 90 ? ['vorwaerts', 'rueckwaerts'] : ['seitlich']) : [];
    const e = { id: w.id, mitglieder, masse, mu, f, basis, y0, hoehe, schwerpunkt, rhm: traeger(w)?.typ === 'rhm', rollt, rund: rund.length > 0, verbaendert, unten: null, oben: [] };
    for (const m of mitglieder) einheitVon.set(m.id, e);
    einheiten.push(e);
  }
  // Stapel: welche Einheit liegt auf welcher; Masse und Schwerpunkt mit allem, was darauf liegt
  for (const e of einheiten) {
    const t = unterlageVon(e.mitglieder[0]);
    const u = t && einheitVon.get(t.id);
    if (u && u !== e) { e.unten = u; u.oben.push(e); }
  }
  const gesamt = (e) => [e, ...e.oben.flatMap(gesamt)];
  for (const e of einheiten) {
    const alle = gesamt(e);
    e.masseGesamt = alle.reduce((s, x) => s + x.masse, 0);
    e.schwerpunktGesamt = alle.reduce((s, x) => s + x.masse * x.schwerpunkt, 0) / e.masseGesamt;
    e.hoeheGesamt = Math.max(...alle.map((x) => x.hoehe));
  }
  return { einheiten, lage };
}


/**
 * Ladereihen: Einheiten, die sich in Längsrichtung überwiegend überdecken, bilden eine Reihe.
 * Nummeriert von der Stirnwand nach hinten. Gibt [{ nr, x0, x1, ids }] zurück.
 */
export function ladereihen(einheiten) {
  const sortiert = [...einheiten].sort((a, b) => b.f.x1 - a.f.x1);
  const reihen = [];
  for (const e of sortiert) {
    const lang = e.f.x1 - e.f.x0;
    const reihe = reihen.find((r) => {
      const ueber = Math.min(r.x1, e.f.x1) - Math.max(r.x0, e.f.x0);
      return ueber > 0.5 * Math.min(lang, r.x1 - r.x0);
    });
    if (reihe) { reihe.x0 = Math.min(reihe.x0, e.f.x0); reihe.x1 = Math.max(reihe.x1, e.f.x1); reihe.ids.push(e.id); }
    else reihen.push({ x0: e.f.x0, x1: e.f.x1, ids: [e.id] });
  }
  return reihen.sort((a, b) => b.x1 - a.x1).map((r, i) => ({ nr: i + 1, ...r }));
}
