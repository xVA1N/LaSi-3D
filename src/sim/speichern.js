// Speichern, Link teilen und Ladeprotokoll
import * as THREE from 'three';
import { entpacke, verpacke } from '../teilen.js';
import { aktualisiere, einheitName, gurtStatus } from './anzeige.js';
import { zeigeNutzlast, zeigeZurrpunkt } from './bedienfeld.js';
import { zurrmittel } from './fenster.js';
import { st } from './geteilt.js';
import { $, esc } from './hilfen.js';
import { protokollHtml } from './protokoll.js';
import { baueFahrzeug, groesse, renderer, szene } from './szene.js';
import { zeichne } from './zeichnen.js';
import { fahrzeug, fahrzeugBasis, speichere } from './zustand.js';

// ---------- Speichern & Teilen ----------
export const GESPEICHERT = 'lasi3d-gespeichert';
export const liesGespeichert = () => { try { return JSON.parse(localStorage.getItem(GESPEICHERT) || '[]'); } catch { return []; } };
export function zeigeGespeichert() {
  const liste = liesGespeichert();
  $('gespeichert').innerHTML = liste.length ? liste.map((e, i) => `<li><span>${esc(e.name)}<br><small>${esc(e.fahrzeug ?? '')} · ${new Date(e.datum).toLocaleDateString('de-DE')}</small></span>
    <button type="button" class="leise" data-laden="${i}">Laden</button><button type="button" class="leise" data-loeschen-speicher="${i}" aria-label="Löschen">🗑</button></li>`).join('')
    : '<li><small>Noch nichts gespeichert.</small></li>';
}
// eine Beladung übernehmen (aus Speicher oder Link)
export function uebernimm(z) {
  st.zustand = JSON.parse(JSON.stringify(z));
  st.auswahl = null;
  $('fahrzeug').value = fahrzeugBasis().id;
  speichere();
  baueFahrzeug();
  zeigeNutzlast(); zeigeZurrpunkt();
  aktualisiere();
}
$('speicher-knopf').addEventListener('click', () => {
  const name = $('speicher-name').value.trim() || `Beladung ${new Date().toLocaleString('de-DE')}`;
  const liste = liesGespeichert().filter((e) => e.name !== name);
  liste.unshift({ name, datum: Date.now(), fahrzeug: fahrzeugBasis().name, zustand: st.zustand });
  try { localStorage.setItem(GESPEICHERT, JSON.stringify(liste.slice(0, 50))); $('teilen-info').textContent = `„${name}“ gespeichert (in diesem Browser).`; } catch { $('teilen-info').textContent = 'Speichern nicht möglich (privater Modus?).'; }
  $('speicher-name').value = '';
  zeigeGespeichert();
});
$('gespeichert').addEventListener('click', (ev) => {
  const liste = liesGespeichert();
  const laden = ev.target.closest('[data-laden]')?.dataset.laden, weg = ev.target.closest('[data-loeschen-speicher]')?.dataset.loeschenSpeicher;
  if (laden != null && liste[laden]) { uebernimm(liste[laden].zustand); $('teilen-info').textContent = `„${liste[laden].name}“ geladen.`; }
  if (weg != null && liste[weg] && confirm(`„${liste[weg].name}“ löschen?`)) {
    liste.splice(+weg, 1);
    try { localStorage.setItem(GESPEICHERT, JSON.stringify(liste)); } catch { /* egal */ }
    zeigeGespeichert();
  }
});
$('teilen-knopf').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}?b=${await verpacke(st.zustand)}#3d`;
  try {
    if (navigator.share) await navigator.share({ title: 'LaSi 3D – Beladung', url });
    else { await navigator.clipboard.writeText(url); $('teilen-info').textContent = 'Link kopiert. Wer ihn öffnet, sieht genau diese Beladung.'; }
  } catch { $('teilen-info').innerHTML = `Link zum Kopieren: <input readonly value="${esc(url)}" style="width:100%" onclick="this.select()">`; }
});
// Link mit Beladung geöffnet: nachfragen und übernehmen, danach den Link aufräumen
(async () => {
  const b = new URLSearchParams(location.search).get('b');
  if (!b) return;
  const z = await entpacke(b);
  history.replaceState(null, '', `${location.pathname}#3d`);
  if (z && confirm('Geteilte Beladung öffnen? Deine aktuelle Beladung wird ersetzt (vorher unter „Speichern“ sichern).')) uebernimm(z);
})();
zeigeGespeichert();

// ---------- Ladeprotokoll (Drucken bzw. als PDF speichern) ----------
// Bild der Szene mit eigener Kamera und Größe, ohne Auswahl-Markierung
export function szenenBild(kam, breite, hoehe) {
  renderer.setSize(breite, hoehe, false);
  renderer.render(szene, kam);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.85);
  groesse();
  return url;
}
export function oeffneProtokoll() {
  const fenster = window.open('', '_blank');
  if (!fenster) { $('teilen-info').textContent = 'Bitte Pop-ups für diese Seite erlauben, dann noch einmal tippen.'; return; }
  const f = fahrzeug(), L = f.laenge, B = f.breite, H = f.hoehe;
  const alteAuswahl = st.auswahl;
  st.auswahl = null; zeichne();
  // 3D-Ansicht schräg von hinten, Draufsicht quer (Stirnwand rechts)
  const k3 = new THREE.PerspectiveCamera(40, 1.6, 0.1, 300);
  k3.position.set(-L * 0.55, 3.5 + L * 0.3, 5 + L * 0.65);
  k3.lookAt(L * 0.05, H, 0);
  const ko = new THREE.OrthographicCamera(-(L + 2) / 2, (L + 2) / 2, (B + 1.2) / 2, -(B + 1.2) / 2, 0.1, 100);
  ko.position.set(0.3, 40, 0); ko.up.set(0, 0, -1); ko.lookAt(0.3, 0, 0);
  const bild3d = szenenBild(k3, 1200, 750);
  const bildOben = szenenBild(ko, 1400, Math.round(1400 * (B + 1.2) / (L + 2)));
  st.auswahl = alteAuswahl; zeichne();
  // Daten fürs Protokoll sammeln; den Text baut sim/protokoll.js
  const r = st.ergebnis, um = st.uebermass;
  const html = protokollHtml({
    fahrzeugName: f.name, ok: r.ok && um.ok && st.achs.ok, bild3d, bildOben, um, L,
    einheiten: r.ergebnisse.map((e) => ({ reihe: st.reihen.find((x) => x.ids.includes(e.id))?.nr, name: einheitName(e), masse: e.einheit.masse, mu: e.einheit.mu, richtungen: e.richtungen, standsicher: e.kippen.seitlich.ok && e.kippen.laengs.ok, ok: e.ok })),
    gurte: st.zustand.gurte.map((g) => ({ g, status: gurtStatus(g), winkel: r.gurte.find((x) => x.id === g.id)?.winkel, mittel: zurrmittel(g)?.name })),
    achsen: st.achs.achsen, stirnwand: r.stirnwandLast > 0 ? { last: r.stirnwandLast, max: r.stirnwandMax } : null,
    meldungen: [...r.hinweise.map((h) => h.text), ...um.meldungen.map((m) => m.text), ...st.achs.meldungen.map((m) => m.text)],
  });
  fenster.document.open();
  fenster.document.write(html);
  fenster.document.close();
}
$('protokoll-knopf').addEventListener('click', oeffneProtokoll);
