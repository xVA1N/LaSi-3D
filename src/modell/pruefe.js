// Prüfung der ganzen Beladung nach EN 12195-1, in Schritten:
// 1. Wirkung jedes Gurts (gurtwirkung)  2. Zurrpunkte (zurrpunktlast)  3. Formschluss (formschluss)
// 4. Bewertung je Einheit (richtungen)  5. Netz und Blockverband (blockverband)  6. Hinweise zu Hilfsmitteln und Aufbau
import { G } from '../berechnung.js';
import { fussabdruck, ueberlappt, stirnwandKraft, STAUPOLSTER_LC } from './grundlagen.js';
import { neuerLauf, gurtWirkung } from './gurtwirkung.js';
import { zurrpunktLast } from './zurrpunktlast.js';
import { formschluss, anlageQuer, luecke } from './formschluss.js';
import { bewerteEinheit, neueLasten } from './richtungen.js';
import { netzBlock, blockverband } from './blockverband.js';

/**
 * Prüft die ganze Beladung.
 * @param {{objekte:object[], gurte:object[], flaeche:{laenge:number, breite:number}}} beladung
 */
export function pruefe({ objekte, gurte, flaeche }) {
  const lauf = neuerLauf({ objekte, gurte, flaeche });
  const { einheiten, lage, hinweise } = lauf;
  const gurtInfo = gurte.map((g) => gurtWirkung(lauf, g));
  const zurrpunktInfo = zurrpunktLast(lauf, gurtInfo);
  const fs = formschluss(lauf);
  const lasten = neueLasten();
  const ergebnisse = einheiten.map((e) => bewerteEinheit(e, lauf.beitrag.get(e.id), fs, lasten));
  netzBlock(ergebnisse, lauf.netze);
  blockverband(ergebnisse, fs.glieder);
  const grenzen = aufbauHinweise(lauf, fs, lasten, gurtInfo);
  return {
    ergebnisse, gurte: gurtInfo, zurrpunkte: zurrpunktInfo, lage,
    stirnwandLast: lasten.stirnwand, stirnwandMax: grenzen.stirnwandMax, balkenLast: lasten.balken, polsterLast: lasten.polster, bordLast: lasten.bord, bordMax: grenzen.bordMax,
    hinweise, ok: ergebnisse.every((e) => e.ok) && !hinweise.some((h) => h.art !== 'gurt'),
  };
}

/** Hinweise zu Hilfsmitteln (lose EPAL, Staupolster, Balken), Stirnwand, Bordwänden und Überschneidungen */
function aufbauHinweise(lauf, fs, lasten, gurtInfo) {
  const { einheiten, verteiler, flaeche, hinweise } = lauf;
  const L = flaeche.laenge;
  // Hochkant-Paletten sind nur gehalten als Füllmittel (Formschluss) oder als Lastverteiler eines Kopflashings
  for (const v of verteiler) {
    const gehalten = fs.vorne.has(v.id) || fs.hinten.has(v.id) || gurtInfo.some((i) => !i.mangel && i.lastverteilerAlle?.some((x) => x.id === v.id));
    if (!gehalten) hinweise.push({ art: 'lose', id: v.id, text: 'Hochkant stehende Palette ist nicht gesichert: als Füllmittel vor die Ladung oder als Lastverteiler in ein Kopflashing stellen.' });
  }
  // Staupolster müssen zwischen zwei Teilen (oder Teil und Stirnwand/Sperrbalken) eingeklemmt sein
  for (const p of fs.staupolster) {
    const f = fussabdruck(p);
    const andere = [...fs.glieder.filter((g) => g.id !== p.id).map((g) => g.f), ...fs.sperrbalken.map(fussabdruck)];
    const davor = luecke(L / 2 - f.x1) || andere.some((n) => anlageQuer(f, n) && luecke(n.x0 - f.x1));
    const dahinter = andere.some((n) => anlageQuer(f, n) && luecke(f.x0 - n.x1));
    if (!(davor && dahinter)) hinweise.push({ art: 'lose', id: p.id, text: `${p.name} ist nicht eingeklemmt: in eine Lücke zwischen Ladung, Stirnwand oder Sperrbalken stellen.` });
  }
  // Staupolster halten nur bis zur zulässigen Belastung des Herstellers
  for (const p of fs.staupolster) {
    if (p.art !== 'staupolster') continue;
    const last = lasten.polster.get(p.id) ?? 0, zul = p.lc ?? STAUPOLSTER_LC;
    if (last > zul * 10 + 1e-6) hinweise.push({ art: 'staupolster', id: p.id, text: `${p.name} überlastet: ${Math.round(last / 10)} daN, zulässig ${zul} daN (Herstellerangabe). Stärkeres Staupolster, Sperrbalken oder zusätzlich zurren.` });
  }
  // Sperrbalken halten nur bis zu ihrer zulässigen Kraft (LC)
  for (const b of fs.sperrbalken) {
    const last = lasten.balken.get(b.id) ?? 0;
    if (last > (b.lc ?? 800) * 10 + 1e-6) hinweise.push({ art: 'sperrbalken', id: b.id, text: `${b.name} überlastet: ${Math.round(last / 10)} daN, zulässig ${b.lc ?? 800} daN. Weiteren Balken setzen oder zusätzlich zurren.` });
  }
  const stirnwandMax = stirnwandKraft(flaeche.nutzlast);
  // Bordwände (Seitenwände) nach EN 12642 Code L: je Seite 30 % der Nutzlast
  const bordMax = 0.3 * (flaeche.nutzlast > 0 ? flaeche.nutzlast : 0) * G;
  for (const [seite, last] of Object.entries(lasten.bord)) {
    if (flaeche.bord && bordMax > 0 && last > bordMax + 1e-6) hinweise.push({ art: 'bordwand', text: `Bordwand ${seite} überlastet: ${Math.round(last / 10)} daN, zulässig ${Math.round(bordMax / 10)} daN (EN 12642 Code L: 30 % der Nutzlast).` });
  }
  if (lasten.stirnwand > stirnwandMax + 1e-6) hinweise.push({ art: 'stirnwand', text: `Last auf die Stirnwand ${Math.round(lasten.stirnwand / 10)} daN, zulässig sind ${Math.round(stirnwandMax / 10)} daN (EN 12642 Code L: 40 % der Nutzlast, höchstens 5000 daN).` });
  for (let i = 0; i < einheiten.length; i++) {
    for (let j = i + 1; j < einheiten.length; j++) {
      const a = einheiten[i], b = einheiten[j];
      if (Math.min(a.hoehe, b.hoehe) - Math.max(a.y0, b.y0) > 0.02 && ueberlappt(a.basis, b.basis)) hinweise.push({ art: 'kollision', ids: [a.id, b.id], text: 'Zwei Ladeeinheiten überschneiden sich.' });
    }
  }
  return { stirnwandMax, bordMax };
}
