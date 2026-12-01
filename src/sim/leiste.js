// Leiste am ausgewählten Teil (Knöpfe, Verschieben, Aktionen)
import { anWand, bandPalette, bewegGruppe, freierGurtX, stufeSetzen, ueberschneidung, unterlage, vereinigung, verschiebe, zentriere } from '../aktionen.js';
import { GURTTYPEN, istBalken, istLueckenfueller } from '../daten.js';
import { fussabdruck, naechsterZurrpunkt, pruefe } from '../modell.js';
import { aendere, aktualisiere, einheitVon, gurtStatus, objektStatus } from './anzeige.js';
import { band } from './bausteine.js';
import { oeffneBuchtBlatt, oeffneDirektBlatt, oeffneGurtBlatt, oeffneGurtWahl, oeffneKopfBlatt, oeffneNetzBlatt, oeffneNetzgurtBlatt, oeffneObjektBlatt } from './blaetter.js';
import { fahrt } from './fahrtsim.js';
import { schliesseBlatt, zurrmittel } from './fenster.js';
import { st } from './geteilt.js';
import { $, SEITE, ZURRART, esc, zahl } from './hilfen.js';
import { freieStelle } from './hinzufuegen.js';
import { fahrzeug, flaeche, gewaehlterGurt, gewaehltesObjekt, neueId, reihenGruppe } from './zustand.js';

