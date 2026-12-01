// Bedienfeld: Fahrzeug, Nutzlast, Zurrpunkte, Knöpfe, Anzeige-Schalter, Teilwahl beim Zug
import { ohneRhm, setzeUnterlage, stapelPlatz, stellplaetze, unterlage } from '../aktionen.js';
import { FAHRZEUGE, HILFSMITTEL, ladeflaeche } from '../daten.js';
import { pruefe } from '../modell.js';
import { GRENZEN } from '../uebermass.js';
import { aendere, aktualisiere, aktualisiereBald } from './anzeige.js';
import { oeffneGurtWahl, oeffneHilfsmittel, oeffneKatalog } from './blaetter.js';
import { beendeFahrt, fahrt, oeffneFahrtWahl, starteFahrt } from './fahrtsim.js';
import { st } from './geteilt.js';
import { $, esc, zahl } from './hilfen.js';
import { freieStelle, neuesObjekt, zeigeImBild } from './hinzufuegen.js';
import { baueFahrzeug, behaelter } from './szene.js';
import { epalVorlage, freiePlaetze, neueEpal, setzePlatzMuster } from './zeichnen.js';
import { setzeAnsicht } from './ziehen.js';
import { SPEICHER, anzeige, fahrzeug, fahrzeugBasis, gewaehltesObjekt, neueId, neuerZustand, objekt, speichere, verlauf, zeigeVerlauf, zurrpunkt } from './zustand.js';

