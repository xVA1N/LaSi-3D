// Fenster von unten: Grundgerüst, Eingabefelder, Werte übernehmen, Klicks im Fenster
import { freierGurtX, setzeUnterlage } from '../aktionen.js';
import { GURTTYPEN, LADEGUT, ZURRMITTEL_DIREKT } from '../daten.js';
import { schritt } from '../fahrt.js';
import { MU_RHM, fugenReibung, naechsterZurrpunkt } from '../modell.js';
import { aendere, aktualisiereBald, einheitVon, gurtStatus, objektStatus } from './anzeige.js';
import { css, mat } from './bausteine.js';
import { springe } from './bedienfeld.js';
import { oeffneBuchtBlatt, oeffneDirektBlatt, oeffneGurtBlatt, oeffneKopfBlatt, oeffneNetzgurtBlatt, oeffneObjektBlatt } from './blaetter.js';
import { starteFahrt } from './fahrtsim.js';
import { st } from './geteilt.js';
import { $, esc, zahl } from './hilfen.js';
import { gurtZiel, setzeKopfArt, neueBucht, neueDirektzurrung, neueKopfschlinge, neuerEinzelgurt, neuerGurt, neuesFuellmittel, neuesObjekt, setzeKeile, setzeNetz } from './hinzufuegen.js';
import { direktAbstand, fuehreAus, kopfAbstand, setzeDirekt } from './leiste.js';
import { steuerOben } from './szene.js';
import { starteUebung } from './uebung.js';
import { fahrzeug, gewaehlterGurt, gewaehltesObjekt, neueId, speichere } from './zustand.js';

// ---------- Fenster von unten ----------
export const blattHg = $('blatt'), blattInhalt = $('blatt-inhalt');
export function oeffneBlatt(html) {
  blattInhalt.innerHTML = html;
  blattHg.hidden = false;
  blattLage();
}
export function schliesseBlatt() { blattHg.hidden = true; blattInhalt.textContent = ''; }
blattHg.addEventListener('click', (ev) => { if (ev.target === blattHg) schliesseBlatt(); });
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') schliesseBlatt();
  // Strg/Cmd + Z: rückgängig, mit Umschalt oder Strg + Y: wiederholen (nicht in Eingabefeldern)
  if (!(ev.ctrlKey || ev.metaKey) || ev.target.closest('input, select, textarea')) return;
  if (ev.key.toLowerCase() === 'z') { ev.preventDefault(); springe(ev.shiftKey ? 1 : -1); }
  if (ev.key.toLowerCase() === 'y') { ev.preventDefault(); springe(1); }
});

export function stepper(feld, wert, { schritt, min, max, einheit = '', nk = 2, platzhalter = '' }) {
  const v = wert === '' ? '' : Number(wert).toFixed(nk);
  return `<div class="step" data-feld="${feld}" data-schritt="${schritt}" data-min="${min}" data-max="${max}" data-nk="${nk}">
    <button type="button" data-d="-1" aria-label="weniger">−</button>
    <input type="number" inputmode="decimal" step="any" value="${v}" placeholder="${platzhalter}" aria-label="${feld}">
    ${einheit ? `<span class="einh">${einheit}</span>` : ''}
    <button type="button" data-d="1" aria-label="mehr">+</button></div>`;
}
export const feld = (titel, inhalt) => `<div class="feld"><span>${titel}</span>${inhalt}</div>`;
export const fuss = (loeschen = true) => `<div class="fuss">${loeschen ? '<button type="button" class="gefahr" data-blatt="loeschen">Löschen</button>' : ''}<button type="button" data-blatt="fertig">Fertig</button></div>`;

// Farbe des Zurrmittels: Gurt orange, Kette metallisch, Rundschlinge/Hebeband nach WLL (EN 1492)
export const zurrmittel = (g) => { const t = ZURRMITTEL_DIREKT.find((x) => x.id === g.mittel); return t && t.lc === g.lc ? t : null; };
export function gurtMat(g) {
  const t = zurrmittel(g);
  if (t?.art === 'kette') return mat(t.farbe, { metalness: 0.7, roughness: 0.35 });
  return mat(t?.farbe ?? 0xe8901a, { roughness: 0.5 });
}

