// Neue Teile und Gurte anlegen (Zurrungen, Netz, Keile, Füllmittel, freie Stelle)
import { abstandVorne, bewegGruppe, vereinigung } from '../aktionen.js';
import { BALKEN, GURTTYPEN, HILFSMITTEL, LUECKENFUELLER } from '../daten.js';
import { methoden } from '../methoden.js';
import { fussabdruck, kopfLage, kopfReihe, naechsterZurrpunkt, pruefe } from '../modell.js';
import { aendere, einheitVon } from './anzeige.js';
import { oeffneDirektBlatt } from './blaetter.js';
import { fuss, oeffneBlatt } from './fenster.js';
import { st } from './geteilt.js';
import { HOEHE_OBEN, kameraOben, setzeObenZiel, steuerOben } from './szene.js';
import { fahrzeug, flaeche, gewaehltesObjekt, neueId } from './zustand.js';

export function neueBucht(ladung) {
  const e = einheitVon(ladung);
  if (!e) return;
  const f = e.einheit.f, lang = f.x1 - f.x0, gruppe = neueId('z');
  const stellen = lang >= 3 ? [f.x1 - lang * 0.25, f.x0 + lang * 0.25] : [(f.x0 + f.x1) / 2];
  const neu = stellen.flatMap((x) => [['l', x + 0.1], ['r', x - 0.1]].map(([seite, xs]) => ({ id: neueId('g'), art: 'bucht', gruppe, ziel: ladung.id, seite, x: Math.round(xs * 100) / 100, lc: 2500, stf: 500 })));
  st.zustand.gurte.push(...neu);
  st.auswahl = { art: 'gurt', id: neu[0].id };
  aendere();
}

export function neuerEinzelgurt(ladung) {
  const e = einheitVon(ladung);
  if (!e) return;
  const L = fahrzeug().laenge, f = e.einheit.f;
  const g = { id: neueId('g'), art: 'direkt', variante: 'frei', ziel: ladung.id, ecke: 'hl', ankerSeite: 'l', ankerX: naechsterZurrpunkt(L, f.x0 - 1.0), anschlag: Math.round(Math.min(0.5, e.einheit.hoehe / 2) * 100) / 100, lc: 2500, stf: 500, abstand: 0 };
  st.zustand.gurte.push(g);
  st.auswahl = { art: 'gurt', id: g.id };
  aendere();
  oeffneDirektBlatt();
}

export function neueDirektzurrung(ladung, variante) {
  const e = einheitVon(ladung);
  if (!e) return;
  const gruppe = neueId('z');
  const anschlag = Math.round(Math.min(0.5, e.einheit.hoehe / 2) * 100) / 100;
  const neu = ['vl', 'vr', 'hl', 'hr'].map((ecke) => ({ id: neueId('g'), art: 'direkt', variante, gruppe, ziel: ladung.id, ecke, abstand: variante === 'diagonal' ? 1.0 : 0, anschlag, lc: 2500, stf: 500 }));
  st.zustand.gurte.push(...neu);
  if (variante === 'diagonal') freieZurrpunkte(neu, (a) => { for (const g of neu) g.abstand = a; });
  st.auswahl = { art: 'gurt', id: neu[3].id };
  aendere();
}

// Neue Gurte an Zurrpunkte legen, die nicht schon belegt sind (kein überlasteter Punkt, höchstens 3 je Meter)
export function freieZurrpunkte(neu, setze) {
  const ids = new Set(neu.map((g) => g.id));
  let ersatz = null;
  for (const a of [1.0, 1.5, 0.5, 2.0, 2.5, 0.75, 1.25]) {
    setze(a);
    const r = pruefe({ ...st.zustand, flaeche: flaeche() });
    if (r.hinweise.some((h) => h.art === 'gurt-mangel' && ids.has(h.id))) continue; // läuft durch etwas
    if (!r.hinweise.some((h) => h.art === 'zurrpunkt' && h.ids.some((i) => ids.has(i)))) return;
    ersatz ??= a;
  }
  setze(ersatz ?? 1.0);
}

st.verteilerAn = false; // EPAL als Lastverteiler nur auf Wunsch
/**
 * Zu welcher Ladung ein Gurt gehört: Ladegut selbst, Ladung auf einer Palette/RHM,
 * oder bei einer Hochkant-Palette die Ladung, an der sie steht (mit der passenden Seite).
 */
