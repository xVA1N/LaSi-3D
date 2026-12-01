// Übungsaufgaben im Simulator
import { FAHRZEUGE } from '../daten.js';
import { UEBUNGEN, sterne, zaehleGurte } from '../uebungen.js';
import { band } from './bausteine.js';
import { fuss, oeffneBlatt, schliesseBlatt } from './fenster.js';
import { st } from './geteilt.js';
import { $, esc } from './hilfen.js';
import { uebernimm } from './speichern.js';

// ---------- Übungsaufgaben ----------
export let uebung = null; // { u, tipp, ergebnis }
export function oeffneUebungen() {
  oeffneBlatt(`<h3 id="blatt-titel">Übungsaufgabe wählen</h3>
    <div class="uebungsliste">${UEBUNGEN.map((u) => `<button type="button" data-uebung="${u.id}">${esc(u.titel)}<small>${esc(u.stufe)} · ${esc(u.text)}</small></button>`).join('')}</div>
    <p class="werte">Die aktuelle Beladung wird ersetzt. Mit ↶ kommst du zurück, unter „Speichern“ kannst du sie vorher sichern.</p>${fuss(false)}`);
}
export function starteUebung(id) {
  const u = UEBUNGEN.find((x) => x.id === id);
  if (!u) return;
  const f = FAHRZEUGE.find((x) => x.id === u.fahrzeugId);
  const b = u.start();
  const z = { fahrzeugId: u.fahrzeugId, objekte: b.objekte, gurte: b.gurte };
  if (f.teile) { z.teil = u.teil ?? f.teile[0].teil; z.teile = Object.fromEntries(f.teile.filter((t) => t.teil !== z.teil).map((t) => [t.teil, { objekte: [], gurte: [] }])); }
  uebung = { u, tipp: false, ergebnis: null };
  $('uebungsband').classList.remove('klein');
  schliesseBlatt();
  uebernimm(z);
  zeigeUebung();
}
export function uebungGeloest() { return st.ergebnis.ok && st.uebermass.ok && st.achs.ok; }
export function zeigeUebung() {
  const band = $('uebungsband');
  if (!uebung) { band.hidden = true; return; }
  const { u } = uebung;
  band.hidden = false;
  const e = uebung.ergebnis;
  band.innerHTML = `<b>★ ${esc(u.titel)}</b><p>${esc(u.text)}</p>
    ${uebung.tipp ? `<p class="tipp-text">💡 ${esc(u.tipp)}</p>` : ''}
    <div class="knoepfe"><button type="button" data-ue="pruefen">Prüfen</button><button type="button" class="leise" data-ue="tipp">Tipp</button>
      <button type="button" class="leise" data-ue="loesung">Lösung zeigen</button><button type="button" class="leise" data-ue="klein">${band.classList.contains('klein') ? 'Mehr' : 'Weniger'}</button><button type="button" class="leise" data-ue="ende">Beenden</button></div>
    ${e ? `<div class="ergebnis ${e.ok ? 'gut' : 'schlecht'}">${e.text}</div>` : ''}`;
}
$('uebungsband').addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-ue]')?.dataset.ue;
  if (!a || !uebung) return;
  if (a === 'tipp') { uebung.tipp = !uebung.tipp; $('uebungsband').classList.remove('klein'); }
  if (a === 'klein') $('uebungsband').classList.toggle('klein');
  if (a === 'ende') { uebung = null; zeigeUebung(); return; }
  if (a === 'loesung') {
    if (!confirm('Musterlösung anzeigen? Deine Beladung wird ersetzt (mit ↶ zurück).')) return;
    const b = uebung.u.loesung();
    uebernimm({ ...st.zustand, objekte: b.objekte, gurte: b.gurte });
    uebung.ergebnis = { ok: true, text: `Musterlösung mit ${zaehleGurte(b.gurte)} Zurrmitteln.` };
  }
  if (a === 'pruefen') {
    if (uebungGeloest()) {
      const st = sterne(uebung.u, st.zustand.gurte);
      uebung.ergebnis = { ok: true, text: `✓ Gelöst! ${'★'.repeat(st)}${'☆'.repeat(3 - st)} · ${zaehleGurte(st.zustand.gurte)} ${zaehleGurte(st.zustand.gurte) === 1 ? 'Zurrmittel' : 'Zurrmittel'}${st < 3 ? ` – für 3 Sterne höchstens ${uebung.u.sterne.gurte[0]}` : ''}` };
    } else {
      const offen = st.ergebnis.ergebnisse.filter((x) => !x.ok).length;
      const teile = [offen ? `${offen} Einheit${offen === 1 ? '' : 'en'} nicht gesichert` : '', st.ergebnis.hinweise.filter((h) => h.art !== 'gurt').length ? 'Mängel bei Gurten oder Hilfsmitteln' : '', st.uebermass.ok ? '' : 'Gewicht/Maße', st.achs.ok ? '' : 'Achslasten'].filter(Boolean);
      uebung.ergebnis = { ok: false, text: `✗ Noch nicht: ${teile.join(' · ')}. Details unter „Prüfung“.` };
    }
  }
  zeigeUebung();
});
$('uebung-knopf').addEventListener('click', oeffneUebungen);
// Startseite → „Übungsaufgaben“
export const uebungAusLink = () => { if (location.hash === '#uebung') { history.replaceState(null, '', `${location.pathname}${location.search}#3d`); oeffneUebungen(); } };
window.addEventListener('hashchange', uebungAusLink);
setTimeout(uebungAusLink, 0);
