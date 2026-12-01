// Gemeinsame Sicherung mehrerer Einheiten (ein Schritt von pruefe): unter einem LaSi-Netz und im Blockverband.
// Gerechnet wird der ganze Block mit einem Verfahren – Niederzurren oder Direktzurren, nie gemischt.
import { RICHTUNGEN } from './grundlagen.js';
import { anlageQuer, luecke } from './formschluss.js';

/** Bestes Verfahren für eine Gruppe von Einheiten in Richtung r: { methode, brauch, hat, auslastung } */
export function bestesVerfahren(gruppe, r) {
  let best = null;
  for (const m of ['nieder', 'direkt']) {
    const brauch = gruppe.reduce((s, x) => s + x.richtungen[r].verfahren[m].brauch, 0);
    const hat = gruppe.reduce((s, x) => s + (x.richtungen[r].verfahren[m].hat || 0), 0);
    const auslastung = brauch === 0 ? 0 : hat > 0 ? brauch / hat : Infinity;
    if (!best || auslastung < best.auslastung) best = { methode: m, brauch, hat, auslastung };
  }
  return best;
}

/** Netz: hält die bedeckten Einheiten in alle Richtungen zusammen */
export function netzBlock(ergebnisse, netze) {
  for (const netz of netze) {
    const block = ergebnisse.filter((e) => netz.einheiten.some((x) => x.id === e.id));
    if (block.length < 2) continue;
    for (const r of RICHTUNGEN) {
      const offen = block.filter((e) => !e.richtungen[r].formschluss);
      if (!offen.some((e) => !e.richtungen[r].ok)) continue;
      const best = bestesVerfahren(offen, r);
      for (const e of offen) if (!e.richtungen[r].ok) Object.assign(e.richtungen[r], { block: { ids: block.map((x) => x.id), netz: true, ...best }, ok: best.auslastung <= 1 + 1e-9 });
    }
  }
}

/**
 * Blockverband: Steht eine Einheit in Rutschrichtung direkt an anderen (auch über hochkant EPAL oder Staupolster),
 * schiebt sie diese an. Hält sie allein nicht, zählt die Sicherung aller Einheiten, die sie anschiebt,
 * die dann aber auch ihre eigene Last tragen müssen. Erreicht der Block einen Anschlag, hält er.
 */
export function blockverband(ergebnisse, glieder) {
  const ergebnisVon = new Map(ergebnisse.map((e) => [e.id, e]));
  const vor = (a, b, r) => anlageQuer(a.f, b.f) && luecke(r === 'vorwaerts' ? b.f.x0 - a.f.x1 : a.f.x0 - b.f.x1, a.laengs);
  for (const r of ['vorwaerts', 'rueckwaerts']) {
    for (const e of ergebnisse) {
      const d = e.richtungen[r];
      if (d.ok) continue;
      const start = glieder.find((g) => g.id === e.id);
      const gesehen = new Set([e.id]), stapel = [start];
      while (stapel.length) {
        const a = stapel.pop();
        for (const n of glieder) if (!gesehen.has(n.id) && vor(a, n, r)) { gesehen.add(n.id); stapel.push(n); }
      }
      const block = [...gesehen].map((id) => ergebnisVon.get(id)).filter(Boolean);
      if (block.length < 2) continue;
      if (block.some((x) => x.richtungen[r].formschluss)) { Object.assign(d, { block: { ids: block.map((x) => x.id), auslastung: 0, hat: 1, brauch: 0 }, ok: true }); continue; }
      // Einheiten, die auf einer anderen Block-Einheit liegen, stecken schon in deren Masse
      const imBlock = new Set(block.map((x) => x.id));
      const liegtAuf = (x) => { for (let u = x.einheit.unten; u; u = u.unten) if (imBlock.has(u.id)) return true; return false; };
      const best = bestesVerfahren(block.filter((x) => !liegtAuf(x)), r);
      Object.assign(d, { block: { ids: block.map((x) => x.id), ...best }, ok: best.auslastung <= 1 + 1e-9 });
    }
  }
  for (const e of ergebnisse) e.ok = RICHTUNGEN.every((r) => e.richtungen[r].ok) && e.kippen.seitlich.ok && e.kippen.laengs.ok;
}