// ---------- Leiste am ausgewählten Teil ----------
export function zeigeLeiste() {
  const leiste = $('leiste');
  const o = gewaehltesObjekt(), g = gewaehlterGurt(), reihe = reihenGruppe();
  if ((!o && !g && !reihe.length) || fahrt || st.platzMuster) { leiste.hidden = true; return; }
  leiste.hidden = false;
  const knopf = (aktion, symbol, text, extra = '') => `<button type="button" data-aktion="${aktion}" ${extra}><em>${symbol}</em>${text}</button>`;
  let status;
  if (reihe.length) {
    // ganze Ladereihe: gemeinsam verschieben, an die Wand, mittig, Gurt darüber
    const nr = st.reihen.find((r) => r.ids.some((id) => st.auswahl.ids.includes(id)))?.nr;
    const masse = reihe.reduce((s2, x) => s2 + (x.masse || 0), 0);
    $('leiste-titel').textContent = `LR${nr ?? ''} · ganze Reihe · ${st.auswahl.ids.length} ${st.auswahl.ids.length === 1 ? 'Einheit' : 'Einheiten'} · ${zahl(masse, 0)} kg`;
    $('pad').classList.remove('nur-laengs');
    $('pad').hidden = false;
    $('leiste-knoepfe').classList.add('vier');
    $('leiste-knoepfe').innerHTML = knopf('anwand', '⇧', 'An Wand') + knopf('mitte', '⇹', 'Mitte') + knopf('gurt', '⇵', 'Gurt +') + knopf('einzeln', '◻', 'Einzeln')
      + knopf('loeschen', '🗑', 'Reihe löschen', 'class="rot"');
    const ok = st.auswahl.ids.every((id) => st.ergebnis.ergebnisse.find((e) => e.id === id)?.ok);
    $('leiste-status').textContent = ok ? '✓ alle Einheiten der Reihe gesichert' : '✗ nicht alle Einheiten der Reihe gesichert';
    $('leiste-status').className = ok ? 'gut' : 'schlecht';
    return;
  }
  if (o) {
    status = objektStatus(o);
    const lr = st.reihen.find((r) => r.ids.includes(einheitVon(o)?.id));
    // „LR…“ antippen wählt die ganze Ladereihe
    $('leiste-titel').innerHTML = `${lr ? `<button type="button" class="lr-knopf" data-aktion="reihe" title="Ganze Ladereihe auswählen">LR${lr.nr} ▸ Reihe</button> ` : ''}${esc(o.typ === 'rhm' ? o.name : `${o.name} · ${zahl(o.masse, 0)} kg`)}`;
    $('pad').classList.remove('nur-laengs');
    $('pad').hidden = false;
    $('leiste-knoepfe').classList.add('vier');
    const band = bandPalette(st.zustand.objekte, st.ergebnis.lage, o);
    if (o.typ === 'fuell') $('leiste-knoepfe').innerHTML = (istLueckenfueller(o) ? knopf('anwand', '⇧', 'An Wand') + knopf('mitte', '⇹', 'Mitte') : '')
      + knopf('bearbeiten', '✎', 'Bearbeiten') + knopf('kopieren', '⧉', 'Kopieren') + knopf('loeschen', '🗑', 'Löschen', 'class="rot"');
    else $('leiste-knoepfe').innerHTML = knopf('anwand', '⇧', 'An Wand') + knopf('mitte', '⇹', 'Mitte') + knopf('drehen', '⟳', 'Drehen', o.form === 'zylinder' || istBalken(o) ? 'disabled' : '')
      + (band ? knopf('verband', '▥', band.verbaendert ? 'Band lösen' : 'Verbändern', band.verbaendert ? 'class="an"' : '')
        : o.art === 'europalette' ? knopf('hochkant', o.hochkant ? '⤓' : '⤒', o.hochkant ? 'Hinlegen' : 'Hochkant', traegtLast(o) ? 'disabled title="Erst die Ladung herunternehmen"' : '') : '')
      + knopf('gurt', '⇵', 'Gurt +', o.typ === 'rhm' || o.typ === 'fuell' ? 'disabled' : '') + knopf('bearbeiten', '✎', 'Bearbeiten') + knopf('kopieren', '⧉', 'Kopieren') + knopf('loeschen', '🗑', 'Löschen', 'class="rot"');
  } else {
    status = gurtStatus(g);
    const mittel = zurrmittel(g) ? ` · ${zurrmittel(g).name}` : '';
    $('leiste-titel').textContent = g.art === 'netz' ? `LaSi-Netz · ${zahl(g.l, 2)} × ${zahl(g.b, 2)} m` : g.art === 'netzgurt' ? `Netzgurt (Paar) · ${zahl(g.stf, 0)} daN` : g.art === 'kopf' ? `Kopfschlinge ${SEITE[g.seite]}${mittel} · LC ${zahl(g.lc, 0)} daN`
      : g.art === 'direkt' ? `${ZURRART[g.variante]}${mittel} · LC ${zahl(g.lc, 0)} daN`
      : g.art === 'bucht' ? `Buchtlashing${mittel} · LC ${zahl(g.lc, 0)} daN` : `Zurrgurt · ${zahl(g.stf, 0)} daN`;
    $('pad').classList.add('nur-laengs');
    $('leiste-knoepfe').classList.remove('vier');
    $('pad').hidden = g.art === 'netzgurt';
    $('leiste-knoepfe').classList.toggle('vier', g.art === 'netzgurt');
    if (g.art === 'netzgurt') $('leiste-knoepfe').innerHTML = knopf('ng-oben-vor', '▲', 'Oben vor') + knopf('ng-unten-vor', '▲', 'Unten vor') + knopf('bearbeiten', '✎', 'Bearbeiten') + knopf('kopieren', '⧉', 'Kopieren')
      + knopf('ng-oben-zur', '▼', 'Oben zurück') + knopf('ng-unten-zur', '▼', 'Unten zurück') + knopf('ng-auto', '↺', 'Auto', g.ankerX == null ? 'disabled' : '') + knopf('loeschen', '🗑', 'Löschen', 'class="rot"');
    else if (g.art === 'netz') $('leiste-knoepfe').innerHTML = knopf('netzgurt', '⇵', 'Gurt +') + knopf('bearbeiten', '✎', 'Bearbeiten') + knopf('loeschen', '🗑', 'Löschen', 'class="rot"');
    else $('leiste-knoepfe').innerHTML = knopf('bearbeiten', '✎', 'Bearbeiten') + (g.art === 'kopf' || g.art === 'direkt' || g.art === 'bucht' ? '' : knopf('kopieren', '⧉', 'Kopieren')) + knopf('loeschen', '🗑', 'Löschen', 'class="rot"');
  }
  $('leiste-status').textContent = status.text;
  $('leiste-status').className = status.ok ? 'gut' : 'schlecht';
}

