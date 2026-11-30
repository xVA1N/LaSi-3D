import { istLueckenfueller, istBalken } from './daten.js';
// Rechenmodell für frei platzierte Ladung, Hilfsmittel und Gurte auf der Ladefläche.
// Ohne Browser, damit es mit `npm test` geprüft werden kann.
//
// Koordinaten auf der Ladefläche (Meter): x längs, +x = vorne (Stirnwand bei x = L/2),
// z quer (−B/2 … +B/2), y Höhe über dem Boden der Ladefläche.
//
// Vereinfachungen (in der Oberfläche als Hinweis sichtbar):
// - Ein Stapel (Palette mit Ladung, Ladung auf Ladung) wird als eine Ladeeinheit gerechnet,
//   mit dem kleinsten Reibbeiwert aller Fugen im Stapel.
// - Ein Gurt, der über mehrere Ladeeinheiten läuft, verteilt seine Wirkung gleichmäßig.
// - Rutschhemmendes Material (RHM) liegt direkt auf der Ladefläche.

import { G, BEIWERTE_STRASSE, SICHERHEIT_NIEDERZURREN, K_FAKTOR } from './berechnung.js';

export const RICHTUNGEN = ['vorwaerts', 'rueckwaerts', 'seitlich'];
export const STIRNWAND_KRAFT_N = 50000; // 5000 daN, Stirnwand nach EN 12642 Code L (Obergrenze)
/** Belastbarkeit der Stirnwand nach EN 12642 Code L: 40 % der Nutzlast, höchstens 5000 daN (in N) */
export const stirnwandKraft = (nutzlastKg) => Math.min(STIRNWAND_KRAFT_N, nutzlastKg > 0 ? 0.4 * nutzlastKg * G : STIRNWAND_KRAFT_N);
const ABSTAND_FORMSCHLUSS = 0.03; // bis 3 cm Lücke gilt noch als formschlüssig
export const MIN_ANLAGE = 0.5; // Formschluss/Block: Anlage über mindestens die halbe Breite des schmaleren Teils

// Reibbeiwerte μ (Richtwerte) je Material der Ladung und Untergrund
export const REIBWERTE = {
  holz: { boden: 0.45, holz: 0.45 },
  stahl: { boden: 0.3, holz: 0.3 },
  kunststoff: { boden: 0.2, holz: 0.2 },
  papier: { boden: 0.3, holz: 0.3 },
  stein: { boden: 0.4, holz: 0.4 },
};
export const MU_RHM = 0.6;
export const MU_LADUNG_AUF_LADUNG = 0.3;

const RANG = { rhm: 0, fuell: 1, palette: 1, ladung: 2 };

/** Maße in x- und z-Richtung je nach Drehung */
export function fussabdruck(o) {
  const quer = o.drehung === 90;
  const lx = quer ? o.b : o.l;
  const lz = quer ? o.l : o.b;
  return { x0: o.x - lx / 2, x1: o.x + lx / 2, z0: o.z - lz / 2, z1: o.z + lz / 2, lx, lz };
}

const enthaelt = (f, x, z) => x > f.x0 + 1e-9 && x < f.x1 - 1e-9 && z > f.z0 + 1e-9 && z < f.z1 - 1e-9;
const ueberlappt = (a, b, eps = 1e-6) => a.x0 < b.x1 - eps && b.x0 < a.x1 - eps && a.z0 < b.z1 - eps && b.z0 < a.z1 - eps;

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

/** Welche Einheiten ein Gurt bei x überspannt, mit dem wirksamen Zurrwinkel */
export function gurtLage(gurt, einheiten, flaecheBreite) {
  const B = flaecheBreite / 2;
  const unter = einheiten.filter((e) => gurt.x > e.f.x0 && gurt.x < e.f.x1);
  if (!unter.length) return { getroffen: [], sinAlpha: 0, winkel: 0, weg: [] };
  // Querschnitt bei x: Zurrpunkte und obere Kanten. Der gespannte Gurt liegt auf der oberen konvexen Hülle.
  // bei gleicher Querlage links aufsteigend, rechts absteigend sortieren, damit beide Zurrpunkte Endpunkte bleiben
  const punkte = [[-B, 0], [B, 0], ...unter.flatMap((e) => [[e.f.z0, e.hoehe], [e.f.z1, e.hoehe]])]
    .sort((a, b) => a[0] - b[0] || (a[0] < 0 ? a[1] - b[1] : b[1] - a[1]));
  const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const weg = [];
  for (const p of punkte) {
    while (weg.length >= 2 && kreuz(weg[weg.length - 2], weg[weg.length - 1], p) >= -1e-12) weg.pop();
    weg.push(p);
  }
  const hoeheBei = (z) => {
    for (let i = 0; i < weg.length - 1; i++) {
      const [z0, y0] = weg[i], [z1, y1] = weg[i + 1];
      if (z >= z0 - 1e-9 && z <= z1 + 1e-9) return z1 - z0 < 1e-9 ? Math.max(y0, y1) : y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
    }
    return 0;
  };
  // Niedergehalten wird nur, was der Gurt auch berührt
  const getroffen = unter.filter((e) => [e.f.z0, e.f.z1].some((z) => hoeheBei(z) - e.hoehe < 0.01));
  const sinSchenkel = (a, b) => { const dz = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]); return dz <= 1e-6 ? 1 : dy / Math.hypot(dz, dy); };
  const sinAlpha = (sinSchenkel(weg[0], weg[1]) + sinSchenkel(weg[weg.length - 1], weg[weg.length - 2])) / 2;
  const h = Math.max(...getroffen.map((e) => e.hoehe));
  const z0 = Math.min(...getroffen.map((e) => e.f.z0)), z1 = Math.max(...getroffen.map((e) => e.f.z1));
  return { getroffen, sinAlpha, winkel: (Math.asin(Math.min(sinAlpha, 1)) * 180) / Math.PI, hoehe: h, z0, z1, weg };
}

// Direktzurren: Reibbeiwert wird mit f_μ = 0,75 abgemindert (EN 12195-1)
export const F_MU_DIREKT = 0.75;
// Zurrpunkte für Direktzurren sitzen außen am Rahmen, so weit neben der Ladefläche
export const ZURRPUNKT_AUSSEN = 0.065;
/** Querlage der Zurrpunkte: außen am Rahmen, bei Bordwänden innen am Boden (Zurrmulden) */
export const ankerZ = (flaeche) => flaeche.breite / 2 + (flaeche.bord ? -0.02 : ZURRPUNKT_AUSSEN);
// Zurrpunkte am Außenrahmen: zulässige Zugkraft LC nach EN 12640 (Fahrzeug über 12 t: 2000 daN).
// EN 12640: Mehrpunktsysteme (Zurrschienen) müssen die Kräfte an drei Positionen je Meter in derselben Richtung
// aufnehmen – mehr als 3 belegte Positionen je Meter und Seite sind daher nicht abgedeckt.
export const ZURRPUNKT_STANDARD = { art: 'en12640', lc: 2000 };
export const ZURRPUNKTE_JE_METER = 3;
/**
 * Abminderung durch den Belastungswinkel θ (Abweichung der Zugrichtung von der Achse des Zurrpunkts, die senkrecht
 * nach oben zeigt): 0° → 100 %, bis 45° → 70 %, bis 90° → 50 %. Gilt für Anschlagpunkte/Schäkel; Zurrpunkte nach
 * EN 12640 sind für alle Zugrichtungen geprüft (Faktor 1).
 */