// Zurrmittel-Auswahl (Gurte, Zurrketten, Anschlagmittel) für LC
export const lcChips = (g, feld) => `<div class="chips" style="margin-top:6px">${ZURRMITTEL_DIREKT.map((t) => `<button type="button" data-zm="${t.id}" data-feld="${feld}" class="${(zurrmittel(g) ? zurrmittel(g).id === t.id : t.lc === g.lc && t.id.startsWith('gurt')) ? 'an' : ''}">${t.farbe && t.art === 'anschlag' ? `<i class="punkt" style="background:${css(t.farbe)}"></i>` : ''}${t.name} · ${t.lc} daN</button>`).join('')}</div>
  <p class="werte">Rundschlinge (Endlosschlinge) und Hebeband mit Schlaufen sind Anschlagmittel: als Zurrmittel LC = 2 × WLL. Farbe nach EN 1492.</p>`;

// Alle Fugen unter dem Teil bis zur Ladefläche mit Reibbeiwert; die schwächste zählt (verbänderte nicht)
export function fugenListe(o) {
  const lage = st.ergebnis.lage, tr = (a) => lage.get(a.id)?.traeger ?? null;
  const name = (a) => (a === o ? (o.typ === 'ladung' ? o.name.split(/[ ,]/)[0] : o.name) : a.typ === 'rhm' ? 'RHM' : a.typ === 'palette' ? 'EPAL' : a.name.split(/[ ,]/)[0]);
  const verbaendertUnter = (a) => { for (let t = tr(a); t; t = tr(t)) if (t.typ === 'palette' && t.verbaendert && !t.hochkant) return true; return false; };
  // RHM ist keine eigene Fuge: es liegt in der Fuge zwischen den beiden Teilen
  const fugen = [];
  for (let a = o.typ === 'rhm' ? null : o; a; ) {
    let t = tr(a), rhm = null;
    while (t && t.typ === 'rhm') { rhm = t; t = tr(t); }
    fugen.push({ text: `${name(a)} auf ${t ? name(t) : 'Ladefläche'}${rhm ? ', mit RHM' : ''}`, mu: rhm ? fugenReibung(a, rhm) : fugenReibung(a, t), fest: verbaendertUnter(a) });
    if (!t || t.typ === 'ladung') break;
    a = t;
  }
  const zaehlen = fugen.filter((f) => !f.fest);
  const min = Math.min(...zaehlen.map((f) => f.mu));
  const unterschied = zaehlen.some((f) => f.mu !== min);
  return `<table class="fugen">${fugen.map((f) => `<tr class="${!f.fest && unterschied && f.mu === min ? 'schwach' : ''}"><td>${esc(f.text)}</td><td>${f.fest ? 'verbändert' : `μ ${zahl(f.mu)}`}</td></tr>`).join('')}</table>
    ${zaehlen.length > 1 ? `<p class="werte">Es zählt die schwächste Fuge: μ = ${zahl(min)}.</p>` : ''}`;
}

export function blattLage() {
  const ziel = $('blatt-lage');
  if (!ziel || blattHg.hidden) return;
  const o = gewaehltesObjekt(), g = gewaehlterGurt();
  const s = o ? objektStatus(o) : g ? gurtStatus(g) : null;
  if (!s) { schliesseBlatt(); return; }
  const zusatz = o?.typ === 'rhm' ? ` · μ = ${zahl(MU_RHM)} für alles darauf` : '';
  ziel.textContent = s.text + zusatz;
  ziel.className = `lage ${s.ok ? 'gut' : 'schlecht'}`;
}