// Änderung an Teilen nur übernehmen, wenn danach nichts ineinander ragt (war es vorher schon so, nicht blockieren)
export function ohneUeberschneidung(gruppe, aendern) {
  const ids = new Set(gruppe.map((a) => a.id));
  const vorher = gruppe.map((a) => ({ a, x: a.x, z: a.z, drehung: a.drehung }));
  const schonVorher = ueberschneidung(st.zustand.objekte, ids);
  aendern();
  if (schonVorher || !ueberschneidung(st.zustand.objekte, ids)) return true;
  for (const v of vorher) Object.assign(v.a, { x: v.x, z: v.z, drehung: v.drehung });
  return false;
}
export const SCHRITT = 0.05;
export const traegtLast = (o) => st.zustand.objekte.some((a) => st.ergebnis.lage.get(a.id)?.traeger?.id === o.id);
export const direktAbstand = (v) => Math.round(Math.min(Math.max(v, 0), 4) * 100) / 100;
st.alleVierAn = true;
// Wert eines Direktzurrgurts setzen, auf Wunsch für alle Gurte derselben Zurrung
export function setzeDirekt(g, name, wert) {
  for (const x of st.zustand.gurte) if (x === g || (st.alleVierAn && x.gruppe && x.gruppe === g.gruppe)) x[name] = wert;
}
export const kopfAbstand = (v) => Math.round(Math.min(Math.max(v, 0.2), 8) * 100) / 100;
$('pad').addEventListener('click', (ev) => {
  const schub = ev.target.closest('[data-schub]')?.dataset.schub;
  if (!schub) return;
  const [quer, laengs] = schub.split(',').map(Number);
  const o = gewaehltesObjekt(), g = gewaehlterGurt();
  if (st.auswahl?.art === 'reihe') { bewegeReihe(laengs * SCHRITT, quer * SCHRITT); aendere(); return; }
  if (o) {
    const { gruppe: vorGruppe } = bewegGruppe(st.zustand.objekte, st.ergebnis.lage, o);
    ohneUeberschneidung(vorGruppe, () => verschiebe(st.zustand.objekte, st.ergebnis.lage, o, laengs * SCHRITT, quer * SCHRITT, fahrzeug()));
    const { gruppe, wurzel } = bewegGruppe(st.zustand.objekte, st.ergebnis.lage, o);
    stufeSetzen(st.zustand.objekte, gruppe, wurzel);
  }
  if (g?.art === 'kopf') g.abstand = kopfAbstand(g.abstand + laengs * SCHRITT * (g.seite === 'vorne' ? -1 : 1));
  else if (g?.art === 'bucht') g.x = Math.round(Math.min(Math.max(g.x + laengs * SCHRITT, -fahrzeug().laenge / 2), fahrzeug().laenge / 2) * 1000) / 1000;
  else if (g?.art === 'direkt' && g.ankerX != null) g.ankerX = naechsterZurrpunkt(fahrzeug().laenge, g.ankerX + laengs * 0.5);
  else if (g?.art === 'direkt') setzeDirekt(g, 'abstand', direktAbstand(g.abstand + laengs * SCHRITT * (g.ecke[0] === 'v' ? 1 : -1)));
  else if (g) { const L = fahrzeug().laenge / 2; g.x = Math.round(Math.min(Math.max(g.x + laengs * SCHRITT, -L), L) * 1000) / 1000; }
  aendere();
});

$('leiste-titel').addEventListener('click', (ev) => {
  const aktion = ev.target.closest('[data-aktion]')?.dataset.aktion;
  if (aktion) fuehreAus(aktion);
});
$('leiste-knoepfe').addEventListener('click', (ev) => {
  const aktion = ev.target.closest('[data-aktion]')?.dataset.aktion;
  if (aktion) fuehreAus(aktion);
});

