# LaSi 3D – Hinweise für Claude

Online-Simulator für Ladungssicherung am Lkw (EN 12195-1), live unter https://xva1n.github.io/LaSi-3D/.
Aufbau, Rechenweg, Annahmen und Quellen stehen in der **README.md** – bei Bedarf dort nachlesen, nicht alles neu erkunden.

## Arbeitsweise (Wünsche des Nutzers)
- Auf Deutsch antworten, **kurz**. Keine langen Erklärungen, wenn nicht gefragt.
- Änderungen selbst umsetzen, testen, PR erstellen, **selbst mergen** und kurz berichten (live nach dem Deploy).
- Bei fachlichen Fragen (Physik, Norm) Quellen nennen; was nicht in der Norm steht, als Annahme kennzeichnen.
- Token sparen: gezielt lesen (grep, Ausschnitte), nicht ganze Dateien, wenn es nicht nötig ist.

## Fachliche Regeln (vom Nutzer festgelegt)
- Rechnen genau nach EN 12195-1: Niederzurren und Direktzurren **nie mischen** (je Richtung zählt das Verfahren, das allein reicht).
- Gestapelte Ladung zählt nur **verbändert** als eine Einheit, sonst jede Lage für sich.
- Formschluss/Blockverband: Anlage mindestens 50 % der Breite; Lücke nur so groß, dass sich die Ladung nicht herausdrehen kann (höchstens 15 cm), runde Ladung/Füllmittel 3 cm.
- Zurrpunkte nach EN 12640, höchstens 3 je Meter und Seite.
- Begriffe: „Kopflashing“ (nicht Kopfschlinge), „EPAL“, „RHM“, „ZM“ (Zurrmittel).

## Technik
- Vite + three.js, reines Frontend. Berechnung in `src/modell/` (ohne Browser), Darstellung in `src/sim/`, `src/main.js` startet nur.
- Befehle: `npm ci`, `npm test` (Node-Tests), `npm run build`, `npx vite preview --port 4173` und dann `npm run e2e` (Playwright, Chromium ist vorinstalliert). Den Vorschau-Server danach wieder beenden.
- Vergleichstest `test/pruefe.snapshot.test.js`: Schlägt er an, war die Änderung an der Berechnung ungewollt – oder bei gewollter Änderung mit `NEU=1 node --test test/pruefe.snapshot.test.js` neu schreiben und die Unterschiede prüfen.
- Dateien klein halten (höchstens rund 300 Zeilen).

## GitHub
- Repo `xVA1N/LaSi-3D`, Standard-Branch `main`; GitHub Pages baut bei jedem Push auf `main`.
- Kein `gh pr …` (GraphQL gesperrt), nur REST: `gh api repos/xVA1N/LaSi-3D/pulls -f title=… -f head=<branch> -f base=main -F body=@datei` und `gh api -X PUT repos/xVA1N/LaSi-3D/pulls/<nr>/merge`.
- Deploy prüfen: `curl -s "https://api.github.com/repos/xVA1N/LaSi-3D/actions/runs?per_page=1"`.

## Offen
- Spenden-Knopf: wartet auf einen Link des Nutzers (Ko-fi oder PayPal).