// Zwischen Motorwagen und Anhänger wechseln: aktuelle Ladung ablegen, die andere holen
export function wechsleTeil(teil) {
  const f = fahrzeugBasis();
  if (!f.teile || teil === st.zustand.teil) return;
  st.zustand.teile = { ...(st.zustand.teile ?? {}), [st.zustand.teil ?? f.teile[0].teil]: { objekte: st.zustand.objekte, gurte: st.zustand.gurte } };
  st.zustand.nutzlast = 0; // Nutzlast gilt je Ladefläche
  const neu = st.zustand.teile[teil] ?? { objekte: [], gurte: [] };
  delete st.zustand.teile[teil];
  Object.assign(st.zustand, { teil, objekte: neu.objekte, gurte: neu.gurte });
  st.auswahl = null;
  speichere();
  baueFahrzeug();
  aktualisiere();
  zeigeNutzlast();
}
// Umschalter Motorwagen/Anhänger (nur bei Zügen), mit Prüfergebnis der anderen Ladefläche
export function zeigeTeilwahl() {
  const f = fahrzeugBasis(), el = $('teilwahl');
  if (!f.teile) { el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = f.teile.map((t) => {
    const aktiv = t.teil === (st.zustand.teil ?? f.teile[0].teil);
    let ok = st.ergebnis?.ok;
    if (!aktiv) {
      const daten = st.zustand.teile?.[t.teil] ?? { objekte: [], gurte: [] };
      ok = pruefe({ ...daten, flaeche: { ...ladeflaeche(f, t.teil), nutzlast: ladeflaeche(f, t.teil).nutzlast } }).ok;
    }
    return `<button type="button" data-teil="${t.teil}" class="${aktiv ? 'an' : ''}">${ok ? '✓' : '✗'} ${esc(t.teilName)}</button>`;
  }).join('');
}

// Einen Schritt zurück bzw. wieder vor
export function springe(richtung) {
  const von = richtung < 0 ? verlauf.zurueck : verlauf.vor, nach = richtung < 0 ? verlauf.vor : verlauf.zurueck;
  if (!von.length) return;
  nach.push(verlauf.letzter);
  verlauf.letzter = von.pop();
  const alt = st.zustand;
  st.zustand = JSON.parse(verlauf.letzter);
  try { localStorage.setItem(SPEICHER, verlauf.letzter); } catch { /* egal */ }
  if (st.auswahl && !(st.auswahl.art === 'objekt' ? st.zustand.objekte : st.zustand.gurte).some((x) => x.id === st.auswahl.id)) st.auswahl = null;
  const fahrzeugAnders = alt.fahrzeugId !== st.zustand.fahrzeugId || alt.teil !== st.zustand.teil;
  if (fahrzeugAnders) { $('fahrzeug').value = fahrzeugBasis().id; baueFahrzeug(); }
  zeigeNutzlast(); zeigeZurrpunkt();
  aktualisiere();
  zeigeVerlauf();
}

// ---------- Bedienfeld ----------
$('fahrzeug').innerHTML = FAHRZEUGE.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join('');
$('fahrzeug').value = fahrzeugBasis().id;
export const zeigeNutzlast = () => { $('nutzlast').value = st.zustand.nutzlast > 0 ? st.zustand.nutzlast : fahrzeug().nutzlast; };
export function zeigeZurrpunkt() {
  const z = zurrpunkt();
  $('zp-art').value = z.art;
  if (document.activeElement !== $('zp-lc')) $('zp-lc').value = z.lc;
  if (document.activeElement !== $('zp-wll')) $('zp-wll').value = z.wll ?? 9.5;
  $('zp-lc-feld').hidden = z.art === 'winkel';
  $('zp-wll-feld').hidden = z.art !== 'winkel';
  $('zp-info').textContent = z.art === 'winkel'
    ? `LC = 2 × WLL = ${zahl(z.lc, 0)} daN. Belastungswinkel (Abweichung von senkrecht): bis 45° 70 %, bis 90° 50 %.`
    : z.art === 'schiene' ? `LC je Position ${zahl(z.lc, 0)} daN. Gurte können an jeder Stelle der Schiene sitzen, höchstens 3 je Meter.`
    : `LC je Zurrpunkt ${zahl(z.lc, 0)} daN (EN 12640: über 12 t 2000 daN, 7,5–12 t 1000 daN, 3,5–7,5 t 800 daN). Raster 0,5 m.`;
}
$('zp-art').addEventListener('change', () => {
  const art = $('zp-art').value;
  st.zustand.zurrpunkt = art === 'winkel' ? { art, wll: 9.5, lc: 19000 } : art === 'schiene' ? { art, lc: fahrzeug().zurrpunktLC ?? 2000 } : null;
  zeigeZurrpunkt(); speichere(); aktualisiere();
});
$('zp-lc').addEventListener('input', () => { const v = +$('zp-lc').value; if (v > 0) { st.zustand.zurrpunkt = { art: $('zp-art').value, lc: v }; zeigeZurrpunkt(); speichere(); aktualisiereBald(); } });
$('zp-wll').addEventListener('input', () => { const v = +$('zp-wll').value.replace(',', '.'); if (v > 0) { st.zustand.zurrpunkt = { art: 'winkel', wll: v, lc: Math.round(v * 2000) }; zeigeZurrpunkt(); speichere(); aktualisiereBald(); } });
$('fahrzeug').addEventListener('change', () => {
  // anderes Fahrzeug: Beispielbeladung dafür (bei Zügen für beide Ladeflächen)
  st.zustand = neuerZustand($('fahrzeug').value);
  st.auswahl = null;
  zeigeZurrpunkt(); zeigeNutzlast(); speichere(); baueFahrzeug(); aktualisiere(); zeigeTeilwahl();
});
$('teilwahl').addEventListener('click', (ev) => { const t = ev.target.closest('[data-teil]')?.dataset.teil; if (t) wechsleTeil(t); });
$('nutzlast').addEventListener('input', () => { const v = +$('nutzlast').value; if (v > 0) { st.zustand.nutzlast = v; speichere(); aktualisiereBald(); } });
zeigeNutzlast();
zeigeZurrpunkt();
$('ladegut-neu').addEventListener('click', oeffneKatalog);
$('rueckgaengig').addEventListener('click', () => springe(-1));
$('wiederholen').addEventListener('click', () => springe(1));
$('hilfsmittel-neu').addEventListener('click', oeffneHilfsmittel);
$('fahrt-knopf').addEventListener('click', oeffneFahrtWahl);
// Augen-Knopf oben: Menü mit den Anzeige-Schaltern
$('anzeige-knopf').addEventListener('click', (ev) => {
  ev.stopPropagation();
  const menue = $('anzeigemenue');
  menue.hidden = !menue.hidden;
  $('anzeige-knopf').setAttribute('aria-expanded', String(!menue.hidden));
  $('anzeige-knopf').classList.toggle('an', !menue.hidden);
});
document.addEventListener('pointerdown', (ev) => {
  if (!$('anzeigemenue').hidden && !ev.target.closest('#anzeigemenue, #anzeige-knopf')) { $('anzeigemenue').hidden = true; $('anzeige-knopf').classList.remove('an'); }
});
$('anzeige').addEventListener('click', (ev) => {
  const k = ev.target.closest('[data-anzeige]')?.dataset.anzeige;
  if (!k) return;
  if (k === 'schwerpunkt') {
    st.zeigeSchwerpunkt = !st.zeigeSchwerpunkt;
    try { localStorage.setItem('lasi3d-schwerpunkt', st.zeigeSchwerpunkt ? 'an' : 'aus'); } catch { /* egal */ }
  } else {
    anzeige[k] = !anzeige[k];
    try { localStorage.setItem('lasi3d-anzeige', JSON.stringify(anzeige)); } catch { /* egal */ }
  }
  aktualisiere();
});
$('fahrtband').addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-fahrt-aktion]')?.dataset.fahrtAktion;
  if (a === 'nochmal') starteFahrt(fahrt.k);
  if (a === 'andere') { beendeFahrt(); oeffneFahrtWahl(); }
  if (a === 'ende') beendeFahrt();
});
// + EPAL: freier Stellplatz, sonst freie Stelle; ist alles voll, oben auf den ersten EPAL-Stapel (bis 4 m Gesamthöhe)
$('palette-neu').addEventListener('click', () => {
  const frei = freiePlaetze()[0];
  const fertig = (o) => { st.auswahl = st.platzMuster ? null : { art: 'objekt', id: o.id }; aendere(); zeigeImBild(o.x); };
  if (frei) { fertig(neueEpal(frei)); return; }
  const v = epalVorlage();
  if (!st.platzMuster && freieStelle(v.l, v.b)) { neuesObjekt(v); return; }
  const plaetze = stellplaetze(fahrzeug(), st.platzMuster ?? 'laengs');
  const stapel = stapelPlatz(plaetze, st.zustand.objekte, st.ergebnis.lage, GRENZEN.hoehe - fahrzeug().hoehe);
  if (stapel) fertig(neueEpal(stapel.platz));
  else neuesObjekt(v);
});
$('plaetze-knopf').addEventListener('click', () => { setzePlatzMuster(st.platzMuster ? null : 'laengs'); if (st.platzMuster && st.ansicht !== 'oben') setzeAnsicht('oben'); });
$('platzleiste').addEventListener('click', (ev) => {
  const m = ev.target.closest('[data-muster]')?.dataset.muster;
  const a = ev.target.closest('[data-platz-aktion]')?.dataset.platzAktion;
  if (m) setzePlatzMuster(m);
  if (a === 'fertig') setzePlatzMuster(null);
  if (a === 'fuellen') { for (const p of freiePlaetze()) neueEpal(p); st.auswahl = null; aendere(); }
});
// + RHM: unter das ausgewählte Ladegut bzw. die ausgewählte Palette legen, sonst an die nächste freie Stelle
$('rhm-neu').addEventListener('click', () => {
  const sel = gewaehltesObjekt();
  if (sel && sel.typ !== 'rhm' && !sel.hochkant) {
    // bei Ladung auf einer Palette kommt das RHM unter die Palette
    const u = unterlage(st.zustand.objekte, st.ergebnis.lage, sel);
    const ziel = u.art === 'palette' && !u.geteilt ? u.kette[0] : sel;
    const uz = unterlage(st.zustand.objekte, st.ergebnis.lage, ziel);
    // hat es schon RHM, geht es beim nächsten Teil ohne RHM weiter
    if (!uz.geteilt && uz.art !== 'ladung' && !uz.art.includes('matte')) {
      setzeUnterlage(st.zustand.objekte, st.ergebnis.lage, ziel, uz.art === 'palette' ? 'palette-matte' : 'matte', neueId);
      aendere();
      return;
    }
  }
  // sonst unter das erste Teil auf der Ladefläche, das noch kein RHM hat
  const ziel = ohneRhm(st.zustand.objekte, st.ergebnis.lage)[0];
  if (ziel) {
    setzeUnterlage(st.zustand.objekte, st.ergebnis.lage, ziel, 'matte', neueId);
    aendere();
    zeigeImBild(ziel.x);
    return;
  }
  neuesObjekt(HILFSMITTEL.find((v) => v.art === 'rhm'));
});
$('gurt-neu').addEventListener('click', oeffneGurtWahl);
$('ergebnis').addEventListener('click', (ev) => {
  const id = ev.target.closest('[data-waehle]')?.dataset.waehle;
  if (!id) return;
  st.auswahl = { art: 'objekt', id };
  aktualisiere();
  zeigeImBild(objekt(id).x);
  behaelter.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('beispiel').addEventListener('click', () => { st.zustand = neuerZustand(st.zustand.fahrzeugId); st.auswahl = null; baueFahrzeug(false); aendere(); });
$('leeren').addEventListener('click', () => {
  if (!confirm('Alle Ladung, Hilfsmittel und Gurte entfernen?')) return;
  st.zustand.objekte = []; st.zustand.gurte = []; st.auswahl = null; aendere();
});
