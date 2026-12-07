// Wissenstest für die Unterweisung: Frage, richtige Antwort (zuerst), falsche Antworten.
// Die Antworten werden beim Anzeigen gemischt. Inhalte als Lernhilfe; maßgebend sind die Normen.
export const BESTANDEN_AB = 0.8; // Anteil richtiger Antworten zum Bestehen

export const TESTFRAGEN = [
  ['Mit welchem Beschleunigungsbeiwert c wird nach vorne gerechnet (Straße, EN 12195-1)?', '0,8', ['0,5', '0,6', '1,0']],
  ['Mit welchem Beiwert c wird zur Seite gegen Rutschen gerechnet?', '0,5', ['0,8', '0,3', '1,0']],
  ['Mit welchem Beiwert c wird nach hinten gerechnet?', '0,5', ['0,8', '0,2', '0,6']],
  ['Mit welcher Vorspannkraft wird beim Niederzurren höchstens gerechnet?', 'S_TF, aber höchstens 0,5 · LC', ['immer mit LC', 'mit 2 · S_TF', 'mit der Handkraft von 50 daN']],
  ['Welcher Reibbeiwert gilt für Schnittholz auf Schicht-/Sperrholz (EN 12195-1, Tabelle B.1)?', '0,45', ['0,2', '0,3', '0,6']],
  ['Welcher Reibbeiwert gilt für eine Kunststoffpalette auf Schicht-/Sperrholz?', '0,2', ['0,45', '0,3', '0,6']],
  ['Welcher Reibbeiwert gilt für rutschhemmendes Material (RHM) aus Gummi?', '0,6 (sonst wie bescheinigt)', ['0,3', '0,45', '0,9']],
  ['Dürfen Niederzurren und Direktzurren in einer Richtung addiert werden?', 'Nein, jedes Verfahren muss für sich reichen', ['Ja, immer', 'Ja, aber nur zur Seite', 'Nur mit Kantenschutz']],
  ['Welchen k-Faktor hat Niederzurren mit einer Ratsche?', '1,5', ['1,0', '2,0', '0,75']],
  ['Womit wird der Reibbeiwert beim Direktzurren abgemindert?', 'f_μ = 0,75', ['f_μ = 0,5', 'f_s = 1,25', 'gar nicht']],
  ['Was hält die Stirnwand nach EN 12642 Code L?', '40 % der Nutzlast, höchstens 5000 daN', ['100 % der Nutzlast', '25 % der Nutzlast', 'nichts, nur Wetterschutz']],
  ['Welche LC muss ein Zurrpunkt nach EN 12640 bei Fahrzeugen über 12 t mindestens haben?', '2000 daN', ['800 daN', '1000 daN', '5000 daN']],
  ['Wann zählt gestapelte Ladung als eine Ladeeinheit?', 'Wenn sie verbändert ist', ['Immer', 'Wenn sie gleich schwer ist', 'Wenn RHM dazwischen liegt']],
  ['Welche LC hat eine Rundschlinge, die als Zurrmittel benutzt wird?', '2 × WLL', ['WLL', '0,5 × WLL', '4 × WLL']],
  ['Ab welchem Überstand nach hinten muss die Ladung kenntlich gemacht werden (§ 22 StVO)?', 'ab 1 m', ['ab 0,5 m', 'ab 1,5 m', 'ab 3 m']],
  ['Wann muss ein Zurrgurt abgelegt werden?', 'Wenn das Etikett fehlt oder unleserlich ist', ['Nach einem Jahr', 'Wenn er nass ist', 'Wenn er verschmutzt ist']],
  ['Wer legt fest, wie viel Kraft ein Staupolster aufnehmen darf?', 'Der Hersteller (Herstellerangabe)', ['Die EN 12195-1, immer 500 daN', 'Der Fahrer nach Gefühl', 'Es gibt keine Grenze']],
  ['Wozu dient Kantenschutz?', 'Er schützt Gurt und Ladung und verteilt die Kraft', ['Er erhöht die LC des Gurts', 'Er ersetzt das RHM', 'Er ist nur bei Ketten nötig']],
  ['Wann kippt Ladung?', 'Wenn c · Schwerpunkthöhe größer ist als der Abstand des Schwerpunkts zur Kippkante', ['Wenn sie höher als 1 m ist', 'Wenn μ kleiner als 0,3 ist', 'Nur bei Kurvenfahrt über 50 km/h']],
  ['Wie viel muss die Lenkachse mindestens tragen (Richtwert)?', '20 % der tatsächlichen Gesamtmasse', ['5 %', '50 %', 'die halbe Nutzlast']],
];
