// Bewertung einer Ladeeinheit je Richtung und gegen Kippen (ein Schritt von pruefe).
// Nach EN 12195-1 wird jedes Verfahren für sich gerechnet: Direktzurrungen untereinander addiert, aber nie mit
// Niederzurren. Es zählt das Verfahren, das allein reicht (bzw. das günstigere).
import { G, BEIWERTE_STRASSE, SICHERHEIT_NIEDERZURREN } from '../berechnung.js';
import { RICHTUNGEN, F_MU_DIREKT } from './grundlagen.js';

/** Leere Summen für die Lasten auf Stirnwand, Balken und Bordwände (in N) */
export const neueLasten = () => ({ stirnwand: 0, balken: new Map(), polster: new Map(), bord: { links: 0, rechts: 0 } });

/**
 * @param e Ladeeinheit
 * @param b Beitrag der Gurte zu dieser Einheit (aus gurtwirkung)
 * @param fs Formschluss (aus formschluss)
 * @param lasten Summen, die hier ergänzt werden (neueLasten)
 */
export function bewerteEinheit(e, b, fs, lasten) {
  const { vorne, hinten, bordLinks, bordRechts } = fs;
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
      if (bl) lasten.bord.links += lastBord;
      if (br) lasten.bord.rechts += lastBord;
    }
    // Last auf Stirnwand/Sperrbalken; liegt die Einheit auf einer, die am selben Anschlag steht, ist sie dort schon gezählt
    const schonGezaehlt = e.unten && anschlagVon(e.unten.id) === anschlag;
    const last = schonGezaehlt ? 0 : Math.max(0, (c - mu * cz) * M * G);
    if (anschlag === 'stirnwand') lasten.stirnwand += last;
    else if (anschlag) lasten.balken.set(anschlag, (lasten.balken.get(anschlag) ?? 0) + last);
    // Staupolster auf dem Weg zum Anschlag tragen dieselbe Kraft
    const weg = r === 'vorwaerts' ? vorne.ueber : r === 'rueckwaerts' ? hinten.ueber : null;
    if (anschlag && last > 0 && weg) for (let id = weg.get(e.id); id; id = weg.get(id)) if (fs.staupolster.some((p) => p.id === id)) lasten.polster.set(id, (lasten.polster.get(id) ?? 0) + last);
    // Direktzurren (Kopflashing, Diagonal-, Schrägzurren): μ mit f_μ abgemindert, gerechnet mit LC.
    // Seitlich zählt die schwächere der beiden Seiten; liegt die Ladung nur an einer Bordwand an,
    // muss die Zurrung nur noch zur anderen Seite halten.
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
  const kippen = kippenVon(e, b, fs);
  const ok = RICHTUNGEN.every((r) => richtungen[r].ok) && kippen.seitlich.ok && kippen.laengs.ok;
  return { id: e.id, einheit: e, richtungen, kippen, gurte: b.gurte, ok };
}

/**
 * Kippen um die Unterkante der Einheit, mit allem, was darauf liegt: standsicher, wenn c · h_S ≤ b.
 * Quer halten Gurte über ihre Momente (Direktzurrungen: schwächere Seite); längs halten Formschluss und Kopflashing.
 */
export function kippenVon(e, b, { vorne, hinten }) {
  const w = e.basis.lz, l = e.basis.lx;
  const hS = e.schwerpunktGesamt - e.y0, mK = e.masseGesamt;
  const kippBrauch = mK * G * (BEIWERTE_STRASSE.seitlichKippen.c * hS - w / 2);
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
  // liegende Rohre kippen nicht, sie rollen (bei den Richtungen gerechnet)
  if (e.rund) { kippen.seitlich.ok = true; kippen.seitlich.brauch = 0; kippen.laengs.ok = true; }
  return kippen;
}
