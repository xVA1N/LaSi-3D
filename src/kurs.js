// Unterricht ohne Server: Der Kurs-Code enthält die gewählten Quizfragen und 3D-Aufgaben,
// der Ergebnis-Code die Punkte eines Teilnehmers (an Kurs und Name gebunden, gegen Abschreiben).
import { TESTFRAGEN } from './testfragen.js';
import { UEBUNGEN } from './uebungen.js';

// Schwierigkeit der Quizfragen (Index in TESTFRAGEN). Neue Fragen hier einordnen.
const LEICHT = [0, 1, 2, 15, 17, 20, 23, 27, 28, 29, 30, 31, 33, 40, 41];
const SCHWER = [3, 8, 9, 10, 11, 13, 24, 25, 26, 35, 37, 38];
export const stufeFrage = (i) => (LEICHT.includes(i) ? 'leicht' : SCHWER.includes(i) ? 'schwer' : 'mittel');
export const STUFEN = ['leicht', 'mittel', 'schwer'];

// Aufbau je Version: Anzahl Fragen und Übungen. Kommen Fragen hinzu, neue Version anhängen –
// alte Codes bleiben gültig, weil sich die Reihenfolge der Listen nie ändert.
const VERSIONEN = { A: [42, 9] };
const AKTUELL = 'A';
const ZEICHEN = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // ohne 0/O und 1/I
const PRUEF = 4; // Prüfbits im Kurs-Code
// Mischen, damit Codes nicht aus lauter gleichen Zeichen bestehen (wird beim Lesen wieder entfernt)
const MASKE = 0x5a3c96e1f0b4d27a1c3n;
const maske = (bits) => MASKE & ((1n << BigInt(bits)) - 1n);

function pruefsumme(text, bits) {
  let h = 2166136261;
  for (const c of text) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return BigInt(h) % (1n << BigInt(bits));
}
const zuText = (n, stellen) => { let s = ''; for (let i = 0; i < stellen; i++) { s = ZEICHEN[Number(n & 31n)] + s; n >>= 5n; } return s; };
function zuZahl(text) {
  let n = 0n;
  for (const c of text) { const w = ZEICHEN.indexOf(c); if (w < 0) return null; n = (n << 5n) | BigInt(w); }
  return n;
}
/** Eingabe säubern: Großbuchstaben, ohne Leer- und Bindestriche */
export const saeubere = (code) => String(code).toUpperCase().replace(/[\s-]/g, '');
/** In Vierergruppen zur Anzeige */
export const gruppiere = (code) => code.match(/.{1,4}/g).join('-');

/** Kurs-Code aus den gewählten Fragen (Indizes) und Übungen (ids) */
export function kursCode(fragen, uebungen) {
  const [nf, nu] = VERSIONEN[AKTUELL];
  let n = 0n;
  for (let i = 0; i < nf; i++) n = (n << 1n) | (fragen.includes(i) ? 1n : 0n);
  for (let i = 0; i < nu; i++) n = (n << 1n) | (uebungen.includes(UEBUNGEN[i].id) ? 1n : 0n);
  n = (n << BigInt(PRUEF)) | pruefsumme(AKTUELL + n.toString(36), PRUEF);
  return AKTUELL + zuText(n ^ maske(nf + nu + PRUEF), Math.ceil((nf + nu + PRUEF) / 5));
}

/** Kurs aus dem Code lesen; null bei Tippfehler */
export function liesKurs(eingabe) {
  const code = saeubere(eingabe), aufbau = VERSIONEN[code[0]];
  if (!aufbau) return null;
  const [nf, nu] = aufbau, stellen = Math.ceil((nf + nu + PRUEF) / 5);
  if (code.length !== stellen + 1) return null;
  let n = zuZahl(code.slice(1));
  if (n == null || n >> BigInt(nf + nu + PRUEF)) return null;
  n ^= maske(nf + nu + PRUEF);
  const pruef = n & BigInt((1 << PRUEF) - 1);
  n >>= BigInt(PRUEF);
  if (pruefsumme(code[0] + n.toString(36), PRUEF) !== pruef) return null;
  const uebungen = [], fragen = [];
  for (let i = nu - 1; i >= 0; i--) { if (n & 1n) uebungen.unshift(UEBUNGEN[i].id); n >>= 1n; }
  for (let i = nf - 1; i >= 0; i--) { if (n & 1n) fragen.unshift(i); n >>= 1n; }
  if (!fragen.length && !uebungen.length) return null;
  return { code, fragen, uebungen };
}