export function winkelFaktor(zp, alphaGrad) {
  if (zp.art !== 'winkel') return 1;
  const theta = 90 - alphaGrad;
  return theta <= 5 ? 1 : theta <= 45 ? 0.7 : 0.5;
}
const istKopf = (g) => g.art === 'kopf';

/**
 * Kopfschlinge um die Stirnfläche einer Ladeeinheit (Direktzurren in Längsrichtung).
 * Hochkant stehende Paletten direkt an der Fläche dienen als Lastverteiler; die Schlinge liegt dann um sie.
 * Die beiden Schenkel laufen zu Zurrpunkten am Außenrahmen im Abstand `abstand` von der Fläche.
 */
/**
 * Kopfschlinge um mehrere Einheiten: alle, die quer nebeneinander stehen (Lücke bis 5 cm) und deren Stirnfläche
 * auf der Seite der Schlinge bündig ist (bis 5 cm), auf derselben Höhe. Gibt die Reihe und eine gemeinsame Fläche zurück.
 */
export function kopfReihe(e, einheiten, seite) {
  const hinten = seite !== 'vorne';
  const flucht = (x) => Math.abs(hinten ? x.f.x0 - e.f.x0 : x.f.x1 - e.f.x1) <= 0.05;
  const hoehe = (a, b) => Math.min(a.hoehe, b.hoehe) - Math.max(a.y0 ?? 0, b.y0 ?? 0) > 0.05;
  const reihe = [e], offen = [e];
  while (offen.length) {
    const a = offen.pop();
    for (const n of einheiten) {
      if (reihe.includes(n) || !flucht(n) || !hoehe(a, n)) continue;
      const luecke = Math.max(a.f.z0, n.f.z0) - Math.min(a.f.z1, n.f.z1);
      if (luecke <= 0.05) { reihe.push(n); offen.push(n); }
    }
  }
  if (reihe.length === 1) return { reihe, flaeche: e };
  const f = {
    x0: Math.min(...reihe.map((x) => x.f.x0)), x1: Math.max(...reihe.map((x) => x.f.x1)),
    z0: Math.min(...reihe.map((x) => x.f.z0)), z1: Math.max(...reihe.map((x) => x.f.z1)),
  };
  // Schlinge auf halber Höhe der niedrigsten Einheit, damit sie an allen anliegt
  return { reihe, flaeche: { ...e, f, y0: Math.max(...reihe.map((x) => x.y0 ?? 0)), hoehe: Math.min(...reihe.map((x) => x.hoehe)), mitglieder: reihe.flatMap((x) => x.mitglieder) } };
}

export function kopfLage(g, einheit, verteiler, flaeche) {
  const L = flaeche.laenge / 2, B = ankerZ(flaeche);
  const hinten = g.seite !== 'vorne';
  let x = hinten ? einheit.f.x0 : einheit.f.x1;
  const y0 = einheit.y0 ?? 0;
  let z0 = einheit.f.z0, z1 = einheit.f.z1, hoeheFlaeche = einheit.hoehe - y0;
  // anliegende hochkant stehende EPAL (bei einer Reihe auch mehrere) sind Lastverteiler; die Schlinge liegt um sie
  const kante = x;
  const lastverteilerAlle = verteiler.filter((v) => {
    const fv = fussabdruck(v);
    const anliegend = hinten ? Math.abs(fv.x1 - kante) <= 0.03 : Math.abs(fv.x0 - kante) <= 0.03;
    return anliegend && fv.z0 < einheit.f.z1 && einheit.f.z0 < fv.z1;
  });
  for (const v of lastverteilerAlle) {
    const fv = fussabdruck(v);
    x = hinten ? Math.min(x, fv.x0) : Math.max(x, fv.x1);
    z0 = Math.min(z0, fv.z0); z1 = Math.max(z1, fv.z1);
    hoeheFlaeche = Math.min(hoeheFlaeche, v.h);
  }
  const lastverteiler = lastverteilerAlle[0] ?? null;
  // Schlaufe im oberen Bereich der Fläche (Standard 3/4 der Höhe), einstellbar über g.hoehe (Anteil 0,1–0,95)
  const anteil = Math.min(Math.max(g.hoehe ?? 0.75, 0.1), 0.95);
  const y = y0 + hoeheFlaeche * anteil;
  // Die Endlosschlaufe läuft ein Stück an den Seiten entlang; dort (Treffpunkt xJ) greifen die Spanngurte an.
  // Gemessen ab der Ladung (nicht ab einem Lastverteiler), höchstens ein Drittel der Länge.
  const um = Math.min(0.35, (einheit.f.x1 - einheit.f.x0) / 3);
  const xJ = hinten ? kante + um : kante - um;
  const ankerX = Math.min(Math.max(hinten ? x + g.abstand : x - g.abstand, -L), L);
  // Der Zurrpunkt muss in Zugrichtung hinter dem Treffpunkt liegen, sonst zieht der Gurt falsch herum
  const richtigHerum = hinten ? ankerX > xJ + 0.05 : ankerX < xJ - 0.05;
  const dx = Math.max(Math.abs(ankerX - xJ), 0.01);
  const schenkel = [[z0, -B], [z1, B]].map(([zEcke, zAnker]) => {
    const dz = Math.abs(zAnker - zEcke);
    const horizontal = Math.hypot(dx, dz);
    return { alpha: Math.atan2(y, horizontal), beta: Math.atan2(dz, dx) };
  });
  // Wirkung je Schenkel in Längsrichtung: LC · (cos α · cos β + μ_D · sin α)
  const faktor = (mu) => schenkel.reduce((s, k) => s + Math.cos(k.alpha) * Math.cos(k.beta) + mu * F_MU_DIREKT * Math.sin(k.alpha), 0);
  const grad = (r) => (r * 180) / Math.PI;
  return {
    x, y, oben: y0 + hoeheFlaeche, ringOben: einheit.hoehe, xJ, richtigHerum, flaecheHoehe: hoeheFlaeche, z0, z1, ankerX, lastverteiler, lastverteilerAlle, faktor,
    richtung: hinten ? 'rueckwaerts' : 'vorwaerts',
    winkel: grad((schenkel[0].alpha + schenkel[1].alpha) / 2),
    beta: grad((schenkel[0].beta + schenkel[1].beta) / 2),
  };
}

/**
 * Diagonal- oder Schrägzurren: ein Gurt von einer Ecke der Ladeeinheit (Zurrpunkt an der Ladung,
 * Höhe `anschlag`) zum Zurrpunkt am Außenrahmen derselben Seite, `abstand` m nach vorne (vordere Ecke)
 * bzw. nach hinten (hintere Ecke). abstand 0 = Schrägzurren quer.
 * ecke: 'vl' | 'vr' | 'hl' | 'hr' (vorne/hinten, links/rechts)
 */
