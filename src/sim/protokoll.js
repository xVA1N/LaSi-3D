// Ladeprotokoll als eigenständige HTML-Seite (drucken bzw. als PDF speichern). Ohne Szene, nur Text aus Daten.
import { zahl, esc, ZURRART, SEITE } from './hilfen.js';

/** Text je Rutschrichtung für die Tabelle */
export function richtungText(d) {
  if (d.formschluss) return 'Formschluss';
  if (d.block) return `im Block, ${zahl(d.block.auslastung * 100, 0)} %`;
  if (d.brauch === 0) return 'Reibung reicht';
  if (d.hat === 0) return d.rollt ? 'rollt – ungesichert' : 'ungesichert';
  return `${{ nieder: 'Niederzurren', kopf: 'Kopfschlinge', direkt: 'Direktzurren', bucht: 'Buchtlashing' }[d.methode] ?? ''} ${zahl(d.auslastung * 100, 0)} %`;
}
/** Bezeichnung eines Zurrmittels */
export function gurtArt(g) {
  if (g.art === 'kopf') return `Kopfschlinge ${SEITE[g.seite]}`;
  if (g.art === 'direkt') return ZURRART[g.variante] ?? 'Direktzurren';
  return { bucht: 'Buchtlashing', netz: 'LaSi-Netz', netzgurt: 'Netzgurt (Paar)' }[g.art] ?? 'Niederzurren';
}

/**
 * @param {object} d fahrzeugName, ok, bild3d, bildOben (Daten-URLs), um (Übermaß), L (Länge Ladefläche),
 *   einheiten [{reihe, name, masse, mu, richtungen, standsicher, ok}], gurte [{g, status, winkel, mittel}],
 *   achsen [{name, last, max, ok}], stirnwand {last, max} | null, meldungen [Text]
 */