export function gurtZiel(o) {
  if (!o) return {};
  if (o.typ === 'ladung') return { ladung: o };
  if (o.hochkant) {
    const f = fussabdruck(o);
    for (const e of st.ergebnis.ergebnisse) {
      const u = e.einheit.f;
      if (!(u.z0 < f.z1 && f.z0 < u.z1)) continue;
      const ladung = e.einheit.mitglieder.find((m) => m.typ === 'ladung') ?? e.einheit.mitglieder[0];
      if (Math.abs(u.x0 - f.x1) <= 0.05) return { ladung, seite: 'hinten' };
      if (Math.abs(u.x1 - f.x0) <= 0.05) return { ladung, seite: 'vorne' };
    }
    return {};
  }
  const e = einheitVon(o);
  return { ladung: e ? e.einheit.mitglieder.find((m) => m.typ === 'ladung') ?? e.einheit.mitglieder[0] : undefined };
}

export function neueKopfschlinge(o, seite) {
  const e = einheitVon(o);
  if (!e) return;
  if (st.verteilerAn) stelleVerteiler(o, seite);
  const g = { id: neueId('g'), art: 'kopf', ziel: o.id, seite, abstand: 1.0, lc: 2500, stf: 500 };
  st.zustand.gurte.push(g);
  freieZurrpunkte([g], (a) => { g.abstand = a; });
  st.auswahl = { art: 'gurt', id: g.id };
  aendere();
}

/** Platz für EPAL als Lastverteiler an dieser Seite der Ladung? { ok, grund } */
export function verteilerPlatz(o, seite) {
  const platz = methoden(st.zustand, flaeche(), o.id).verteiler;
  if (platz[seite]) return { ok: true };
  return { ok: false, grund: platz.grund ?? `kein Platz ${seite === 'hinten' ? 'hinter' : 'vor'} der Ladung` };
}

/**
 * EPAL hochkant als Lastverteiler an die Stirnfläche stellen (je Einheit der Reihe eine), falls Platz ist.
 * Die Schlinge läuft dann um die EPAL statt direkt um die Ladung.
 */
export function stelleVerteiler(o, seite) {
  const e = einheitVon(o);
  if (!e || !verteilerPlatz(o, seite).ok) return false;
  // die Schlinge läuft um die ganze Reihe nebeneinander stehender, bündiger Einheiten
  const { reihe, flaeche: stirn } = kopfReihe(e.einheit, st.ergebnis.ergebnisse.map((x) => x.einheit), seite);
  const hochkant = () => st.zustand.objekte.filter((p) => p.typ === 'palette' && p.hochkant);
  const B = fahrzeug().breite;
  const xFlaeche = seite === 'hinten' ? stirn.f.x0 - 0.072 : stirn.f.x1 + 0.072;
  // je Einheit eine hochkant gestellte EPAL, wo noch keine anliegt und sie sich nicht mit einer anderen überschneidet
  for (const x of reihe) {
    const k = kopfLage({ seite, abstand: 1 }, { ...x, f: { ...x.f, x0: stirn.f.x0, x1: stirn.f.x1 } }, hochkant(), fahrzeug());
    if (k.lastverteiler) continue;
    const breit = x.f.z1 - x.f.z0 >= 0.95 ? 1.2 : 0.8;
    const z = Math.min(Math.max((x.f.z0 + x.f.z1) / 2, -B / 2 + breit / 2), B / 2 - breit / 2); // nicht über den Rand
    if (hochkant().some((p) => Math.abs(p.x - xFlaeche) < 0.15 && Math.abs(p.z - z) < (p.b + breit) / 2 - 0.01)) continue;
    st.zustand.objekte.push({
      ...HILFSMITTEL.find((v) => v.art === 'europalette'), id: neueId('o'), mu: 0, drehung: 0, hochkant: true,
      l: 0.144, b: breit, h: breit > 1 ? 0.8 : 1.2, x: xFlaeche, z,
    });
  }
  return true;
}