export function direktLage(g, einheit, flaeche) {
  const L = flaeche.laenge / 2, B = ankerZ(flaeche);
  const vorne = g.ecke[0] === 'v', links = g.ecke[1] === 'l';
  const f = einheit.f;
  const p = { x: vorne ? f.x1 : f.x0, y: Math.min((einheit.y0 ?? 0) + (g.anschlag ?? 0.3), einheit.hoehe), z: links ? f.z0 : f.z1 };
  // frei gespannt: fester Zurrpunkt am Rahmen (ankerX, ankerSeite); sonst `abstand` von der Ecke auf derselben Seite
  const a = g.ankerX != null
    ? { x: Math.min(Math.max(g.ankerX, -L), L), y: 0, z: (g.ankerSeite ?? g.ecke[1]) === 'l' ? -B : B }
    : { x: Math.min(Math.max(p.x + (vorne ? 1 : -1) * g.abstand, -L), L), y: 0, z: links ? -B : B };
  const v = { x: a.x - p.x, y: a.y - p.y, z: a.z - p.z };
  const n = Math.hypot(v.x, v.y, v.z) || 1;
  const d = { x: v.x / n, y: v.y / n, z: v.z / n };
  const grad = (r) => (r * 180) / Math.PI;
  return { p, a, d, laenge: n, winkel: grad(Math.asin(Math.min(1, -d.y))), beta: grad(Math.atan2(Math.abs(d.z), Math.abs(d.x))) };
}

/**
 * Buchtlashing: Schlinge vom Zurrpunkt am Rahmen (Seite `seite`, Stelle x) über die Ladung, um die
 * ferne Seite herum und unter der Ladung zurück zum selben Zurrpunkt. Sie zieht die Ladung mit
 * zwei Schenkeln zu dieser Seite: oben von der nahen Oberkante, unten von unter der Mitte.
 */
export function buchtLage(g, einheit, flaeche) {
  const B = ankerZ(flaeche), links = g.seite === 'l';
  const f = einheit.f, zc = (f.z0 + f.z1) / 2;
  const a = { x: g.x, y: 0, z: links ? -B : B };
  const y0 = einheit.y0 ?? 0;
  const oben = { x: g.x, y: y0 + (einheit.hoehe - y0) * 0.85, z: links ? f.z0 : f.z1 };
  const unten = { x: g.x, y: y0 + 0.02, z: zc };
  const richtung = (p) => { const v = { x: a.x - p.x, y: a.y - p.y, z: a.z - p.z }; const n = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / n, y: v.y / n, z: v.z / n }; };
  const dOben = richtung(oben), dUnten = richtung(unten);
  return { a, oben, unten, dOben, dUnten, z0: f.z0, z1: f.z1, hoehe: einheit.hoehe, winkel: (Math.asin(Math.min(1, -dOben.y)) * 180) / Math.PI };
}

/** Haltekraft eines Direktzurrgurts je Rutschrichtung: LC · (cos α · cos β + μ_D · sin α), nur wenn er dabei gespannt wird */
export function direktWirkung(d, lcN, mu) {
  const muD = mu * F_MU_DIREKT, unten = Math.max(0, -d.y);
  const zug = (h) => (h > 1e-9 ? lcN * (h + muD * unten) : 0);
  return { vorwaerts: zug(-d.x), rueckwaerts: zug(d.x), rechts: zug(-d.z), links: zug(d.z) };
}

/** Aufrichtendes Moment eines Gurts gegen Kippen um die jeweilige Unterkante (nur ziehend, nie drückend) */
export function direktKippmomente(p, d, lcN, f) {
  const F = { x: d.x * lcN, y: d.y * lcN, z: d.z * lcN };
  const m = (r, fy, fh) => Math.max(0, r * fy - p.y * fh);
  return {
    rechts: m(p.z - f.z1, F.y, F.z), links: m(f.z0 - p.z, F.y, -F.z),
    vorwaerts: m(p.x - f.x1, F.y, F.x), rueckwaerts: m(f.x0 - p.x, F.y, -F.x),
  };
}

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

export const LUFT_KOPF = 0.03; // so viel Platz braucht die Schlinge vor bzw. hinter der Ladung
export const PLATZ_VERTEILER = 0.144 + LUFT_KOPF; // hochkant gestellte EPAL plus Schlinge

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

/** Vorspannkraft, mit der gerechnet wird: höchstens 0,5 · LC */
export const rechenkraftDaN = (gurt) => Math.min(gurt.stf, gurt.lc / 2);

/**
 * Prüft die ganze Beladung.
 * @param {{objekte:object[], gurte:object[], flaeche:{laenge:number, breite:number}}} beladung
 */
