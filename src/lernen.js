// Lernkarten und Nachschlagetabellen (Startseite). Inhalte als Lernhilfe; maßgebend sind die Normen.
import { REIBWERTE, MU_RHM, MU_LADUNG_AUF_LADUNG } from './modell.js';
import { MATERIALIEN } from './daten.js';

export const LERNKARTEN = [
  ['Was bedeutet LC?', 'Lashing Capacity – zulässige Zugkraft eines Zurrmittels im geraden Zug, in daN. Steht auf dem Etikett.'],
  ['Was bedeutet S_TF?', 'Standard Tension Force – Vorspannkraft, die die Ratsche mit 50 daN Handkraft erreicht, in daN. Wichtig fürs Niederzurren.'],
  ['Mit welcher Vorspannkraft wird beim Niederzurren höchstens gerechnet?', 'Mit 0,5 · LC – auch wenn S_TF auf dem Etikett höher ist.'],
  ['Beschleunigungsbeiwerte im Straßenverkehr (EN 12195-1)?', 'Nach vorne c = 0,8, nach hinten 0,5, zur Seite 0,5 (beim Kippen zur Seite 0,6).'],
  ['Sicherheitsbeiwert f_s beim Niederzurren?', '1,25 nach vorne, 1,1 nach hinten und zur Seite.'],
  ['Was ist f_μ und wann gilt er?', 'Beim Direktzurren wird der Reibbeiwert mit f_μ = 0,75 abgemindert.'],
  ['k-Faktor beim Niederzurren?', 'k = 1,5 mit einer Ratsche (Reibung an den Kanten), k = 2 mit zwei Ratschen bzw. Spannung auf beiden Seiten gemessen.'],
  ['Dürfen Niederzurren und Direktzurren addiert werden?', 'Nein. EN 12195-1 enthält keine Regel für die Kombination – jedes Verfahren muss für sich reichen.'],
  ['Was ist Formschluss?', 'Die Ladung liegt an (Stirnwand, Bordwand, andere Ladung, Füllmittel) und kann nicht rutschen. Eine Lücke ist nur so groß erlaubt, dass sich die Ladung darin nicht herausdrehen kann (hier höchstens 15 cm). Größere Lücken mit Staupolster oder Kantholz füllen.'],
  ['Was hält die Stirnwand nach EN 12642 Code L?', '40 % der Nutzlast, höchstens 5000 daN. Bei Code XL 50 % ohne Obergrenze.'],
  ['Was halten Seitenwände/Bordwände nach EN 12642 Code L?', '30 % der Nutzlast (Code XL: 40 %).'],
  ['Zurrpunkte nach EN 12640 bei Fahrzeugen über 12 t?', 'Je Zurrpunkt mindestens 2000 daN (7,5–12 t: 1000 daN, 3,5–7,5 t: 800 daN).'],
  ['Wie viele Positionen je Meter muss eine Zurrschiene aufnehmen?', 'Drei Positionen je Meter in derselben Richtung (EN 12640, Mehrpunktsysteme).'],
  ['Welcher Reibbeiwert gilt mit rutschhemmendem Material (RHM)?', 'Typisch μ = 0,6 – maßgebend ist das Zertifikat des Herstellers.'],
  ['Warum Kantenschutz?', 'Er schützt Gurt und Ladung vor scharfen Kanten und verteilt die Kraft; ohne ihn kann der Gurt reißen und die Vorspannung geht verloren.'],
  ['Wann ist ein Zurrgurt abzulegen?', 'Z. B. bei Einschnitten oder Garnbrüchen, beschädigten Nähten, verformten Beschlägen, Hitze- oder Chemikalienschäden und fehlendem/unleserlichem Etikett.'],
  ['Anschlagmittel als Zurrmittel – welche LC?', 'Rundschlinge, Hebeband oder Anschlagkette: LC = 2 × WLL.'],
  ['Wie weit darf Ladung hinten überstehen (§ 22 StVO)?', '1,5 m; bei Fahrten bis 100 km bis 3 m. Ab 1 m Überstand kenntlich machen (hellrote Fahne bzw. Schild, nachts Leuchte).'],
  ['Wie breit und hoch darf ein Lkw mit Ladung sein?', 'Breite 2,55 m, Höhe 4,00 m.'],
  ['Wie schwer muss die Lenkachse mindestens sein (Richtwert)?', 'Mindestens 20 % der tatsächlichen Gesamtmasse – sonst lenkt das Fahrzeug schlecht.'],
  ['Was ist die Stützlast beim Zentralachsanhänger?', 'Der Teil der Anhängermasse, der auf der Kupplung ruht. Zu hoch überlastet die Kupplung, negativ hebt die Deichsel ab.'],
  ['Was bringt Verbändern?', 'Ladung und Palette sind fest verbunden; es zählt nur noch die Fuge zwischen Palette und Fläche.'],
  ['Gestapelte Ladung – wie wird gerechnet?', 'Jede Lage für sich, außer der Stapel ist verbändert. Die untere Lage trägt die Masse darüber mit.'],
  ['Wann kippt Ladung?', 'Wenn c · Schwerpunkthöhe größer ist als der Abstand des Schwerpunkts zur Kippkante.'],
];