/** Ausführung einer Kopfschlinge umstellen: 'schlaufe' (nur Endlosschlaufe) oder 'epal' (mit EPAL als Lastverteiler) */
export function setzeKopfArt(g, art) {
  const info = st.ergebnis.gurte.find((i) => i.id === g.id);
  if (art === 'schlaufe') {
    const weg = new Set((info?.lastverteilerAlle ?? []).map((v) => v.id));
    // nur EPAL entfernen, die keine andere Kopfschlinge mehr braucht
    for (const i of st.ergebnis.gurte) if (i.id !== g.id && !i.mangel) for (const v of i.lastverteilerAlle ?? []) weg.delete(v.id);
    st.zustand.objekte = st.zustand.objekte.filter((o) => !weg.has(o.id));
  } else {
    const o = st.zustand.objekte.find((x) => x.id === g.ziel);
    if (o) stelleVerteiler(o, g.seite);
  }
  aendere();
}

// LaSi-Netz über die ausgewählte Ladung und alles, was dicht daneben steht (ähnliche Höhe)
export function setzeNetz() {
  const sel = gewaehltesObjekt();
  const start = sel && einheitVon(sel)?.einheit;
  if (!start) {
    oeffneBlatt(`<h3 id="blatt-titel">LaSi-Netz</h3><p class="werte">Erst Ladung antippen (z. B. ein Fass). Das Netz kommt über sie und alles, was dicht daneben steht.</p>${fuss(false)}`);
    return;
  }
  const alle = st.ergebnis.ergebnisse.map((x) => x.einheit).filter((e) => !e.oben.length);
  const nah = (a, b) => {
    const gx = Math.max(a.f.x0, b.f.x0) - Math.min(a.f.x1, b.f.x1), gz = Math.max(a.f.z0, b.f.z0) - Math.min(a.f.z1, b.f.z1);
    return gx <= 0.08 && gz <= 0.08 && Math.abs(a.hoehe - b.hoehe) <= 0.4;
  };
  const gruppe = [start], offen = [start];
  while (offen.length) { const a = offen.pop(); for (const n of alle) if (!gruppe.includes(n) && nah(a, n)) { gruppe.push(n); offen.push(n); } }
  const x0 = Math.min(...gruppe.map((e) => e.f.x0)), x1 = Math.max(...gruppe.map((e) => e.f.x1));
  const z0 = Math.min(...gruppe.map((e) => e.f.z0)), z1 = Math.max(...gruppe.map((e) => e.f.z1));
  const r = (v) => Math.round(v * 100) / 100;
  const g = { id: neueId('g'), art: 'netz', x: r((x0 + x1) / 2), z: r((z0 + z1) / 2), l: r(x1 - x0 + 0.06), b: r(z1 - z0 + 0.06) };
  st.zustand.gurte.push(g);
  st.auswahl = { art: 'gurt', id: g.id };
  aendere();
}

// Holzkeile unter liegende Rollen: unter die ausgewählte, sonst unter alle ohne Keile
export function setzeKeile() {
  const sel = gewaehltesObjekt();
  const rollen = st.zustand.objekte.filter((o) => o.form === 'rohr' && !o.keile);
  const ziele = sel?.form === 'rohr' ? [sel] : sel ? [] : rollen;
  if (!ziele.length) {
    oeffneBlatt(`<h3 id="blatt-titel">Holzkeile</h3><p class="werte">${sel?.form === 'zylinder'
      ? 'Eine stehende Rolle oder ein Fass rollt nicht weg – Keile wirken nur gegen Rollen. Stehende Rollen sichern: RHM darunter, Niederzurren oder Kopfschlinge, Lücken mit Staupolster oder Kantholz füllen.'
      : 'Keile gehören unter liegende Rollen (Rohr, Kabeltrommel, Papierrolle liegend). Erst so eine Rolle antippen.'}</p>${fuss(false)}`);
    return;
  }
  for (const o of ziele) { o.keile = true; o.h = o.b + 0.1; }
  aendere();
}

