// Grundwerte des Rechenmodells: Richtungen, Reibbeiwerte, Grenzen, Fußabdruck, Zurrpunkte.
//
// Koordinaten auf der Ladefläche (Meter): x längs, +x = vorne (Stirnwand bei x = L/2),
// z quer (−B/2 … +B/2), y Höhe über dem Boden der Ladefläche.
import { G } from '../berechnung.js';

export const RICHTUNGEN = ['vorwaerts', 'rueckwaerts', 'seitlich'];
export const STIRNWAND_KRAFT_N = 50000; // 5000 daN, Stirnwand nach EN 12642 Code L (Obergrenze)
/** Belastbarkeit der Stirnwand nach EN 12642 Code L: 40 % der Nutzlast, höchstens 5000 daN (in N) */
export const stirnwandKraft = (nutzlastKg) => Math.min(STIRNWAND_KRAFT_N, nutzlastKg > 0 ? 0.4 * nutzlastKg * G : STIRNWAND_KRAFT_N);
export const ABSTAND_FORMSCHLUSS = 0.03; // Füllmittel und runde Ladung: bis 3 cm Lücke gilt noch als formschlüssig
export const LUECKE_MAX = 0.15; // größte Lücke, die noch als Formschluss gilt (verbreitete Praxisangabe, keine Norm)
/**
 * Größte Lücke in Schubrichtung, in der sich ein Teil mit der Grundfläche l (in Schubrichtung) × b (quer) nicht
 * um die Hochachse herausdrehen kann: Beim Drehen wächst seine Länge bis zur Diagonale √(l² + b²). Ist die Lücke
 * kleiner als Diagonale − l, verkantet es; sonst dreht es sich heraus und der Formschluss geht verloren.
 * Begrenzt auf LUECKE_MAX, mindestens 1 cm.
 */
export const drehLuecke = (l, b) => Math.min(LUECKE_MAX, Math.max(0.01, Math.hypot(l, b) - l));
export const MIN_ANLAGE = 0.5; // Formschluss/Block: Anlage über mindestens die halbe Breite des schmaleren Teils

// Reibbeiwerte μ (Richtwerte) je Material der Ladung und Untergrund
// Reibbeiwerte nach EN 12195-1:2010, Anhang B, Tabelle B.1 (Boden = Schicht-/Sperrholz, „holz“ = auf EPAL/Kantholz).
// Ohne Tabellenwert: Annahme (siehe README).
export const REIBWERTE = {
  holz: { boden: 0.45, holz: 0.45 }, // Schnittholz – Schicht-/Sperrholz 0,45
  stahl: { boden: 0.45, holz: 0.45 }, // Stahlkiste – Schicht-/Sperrholz 0,45; auf Holz gleich angesetzt (Annahme)
  kunststoff: { boden: 0.2, holz: 0.2 }, // Kunststoffpalette – Schicht-/Sperrholz 0,2
  papier: { boden: 0.3, holz: 0.3 }, // nicht in der Tabelle (Annahme)
  stein: { boden: 0.4, holz: 0.55 }, // glatter Beton – Schnittholzlatten 0,55; auf dem Boden 0,4 (Annahme)
};
export const STAUPOLSTER_LC = 1000; // zulässige Belastung je Staupolster in daN, Beispielwert (Herstellerangabe maßgebend)
export const MU_RHM = 0.6;
export const MU_LADUNG_AUF_LADUNG = 0.3;

/** Maße in x- und z-Richtung je nach Drehung */
export function fussabdruck(o) {
  const quer = o.drehung === 90;
  const lx = quer ? o.b : o.l;
  const lz = quer ? o.l : o.b;
  return { x0: o.x - lx / 2, x1: o.x + lx / 2, z0: o.z - lz / 2, z1: o.z + lz / 2, lx, lz };
}

export const enthaelt = (f, x, z) => x > f.x0 + 1e-9 && x < f.x1 - 1e-9 && z > f.z0 + 1e-9 && z < f.z1 - 1e-9;
export const ueberlappt = (a, b, eps = 1e-6) => a.x0 < b.x1 - eps && b.x0 < a.x1 - eps && a.z0 < b.z1 - eps && b.z0 < a.z1 - eps;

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

/** Zurrpunkte am Außenrahmen: alle 0,5 m, der erste 0,25 m hinter der Stirnwand */
export function zurrpunkte(laenge) {
  const punkte = [];
  for (let x = laenge / 2 - 0.25; x > -laenge / 2; x -= 0.5) punkte.push(Math.round(x * 1000) / 1000);
  return punkte;
}
/** Nächster Zurrpunkt zu x */
export const naechsterZurrpunkt = (laenge, x) => zurrpunkte(laenge).reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

export const LUFT_KOPF = 0.03; // so viel Platz braucht die Schlinge vor bzw. hinter der Ladung
export const PLATZ_VERTEILER = 0.144 + LUFT_KOPF; // hochkant gestellte EPAL plus Schlinge

/** Vorspannkraft, mit der gerechnet wird: höchstens 0,5 · LC */
export const rechenkraftDaN = (gurt) => Math.min(gurt.stf, gurt.lc / 2);