/** Tabellen zum Nachschlagen (Zeilen als [Spalte, …]) */
export function tabellen() {
  const z = (v) => v.toLocaleString('de-DE', { minimumFractionDigits: 2 });
  return [
    { titel: 'Reibbeiwerte im Simulator (Richtwerte)', kopf: ['Fuge', 'μ'], zeilen: [
      ...Object.entries(REIBWERTE).flatMap(([k, w]) => (w.holz === w.boden ? [[`${MATERIALIEN[k]} auf Ladefläche bzw. Holz`, z(w.boden)]] : [[`${MATERIALIEN[k]} auf Ladefläche`, z(w.boden)], [`${MATERIALIEN[k]} auf Holz (EPAL, Kantholz)`, z(w.holz)]])),
      ['mit RHM (rutschhemmendem Material)', z(MU_RHM)],
      ['Ladung auf Ladung', z(MU_LADUNG_AUF_LADUNG)],
    ], fuss: 'Holz, Stahl und Kunststoff nach EN 12195-1 Tabelle B.1; Papier/Karton, Stein auf dem Boden und Ladung auf Ladung sind Annahmen. Verbindlich sind Norm, Messungen oder Zertifikate (RHM).' },
    { titel: 'Reibbeiwerte nach EN 12195-1, Tabelle B.1', kopf: ['Materialpaarung', 'μ'], zeilen: [
      ['Schnittholz – Schicht-/Sperrholz', '0,45'], ['Schnittholz – geriffeltes Aluminium', '0,4'], ['Schnittholz – Schrumpffolie', '0,3'], ['Schnittholz – Stahlblech', '0,3'],
      ['Hobelholz – Schicht-/Sperrholz', '0,3'], ['Hobelholz – geriffeltes Aluminium', '0,25'], ['Hobelholz – Stahlblech', '0,2'],
      ['Kunststoffpalette – Schicht-/Sperrholz', '0,2'], ['Kunststoffpalette – geriffeltes Aluminium', '0,15'], ['Kunststoffpalette – Stahlblech', '0,15'],
      ['Stahlkiste – Schicht-/Sperrholz', '0,45'], ['Stahlkiste – geriffeltes Aluminium', '0,3'], ['Stahlkiste – Stahlblech', '0,2'],
      ['rauer Beton – Schnittholzlatten', '0,7'], ['glatter Beton – Schnittholzlatten', '0,55'],
      ['rutschhemmende Matte aus Gummi', '0,6'], ['rutschhemmende Matte aus anderem Werkstoff', 'wie bescheinigt'],
    ], fuss: 'Für saubere Flächen ohne Eis, Öl und Fett. Nicht besenrein oder mit Reif, Eis oder Schnee: höchstens 0,2 (EU-Leitlinien).' },
    { titel: 'Beiwerte Straßenverkehr (EN 12195-1)', kopf: ['Richtung', 'c', 'f_s Niederzurren'], zeilen: [['nach vorne', '0,8', '1,25'], ['nach hinten', '0,5', '1,1'], ['zur Seite', '0,5 (Kippen 0,6)', '1,1']] },
    { titel: 'Zurrpunkte (EN 12640)', kopf: ['zulässige Gesamtmasse', 'LC je Zurrpunkt'], zeilen: [['3,5 – 7,5 t', '800 daN'], ['über 7,5 – 12 t', '1000 daN'], ['über 12 t', '2000 daN'], ['Stirnwand-Zurrpunkte', '1000 daN']] },
    { titel: 'Aufbau (EN 12642)', kopf: ['Wand', 'Code L', 'Code XL'], zeilen: [['Stirnwand', '40 % der Nutzlast, max. 5000 daN', '50 % der Nutzlast'], ['Rückwand', '25 % der Nutzlast, max. 3100 daN', '30 % der Nutzlast'], ['Seitenwand', '30 % der Nutzlast', '40 % der Nutzlast']], fuss: 'Werte für geschlossene Aufbauten; bei Planenaufbauten können die Seitenwerte abweichen. Code XL gilt nur mit Zertifikat des Aufbaus.' },
    { titel: 'Grenzen (StVO/StVZO)', kopf: ['', 'Grenze'], zeilen: [['Breite', '2,55 m'], ['Höhe', '4,00 m'], ['Überstand hinten', '1,5 m (bis 100 km: 3 m)'], ['Kennzeichnung ab', '1 m Überstand hinten'], ['Länge Sattelzug / Gliederzug', '16,50 m / 18,75 m'], ['Länge mit Ladung', 'höchstens 20,75 m']] },
  ];
}