// Reihe um dx/dz verschieben; nicht durch die Stirnwand, nicht in andere Teile
export function bewegeReihe(dx, dz) {
  const gruppe = reihenGruppe();
  const L = fahrzeug().laenge / 2;
  // Niederzurrgurte, die nur über dieser Reihe liegen, wandern mit
  const ids = new Set(st.auswahl.ids);
  const mit = st.zustand.gurte.filter((k) => k.art == null && (st.ergebnis.gurte.find((i) => i.id === k.id)?.getroffen ?? []).every((e) => ids.has(e)) && (st.ergebnis.gurte.find((i) => i.id === k.id)?.getroffen ?? []).length);
  let kx = 0;
  const ok = ohneUeberschneidung(gruppe, () => {
    const x1 = Math.max(...gruppe.map((a) => fussabdruck(a).x1));
    kx = Math.min(dx, L - x1);
    for (const a of gruppe) { a.x = Math.round((a.x + kx) * 1000) / 1000; a.z = Math.round((a.z + dz) * 1000) / 1000; }
  });
  if (ok) for (const k of mit) k.x = Math.round((k.x + kx) * 1000) / 1000;
  if (ok) st.ergebnis = pruefe({ ...st.zustand, flaeche: flaeche() });
  return ok;
}
export function fuehreAus(aktion) {
  const o = gewaehltesObjekt(), g = gewaehlterGurt();
  const L = fahrzeug().laenge;
  if (aktion === 'reihe' && o) {
    const lr = st.reihen.find((r) => r.ids.includes(einheitVon(o)?.id));
    if (lr) { st.auswahl = { art: 'reihe', ids: [...lr.ids] }; aktualisiere(); }
    return;
  }
  if (st.auswahl?.art === 'reihe') {
    const gruppe = reihenGruppe();
    if (aktion === 'einzeln') st.auswahl = { art: 'objekt', id: st.auswahl.ids[0] };
    if (aktion === 'anwand') {
      // in 1-cm-Schritten nach vorne, bis Stirnwand oder Ladung davor erreicht ist
      const vorn = () => Math.max(...reihenGruppe().map((a) => fussabdruck(a).x1));
      for (let n = 0; n < 1500; n++) { const v = vorn(); if (!bewegeReihe(0.01, 0) || vorn() - v < 1e-6) break; }
    }
    if (aktion === 'mitte') {
      const fs = gruppe.map(fussabdruck), mitte = (Math.min(...fs.map((f) => f.z0)) + Math.max(...fs.map((f) => f.z1))) / 2;
      bewegeReihe(0, -mitte);
    }
    if (aktion === 'gurt') {
      const fs = gruppe.map(fussabdruck);
      const x = freierGurtX(st.zustand.gurte.filter((k) => k.art == null), { x0: Math.min(...fs.map((f) => f.x0)), x1: Math.max(...fs.map((f) => f.x1)) });
      const typ = GURTTYPEN.find((t) => t.id === 'langhebel');
      st.zustand.gurte.push({ id: neueId('g'), x, stf: typ.stf, lc: typ.lc, zweiRatschen: false });
    }
    if (aktion === 'loeschen') {
      const weg = new Set(gruppe.map((a) => a.id));
      st.zustand.objekte = st.zustand.objekte.filter((a) => !weg.has(a.id));
      st.zustand.gurte = st.zustand.gurte.filter((k) => !k.ziel || !weg.has(k.ziel));
      st.auswahl = null;
    }
    schliesseBlatt();
    aendere();
    return;
  }
  if (aktion === 'bearbeiten') { if (o) oeffneObjektBlatt(); else if (g.art === 'netz') oeffneNetzBlatt(); else if (g.art === 'netzgurt') oeffneNetzgurtBlatt(); else if (g.art === 'kopf') oeffneKopfBlatt(); else if (g.art === 'direkt') oeffneDirektBlatt(); else if (g.art === 'bucht') oeffneBuchtBlatt(); else oeffneGurtBlatt(); return; }
  if (o) {
    const { wurzel, gruppe } = bewegGruppe(st.zustand.objekte, st.ergebnis.lage, o);
    if (aktion === 'anwand') anWand(st.zustand.objekte, st.ergebnis.lage, o, fahrzeug());
    if (aktion === 'mitte') zentriere(st.zustand.objekte, st.ergebnis.lage, o);
    if (aktion === 'verband') { const p = bandPalette(st.zustand.objekte, st.ergebnis.lage, o); if (p) p.verbaendert = !p.verbaendert; }
    if (aktion === 'drehen') {
      // Quer- und Längsmaß tauschen; Teile auf der Einheit drehen mit. Ragt sie danach in etwas hinein: nicht drehen.
      ohneUeberschneidung(gruppe, () => {
        for (const a of gruppe) {
          const dx = a.x - wurzel.x, dz = a.z - wurzel.z;
          a.x = wurzel.x + dz; a.z = wurzel.z + dx;
          if (a.form !== 'zylinder') a.drehung = a.drehung === 90 ? 0 : 90;
        }
        st.ergebnis = pruefe({ ...st.zustand, flaeche: flaeche() });
        verschiebe(st.zustand.objekte, st.ergebnis.lage, o, 0, 0, fahrzeug());
      });
    }
    if (aktion === 'gurt') { oeffneGurtWahl(); return; }
    if (aktion === 'hochkant' && !traegtLast(o)) [o.l, o.b, o.h, o.hochkant] = o.hochkant ? [1.2, 0.8, 0.144, false] : [0.144, 1.2, 0.8, true];
    if (aktion === 'kopieren') {
      const neu = new Map(gruppe.map((a) => [a.id, { ...a, id: neueId('o') }]));
      const kopien = [...neu.values()];
      const u = vereinigung(kopien);
      const ziel = freieStelle(u.x1 - u.x0, u.z1 - u.z0) ?? { x: 0, z: 0 };
      for (const k of kopien) { k.x += ziel.x - (u.x0 + u.x1) / 2; k.z += ziel.z - (u.z0 + u.z1) / 2; }
      st.zustand.objekte.push(...kopien);
      st.auswahl = { art: 'objekt', id: neu.get(o.id).id };
    }
    if (aktion === 'loeschen') {
      // eigene Palette/RHM unter der Ladung mit entfernen, geteilte bleiben liegen
      const u = unterlage(st.zustand.objekte, st.ergebnis.lage, o);
      const weg = new Set([o.id, ...(o.typ === 'ladung' && !u.geteilt ? u.kette.map((a) => a.id) : [])]);
      st.zustand.objekte = st.zustand.objekte.filter((a) => !weg.has(a.id));
      // Gurte, die nur über dieser Ladung lagen, gehen mit
      const e = st.ergebnis.ergebnisse.find((x) => x.einheit.mitglieder.some((m) => m.id === o.id));
      if (e && o.typ === 'ladung' && e.einheit.mitglieder.filter((m) => m.typ === 'ladung').length === 1) {
        const nurHier = new Set(st.ergebnis.gurte.filter((i) => i.getroffen.length === 1 && i.getroffen[0] === e.id).map((i) => i.id));
        st.zustand.gurte = st.zustand.gurte.filter((x) => !nurHier.has(x.id));
      }
      // Kopfschlingen an gelöschter Ladung: auf andere Ladung der Einheit umhängen, sonst entfernen
      const rest = e?.einheit.mitglieder.find((m) => m.typ === 'ladung' && !weg.has(m.id));
      for (const k of st.zustand.gurte) if (k.ziel && weg.has(k.ziel) && rest) k.ziel = rest.id;
      st.zustand.gurte = st.zustand.gurte.filter((k) => !k.ziel || !weg.has(k.ziel));
      st.auswahl = null;
    }
  } else if (g) {
    if (aktion.startsWith('ng-') && g.art === 'netzgurt') {
      // oberen Punkt (am Netzrand) bzw. unteren Punkt (Zurrpunkt) in 5-cm-Schritten verschieben, ohne Menü
      const L = fahrzeug().laenge, info = st.ergebnis.gurte.find((i) => i.id === g.id);
      const r = (v) => Math.round(Math.min(Math.max(v, -L / 2), L / 2) * 100) / 100;
      if (aktion === 'ng-oben-vor') g.x = r(g.x + SCHRITT);
      if (aktion === 'ng-oben-zur') g.x = r(g.x - SCHRITT);
      if (aktion === 'ng-unten-vor') g.ankerX = r((g.ankerX ?? info?.ankerX ?? g.x) + SCHRITT);
      if (aktion === 'ng-unten-zur') g.ankerX = r((g.ankerX ?? info?.ankerX ?? g.x) - SCHRITT);
      if (aktion === 'ng-auto') delete g.ankerX;
      aendere();
      return;
    }
    if (aktion === 'netzgurt' && g.art === 'netz') {
      // Gurtpaar am Netzrand: zuerst an die Ecken, dann dazwischen
      const x0 = g.x - g.l / 2 + 0.05, x1 = g.x + g.l / 2 - 0.05;
      const belegt = st.zustand.gurte.filter((k) => k.art === 'netzgurt' && k.netz === g.id).map((k) => k.x);
      const stellen = [x1, x0];
      for (let teile = 2; teile <= 16 && stellen.length < 40; teile *= 2) for (let i = 1; i < teile; i += 2) stellen.push(x0 + ((x1 - x0) * i) / teile);
      const typ = GURTTYPEN.find((t) => t.id === 'langhebel');
      const n = { id: neueId('g'), art: 'netzgurt', netz: g.id, x: 0, stf: typ.stf, lc: typ.lc, zweiRatschen: false };
      // erste freie Stelle, an der kein Zurrpunkt überlastet wird und höchstens 3 Gurte je Meter hängen
      const frei = stellen.filter((v) => !belegt.some((b) => Math.abs(b - v) < 0.15)).map((v) => Math.round(v * 100) / 100);
      const passt = (v) => {
        const r = pruefe({ ...st.zustand, gurte: [...st.zustand.gurte, { ...n, x: v }], flaeche: flaeche() });
        return !r.hinweise.some((h) => (h.art === 'zurrpunkt' && h.ids.includes(n.id)) || (h.art === 'gurt-mangel' && h.id === n.id));
      };
      const x = frei.find(passt) ?? frei[0] ?? Math.round(((x0 + x1) / 2) * 100) / 100;
      n.x = x;
      st.zustand.gurte.push(n);
      schliesseBlatt();
      aendere();
      return;
    }
    if (aktion === 'kopieren') {
      const k = { ...g, id: neueId('g'), x: Math.max(g.x - 0.3, -L / 2) };
      st.zustand.gurte.push(k);
      st.auswahl = { art: 'gurt', id: k.id };
    }
    if (aktion === 'loeschen') { st.zustand.gurte = st.zustand.gurte.filter((x) => x !== g); st.auswahl = null; }
  }
  schliesseBlatt();
  aendere();
}