export function setzeWert(name, v) {
  const o = gewaehltesObjekt(), g = gewaehlterGurt();
  if (o) {
    if (name === 'rohrd') { o.b = v; o.h = v + (o.keile ? 0.1 : 0); }
    else if (name === 'durchmesser') { o.l = o.b = v; } else if (name === 'material') o.material = v; else o[name] = v;
    if (name === 'mu') { const c = blattInhalt.querySelector('[data-mu-auto]'); c?.classList.remove('an'); }
  } else if (g) {
    if (name === 'abstand') g.x = Math.round((fahrzeug().laenge / 2 - v) * 1000) / 1000;
    else if (name === 'zurrabstand') g.abstand = kopfAbstand(v);
    else if (name === 'ngx') g.x = Math.round((fahrzeug().laenge / 2 - v) * 100) / 100;
    else if (name === 'nga') {
      const x = fahrzeug().laenge / 2 - v;
      g.ankerX = Math.round(x * 20) / 20;
      blattInhalt.querySelector('[data-netzanker-auto]')?.classList.remove('an');
      // angezeigten Wert auf den tatsächlichen Zurrpunkt setzen (Raster 0,5 m)
      const feld = blattInhalt.querySelector('.step[data-feld="nga"] input');
      if (feld) feld.value = (fahrzeug().laenge / 2 - g.ankerX).toFixed(2);
    }
    else if (name === 'nl') g.l = v;
    else if (name === 'nb') g.b = v;
    else if (name === 'kopfhoehe') { const hf = st.ergebnis.gurte.find((i) => i.id === g.id)?.flaecheHoehe ?? 1; g.hoehe = Math.min(Math.max(v / hf, 0.1), 0.95); }
    else if (name === 'dlc') setzeDirekt(g, 'lc', v);
    else if (name === 'dabstand') setzeDirekt(g, 'abstand', direktAbstand(v));
    else if (name === 'anschlag') setzeDirekt(g, 'anschlag', v);
    else if (name === 'ankerab') g.ankerX = naechsterZurrpunkt(fahrzeug().laenge, fahrzeug().laenge / 2 - v);
    else g[name] = v;
    if (name === 'stf') { for (const r of blattInhalt.querySelectorAll('[data-range="stf"]')) r.value = v; for (const i of blattInhalt.querySelectorAll('[data-feld="stf"] input')) if (+i.value !== v) i.value = v; }
    if (name === 'stf' || name === 'lc') for (const c of blattInhalt.querySelectorAll('[data-gurttyp]')) { const t = GURTTYPEN.find((x) => x.id === c.dataset.gurttyp); c.classList.toggle('an', t.stf === g.stf && t.lc === g.lc); }
  }
  speichere();
  aktualisiereBald();
}

