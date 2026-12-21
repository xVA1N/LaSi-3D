# LaSi 3D

Ladungssicherung am Lkw zum Üben, Nachrechnen und Verstehen. Die Seite läuft komplett im Browser, ohne Server, ohne Anmeldung und ohne Tracking.

**Online:** https://xva1n.github.io/LaSi-3D/

> **Lernhilfe, keine geprüfte Software für den Einsatz.** Gerechnet wird nach dem Verfahren der EN 12195-1. Reibbeiwerte, Achslasten, Leergewichte und Nutzlasten sind Richt- bzw. Beispielwerte. Maßgebend sind Norm, Zertifikate, Herstellerangaben, Fahrzeugschein und Typenschild.

## Inhalt

- [Funktionen](#funktionen)
- [Projektaufbau](#projektaufbau)
- [Entwickeln, testen, veröffentlichen](#entwickeln-testen-veröffentlichen)
- [Rechenweg](#rechenweg)
- [Annahmen und offene Punkte](#annahmen-und-offene-punkte)
- [Quellen](#quellen)

## Funktionen

**Startseite**
- Simulator „Ladungssicherung 3D“
- Übungsaufgaben (9 Aufgaben mit Prüfen, Tipp, Musterlösung, Sternen)
- Lernkarten (24 Karten) und Tabellen zum Nachschlagen (u. a. Reibbeiwerte nach EN 12195-1 Tabelle B.1)
- Wissenstest (je Durchgang 20 zufällige aus 42 Fragen, Auswertung, Druck als Nachweis der Unterweisung)
- Unterricht für Lehrende: Präsentation aus Bausteinen und eigenen Folien (Vorführen oder als PowerPoint), Quizfragen und 3D-Aufgaben nach Schwierigkeit wählen, Kurs-Code für die Teilnehmer, Ergebnisse per Ergebnis-Code eintragen und drucken
- Kurs beitreten: Code und Name eingeben, Quiz und 3D-Aufgaben lösen, Ergebnis-Code für die Lehrkraft (ohne Server, an den Namen gebunden)
- Beamer-Modus: große Schrift für den Unterricht (Knopf „⛶ Beamer“, bleibt gespeichert)
- Rechner: Niederzurren, Diagonalzurren, Sicherungskraft, Kippen, Belastungswinkel, Stirnwand – jeweils mit Bild, Formel und eingesetzten Werten

**Simulator**
- **Fahrzeuge:** Sattelauflieger (Plane bzw. offene Pritsche mit Bordwänden), Motorwagen, kleiner Lkw 7,5 t, Transporter 3,5 t, Semi-Tieflader, Gliederzug (Motorwagen + Deichselanhänger) und Motorwagen + Zentralachsanhänger. Bei Zügen wechselt man oben links zwischen den Ladeflächen.
- **Ladegut:** Kisten, Gitterbox, IBC, Fässer, Papierrollen (stehend und liegend), Kunststoffkisten, Mauersteine, Kartons, Säcke, Big Bag, Schnittholz, Betonfertigteil, Maschine, Stahlrohr, Kabeltrommel
- **Hilfsmittel:** EPAL (liegend und hochkant als Lastverteiler oder Füllmittel), RHM (unter, zwischen oder über der EPAL), Staupolster, Kantholz, Sperr- und Klemmbalken, Holzkeile, LaSi-Netz, Verbändern
- **Zurrmittel:**
  - Niederzurren
  - Kopflashing bzw. Kopflashing mit Endlosschlaufe, auch um mehrere Einheiten
  - Diagonal- und Schrägzurren, Einzelgurt
  - Buchtlashing
  - Netzgurte am LaSi-Netz
  - Gurte, Endlos-Zurrgurt, Rundschlinge, Hebeband und Zurrketten; Kantenschutz
- **Prüfung je Ladeeinheit:** vorwärts, rückwärts, seitlich, Kippen; Formschluss, Blockverband, Zurrpunkte, Stirnwand, Bordwände, Achslasten, Übermaß
- **Fahrt-Simulation:** Vollbremsung, Kurve, Ausweichen, Anfahren
- **Bedienung:**
  - Ziehen und Pfeile, ohne dass Teile ineinander rutschen. Gezogene Ladung löst sich von ihrer EPAL (außer verbändert); wer die EPAL zieht, nimmt alles darauf mit. Pfeile und „An Wand“ bewegen die ganze Einheit.
  - Ganze Ladereihe verschieben, Stellplätze für EPAL
  - Rückgängig/Wiederholen, Maßkette, Draufsicht und 3D
- **Speichern, Link teilen, Ladeprotokoll** (drucken bzw. als PDF speichern; mit Angaben zur Beförderung, Rechengrundlage und Kontrolle vor Abfahrt, angelehnt an EN 12195-1 Anhang C)

## Projektaufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst: Startseite, Rechnerseite, Simulator mit Bedienfeld |
| `src/start.js` | Startseite, Navigation (`#3d`, `#uebung`, `#rechner/…`, `#lernkarten`, `#tabellen`, `#test`, `#unterricht`, `#vortrag/…`, `#kurs`), Rechner-Oberfläche |
| `src/kurs.js` | Kurs- und Ergebnis-Code, Schwierigkeit der Quizfragen, Speicher im Browser |
| `src/lehrer.js`, `src/vortrag.js`, `src/folien.js`, `src/pptx.js` | Unterricht für Lehrende: Folien-Bausteine, Vorführen, PowerPoint-Export, Aufgaben, Ergebnisse |
| `src/teilnehmer.js` | Kurs für Teilnehmer: beitreten, Quiz, 3D-Aufgaben (`#uebung/<id>`), Ergebnis-Code |
| `src/main.js` | Startet den Simulator (lädt die Teile aus `src/sim/`) |
| `src/sim/zustand.js` | Beladung, Auswahl, Verlauf, Zugriff auf Fahrzeug und Teile |
| `src/sim/geteilt.js` | gemeinsame Werte, die mehrere Teile ändern (`st.zustand`, `st.auswahl`, `st.ergebnis` …) |
| `src/sim/szene.js` | Szene, Kameras (3D und Draufsicht), Fahrzeug, Übersicht |
| `src/sim/zeichnen.js` | Ladung, Gurte, Stellplätze, Ladereihen, Maßkette, Schwerpunkt, Übermaß zeichnen |
| `src/sim/marken.js` | Beschriftungen über der Ansicht |
| `src/sim/anzeige.js` | Prüfen und Anzeigen: Status, Ergebnisliste, Achslasten |
| `src/sim/leiste.js` | Leiste am ausgewählten Teil |
| `src/sim/fenster.js`, `blaetter.js` | Fenster von unten: Grundgerüst, Eingaben und Inhalte |
| `src/sim/hinzufuegen.js` | Neue Teile und Gurte anlegen |
| `src/sim/ziehen.js` | Antippen, Ziehen, Einrasten, Ansicht umschalten |
| `src/sim/bedienfeld.js` | Bedienfeld (Fahrzeug, Nutzlast, Zurrpunkte, Knöpfe) |
| `src/sim/fahrtsim.js` | Fahrt-Simulation und Zeichenschleife |
| `src/sim/speichern.js` | Speichern, Link teilen, Ladeprotokoll |
| `src/sim/uebung.js` | Übungsaufgaben im Simulator |
| `src/sim/bausteine.js` | 3D-Grundbausteine: Materialien, Kästen, Bänder, Räder, Achsen, Europalette, Farben |
| `src/sim/fahrzeugbau.js` | Fahrzeuge in 3D (Ladefläche, Bordwände, Achsen, Anhänger, Tieflader, Fahrerhaus) |
| `src/sim/objektbau.js` | Ladegut und Hilfsmittel in 3D |
| `src/sim/gurtbau.js` | Zurrmittel in 3D (Gurte, Kopflashing, Direkt-/Buchtlashing, Netz) |
| `src/sim/protokoll.js` | Ladeprotokoll als HTML |
| `src/sim/hilfen.js` | Zahlen- und Textformat, `$` |
| `src/modell.js` | **Berechnung** (Sammelstelle, lädt die Teile aus `src/modell/`) |
| `src/modell/grundlagen.js` | Richtungen, Reibbeiwerte, Grenzen, Fußabdruck, Zurrpunkte |
| `src/modell/stapel.js` | Stapeln, Reibung der Fugen, Ladeeinheiten, Ladereihen |
| `src/modell/gurtlage.js` | Lage und Winkel der Gurte (Niederzurren, Kopflashing, Direkt-, Buchtlashing) |
| `src/modell/raum.js` | Freiraum vor/hinter der Ladung, Gurt durch andere Teile |
| `src/modell/pruefe.js` | Prüfung der Beladung, ruft die Schritte nacheinander auf |
| `src/modell/gurtwirkung.js` | Schritt 1: Wirkung jedes Gurts auf die Einheiten |
| `src/modell/zurrpunktlast.js` | Schritt 2: Belastung der Zurrpunkte, höchstens 3 je Meter |
| `src/modell/formschluss.js` | Schritt 3: Formschluss an Stirnwand, Balken, Bordwänden |
| `src/modell/richtungen.js` | Schritt 4: Bewertung je Einheit und Richtung, Kippen |
| `src/modell/blockverband.js` | Schritt 5: LaSi-Netz und Blockverband |
| `src/berechnung.js` | Grundformeln und Beiwerte (c, f_s, k) |
| `src/rechner.js` | Formeln der Einzelrechner |
| `src/achslast.js` | Achslasten (Hebelgesetz), Stützlast, Lastverteilungsplan |
| `src/uebermass.js` | Gewicht, Breite, Höhe, Länge, Überstand |
| `src/fahrt.js` | Fahrt-Simulation |
| `src/aktionen.js` | Bearbeitungsschritte (verschieben, an die Wand, Unterlage, Stellplätze, Überschneidung) |
| `src/methoden.js` | Vorprüfung in der Gurtwahl (welche Methode geht) |
| `src/daten.js` | Fahrzeuge, Ladegut, Hilfsmittel, Zurrmittel, Beispiele |
| `src/uebungen.js`, `src/lernen.js`, `src/testfragen.js` | Übungsaufgaben, Lernkarten, Tabellen, Testfragen |
| `src/lernseiten.js`, `src/unterricht.css` | Lernkarten, Tabellen, Wissenstest und Beamer-Modus (Oberfläche) |
| `src/teilen.js` | Beladung als Link (komprimiert) |
| `src/style.css` | Aussehen (hell/dunkel, Handy) |
| `test/*.test.js` | Tests der Berechnung (Node), `modell-schritte.test.js` prüft jeden Schritt einzeln |
| `test/pruefe.snapshot.test.js` | Vergleichstest: über 400 Beladungen müssen genau das gespeicherte Ergebnis liefern (`test/daten/`) |
| `test/seite.e2e.js` | Browsertest der Seite (Playwright) |
| `.github/workflows/pages.yml` | baut und veröffentlicht auf GitHub Pages |

**Koordinaten** auf der Ladefläche: `x` in Fahrtrichtung (Stirnwand bei `+L/2`), `y` nach oben, `z` quer (links negativ). Maße in m, Massen in kg, Kräfte in daN (in der Berechnung intern in N).

Berechnung (`modell.js`, `achslast.js`, `uebermass.js`, `aktionen.js`) und Darstellung (`src/sim/`) sind getrennt. Die Dateien haben höchstens rund 300 Zeilen (nur `start.js` ist etwas größer). Die Berechnung läuft ohne Browser und wird mit `npm test` geprüft.

## Entwickeln, testen, veröffentlichen

```bash
npm ci                  # Abhängigkeiten (three.js, Vite)
npm run dev             # Entwicklungsserver
npm test                # Tests der Berechnung
NEU=1 node --test test/pruefe.snapshot.test.js   # Vergleichsstand neu schreiben (nur nach gewollter Änderung der Berechnung)
npm run build           # baut nach dist/
npm run preview -- --port 4173 &   # gebaute Seite lokal
npm run e2e             # Browsertest (braucht Playwright mit Chromium)
```

Jede Änderung auf `main` wird über GitHub Actions gebaut und auf GitHub Pages veröffentlicht.

## Rechenweg

### Beiwerte (EN 12195-1, Straße)

| | c | f_s (Niederzurren) |
|---|---|---|
| vorwärts | 0,8 | 1,25 |
| rückwärts | 0,5 | 1,1 |
| seitlich | 0,5 (Kippen 0,6) | 1,1 |

c_z = 1. Beim Direktzurren wird μ mit f_μ = 0,75 abgemindert.

### Niederzurren

Erforderlich: `(c − μ · c_z) · m · g · f_s`. Je Gurt hält `k · μ · sin α · F_T`.
- `k = 1,5` mit einer Ratsche, `k = 2` mit zwei Ratschen.
- `F_T = min(S_TF, 0,5 · LC)`.
- Der Winkel α ergibt sich aus der oberen konvexen Hülle des Querschnitts vom Zurrpunkt über die Ladung.
- Der Gurt drückt die berührte Einheit und alles darunter im Stapel.

### Direktzurren

Je Schenkel: `LC · (cos α · cos β + f_μ · μ · sin α)`.
- LC ist begrenzt durch die Belastbarkeit des Zurrpunkts.
- Erforderlich ist `(c − f_μ · μ · c_z) · m · g`.
- Seitlich zählt die schwächere Seite. Bei einseitig anliegender Bordwand zählt nur die freie Seite.
- Kopflashing, Diagonal-, Schrägzurren, Buchtlashing und schräg gezurrte Netzgurte werden als Direktzurrung gerechnet.
- Kopflashing: Die Endlosschlaufe greift am Treffpunkt an den Seiten an (bis 0,35 m bzw. ⅓ der Länge hinter der Stirnfläche). Um eine Reihe verteilt sich die Kraft nach Masse.

### Kein Mischen der Verfahren

EN 12195-1 enthält keine Regel für das Kombinieren von Niederzurren und Direktzurren. Je Richtung zählt deshalb **das** Verfahren, das allein reicht (bzw. das günstigere). Direktzurrungen untereinander werden addiert.

### Formschluss und Blockverband

- **Formschluss:** Anschläge sind die Stirnwand (nach vorne), Sperr- und Klemmbalken (beide Richtungen) und Bordwände (seitlich). Der Formschluss geht über anliegende Ladung, hochkant stehende EPAL, Staupolster und Kantholz weiter. Staupolster tragen die Kraft der Ladung dahinter nur bis zu ihrer zulässigen Belastung (Herstellerangabe, einstellbar).
  - Erlaubte Lücke: so groß, dass sich die Ladung darin nicht um die Hochachse herausdrehen kann (Lücke < Diagonale − Länge in Schubrichtung), höchstens 15 cm. Beispiel: Kiste 1,2 × 0,8 m → 15 cm, schmale Ladung 1,2 × 0,3 m → 3,7 cm. Runde Ladung, Füllmittel und hochkant EPAL: 3 cm.
  - Anlage über mindestens die halbe Breite des schmaleren Teils, auf gleicher Höhe.
- **Blockverband:** Hält eine Einheit allein nicht, zählt in Schubrichtung die Sicherung aller Einheiten, die sie anschiebt. Gerechnet wird je Verfahren getrennt.
- **LaSi-Netz:** Es hält die Einheiten darunter in alle Richtungen als Block zusammen.

### Stapel und Unterlagen

- Gestapelte Ladung zählt nur verbändert als eine Einheit, sonst jede Lage für sich.
- Die untere Lage rechnet mit der Masse darüber (Rutschen und Kippen).
- Innerhalb einer Einheit zählt die schwächste Fuge. Verbänderte Fugen zählen nicht.

### Kippen

Standsicher, wenn `c · h_S ≤ b`. Dabei ist b der Abstand vom Schwerpunkt zur Kippkante, und es gilt c = 0,6 seitlich, 0,8 vorwärts, 0,5 rückwärts. Formschluss bzw. Kopflashing halten längs, Gurte über ihre Momente.

### Aufbau und Zurrpunkte

- **Stirnwand** (EN 12642 Code L): 40 % der Nutzlast, höchstens 5000 daN.
- **Bordwände:** je Seite 30 % der Nutzlast.
- **Sperrbalken / Klemmbalken:** LC laut Etikett (voreingestellt 800 / 400 daN).
- **Zurrpunkte** (EN 12640): über 12 t 2000 daN, 7,5–12 t 1000 daN, 3,5–7,5 t 800 daN, einstellbar.
- **Mehrere Gurte an einem Punkt** teilen sich seine Belastbarkeit.
- **Belegung:** Höchstens 3 Gurte je Meter und Seite (Mehrpunktsysteme nach EN 12640).
- **Anschlagpunkt/Schäkel:** LC = 2 × WLL, Belastungswinkel bis 45° 70 %, bis 90° 50 %.
- **Fahrzeuge mit Bordwänden:** Die Zurrpunkte liegen innen am Boden.

### Achslasten

- **Hebelgesetz:** Einzelfahrzeug auf Vorder- und Hinterachse. Beim Sattel verteilt sich die Last über Königszapfen und Achsaggregat; die Zapfenlast geht auf Vorder- und Antriebsachse.
- **Lenkachse:** Richtwert mindestens 20 % der Gesamtmasse (nicht für Anhänger).
- **Zentralachsanhänger:** Die Stützlast (max. 1000 kg, nicht negativ) wird auf den Motorwagen übertragen. Das Zuggesamtgewicht ist auf 40 t begrenzt.

### Übermaß

Grenzen nach § 22 StVO und § 32 StVZO:
- Breite 2,55 m, Höhe 4 m.
- Überstand hinten 1,5 m, bei Fahrten bis 100 km 3 m; ab 1 m Kennzeichnung.
- Länge mit Ladung 20,75 m.

## Annahmen und offene Punkte

Diese Werte sind **eigene Annahmen oder nicht an der Norm geprüft** und sollten von einer Fachkraft für Ladungssicherung bestätigt werden:

- **Reibbeiwerte** (`REIBWERTE` in `src/modell/grundlagen.js`), Boden = Schicht-/Sperrholz:
  - nach EN 12195-1 Tabelle B.1: Holz 0,45 (Schnittholz), Stahl 0,45 (Stahlkiste), Kunststoff 0,2 (Kunststoffpalette), Stein auf Holz 0,55 (glatter Beton auf Schnittholzlatten), RHM aus Gummi 0,6 (sonst wie bescheinigt).
  - Annahmen: Stahl auf Holz 0,45 wie auf Sperrholz; Papier/Karton 0,3 und Stein auf dem Boden 0,4 (nicht in der Tabelle); Ladung auf Ladung 0,3.
- **Formschluss und Anlage:** Mindestanlage 50 %; Lücke nach dem Herausdrehen-Kriterium, höchstens 15 cm (verbreitete Praxisangabe, u. a. aus Zertifikaten nach EN 12642 Code XL; keine Norm legt die Lücke fest), runde Ladung 3 cm.
- **Staupolster:** zulässige Belastung 1000 daN als Beispielwert (einstellbar); maßgebend ist die Herstellerangabe für Größe und Lückenbreite.
- **Blockverband und LaSi-Netz** als vereinfachtes Modell.
- **Kopflashing:** Treffpunkt 0,35 m hinter der Stirnfläche, Schlaufe bei ¾ der Höhe.
- **Belastungswinkel:** Achse des Anschlagpunkts senkrecht.
- **Zurrketten:** 10 mm 6300 daN und 13 mm 10000 daN aus Katalogen.
- **Fahrzeugdaten:** Achsabstände, Leergewichte, Nutzlasten, Stützlast 1000 kg, Zurrpunkte Transporter 400 daN und Tieflader 5000 daN sind Beispielwerte.
- **EN 12642:** Rückwand- und Code-XL-Werte für Planenaufbauten.
- **Fahrt-Simulation:** Sie zeigt nur qualitativ, was nicht hält. Sie ist keine Fahrdynamik.

## Quellen

- EN 12195-1 (Berechnung von Sicherungskräften), EN 12195-2/-3 (Zurrgurte, Zurrketten), EN 12640 (Zurrpunkte), EN 12642 (Aufbauten). Die Normtexte liegen dem Projekt nicht vor.
- [TIS-GDV Ladungssicherungshandbuch 4.1.3](https://www.tis-gdv.de/tis/pub/lshb/04lshb_040103-htm/): f_μ = 0,75; keine Kombinationsregel Niederzurren/Direktzurren
- [TÜV NORD, Zurrpunktprüfung](https://www.tuev-nord.de/en/company/traffic/manufacturers/whole-vehicles/type-approvals-special-vehicles-commercial-vehicles-motorbikes/safety-of-loads/lashing-point-test): 800/1000/2000 daN
- [KomNet](https://www.komnet.nrw.de/_sitetools/dialog/15757) und [EUMOS-Präsentation](https://intern.eumos.eu/wp-content/uploads/2017/09/7-Martin-Keller_Pr%C3%A4sentation-1.pdf): EN 12642 Code L/XL
- [THIELE Fibel Zurrmittel](https://www.thiele.de/fileadmin/user_upload/produkte/infoDownloads/THIELE_Fibel_6.0_Zurrmittel.pdf): LC = 2 × WLL
- [Kloska, Schäkel](https://www.kloska.com/wp-content/uploads/2020/07/Schaekel-und-Schwerlastzubehoer-2.pdf): Belastungswinkel
- [BG BAU, Baustein A 070](https://www.bgbau.de/fileadmin/Medien-Objekte/Medien/Bausteine/a_070/a_070.pdf): Vorspannkraft nicht über der Zugkraft des Zurrpunkts
- [logistivo](https://logistivo.com/de/ladungssicherung-berechnen-online-sicherungskraft): f_s-Werte
- [BG ETEM, Ratgeber Lkw 226-2 DP](https://www.berufskraftfahrer-online.de/images/ladungssicherung/pdf/226-2_DP.pdf): Reibbeiwerte aus DIN EN 12195-1:2011-06, Tabelle B.1
- [Michael Girbes, Formschluss](https://www.michael-girbes.de/formschluss-und-formschluessig/): Lücke nicht genormt, verbreitet 15 cm (EN 12642 Code XL)
- StVO § 22, StVZO §§ 32, 34