export function pruefe({ objekte, gurte, flaeche }) {
  const { einheiten, lage } = ladeeinheiten(objekte);
  const B = flaeche.breite, L = flaeche.laenge;
  const hinweise = [];

  // hochkant stehende Paletten: Lastverteiler für Kopfschlingen und Füllmittel für den Formschluss
  const verteiler = objekte.filter((o) => o.typ === 'palette' && o.hochkant);

  // Beitrag jedes Gurts zu jeder Einheit
  const leer = () => ({ vorwaerts: 0, rueckwaerts: 0, rechts: 0, links: 0 });
  const beitrag = new Map(einheiten.map((e) => [e.id, { reib: 0, kipp: 0, gurte: [], kopf: { vorwaerts: 0, rueckwaerts: 0 }, direkt: leer(), moment: leer(), quellen: { vorwaerts: new Set(), rueckwaerts: new Set(), seitlich: new Set() } }]));
  // Mangelhafte Gurte (laufen durch andere Teile, liegen auf nichts, fast senkrecht) zählen nicht
  const mangel = (g, info, text) => {
    hinweise.push({ art: 'gurt-mangel', id: g.id, text });
    return { ...info, mangel: text };
  };
  const durch = (punkte, ausgenommen) => gurtKollision(punkte, objekte, lage, ausgenommen);
  // Zurrpunkte: jede Belegung mit Last (daN) und zulässiger Last nach Winkel
  const zp = flaeche.zurrpunkt ?? ZURRPUNKT_STANDARD;
  const anker = [];
  const punktLast = (g, x, z, last, alpha) => {
    const faktor = winkelFaktor(zp, alpha), zul = zp.lc * faktor;
    anker.push({ gurt: g.id, x, seite: z < 0 ? 'l' : 'r', last, zul });
    return { last, zul, faktor, theta: 90 - alpha };
  };
  const mitgliedIds = (e, ...mehr) => new Set([...e.mitglieder.map((m) => m.id), ...mehr.filter(Boolean)]);
  // LaSi-Netze: decken alle Einheiten ab, deren Mitte unter dem Netz liegt (nur die oberste Lage zählt als bedeckt)
  const netze = gurte.filter((g) => g.art === 'netz').map((n) => {
    const r = { x0: n.x - n.l / 2, x1: n.x + n.l / 2, z0: n.z - n.b / 2, z1: n.z + n.b / 2 };
    const drin = (e) => { const cx = (e.f.x0 + e.f.x1) / 2, cz = (e.f.z0 + e.f.z1) / 2; return cx > r.x0 && cx < r.x1 && cz > r.z0 && cz < r.z1; };
    const einheitenUnter = einheiten.filter((e) => drin(e) && !e.oben.length);
    return { n, r, einheiten: einheitenUnter, oben: einheitenUnter.length ? Math.max(...einheitenUnter.map((e) => e.hoehe)) : 0 };
  });
  const gurtInfo = gurte.map((g) => {
    if (g.art === 'netzgurt') {
      // Gurtpaar am Netzrand: links und rechts am unteren Rand des Netzes zum Zurrpunkt. An den Ecken laufen die
      // Gurte schräg zur Netzmitte (Zurrpunkt 0,8 m nach innen), dazwischen gerade nach unten.
      // Vorspannung drückt das Netz auf die Fläche (Niederzurren: je Seite μ · sin α · S_TF); die schrägen Eckgurte
      // halten außerdem längs als Direktzurrung (LC). Nach Norm werden die Verfahren getrennt gerechnet.
      const netz = netze.find((x) => x.n.id === g.netz);
      if (!netz || !netz.einheiten.length) return mangel(g, { id: g.id, art: 'netzgurt', getroffen: [], winkel: 0 }, 'Netzgurt ohne Netz.');
      const Bz = ankerZ(flaeche);
      const yRand = Math.max(0.05, netz.oben - 0.3);
      const mitte = (netz.r.x0 + netz.r.x1) / 2;
      const ecke = Math.abs(g.x - netz.r.x0) < 0.15 || Math.abs(g.x - netz.r.x1) < 0.15;
      // Zurrpunkt unten: von Hand gesetzt (g.ankerX) oder automatisch – Ecke schräg zur Mitte, sonst gerade darunter
      const ankerAuto = ecke ? g.x + Math.sign(mitte - g.x) * Math.min(0.8, Math.abs(mitte - g.x)) : g.x;
      const ankerX = Math.min(Math.max(g.ankerX ?? ankerAuto, -flaeche.laenge / 2), flaeche.laenge / 2);
      const schraeg = Math.abs(ankerX - g.x) > 0.1; // schräg gezurrt hält auch längs (Direktzurrung)
      const seiten = [[netz.r.z0, -Bz], [netz.r.z1, Bz]].map(([zR, zA]) => {
        const p0 = { x: g.x, y: yRand, z: zR }, a = { x: ankerX, y: 0, z: zA };
        const v = { x: a.x - p0.x, y: a.y - p0.y, z: a.z - p0.z }, n = Math.hypot(v.x, v.y, v.z) || 1;
        const d = { x: v.x / n, y: v.y / n, z: v.z / n };
        return { zR, zA, d, sin: -d.y };
      });
      const grad = (x) => (Math.asin(Math.min(1, x)) * 180) / Math.PI;
      const info = { id: g.id, art: 'netzgurt', getroffen: netz.einheiten.map((e) => e.id), x: g.x, ankerX, ecke, schraeg, yRand, seiten, winkel: grad((seiten[0].sin + seiten[1].sin) / 2) };
      if (g.x < netz.r.x0 - 1e-6 || g.x > netz.r.x1 + 1e-6) return mangel(g, info, 'Netzgurt liegt nicht am Netz.');
      info.punkt = punktLast(g, ankerX, -1, schraeg ? Math.min(g.lc, zp.lc * winkelFaktor(zp, grad(seiten[0].sin))) : rechenkraftDaN(g), grad(seiten[0].sin));
      const rechts = punktLast(g, ankerX, 1, schraeg ? Math.min(g.lc, zp.lc * winkelFaktor(zp, grad(seiten[1].sin))) : rechenkraftDaN(g), grad(seiten[1].sin));
      if (rechts.zul < info.punkt.zul) info.punkt = rechts;
      if (rechenkraftDaN(g) > info.punkt.zul + 1e-9) return mangel(g, info, `Vorspannkraft ${rechenkraftDaN(g)} daN ist mehr, als der Zurrpunkt hält (${Math.round(info.punkt.zul)} daN).`);
      const lcWirksam = Math.min(g.lc, info.punkt.zul);
      if (schraeg) info.lcWirksam = lcWirksam;
      const ft = rechenkraftDaN(g) * 10, summe = netz.einheiten.reduce((s2, e) => s2 + e.masseGesamt, 0);
      const darunter = (e) => (e.unten ? [e.unten, ...darunter(e.unten)] : []);
      for (const oben of netz.einheiten) {
        const anteil = oben.masseGesamt / summe;
        for (const e of [oben, ...darunter(oben)]) {
          const b = beitrag.get(e.id);
          b.reib += e.mu * (seiten[0].sin + seiten[1].sin) * ft * anteil;
          b.kipp += ft * e.basis.lz * ((seiten[0].sin + seiten[1].sin) / 2) * anteil;
          if (schraeg) {
            for (const sd of seiten) {
              const w = direktWirkung(sd.d, lcWirksam * 10 * anteil, e.mu);
              for (const r of Object.keys(w)) b.direkt[r] += w[r];
              for (const r of ['vorwaerts', 'rueckwaerts']) if (w[r] > 0) b.quellen[r].add('direkt');
              if (w.rechts > 0 || w.links > 0) b.quellen.seitlich.add('direkt');
            }
          }
          if (!b.gurte.includes(g.id)) b.gurte.push(g.id);
        }
      }
      return info;
    }
    if (g.art === 'netz') {
      const netz = netze.find((x) => x.n === g);
      const info = { id: g.id, art: 'netz', getroffen: netz.einheiten.map((e) => e.id), oben: netz.oben, ...netz.r };
      if (!netz.einheiten.length) return mangel(g, info, 'Netz liegt auf keiner Ladung.');
      return info;
    }
    if (istKopf(g)) {
      const e = einheiten.find((x) => x.mitglieder.some((m) => m.id === g.ziel));
      if (!e) return mangel(g, { id: g.id, art: 'kopf', getroffen: [], winkel: 0 }, 'Kopfschlinge ohne Ladung.');
      const { reihe, flaeche: stirn } = kopfReihe(e, einheiten, g.seite);
      const k = kopfLage(g, stirn, verteiler, flaeche);
      const info = { id: g.id, art: 'kopf', getroffen: reihe.map((x) => x.id), ...k, faktor: undefined };
      const Bz = ankerZ(flaeche);
      // Weg: Spanngurt – Treffpunkt – um die Stirnfläche – Treffpunkt – Spanngurt, dazu der Ring über die Oberseite
      const weg = [{ x: k.ankerX, y: 0, z: -Bz }, { x: k.xJ, y: k.y, z: k.z0 }, { x: k.x, y: k.y, z: k.z0 }, { x: k.x, y: k.y, z: k.z1 }, { x: k.xJ, y: k.y, z: k.z1 }, { x: k.ankerX, y: 0, z: Bz }];
      const ring = [{ x: k.xJ, y: k.y, z: k.z0 }, { x: k.xJ, y: k.ringOben, z: k.z0 }, { x: k.xJ, y: k.ringOben, z: k.z1 }, { x: k.xJ, y: k.y, z: k.z1 }];
      if (!k.richtigHerum) return mangel(g, info, 'Zurrpunkt liegt nicht hinter dem Angriffspunkt der Schlaufe: Zurrpunkte weiter entfernt wählen.');
      if (reihe.some((x) => x.oben.length)) return mangel(g, info, 'Auf der Ladung liegt weitere Ladung: die Schlaufe kann nicht über die Oberseite. Kopfschlinge an der oberen Lage anlegen oder den Stapel verbändern.');
      const hindernis = durch(weg, new Set([...reihe.flatMap((x) => x.mitglieder.map((m) => m.id)), ...k.lastverteilerAlle.map((v) => v.id)])) || durch(ring, new Set([...reihe.flatMap((x) => x.mitglieder.map((m) => m.id)), ...k.lastverteilerAlle.map((v) => v.id)]));
      if (hindernis) return mangel(g, info, `Kopfschlinge läuft durch ${hindernis.name}.`);
      // Die Schlinge braucht Platz vor bzw. hinter der Fläche, bei jeder Einheit der Reihe
      const raum = reihe.map((x) => freiraum(objekte, lage, x, flaeche, g.seite === 'vorne' ? 'vorne' : 'hinten')).sort((a, b) => a.abstand - b.abstand)[0];
      if (raum.abstand < LUFT_KOPF) return mangel(g, info, raum.stirnwand ? 'Kopfschlinge an der Stirnwand geht nicht (dort Formschluss).' : `Kein Platz für die Schlinge: ${raum.hindernis.name} steht direkt ${g.seite === 'vorne' ? 'davor' : 'dahinter'}.`);
      const zulKopf = zp.lc * winkelFaktor(zp, k.winkel), lcKopf = Math.min(g.lc, zulKopf);
      info.punkt = punktLast(g, k.ankerX, -1, lcKopf, k.winkel);
      punktLast(g, k.ankerX, 1, lcKopf, k.winkel);
      info.lcWirksam = lcKopf;
      // Haltekraft mit dem kleinsten μ der Reihe, verteilt nach Masse auf die Einheiten
      const kraft = lcKopf * 10 * k.faktor(Math.min(...reihe.map((x) => x.mu)));
      const summe = reihe.reduce((s2, x) => s2 + x.masseGesamt, 0);
      for (const x of reihe) {
        const b = beitrag.get(x.id), anteil = x.masseGesamt / summe;
        b.kopf[k.richtung] += kraft * anteil;
        b.direkt[k.richtung] += kraft * anteil;
        b.quellen[k.richtung].add('kopf');
        b.gurte.push(g.id);
      }
      return info;
    }
    if (g.art === 'bucht') {
      const e = einheiten.find((x) => x.mitglieder.some((m) => m.id === g.ziel));
      if (!e) return mangel(g, { id: g.id, art: 'bucht', getroffen: [], winkel: 0 }, 'Buchtlashing ohne Ladung.');
      const k = buchtLage(g, e, flaeche);
      const info = { id: g.id, art: 'bucht', getroffen: [e.id], ...k };
      const hindernis = durch([k.oben, k.a], mitgliedIds(e)) || durch([k.unten, k.a], mitgliedIds(e));
      if (hindernis) return mangel(g, info, `Schlinge läuft durch ${hindernis.name}.`);
      if (g.x <= e.f.x0 || g.x >= e.f.x1) return mangel(g, info, 'Schlinge liegt neben der Ladung.');
      const lcBucht = Math.min(g.lc, (zp.lc * winkelFaktor(zp, k.winkel)) / 2);
      info.punkt = punktLast(g, k.a.x, k.a.z, 2 * lcBucht, k.winkel);
      info.lcWirksam = lcBucht;
      const b = beitrag.get(e.id);
      for (const d of [k.dOben, k.dUnten]) {
        const w = direktWirkung(d, lcBucht * 10, e.mu);
        const mo = direktKippmomente(d === k.dOben ? k.oben : k.unten, d, lcBucht * 10, e.basis);
        for (const r of Object.keys(w)) { b.direkt[r] += w[r]; b.moment[r] += mo[r]; }
      }
      b.quellen.seitlich.add('bucht');
      b.gurte.push(g.id);
      return info;
    }
    if (g.art === 'direkt') {
      const e = einheiten.find((x) => x.mitglieder.some((m) => m.id === g.ziel));
      if (!e) return mangel(g, { id: g.id, art: 'direkt', getroffen: [], winkel: 0 }, 'Direktzurrung ohne Ladung.');
      const k = direktLage(g, e, flaeche);
      const info = { id: g.id, art: 'direkt', getroffen: [e.id], ...k };
      const hindernis = durch([k.p, k.a], mitgliedIds(e));
      if (hindernis) return mangel(g, info, `Gurt läuft durch ${hindernis.name}.`);
      if (Math.hypot(k.d.x, k.d.z) < 0.25) return mangel(g, info, 'Gurt fast senkrecht, hält so kaum. Ladung vom Rand abrücken oder Zurrpunkt weiter weg wählen.');
      const lcDirekt = Math.min(g.lc, zp.lc * winkelFaktor(zp, k.winkel));
      info.punkt = punktLast(g, k.a.x, k.a.z, lcDirekt, k.winkel);
      info.lcWirksam = lcDirekt;
      const b = beitrag.get(e.id);
      const w = direktWirkung(k.d, lcDirekt * 10, e.mu);
      const mo = direktKippmomente(k.p, k.d, lcDirekt * 10, e.basis);
      for (const r of Object.keys(w)) { b.direkt[r] += w[r]; b.moment[r] += mo[r]; }
      for (const r of ['vorwaerts', 'rueckwaerts']) if (w[r] > 0) b.quellen[r].add(g.variante);
      if (w.rechts > 0 || w.links > 0) b.quellen.seitlich.add(g.variante);
      b.gurte.push(g.id);
      return info;
    }
    // Über einem Netz liegt der Gurt auf dem Netz – auch zwischen zwei Reihen trägt das Netz
    const netzX = netze.find((x) => g.x > x.r.x0 && g.x < x.r.x1 && x.einheiten.length);
    const basis = netzX ? einheiten.map((e) => (netzX.einheiten.includes(e) ? { ...e, f: { ...e.f, x0: netzX.r.x0, x1: netzX.r.x1 } } : e)) : einheiten;
    const gl0 = gurtLage(g, basis, flaeche.bord ? 2 * ankerZ(flaeche) : B);
    const gl = { ...gl0, getroffen: gl0.getroffen.map((x) => einheiten.find((e) => e.id === x.id)) };
    const info = { id: g.id, winkel: gl.winkel, getroffen: gl.getroffen.map((e) => e.id), hoehe: gl.hoehe ?? 0, z0: gl.z0, z1: gl.z1, weg: gl.weg };
    if (!gl.getroffen.length) return mangel(g, info, 'Gurt liegt auf keiner Ladung.');
    const weg = gl.weg.map(([z, y]) => ({ x: g.x, y, z }));
    // Der Gurt drückt die berührte Einheit und alles darunter im Stapel auf die Fläche
    const darunter = (e) => (e.unten ? [e.unten, ...darunter(e.unten)] : []);
    const gedrueckt = [...new Set(gl.getroffen.flatMap((e) => [e, ...darunter(e)]))];
    const hindernis = durch(weg, new Set(gedrueckt.flatMap((e) => e.mitglieder.map((m) => m.id))));
    if (hindernis) return mangel(g, info, `Gurt läuft durch ${hindernis.name}.`);
    if (g.stf > g.lc / 2) hinweise.push({ art: 'gurt', id: g.id, text: `S_TF ${g.stf} daN ist mehr als 0,5 · LC; gerechnet wird mit ${g.lc / 2} daN.` });
    // Empfindliche oder scharfe Kanten (Karton, Papier, Kunststoff, Stahl): Kantenschutz empfehlen
    const kanten = gl.getroffen.flatMap((e) => e.mitglieder).filter((m) => m.typ === 'ladung' && ['papier', 'kunststoff', 'stahl'].includes(m.material) && m.form !== 'zylinder' && m.form !== 'rohr');
    if (!g.kantenschutz && kanten.length) hinweise.push({ art: 'gurt', id: g.id, text: `Kantenschutz verwenden: Gurt läuft über Kanten von ${[...new Set(kanten.map((m) => m.name.split(/[ ,]/)[0]))].join(', ')}.` });
    // Die Vorspannkraft wirkt an beiden Zurrpunkten; sie darf die zulässige Zugkraft des Zurrpunkts nicht übersteigen
    const sinL = (a, b) => { const dz = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]); return dz <= 1e-6 ? 1 : dy / Math.hypot(dz, dy); };
    const grad = (x) => (Math.asin(Math.min(1, x)) * 180) / Math.PI;
    info.punkt = punktLast(g, g.x, -1, rechenkraftDaN(g), grad(sinL(gl.weg[0], gl.weg[1])));
    const rechts = punktLast(g, g.x, 1, rechenkraftDaN(g), grad(sinL(gl.weg.at(-1), gl.weg.at(-2))));
    if (rechts.zul < info.punkt.zul) info.punkt = rechts;
    if (rechenkraftDaN(g) > info.punkt.zul + 1e-9) return mangel(g, info, `Vorspannkraft ${rechenkraftDaN(g)} daN ist mehr, als der Zurrpunkt hält (${Math.round(info.punkt.zul)} daN).`);
    const ft = rechenkraftDaN(g) * 10; // N
    const k = g.zweiRatschen ? K_FAKTOR.zweiSpannelemente : K_FAKTOR.einSpannelement;
    // Liegt der Gurt über einem Netz, verteilt das Netz die Kraft auf alle Einheiten darunter (nach Masse)
    const netz = netze.find((x) => g.x > x.r.x0 && g.x < x.r.x1 && gl.getroffen.some((e) => x.einheiten.includes(e)));
    if (netz) {
      info.netz = netz.n.id;
      info.getroffen = netz.einheiten.map((e) => e.id);
      const summe = netz.einheiten.reduce((s2, e) => s2 + e.masseGesamt, 0);
      for (const oben of netz.einheiten) {
        const anteil = oben.masseGesamt / summe;
        for (const e of [oben, ...darunter(oben)]) {
          const b = beitrag.get(e.id);
          b.reib += k * e.mu * gl.sinAlpha * ft * anteil;
          b.kipp += ft * (e.basis.lz) * gl.sinAlpha * anteil;
          if (!b.gurte.includes(g.id)) b.gurte.push(g.id);
        }
      }
      return info;
    }
    for (const oben of gl.getroffen) {
      const anteil = 1 / gl.getroffen.length;
      for (const e of [oben, ...darunter(oben)]) {
        const b = beitrag.get(e.id);
        b.reib += k * e.mu * gl.sinAlpha * ft * anteil;
        b.kipp += ft * (e.basis.lz) * gl.sinAlpha * anteil;
        if (!b.gurte.includes(g.id)) b.gurte.push(g.id);
      }
    }
    return info;
  });

  // Zurrpunkte: mehrere Gurte am selben Punkt teilen sich die Zugkraft; höchstens 3 Belegungen je Meter und Seite
  const ab = (x) => (Math.round((L / 2 - x) * 100) / 100).toLocaleString('de-DE');
  const seiteName = { l: 'links', r: 'rechts' };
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
  const zurrpunktInfo = [...punkte.values()];
  for (const p of zurrpunktInfo) {
    if (p.auslastung > 1 + 1e-9) hinweise.push({ art: 'zurrpunkt', ids: [...p.gurte], text: `${zp.art === 'schiene' ? 'Schienenposition' : 'Zurrpunkt'} ${seiteName[p.seite]} bei ${ab(p.x)} m ab Stirnwand überlastet (${Math.round(p.auslastung * 100)} %): mehrere Gurte an einem Punkt.` });
  }
  for (const seite of ['l', 'r']) {
    const xs = anker.filter((a) => a.seite === seite).map((a) => ({ x: stelle(a.x), gurt: a.gurt })).sort((p, q) => q.x - p.x);
    for (let i = 0; i < xs.length; i++) {
      const im = xs.filter((a) => a.x <= xs[i].x + 1e-6 && a.x >= xs[i].x - 1 - 1e-6);
      if (im.length > ZURRPUNKTE_JE_METER) {
        hinweise.push({ art: 'zurrpunkt', ids: [...new Set(im.map((a) => a.gurt))], text: `${im.length} Gurte auf einem Meter Rahmen (${seiteName[seite]}, ${ab(xs[i].x)}–${ab(xs[i].x - 1)} m ab Stirnwand); nach EN 12640 sind nur ${ZURRPUNKTE_JE_METER} Positionen je Meter abgedeckt.` });
        break;
      }
    }
  }

  // betroffene Gurte als mangelhaft markieren (blinken im Bild)
  for (const h of hinweise) if (h.art === 'zurrpunkt') for (const id of h.ids) { const i = gurtInfo.find((x) => x.id === id); if (i && !i.mangel) i.mangel = h.text; }

  // Formschluss: nach vorne an der Stirnwand, in beide Richtungen an einem Sperrbalken, oder an etwas,
  // das selbst formschlüssig steht (andere Einheit, hochkant stehende EPAL oder Staupolster als Füllmittel).
  // Jedes Glied merkt sich, an welchem Anschlag (Stirnwand oder Sperrbalken) es am Ende hängt.
  const staupolster = objekte.filter(istLueckenfueller);
  const sperrbalken = objekte.filter(istBalken);
  const hoch = (o) => ({ y0: lage.get(o.id)?.y ?? 0, y1: (lage.get(o.id)?.y ?? 0) + o.h });
  const glieder = [
    ...einheiten.map((e) => ({ id: e.id, f: { ...e.f, y0: e.y0, y1: e.hoehe } })),
    ...[...verteiler, ...staupolster].map((v) => ({ id: v.id, f: { ...fussabdruck(v), ...hoch(v) } })),
  ];
  const luecke = (d) => d >= -0.01 && d <= ABSTAND_FORMSCHLUSS;
  // Anlage: mindestens die halbe Breite des schmaleren Teils und auf gleicher Höhe (eine Ecke reicht nicht)
  const quer = (a, b) => {
    const anlage = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
    const hoehe = a.y0 == null || b.y0 == null ? 1 : Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    return anlage >= MIN_ANLAGE * Math.min(a.z1 - a.z0, b.z1 - b.z0) - 1e-9 && hoehe > 0.05;
  };
  const kette = (nachVorne) => {
    const anschlag = new Map();
    let weiter = true;
    while (weiter) {
      weiter = false;
      for (const e of glieder) {
        if (anschlag.has(e.id)) continue;
        let a = null;
        if (nachVorne && luecke(L / 2 - e.f.x1)) a = 'stirnwand';
        const balken = sperrbalken.find((b) => { const fb = fussabdruck(b); return quer(e.f, fb) && luecke(nachVorne ? fb.x0 - e.f.x1 : e.f.x0 - fb.x1); });
        if (!a && balken) a = balken.id;
        const n = !a && glieder.find((n) => anschlag.has(n.id) && quer(e.f, n.f) && luecke(nachVorne ? n.f.x0 - e.f.x1 : e.f.x0 - n.f.x1));
        if (n) a = anschlag.get(n.id);
        if (a) { anschlag.set(e.id, a); weiter = true; }
      }
    }
    return anschlag;
  };
  const vorne = kette(true), hinten = kette(false);
  // Bordwände: seitlicher Formschluss, wenn Ladung (unterhalb der Bordwandoberkante) an der Bordwand oder an
  // Ladung anliegt, die selbst an der Bordwand steht. Anlage längs über mindestens die halbe Länge.
  const bord = flaeche.bord ?? 0;
  const seitAn = (a, b) => {
    const anlage = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const hoch = a.y0 == null || b.y0 == null ? 1 : Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    return anlage >= MIN_ANLAGE * Math.min(a.x1 - a.x0, b.x1 - b.x0) - 1e-9 && hoch > 0.05;
  };
  const seitKette = (links) => {
    const an = new Set();
    if (!bord) return an;
    let weiter = true;
    while (weiter) {
      weiter = false;
      for (const e of glieder) {
        if (an.has(e.id)) continue;
        const anWand = (e.f.y0 ?? 0) < bord - 0.05 && luecke(links ? e.f.z0 + B / 2 : B / 2 - e.f.z1);
        const anNachbar = glieder.some((n) => an.has(n.id) && seitAn(e.f, n.f) && luecke(links ? e.f.z0 - n.f.z1 : n.f.z0 - e.f.z1));
        if (anWand || anNachbar) { an.add(e.id); weiter = true; }
      }
    }
    return an;
  };
  const bordLinks = seitKette(true), bordRechts = seitKette(false);
  const bordLast = { links: 0, rechts: 0 };
  const balkenLast = new Map();

  let stirnwandLast = 0;
  const ergebnisse = einheiten.map((e) => {
    const b = beitrag.get(e.id);
    const richtungen = {};
    for (const r of RICHTUNGEN) {
      const { c, cz } = BEIWERTE_STRASSE[r];
      // Rollen: keine Reibung, Niederzurren hält nicht
      const rollt = e.rollt.includes(r);
      const mu = rollt ? 0 : e.mu, reib = rollt ? 0 : b.reib;
      // Masse: die Einheit und alles, was im Stapel auf ihr liegt (geht durch ihre Fuge)
      const M = e.masseGesamt;
      const brauch = Math.max(0, (c - mu * cz) * M * G * SICHERHEIT_NIEDERZURREN[r]);
      const anschlagVon = (id) => (r === 'vorwaerts' ? vorne.get(id) : r === 'rueckwaerts' ? hinten.get(id) : null);
      const anschlag = anschlagVon(e.id);
      // zur Seite: Formschluss nur, wenn beide Seiten an einer Bordwand (bzw. über Ladung daran) anliegen
      const bl = r === 'seitlich' && bordLinks.has(e.id), br = r === 'seitlich' && bordRechts.has(e.id);
      const formschluss = !!anschlag || (bl && br);
      if (bl || br) {
        const unten = e.unten && (bl ? bordLinks : bordRechts).has(e.unten.id);
        const lastBord = unten ? 0 : Math.max(0, (c - mu * cz) * M * G);
        if (bl) bordLast.links += lastBord;
        if (br) bordLast.rechts += lastBord;
      }
      // Last auf Stirnwand/Sperrbalken; liegt die Einheit auf einer, die am selben Anschlag steht, ist sie dort schon gezählt
      const schonGezaehlt = e.unten && anschlagVon(e.unten.id) === anschlag;
      const last = schonGezaehlt ? 0 : Math.max(0, (c - mu * cz) * M * G);
      if (anschlag === 'stirnwand') stirnwandLast += last;
      else if (anschlag) balkenLast.set(anschlag, (balkenLast.get(anschlag) ?? 0) + last);
      // Direktzurren (Kopfschlinge, Diagonal-, Schrägzurren): μ mit f_μ abgemindert, gerechnet mit LC.
      // Nach EN 12195-1 wird jedes Verfahren für sich gerechnet: Direktzurrungen untereinander addiert,
      // aber nie mit Niederzurren. Es zählt das Verfahren, das allein reicht (bzw. das günstigere).
      // Seitlich zählt die schwächere der beiden Seiten.
      // Liegt die Ladung nur an einer Bordwand an, muss die Zurrung nur noch zur anderen Seite halten
      const direkt = r !== 'seitlich' ? b.direkt[r] : bl && !br ? b.direkt.rechts : br && !bl ? b.direkt.links : Math.min(b.direkt.rechts, b.direkt.links);
      const brauchDirekt = Math.max(0, (c - mu * F_MU_DIREKT * cz) * M * G);
      const verfahren = { nieder: { brauch, hat: reib }, direkt: { brauch: brauchDirekt, hat: direkt } };
      const d = { brauch, hat: reib, formschluss, rollt, methode: 'nieder', verfahren, ok: formschluss || brauch <= reib + 1e-6, auslastung: brauch === 0 ? 0 : reib > 0 ? brauch / reib : Infinity };
      if (direkt > 0 && !formschluss && brauch > 0) {
        const k = brauchDirekt / direkt;
        const quellen = b.quellen[r];
        const methode = quellen.size === 1 && quellen.has('kopf') ? 'kopf' : quellen.size === 1 && quellen.has('bucht') ? 'bucht' : 'direkt';
        if (k < d.auslastung) Object.assign(d, { methode, brauch: brauchDirekt, hat: direkt, auslastung: k, ok: d.ok || k <= 1 });
      }
      richtungen[r] = d;
    }
    // Kippen quer: Gurte halten über die Breite; längs halten Quergurte nicht
    const w = e.basis.lz, l = e.basis.lx;
    // Kippen um die Unterkante der Einheit, mit allem, was darauf liegt
    const hS = e.schwerpunktGesamt - e.y0, mK = e.masseGesamt;
    const kippBrauch = mK * G * (BEIWERTE_STRASSE.seitlichKippen.c * hS - w / 2);
    // nach vorne hält der Formschluss auch gegen Kippen
    // Direktzurrungen halten über ihre Momente um die Kippkante; seitlich zählt die schwächere Seite
    const kippHat = Math.max(b.kipp, Math.min(b.moment.rechts, b.moment.links));
    const kippLaengs = (c) => mK * G * (c * hS - l / 2);
    const vorKipp = kippLaengs(BEIWERTE_STRASSE.vorwaerts.c), rueckKipp = kippLaengs(BEIWERTE_STRASSE.rueckwaerts.c);
    const kippen = {
      seitlich: { ok: kippBrauch <= kippHat + 1e-6, brauch: Math.max(0, kippBrauch), hat: kippHat },
      laengs: {
        ok: (vorne.has(e.id) || b.kopf.vorwaerts > 0 || vorKipp <= b.moment.vorwaerts + 1e-6)
          && (hinten.has(e.id) || b.kopf.rueckwaerts > 0 || rueckKipp <= b.moment.rueckwaerts + 1e-6),
      },
    };
    // liegende Rohre kippen nicht, sie rollen (oben bei den Richtungen gerechnet)
    if (e.rund) { kippen.seitlich.ok = true; kippen.seitlich.brauch = 0; kippen.laengs.ok = true; }
    const ok = RICHTUNGEN.every((r) => richtungen[r].ok) && kippen.seitlich.ok && kippen.laengs.ok;
    return { id: e.id, einheit: e, richtungen, kippen, gurte: b.gurte, ok };
  });

  // Netz: hält die bedeckten Einheiten in alle Richtungen zusammen; gerechnet je Verfahren (nicht gemischt)
  for (const netz of netze) {
    const block = ergebnisse.filter((e) => netz.einheiten.some((x) => x.id === e.id));
    if (block.length < 2) continue;
    for (const r of RICHTUNGEN) {
      const offen = block.filter((e) => !e.richtungen[r].formschluss);
      if (!offen.some((e) => !e.richtungen[r].ok)) continue;
      let best = null;
      for (const m of ['nieder', 'direkt']) {
        const brauch = offen.reduce((s2, x) => s2 + x.richtungen[r].verfahren[m].brauch, 0);
        const hat = offen.reduce((s2, x) => s2 + (x.richtungen[r].verfahren[m].hat || 0), 0);
        const auslastung = brauch === 0 ? 0 : hat > 0 ? brauch / hat : Infinity;
        if (!best || auslastung < best.auslastung) best = { methode: m, brauch, hat, auslastung };
      }
      for (const e of offen) if (!e.richtungen[r].ok) Object.assign(e.richtungen[r], { block: { ids: block.map((x) => x.id), netz: true, ...best }, ok: best.auslastung <= 1 + 1e-9 });
    }
  }

  // Blockverband: Steht eine Einheit in Rutschrichtung direkt an anderen (auch über hochkant EPAL oder Staupolster),
  // schiebt sie diese an. Hält sie allein nicht, zählt die Sicherung aller Einheiten, die sie anschiebt,
  // die dann aber auch ihre eigene Last tragen müssen.
  const ergebnisVon = new Map(ergebnisse.map((e) => [e.id, e]));
  const vor = (a, b, r) => quer(a.f, b.f) && luecke(r === 'vorwaerts' ? b.f.x0 - a.f.x1 : a.f.x0 - b.f.x1);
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
      // erreicht der Block einen Anschlag (Formschluss), hält er
      if (block.some((x) => x.richtungen[r].formschluss)) { Object.assign(d, { block: { ids: block.map((x) => x.id), auslastung: 0, hat: 1, brauch: 0 }, ok: true }); continue; }
      // nach Norm kein Mischen: der ganze Block wird entweder mit Niederzurren oder mit Direktzurren gerechnet.
      // Einheiten, die auf einer anderen Block-Einheit liegen, stecken schon in deren Masse.
      const imBlock = new Set(block.map((x) => x.id));
      const liegtAuf = (x) => { for (let u = x.einheit.unten; u; u = u.unten) if (imBlock.has(u.id)) return true; return false; };
      const zaehlt = block.filter((x) => !liegtAuf(x));
      let best = null;
      for (const m of ['nieder', 'direkt']) {
        const brauch = zaehlt.reduce((s2, x) => s2 + x.richtungen[r].verfahren[m].brauch, 0);
        const hat = zaehlt.reduce((s2, x) => s2 + (x.richtungen[r].verfahren[m].hat || 0), 0);
        const auslastung = brauch === 0 ? 0 : hat > 0 ? brauch / hat : Infinity;
        if (!best || auslastung < best.auslastung) best = { methode: m, brauch, hat, auslastung };
      }
      Object.assign(d, { block: { ids: block.map((x) => x.id), ...best }, ok: best.auslastung <= 1 + 1e-9 });
    }
  }
  for (const e of ergebnisse) e.ok = RICHTUNGEN.every((r) => e.richtungen[r].ok) && e.kippen.seitlich.ok && e.kippen.laengs.ok;

  // Hochkant-Paletten sind nur gehalten als Füllmittel (Formschluss) oder als Lastverteiler einer Kopfschlinge
  for (const v of verteiler) {
    const gehalten = vorne.has(v.id) || hinten.has(v.id) || gurtInfo.some((i) => !i.mangel && i.lastverteilerAlle?.some((x) => x.id === v.id));
    if (!gehalten) hinweise.push({ art: 'lose', id: v.id, text: 'Hochkant stehende Palette ist nicht gesichert: als Füllmittel vor die Ladung oder als Lastverteiler in eine Kopfschlinge stellen.' });
  }

  // Staupolster müssen zwischen zwei Teilen (oder Teil und Stirnwand/Sperrbalken) eingeklemmt sein
  for (const p of staupolster) {
    const f = fussabdruck(p);
    const andere = [...glieder.filter((g) => g.id !== p.id).map((g) => g.f), ...sperrbalken.map(fussabdruck)];
    const davor = luecke(L / 2 - f.x1) || andere.some((n) => quer(f, n) && luecke(n.x0 - f.x1));
    const dahinter = andere.some((n) => quer(f, n) && luecke(f.x0 - n.x1));
    if (!(davor && dahinter)) hinweise.push({ art: 'lose', id: p.id, text: `${p.name} ist nicht eingeklemmt: in eine Lücke zwischen Ladung, Stirnwand oder Sperrbalken stellen.` });
  }
  // Sperrbalken halten nur bis zu ihrer zulässigen Kraft (LC)
  for (const b of sperrbalken) {
    const last = balkenLast.get(b.id) ?? 0;
    if (last > (b.lc ?? 800) * 10 + 1e-6) hinweise.push({ art: 'sperrbalken', id: b.id, text: `${b.name} überlastet: ${Math.round(last / 10)} daN, zulässig ${b.lc ?? 800} daN. Weiteren Balken setzen oder zusätzlich zurren.` });
  }
  const stirnwandMax = stirnwandKraft(flaeche.nutzlast);
  // Bordwände (Seitenwände) nach EN 12642 Code L: je Seite 30 % der Nutzlast
  const bordMax = 0.3 * (flaeche.nutzlast > 0 ? flaeche.nutzlast : 0) * G;
  for (const [seite, last] of Object.entries(bordLast)) {
    if (bord && bordMax > 0 && last > bordMax + 1e-6) hinweise.push({ art: 'bordwand', text: `Bordwand ${seite} überlastet: ${Math.round(last / 10)} daN, zulässig ${Math.round(bordMax / 10)} daN (EN 12642 Code L: 30 % der Nutzlast).` });
  }
  if (stirnwandLast > stirnwandMax + 1e-6) hinweise.push({ art: 'stirnwand', text: `Last auf die Stirnwand ${Math.round(stirnwandLast / 10)} daN, zulässig sind ${Math.round(stirnwandMax / 10)} daN (EN 12642 Code L: 40 % der Nutzlast, höchstens 5000 daN).` });
  for (let i = 0; i < einheiten.length; i++) {
    for (let j = i + 1; j < einheiten.length; j++) {
      const a = einheiten[i], b = einheiten[j];
      if (Math.min(a.hoehe, b.hoehe) - Math.max(a.y0, b.y0) > 0.02 && ueberlappt(a.basis, b.basis)) hinweise.push({ art: 'kollision', ids: [einheiten[i].id, einheiten[j].id], text: 'Zwei Ladeeinheiten überschneiden sich.' });
    }
  }

  return { ergebnisse, gurte: gurtInfo, zurrpunkte: zurrpunktInfo, lage, stirnwandLast, stirnwandMax, balkenLast, bordLast, bordMax, hinweise, ok: ergebnisse.every((e) => e.ok) && !hinweise.some((h) => h.art !== 'gurt') };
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

/** Zurrpunkte am Außenrahmen: alle 0,5 m, der erste 0,25 m hinter der Stirnwand */
export function zurrpunkte(laenge) {
  const punkte = [];
  for (let x = laenge / 2 - 0.25; x > -laenge / 2; x -= 0.5) punkte.push(Math.round(x * 1000) / 1000);
  return punkte;
}
/** Nächster Zurrpunkt zu x */
export const naechsterZurrpunkt = (laenge, x) => zurrpunkte(laenge).reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