export function protokollHtml(d) {
  const t = (kg) => `${zahl(kg, 0)} kg`, um = d.um;
  const einheiten = d.einheiten.map((e) => `<tr class="${e.ok ? '' : 'nein'}"><td>${e.reihe ? `LR${e.reihe}` : ''}</td><td>${esc(e.name)}</td><td>${t(e.masse)}</td><td>${zahl(e.mu)}</td>
      <td>${richtungText(e.richtungen.vorwaerts)}</td><td>${richtungText(e.richtungen.rueckwaerts)}</td><td>${richtungText(e.richtungen.seitlich)}</td><td>${e.standsicher ? 'standsicher' : 'kippt'}</td><td>${e.ok ? '✓' : '✗'}</td></tr>`).join('');
  const gurte = d.gurte.map(({ g, status: st, winkel, mittel }, i) => {
    const lage = g.art === 'netz' ? `${zahl(g.l, 2)} × ${zahl(g.b, 2)} m` : g.x != null ? `${zahl(d.L / 2 - g.x, 2)} m ab Stirnwand` : '';
    return `<tr class="${st.ok ? '' : 'nein'}"><td>${i + 1}</td><td>${esc(gurtArt(g))}</td><td>${esc(mittel ?? (g.art === 'netz' ? '' : 'Gurt'))}</td><td>${g.lc ? `${zahl(g.lc, 0)} daN` : ''}</td><td>${g.stf ? `${zahl(g.stf, 0)} daN` : ''}</td><td>${esc(lage)}</td><td>${winkel ? `${zahl(winkel, 0)}°` : ''}</td><td>${esc(st.text.replace(/^[✓✗] ?/, ''))}</td></tr>`;
  }).join('');
  const achsen = d.achsen.map((a) => `<tr class="${a.ok ? '' : 'nein'}"><td>${esc(a.name)}</td><td>${t(a.last)}</td><td>${a.max ? t(a.max) : ''}</td></tr>`).join('');
  const meldungen = d.meldungen;
  const bild3d = d.bild3d, bildOben = d.bildOben;
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Ladeprotokoll LaSi 3D</title><style>
    body{font:12px/1.4 system-ui,sans-serif;color:#111;margin:18px} h1{font-size:20px;margin:0} h2{font-size:14px;margin:16px 0 6px;border-bottom:1px solid #999}
    table{width:100%;border-collapse:collapse;margin:4px 0} td,th{border:1px solid #bbb;padding:3px 5px;text-align:left;vertical-align:top} th{background:#eef1f3}
    tr.nein td{background:#fde8e6} .kopf{display:flex;justify-content:space-between;gap:16px;align-items:flex-end} .ok{font-size:16px;font-weight:700}
    .bilder{display:grid;grid-template-columns:1fr 1fr;gap:8px} img{width:100%;border:1px solid #ccc} .unterschrift{display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-top:30px}
    .unterschrift div{border-top:1px solid #333;padding-top:4px} .klein{color:#555;font-size:10.5px} .knopf{margin:10px 0} @media print{.knopf{display:none}}
  </style></head><body>
    <div class="knopf"><button onclick="print()">Drucken / als PDF speichern</button></div>
    <div class="kopf"><div><h1>Ladeprotokoll</h1><div>${esc(d.fahrzeugName)} · ${new Date().toLocaleString('de-DE')}</div><div>Kennzeichen: ____________________ · Fahrer: ____________________</div></div>
      <div class="ok" style="color:${d.ok ? '#1d7a3c' : '#b3382c'}">${d.ok ? '✓ Ladung gesichert' : '✗ Mängel vorhanden'}</div></div>
    <div class="bilder"><img src="${bild3d}" alt="Ansicht 3D"><img src="${bildOben}" alt="Draufsicht"></div>
    <h2>Masse und Maße</h2>
    <table><tr><th>Ladung</th><th>Nutzlast</th><th>Breite</th><th>Höhe</th><th>Länge</th><th>Überstand hinten</th></tr>
      <tr><td>${t(um.masse)}</td><td>${t(um.nutzlast)}</td><td>${zahl(um.breite, 2)} m</td><td>${zahl(um.hoehe, 2)} m</td><td>${zahl(um.laenge, 2)} m</td><td>${zahl(um.ueberHinten, 2)} m</td></tr></table>
    <h2>Ladeeinheiten</h2>
    <table><tr><th>Reihe</th><th>Ladung</th><th>Masse</th><th>μ</th><th>vorwärts</th><th>rückwärts</th><th>seitlich</th><th>Kippen</th><th></th></tr>${einheiten || '<tr><td colspan="9">keine Ladung</td></tr>'}</table>
    <h2>Zurrmittel und Hilfsmittel</h2>
    <table><tr><th>Nr.</th><th>Art</th><th>Zurrmittel</th><th>LC</th><th>S<sub>TF</sub></th><th>Lage</th><th>α</th><th>Prüfung</th></tr>${gurte || '<tr><td colspan="8">keine</td></tr>'}</table>
    <h2>Achslasten</h2><table><tr><th>Achse</th><th>Last</th><th>zulässig</th></tr>${achsen}</table>
    ${d.stirnwand ? `<p>Stirnwand: ${zahl(d.stirnwand.last / 10, 0)} daN von ${zahl(d.stirnwand.max / 10, 0)} daN</p>` : ''}
    ${meldungen.length ? `<h2>Hinweise und Mängel</h2><ul>${meldungen.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
    <div class="unterschrift"><div>Verlader (Name, Unterschrift)</div><div>Fahrzeugführer (Name, Unterschrift)</div><div>Ort, Datum</div></div>
    <p class="klein">Erstellt mit LaSi 3D – Lernhilfe nach dem Verfahren der EN 12195-1. Reibbeiwerte sind Richtwerte; maßgebend sind Norm, Zertifikate, Herstellerangaben, Fahrzeugschein und Typenschild.</p>
  </body></html>`;
}
