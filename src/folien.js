// Folien-Bausteine für die Präsentation der Lehrkraft. Werte nach EN 12195-1, EN 12640, EN 12642, StVO.
// bild: Name einer Zeichnung aus start.js (kraft, nieder, diagonal) mit Werten.
export const BAUSTEINE = [
  { id: 'warum', titel: 'Warum Ladungssicherung?', punkte: [
    'Beim Bremsen, Ausweichen und in Kurven will die Ladung weiter geradeaus.',
    'Ungesicherte Ladung gefährdet Fahrer, andere Verkehrsteilnehmer und das Fahrzeug.',
    'Verantwortlich sind Fahrer, Halter und Verlader (§ 22 und § 23 StVO, § 412 HGB).'] },
  { id: 'kraefte', titel: 'Kräfte an der Ladung', bild: ['kraft', 800, 300, 500], punkte: [
    'Nach vorne: 0,8 × Gewichtskraft.',
    'Zur Seite: 0,5 (gegen Kippen 0,6), nach hinten: 0,5.',
    'Beispiel 1 t bei μ = 0,3: 800 daN nach vorne, Reibung 300 daN, 500 daN müssen gesichert werden.'] },
  { id: 'reibung', titel: 'Reibung und RHM', punkte: [
    'Reibung hilft, reicht aber fast nie allein.',
    'Richtwerte μ: Schnittholz auf Sperrholz 0,45, Kunststoffpalette 0,2, RHM aus Gummi 0,6.',
    'RHM erhöht den Reibbeiwert, dann reichen weniger Zurrmittel.',
    'Ladefläche besenrein, ohne Eis, Öl und Fett.'] },
  { id: 'nieder', titel: 'Niederzurren', bild: ['nieder', 70], punkte: [
    'Der Gurt drückt die Ladung auf die Fläche, so wächst die Reibung.',
    'Gerechnet wird mit der Vorspannkraft S_TF, höchstens 0,5 × LC.',
    'k-Faktor 1,5 mit einer Ratsche, 2 mit zwei Ratschen.',
    'Am besten wirkt der Gurt bei steilem Winkel, nahe 90°.'] },
  { id: 'direkt', titel: 'Direktzurren', bild: ['diagonal', 35, 30], punkte: [
    'Der Gurt hält die Ladung direkt mit seiner LC.',
    'Arten: Diagonal-, Schräg-, Buchtlashing und Kopflashing.',
    'Die LC des Zurrpunkts begrenzt die Kraft.',
    'Diagonalzurren einer Kiste: mindestens 4 Zurrmittel.'] },
  { id: 'mischen', titel: 'Verfahren nicht mischen', punkte: [
    'Niederzurren und Direktzurren werden in einer Richtung nicht addiert.',
    'Je Richtung muss ein Verfahren allein reichen.',
    'Direktzurrungen untereinander werden addiert.'] },
  { id: 'formschluss', titel: 'Formschluss', punkte: [
    'Ladung lückenlos an Stirnwand, Bordwand oder Sperrbalken.',
    'Lücke höchstens so groß, dass sich die Ladung nicht herausdrehen kann (max. 15 cm, runde Ladung 3 cm).',
    'Anlage über mindestens die halbe Breite.',
    'Größere Lücken mit Staupolster füllen (Belastung laut Hersteller).'] },
  { id: 'aufbau', titel: 'Aufbau und Zurrpunkte', punkte: [
    'Stirnwand (EN 12642 Code L): 40 % der Nutzlast, höchstens 5000 daN.',
    'Bordwände: je Seite 30 % der Nutzlast.',
    'Zurrpunkte (EN 12640) über 12 t: 2000 daN, 7,5–12 t: 1000 daN.',
    'Höchstens 3 Gurte je Meter und Seite.'] },
  { id: 'stapel', titel: 'Gestapelte Ladung', punkte: [
    'Nur verbändert zählt ein Stapel als eine Einheit.',
    'Sonst wird jede Lage für sich gesichert.',
    'Die untere Lage trägt die Masse darüber mit.'] },
  { id: 'zurrmittel', titel: 'Zurrmittel richtig benutzen', punkte: [
    'Etikett lesen: LC und S_TF. Fehlt es oder ist es unleserlich: ablegen.',
    'Nicht knoten, Ratsche nicht mit Rohr nachspannen.',
    'Kantenschutz schützt Gurt und Ladung und verteilt die Kraft.'] },
  { id: 'abfahrt', titel: 'Vor und während der Fahrt', punkte: [
    'Achslasten und Gesamtgewicht prüfen (Lastverteilungsplan).',
    'Höhe max. 4 m, Breite max. 2,55 m, Überstand hinten 1,5 m (bis 100 km 3 m).',
    'Nach den ersten Kilometern die Vorspannung prüfen und nachspannen.'] },
];

/** Folie aus einem Eintrag der Präsentation: Baustein oder eigene Folie { titel, text } */
export function folie(eintrag) {
  if (eintrag.baustein) return BAUSTEINE.find((b) => b.id === eintrag.baustein) ?? null;
  return { titel: eintrag.titel || 'Folie', punkte: String(eintrag.text || '').split('\n').map((z) => z.trim()).filter(Boolean) };
}
