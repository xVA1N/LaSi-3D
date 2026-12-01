// Zustand der Beladung, Auswahl, Verlauf (Rückgängig/Wiederholen) und Zugriffe auf Fahrzeug und Teile
import { bewegGruppe } from '../aktionen.js';
import { FAHRZEUGE, beispiel, ladeflaeche } from '../daten.js';
import { st } from './geteilt.js';

// ---------- Zustand ----------
export const SPEICHER = 'lasi3d-beladung';
st.zustand = lade() ?? { fahrzeugId: 'sattel', ...beispiel('sattel') };
// Neuer Zustand mit Beispiel; bei einem Zug bekommt jede Ladefläche ihr eigenes Beispiel
export function neuerZustand(fahrzeugId) {
  const f = FAHRZEUGE.find((x) => x.id === fahrzeugId) ?? FAHRZEUGE[0];
  if (!f.teile) return { fahrzeugId, ...beispiel(fahrzeugId) };
  const [erster, ...rest] = f.teile;
  return { fahrzeugId, teil: erster.teil, ...beispiel(`${f.id}:${erster.teil}`), teile: Object.fromEntries(rest.map((t) => [t.teil, beispiel(`${f.id}:${t.teil}`)])) };
}

st.auswahl = null; // { art: 'objekt' | 'gurt', id }
st.ergebnis = null;
st.uebermass = null;
st.achs = null;
st.reihen = [];
st.ansicht = 'oben';
try { st.ansicht = localStorage.getItem('lasi3d-ansicht') === '3d' ? '3d' : 'oben'; } catch { /* ohne Speicher: Draufsicht */ }
export let zaehler = 0;
// Anzeige-Schalter (im Browser gespeichert)
export const anzeige = { reihen: true, achsen: true, kette: false };
try { Object.assign(anzeige, JSON.parse(localStorage.getItem('lasi3d-anzeige') || '{}')); } catch { /* egal */ }
st.zeigeSchwerpunkt = true;
try { st.zeigeSchwerpunkt = localStorage.getItem('lasi3d-schwerpunkt') !== 'aus'; } catch { /* egal */ }
st.platzMuster = null; // null | 'laengs' | 'quer': EPAL-Stellplätze eingeblendet
try { st.platzMuster = ['laengs', 'quer'].includes(localStorage.getItem('lasi3d-plaetze')) ? localStorage.getItem('lasi3d-plaetze') : null; } catch { /* egal */ }
export const neueId = (p) => `${p}${Date.now().toString(36)}${++zaehler}`;
// Gewähltes Fahrzeug; bei Zügen (Motorwagen + Anhänger) die gerade bearbeitete Ladefläche
export const fahrzeugBasis = () => FAHRZEUGE.find((f) => f.id === st.zustand.fahrzeugId) ?? FAHRZEUGE[0];
export const fahrzeug = () => ladeflaeche(fahrzeugBasis(), st.zustand.teil);
// Zurrpunkte am Rahmen: nach EN 12640 (LC je nach Fahrzeug) oder Anschlagpunkt/Schäkel mit Belastungswinkel
export const zurrpunkt = () => st.zustand.zurrpunkt ?? { art: 'en12640', lc: fahrzeug().zurrpunktLC ?? 2000 };
export const flaeche = () => ({ ...fahrzeug(), zurrpunkt: zurrpunkt(), nutzlast: st.zustand.nutzlast > 0 ? st.zustand.nutzlast : fahrzeug().nutzlast });
export const objekt = (id) => st.zustand.objekte.find((o) => o.id === id);
export const gurt = (id) => st.zustand.gurte.find((g) => g.id === id);
export const gewaehltesObjekt = () => (st.auswahl?.art === 'objekt' ? objekt(st.auswahl.id) : null);
export const gewaehlterGurt = () => (st.auswahl?.art === 'gurt' ? gurt(st.auswahl.id) : null);
// Ganze Ladereihe ausgewählt: die Einheiten (über ihre unterste Unterlage) und alles darauf
export function reihenGruppe() {
  if (st.auswahl?.art !== 'reihe') return [];
  const ids = new Set();
  for (const id of st.auswahl.ids) { const o = objekt(id); if (o) for (const a of bewegGruppe(st.zustand.objekte, st.ergebnis.lage, o).gruppe) ids.add(a.id); }
  return st.zustand.objekte.filter((o) => ids.has(o.id));
}

export function lade() {
  try {
    const z = JSON.parse(localStorage.getItem(SPEICHER));
    if (!(z && Array.isArray(z.objekte) && Array.isArray(z.gurte))) return null;
    for (const o of z.objekte) {
      if (o.typ === 'rhm') o.name = 'RHM'; // früher „Antirutschmatte (RHM)“
      if (o.art === 'europalette') o.name = 'EPAL'; // früher „Europalette“
    }
    return z;
  } catch { return null; }
}
// Verlauf für Rückgängig/Wiederholen: jeder gespeicherte Stand, höchstens 100 Schritte
export const verlauf = { zurueck: [], vor: [], letzter: null };
export function speichere() {
  const jetzt = JSON.stringify(st.zustand);
  if (verlauf.letzter !== null && jetzt !== verlauf.letzter) {
    verlauf.zurueck.push(verlauf.letzter);
    if (verlauf.zurueck.length > 100) verlauf.zurueck.shift();
    verlauf.vor = [];
  }
  verlauf.letzter = jetzt;
  try { localStorage.setItem(SPEICHER, jetzt); } catch { /* privater Modus: nicht speichern */ }
  zeigeVerlauf();
}
export function zeigeVerlauf() {
  const z = document.getElementById('rueckgaengig'), v = document.getElementById('wiederholen');
  if (z) z.disabled = !verlauf.zurueck.length;
  if (v) v.disabled = !verlauf.vor.length;
}