// ---------- Ergebnis-Code ----------
const ERG_PRUEF = 15; // Prüfbits: Raten eines gültigen Codes ist praktisch ausgeschlossen
const ergBits = (m) => 6 + 2 * m + ERG_PRUEF;
const namensSchluessel = (name) => String(name).trim().toLowerCase().replace(/\s+/g, ' ');
/** Ergebnis: quiz = Anzahl richtig oder null (nicht gemacht), sterne = { übungsId: 0–3 } */
export function ergebnisCode(kurs, name, { quiz, sterne }) {
  let n = BigInt(quiz == null ? 0 : quiz + 1);
  for (const id of kurs.uebungen) n = (n << 2n) | BigInt(sterne[id] ?? 0);
  n = (n << BigInt(ERG_PRUEF)) | pruefsumme(`${kurs.code}|${namensSchluessel(name)}|${n.toString(36)}`, ERG_PRUEF);
  return zuText(n ^ maske(ergBits(kurs.uebungen.length)), Math.ceil(ergBits(kurs.uebungen.length) / 5));
}
/** Ergebnis-Code prüfen und lesen; null, wenn er nicht zu Kurs und Name passt */
export function liesErgebnis(kurs, name, eingabe) {
  const code = saeubere(eingabe), m = kurs.uebungen.length;
  if (code.length !== Math.ceil(ergBits(m) / 5)) return null;
  let n = zuZahl(code);
  if (n == null || n >> BigInt(ergBits(m))) return null;
  n ^= maske(ergBits(m));
  const pruef = n & ((1n << BigInt(ERG_PRUEF)) - 1n);
  n >>= BigInt(ERG_PRUEF);
  if (pruefsumme(`${kurs.code}|${namensSchluessel(name)}|${n.toString(36)}`, ERG_PRUEF) !== pruef) return null;
  const sterne = {};
  for (let i = m - 1; i >= 0; i--) { sterne[kurs.uebungen[i]] = Number(n & 3n); n >>= 2n; }
  const q = Number(n);
  if (q > kurs.fragen.length + 1) return null;
  return { quiz: q === 0 ? null : q - 1, sterne };
}

// ---------- Speicher im Browser ----------
const SCHUELER = 'lasi3d-kurs', LEHRER = 'lasi3d-lehrer';
const lies = (k, leer) => { try { return JSON.parse(localStorage.getItem(k)) ?? leer; } catch { return leer; } };
const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ohne Speicher */ } };
/** Fortschritt des Teilnehmers: { code, name, quiz, sterne } oder null */
export const fortschritt = () => lies(SCHUELER, null);
export const speichereFortschritt = (f) => (f ? schreib(SCHUELER, f) : schreib(SCHUELER, null));
/** Übung im Kurs gelöst: beste Sterne merken */
export function merkeSterne(id, anzahl) {
  const f = fortschritt(), kurs = f && liesKurs(f.code);
  if (!kurs?.uebungen.includes(id)) return false;
  f.sterne[id] = Math.max(f.sterne[id] ?? 0, anzahl);
  speichereFortschritt(f);
  return true;
}
/** Kurse der Lehrkraft: [{ code, titel, datum, teilnehmer: [{ name, quiz, sterne }] }] */
export const lehrerKurse = () => lies(LEHRER, []);
export const speichereLehrerKurse = (k) => schreib(LEHRER, k.slice(0, 30));