blattInhalt.addEventListener('click', (ev) => {
  const el = ev.target.closest('button');
  if (!el) return;
  const o = gewaehltesObjekt(), g = gewaehlterGurt();
  if (el.dataset.d) {
    const s = el.closest('.step'), input = s.querySelector('input');
    const { schritt, min, max, nk } = s.dataset;
    const v = Math.min(Math.max((+input.value || 0) + +el.dataset.d * +schritt, +min), +max);
    input.value = v.toFixed(+nk);
    setzeWert(s.dataset.feld, +input.value);
  } else if (el.dataset.blatt === 'fertig') schliesseBlatt();
  else if (el.dataset.blatt === 'loeschen') fuehreAus('loeschen');
  else if (el.dataset.blatt === 'alle-loeschen' && g) {
    st.zustand.gurte = st.zustand.gurte.filter((x) => x.gruppe !== g.gruppe);
    st.auswahl = null;
    schliesseBlatt();
    aendere();
  } else if (el.hasAttribute('data-alle')) {
    st.alleVierAn = !st.alleVierAn;
    el.classList.toggle('an', st.alleVierAn);
  }
  else if (el.dataset.unterlage && o) {
    setzeUnterlage(st.zustand.objekte, st.ergebnis.lage, o, el.dataset.unterlage, neueId);
    aendere();
    oeffneObjektBlatt();
  } else if (el.hasAttribute('data-mu-auto') && o) {
    o.mu = 0;
    aendere();
    oeffneObjektBlatt();
    blattInhalt.querySelector('details.mehr').open = true;
  } else if (el.hasAttribute('data-netzanker-auto') && g) {
    delete g.ankerX;
    aendere();
    oeffneNetzgurtBlatt();
  } else if (el.dataset.zm && g) {
    // Zurrmittel für Direkt-/Kopf-/Buchtlashing: nur LC übernehmen
    const t = ZURRMITTEL_DIREKT.find((x) => x.id === el.dataset.zm);
    if (el.dataset.feld === 'dlc') { setzeDirekt(g, 'lc', t.lc); setzeDirekt(g, 'mittel', t.id); } else { g.lc = t.lc; g.mittel = t.id; }
    aendere();
    if (g.art === 'kopf') oeffneKopfBlatt(); else if (g.art === 'bucht') oeffneBuchtBlatt(); else if (g.art === 'netzgurt') oeffneNetzgurtBlatt(); else oeffneDirektBlatt();
  } else if (el.dataset.gurttyp && g) {
    const t = GURTTYPEN.find((x) => x.id === el.dataset.gurttyp);
    g.stf = t.stf; g.lc = t.lc;
    aendere();
    oeffneGurtBlatt();
  } else if (el.hasAttribute('data-kantenschutz') && g) {
    g.kantenschutz = !g.kantenschutz;
    aendere();
    oeffneGurtBlatt();
  } else if (el.dataset.ratschen && g) {
    g.zweiRatschen = el.dataset.ratschen === '2';
    aendere();
    oeffneGurtBlatt();
  } else if (el.dataset.lage && o) {
    const maße = { liegend: [1.2, 0.8, 0.144, false], hochkant12: [0.144, 1.2, 0.8, true], hochkant08: [0.144, 0.8, 1.2, true] }[el.dataset.lage];
    [o.l, o.b, o.h, o.hochkant] = maße;
    aendere();
    oeffneObjektBlatt();
  } else if (el.hasAttribute('data-keile') && o) {
    o.keile = !o.keile;
    o.h = o.b + (o.keile ? 0.1 : 0);
    aendere();
    oeffneObjektBlatt();
  } else if (el.dataset.buchtseite && g) {
    g.seite = el.dataset.buchtseite;
    aendere();
    oeffneBuchtBlatt();
  } else if (el.dataset.ecke && g) {
    g.ecke = el.dataset.ecke;
    aendere();
    oeffneDirektBlatt();
  } else if (el.dataset.ankerseite && g) {
    g.ankerSeite = el.dataset.ankerseite;
    aendere();
    oeffneDirektBlatt();
  } else if (el.dataset.seite && g) {
    g.seite = el.dataset.seite;
    aendere();
    oeffneKopfBlatt();
  } else if (el.hasAttribute('data-verteiler')) {
    st.verteilerAn = el.dataset.verteiler === 'epal';
    for (const c of blattInhalt.querySelectorAll('[data-verteiler]')) c.classList.toggle('an', c === el);
  } else if (el.dataset.kopfart && g) {
    setzeKopfArt(g, el.dataset.kopfart);
    oeffneKopfBlatt();
  } else if (el.dataset.neu) {
    const art = el.dataset.neu, sel = gewaehltesObjekt();
    schliesseBlatt();
    if (art === 'nieder') {
      const ziel = gurtZiel(sel).ladung;
      const e = ziel ? einheitVon(ziel) : st.ergebnis.ergebnisse.find((x) => x.gurte.length === 0);
      neuerGurt(e ? freierGurtX(st.zustand.gurte, e.einheit.f) : st.ansicht === 'oben' ? steuerOben.target.x : 0);
    } else {
      const { ladung } = gurtZiel(sel);
      if (ladung && art === 'bucht') neueBucht(ladung);
      else if (ladung && art === 'frei') neuerEinzelgurt(ladung);
      else if (ladung && (art === 'diagonal' || art === 'schraeg')) neueDirektzurrung(ladung, art);
      else if (ladung) neueKopfschlinge(ladung, art === 'kopf-hinten' ? 'hinten' : 'vorne');
    }
  } else if (el.dataset.fahrt) {
    starteFahrt(el.dataset.fahrt);
  } else if (el.dataset.uebung) {
    starteUebung(el.dataset.uebung);
  } else if (el.dataset.hilfsmittel) {
    schliesseBlatt();
    const art = el.dataset.hilfsmittel;
    if (art === 'europalette') $('palette-neu').click();
    else if (art === 'rhm') $('rhm-neu').click();
    else if (art === 'holzkeile') setzeKeile();
    else if (art === 'lasinetz') setzeNetz();
    else neuesFuellmittel(art);
  } else if (el.dataset.ladegut) {
    schliesseBlatt();
    neuesObjekt(LADEGUT.find((v) => v.art === el.dataset.ladegut));
  }
});
blattInhalt.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.range) { setzeWert(el.dataset.range, +el.value); return; }
  if (el.dataset.feld === 'material') { setzeWert('material', el.value); return; }
  const s = el.closest('.step');
  if (!s || el.value === '') return;
  const v = +el.value;
  if (Number.isFinite(v) && v >= +s.dataset.min && v <= +s.dataset.max) setzeWert(s.dataset.feld, v);
});
