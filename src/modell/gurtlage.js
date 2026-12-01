// Lage der Gurte: Niederzurren (konvexe Hülle), Kopfschlinge, Direkt- und Buchtlashing, Wirkung je Richtung.
import { fussabdruck, ankerZ, F_MU_DIREKT } from './grundlagen.js';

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
