// Übungsaufgaben: Ausgangslage, Ziel und Musterlösung. Geprüft wird mit derselben Rechnung wie im Simulator.
import { LADEGUT, HILFSMITTEL } from './daten.js';

const vorlage = (art) => LADEGUT.find((v) => v.art === art) ?? HILFSMITTEL.find((v) => v.art === art);
function baukasten() {
  let n = 0;
  const objekte = [], gurte = [];
  const neu = (art, x, z, mehr = {}) => { const o = { ...vorlage(art), typ: vorlage(art).typ ?? 'ladung', id: `u${++n}`, x, z, drehung: 0, mu: 0, ...mehr }; delete o.info; objekte.push(o); return o; };
  const gurt = (x, mehr = {}) => { const g = { id: `ug${++n}`, x, stf: 500, lc: 2500, zweiRatschen: false, ...mehr }; gurte.push(g); return g; };
  return { objekte, gurte, neu, gurt };
}

export const UEBUNGEN = [
  {
    id: 'erste', titel: '1 · Erste Sicherung', fahrzeugId: 'sattel', stufe: 'leicht',
    text: 'Zwei EPAL mit Holzkisten stehen an der Stirnwand. Sichere sie nach hinten und zur Seite.',
    tipp: 'Niederzurren über beide Kisten. Mit RHM unter den Paletten reichen weniger Gurte.',
    sterne: { gurte: [2, 3, 4] },
    start() { const b = baukasten(); for (const z of [-0.62, 0.62]) { b.neu('europalette', 6.4, z, { drehung: 90 }); b.neu('holzkiste', 6.4, z, { drehung: 90 }); } return b; },
    loesung() { const b = this.start(); for (const z of [-0.62, 0.62]) b.neu('rhm', 6.4, z, { drehung: 90 }); b.gurt(6.4); return b; },
  },
  {
    id: 'luecke', titel: '2 · Lücke zur Stirnwand', fahrzeugId: 'motorwagen', stufe: 'leicht',
    text: 'Zwei IBC stehen 60 cm hinter der Stirnwand. Ohne Formschluss reichen die Gurte nach vorne nicht.',
    tipp: '„An Wand“ schieben oder die Lücke mit einem Staupolster füllen, dann RHM darunter.',
    sterne: { gurte: [1, 2, 3] },
    start() { const b = baukasten(); for (const z of [-0.55, 0.55]) b.neu('ibc', 2.45, z); b.gurt(2.45); return b; },
    loesung() { const b = baukasten(); for (const z of [-0.55, 0.55]) { b.neu('rhm', 3.05, z, { l: 1.2, b: 1.0 }); b.neu('ibc', 3.05, z); } b.gurt(3.05, { kantenschutz: true }); return b; },
  },
  {
    id: 'fehler', titel: '3 · Finde die Fehler', fahrzeugId: 'sattel', stufe: 'mittel',
    text: 'Hier stimmt einiges nicht: ein Gurt zu schwach gespannt, eine Palette steht lose, die Ladung steht hinten zu weit über. Bring alles in Ordnung.',
    tipp: 'Gurt antippen → Bearbeiten (Vorspannkraft). Die hochkant stehende EPAL löschen. Die Rolle nach vorne holen.',
    sterne: { gurte: [3, 4, 6] },
    start() {
      const b = baukasten();
      for (const z of [-0.62, 0.62]) { b.neu('europalette', 6.4, z, { drehung: 90 }); b.neu('mauersteine', 6.4, z, { drehung: 90 }); }
      b.gurt(6.4, { stf: 50 });
      b.neu('europalette', 3.0, 0, { hochkant: true, l: 0.144, b: 1.2, h: 0.8 });
      b.neu('rhm', -7.2, 0); b.neu('papierrolle', -7.2, 0);
      b.gurt(-7.5); b.gurt(-6.9);
      return b;
    },
    loesung() {
      const b = baukasten();
      for (const z of [-0.62, 0.62]) { b.neu('europalette', 6.4, z, { drehung: 90 }); b.neu('mauersteine', 6.4, z, { drehung: 90 }); }
      b.gurt(6.4);
      b.neu('rhm', 2.0, 0); b.neu('papierrolle', 2.0, 0);
      b.gurt(1.7); b.gurt(2.3);
      return b;
    },
  },
  {
    id: 'rohr', titel: '4 · Rollende Ladung', fahrzeugId: 'sattel', stufe: 'mittel',
    text: 'Ein Stahlrohr liegt quer zur Fahrtrichtung frei auf der Fläche. Es rollt zur Seite weg.',
    tipp: 'Holzkeile darunter (Hilfsmittel) oder Buchtlashing. Danach nach vorne und hinten sichern.',
    sterne: { gurte: [2, 4, 6] },
    start() { const b = baukasten(); b.neu('rohr', 0, 0); return b; },
    loesung() { const b = baukasten(); b.neu('rohr', 3.8, 0, { keile: true, h: 0.6 }); b.gurt(2.0); b.gurt(3.0); b.gurt(4.6); b.gurt(5.6); return b; },
  },
  {
    id: 'achslast', titel: '5 · Achslast', fahrzeugId: 'klein', stufe: 'mittel',
    text: 'Die Ladung steht ganz hinten auf dem kleinen Lkw. Die Hinterachse ist überladen.',
    tipp: 'Schwerpunkt nach vorne: Ladereihen an die Stirnwand schieben (LR… ▸ Reihe → An Wand), Achslast-Kästchen beobachten.',
    sterne: { gurte: [2, 3, 4] },
    start() { const b = baukasten(); for (const x of [-2.5, -1.3]) for (const z of [-0.6, 0.6]) { b.neu('europalette', x, z); b.neu('mauersteine', x, z, { masse: 800 }); } b.gurt(-2.5); b.gurt(-1.3); return b; },
    loesung() { const b = baukasten(); for (const x of [2.5, 1.3]) for (const z of [-0.6, 0.6]) { b.neu('rhm', x, z); b.neu('europalette', x, z); b.neu('mauersteine', x, z, { masse: 800 }); } b.gurt(2.5); b.gurt(1.3); return b; },
  },
  {
    id: 'faesser', titel: '6 · Fässer im Netz', fahrzeugId: 'sattel', stufe: 'schwer',
    text: 'Zwölf Fässer stehen an der Stirnwand. Sichere sie mit einem LaSi-Netz und möglichst wenigen Gurtpaaren.',
    tipp: 'Fass antippen → Hilfsmittel → LaSi-Netz, dann am Netz „Gurt +“. Die Eckgurte halten auch längs.',
    sterne: { gurte: [5, 6, 8] },
    start() { const b = baukasten(); for (const x of [6.5, 5.9, 5.3, 4.7]) for (const z of [-0.6, 0, 0.6]) b.neu('fass', x, z); return b; },
    loesung() {
      const b = this.start();
      b.gurte.push({ id: 'n', art: 'netz', x: 5.6, z: 0, l: 2.46, b: 1.86 });
      for (const x of [6.78, 4.42, 5.6]) b.gurte.push({ id: `p${x}`, art: 'netzgurt', netz: 'n', x, stf: 500, lc: 2500, zweiRatschen: false });
      return b;
    },
  },
  {
    id: 'stuetzlast', titel: '7 · Stützlast am Zentralachsanhänger', fahrzeugId: 'zentralachs', teil: 'anh', stufe: 'schwer',
    text: 'Auf dem Zentralachsanhänger steht alles hinten. Die Deichsel hebt ab – das ist gefährlich.',
    tipp: 'Ladung über die Achse holen, Schwerpunkt knapp vor die Achse. Stützlast im Achslast-Kästchen (⚓) beobachten.',
    sterne: { gurte: [2, 3, 4] },
    start() { const b = baukasten(); for (const z of [-0.55, 0.55]) b.neu('ibc', -3.25, z); b.gurt(-3.25); return b; },
    loesung() { const b = baukasten(); for (const z of [-0.55, 0.55]) { b.neu('rhm', 0.4, z, { l: 1.2, b: 1.0 }); b.neu('ibc', 0.4, z); } b.gurt(0.1, { kantenschutz: true }); b.gurt(0.7, { kantenschutz: true }); return b; },
  },
  {
    id: 'staupolster', titel: '8 · Lücke zwischen zwei Reihen', fahrzeugId: 'sattel', stufe: 'mittel',
    text: 'Die vordere Reihe steht an der Stirnwand, die zweite Reihe 25 cm dahinter. Die zweite Reihe rutscht nach vorne.',
    tipp: 'Lücke mit einem Staupolster füllen (Länge 25 cm, über die ganze Breite). Dann gibt die vordere Reihe den Formschluss an die Stirnwand weiter.',
    sterne: { gurte: [2, 3, 4] },
    start() {
      const b = baukasten();
      for (const x of [6.4, 5.35]) { for (const z of [-0.62, 0.62]) { b.neu('europalette', x, z, { drehung: 90 }); b.neu('holzkiste', x, z, { drehung: 90 }); } b.gurt(x); }
      return b;
    },
    loesung() { const b = this.start(); b.neu('staupolster', 5.875, 0, { l: 0.25, b: 2.4, h: 1.0 }); return b; },
  },
  {
    id: 'sperrbalken', titel: '9 · Big Bags ohne viele Gurte', fahrzeugId: 'sattel', stufe: 'schwer',
    text: 'Zwei Big Bags (je 1000 kg, Kunststoff, μ 0,2) stehen mitten auf der Ladefläche. Ein Gurt reicht bei weitem nicht.',
    tipp: 'RHM unter die Big Bags: dann hält die Reibung nach hinten und zur Seite. Nach vorne einen Sperrbalken direkt davor setzen (LC 800 daN).',
    sterne: { gurte: [0, 1, 2] },
    start() { const b = baukasten(); for (const z of [-0.6, 0.6]) b.neu('bigbag', -2, z); b.gurt(-2); return b; },
    loesung() { const b = baukasten(); for (const z of [-0.6, 0.6]) { b.neu('rhm', -2, z, { l: 1.0, b: 1.0 }); b.neu('bigbag', -2, z); } b.neu('sperrbalken', -1.46, 0); return b; },
  },
];

/** Gurte und Netzgurte zählen (für die Sterne) */
export const zaehleGurte = (gurte) => gurte.filter((g) => g.art !== 'netz').length;
/** Sterne: 3 bei höchstens sterne.gurte[0] Gurten, 2 bei [1], 1 bei [2] bzw. mehr */
export function sterne(u, gurte) {
  const n = zaehleGurte(gurte), [a, b2] = u.sterne.gurte;
  return n <= a ? 3 : n <= b2 ? 2 : 1;
}