// Füllmittel direkt hinter die ausgewählte Ladung setzen, sonst an eine freie Stelle
export function neuesFuellmittel(art) {
  const v = HILFSMITTEL.find((h) => h.art === art);
  const sel = gewaehltesObjekt();
  const o = { ...v, id: neueId('o'), drehung: 0, mu: 0, x: 0, z: 0 };
  delete o.info;
  const balken = BALKEN.includes(art), fueller = LUECKENFUELLER.includes(art);
  if (balken) o.b = fahrzeug().breite;
  if (sel && sel.typ !== 'rhm' && sel.typ !== 'fuell') {
    const u = vereinigung(bewegGruppe(st.zustand.objekte, st.ergebnis.lage, sel).gruppe);
    o.x = Math.round((u.x0 - o.l / 2) * 1000) / 1000;
    // Staupolster füllt bevorzugt eine Lücke vor der Ladung (bis 40 cm)
    const vor = abstandVorne(st.zustand.objekte, st.ergebnis.lage, sel, fahrzeug());
    if (fueller && vor.abstand > 0.03 && vor.abstand <= 0.4) {
      o.l = Math.round(vor.abstand * 1000) / 1000;
      o.x = Math.round((u.x1 + vor.abstand / 2) * 1000) / 1000;
    }
    o.z = balken ? 0 : Math.round(((u.z0 + u.z1) / 2) * 1000) / 1000;
    if (fueller) o.b = Math.min(1.2, u.z1 - u.z0);
  } else {
    const p = freieStelle(o.l, o.b) ?? { x: 0, z: 0 };
    o.x = p.x; o.z = balken ? 0 : p.z;
  }
  st.zustand.objekte.push(o);
  st.auswahl = { art: 'objekt', id: o.id };
  aendere();
  zeigeImBild(o.x);
}

// ---------- Hinzufügen ----------
/** Freie Stelle für eine Grundfläche lx × lz suchen, von der Stirnwand nach hinten */
// RHM blockiert nur weiteres RHM; Ladung und EPAL dürfen draufgestellt werden
export function freieStelle(lx, lz, istRhm = false) {
  const { laenge: L, breite: B } = fahrzeug();
  const andere = st.zustand.objekte.filter((o) => (istRhm === 'nurRhm' ? o.typ === 'rhm' : istRhm || o.typ !== 'rhm')).map(fussabdruck);
  for (let x = L / 2; x - lx >= -L / 2 - 1e-6; x -= 0.05) {
    for (const seite of [-1, 1, 0]) {
      const z = seite * (B / 2 - lz / 2);
      const f = { x0: x - lx, x1: x, z0: z - lz / 2, z1: z + lz / 2 };
      if (!andere.some((a) => f.x0 < a.x1 - 1e-6 && a.x0 < f.x1 - 1e-6 && f.z0 < a.z1 - 1e-6 && a.z0 < f.z1 - 1e-6)) return { x: Math.round((x - lx / 2) * 1000) / 1000, z };
    }
  }
  return null; // nirgends frei
}
export function neuesObjekt(vorlage) {
  const o = { typ: 'ladung', ...vorlage, id: neueId('o'), x: 0, z: 0, drehung: 0, mu: 0 };
  const sel = gewaehltesObjekt();
  if (o.typ === 'ladung' && sel && sel.typ !== 'ladung') { o.x = sel.x; o.z = sel.z; o.drehung = sel.drehung; }
  else { const p = freieStelle(o.l, o.b, o.typ === 'rhm') ?? (o.typ === 'rhm' ? freieStelle(o.l, o.b, 'nurRhm') : null) ?? { x: 0, z: 0 }; o.x = p.x; o.z = p.z; }
  st.zustand.objekte.push(o);
  st.auswahl = { art: 'objekt', id: o.id };
  aendere();
  zeigeImBild(o.x);
}
export function neuerGurt(x) {
  const typ = GURTTYPEN.find((t) => t.id === 'langhebel');
  const g = { id: neueId('g'), x, stf: typ.stf, lc: typ.lc, zweiRatschen: false };
  st.zustand.gurte.push(g);
  st.auswahl = { art: 'gurt', id: g.id };
  aendere();
}
// In der Draufsicht dorthin scrollen, wo gerade etwas hinzugekommen ist
export function zeigeImBild(x) {
  if (st.ansicht !== 'oben') return;
  const halb = HOEHE_OBEN / kameraOben.zoom / 2;
  if (Math.abs(x - steuerOben.target.x) > halb * 0.7) setzeObenZiel(x);
}
