// Rechnen und Anzeigen: Prüfung, Status, Ergebnisliste, Achslasten
import { lastverteilungsplan, pruefeAchslasten } from '../achslast.js';
import { istBalken, istLueckenfueller, ladeflaeche } from '../daten.js';
import { ladereihen, pruefe, rechenkraftDaN, STAUPOLSTER_LC } from '../modell.js';
import { GRENZEN, pruefeUebermass } from '../uebermass.js';
import { linie } from './bausteine.js';
import { zeigeTeilwahl } from './bedienfeld.js';
import { blattLage, fuss, oeffneBlatt } from './fenster.js';
import { st } from './geteilt.js';
import { $, RNAME, esc, laenge, zahl } from './hilfen.js';
import { zeigeLeiste } from './leiste.js';
import { uebung, zeigeUebung } from './uebung.js';
import { SCHWERPUNKT_SVG, zeichne, zeigePlatzleiste } from './zeichnen.js';
import { anzeige, fahrzeug, flaeche, gewaehlterGurt, gewaehltesObjekt, gurt, objekt, reihenGruppe, speichere } from './zustand.js';

// ---------- Rechnen und Anzeigen ----------
export let geplant = false;
export function aktualisiere() {
  st.zustand.gurte = st.zustand.gurte.filter((g) => (!g.ziel || objekt(g.ziel)) && (g.art !== 'netzgurt' || st.zustand.gurte.some((n) => n.id === g.netz)));
  for (const o of st.zustand.objekte) if (istBalken(o)) Object.assign(o, { z: 0, b: fahrzeug().breite, drehung: 0 });
  st.ergebnis = pruefe({ ...st.zustand, flaeche: flaeche() });
  st.achs = zugAchslasten() ?? pruefeAchslasten({ objekte: st.zustand.objekte, fahrzeug: fahrzeug() });
  st.reihen = ladereihen(st.ergebnis.ergebnisse.map((e) => e.einheit));
  st.uebermass = pruefeUebermass({ objekte: st.zustand.objekte, lage: st.ergebnis.lage, fahrzeug: fahrzeug(), nutzlast: st.zustand.nutzlast });
  if (st.auswahl && !(gewaehltesObjekt() || gewaehlterGurt() || reihenGruppe().length)) st.auswahl = null;
  zeichne();
  zeigeErgebnis();
  zeigeAchsbox();
  zeigeAnzeige();
  zeigeLeiste();
  zeigePlatzleiste();
  zeigeTeilwahl();
  blattLage();
}
export function aktualisiereBald() {
  if (geplant) return;
  geplant = true;
  requestAnimationFrame(() => { geplant = false; aktualisiere(); });
}
export function aendere() {
  speichere(); aktualisiere();
  if (uebung && !$('uebungsband').classList.contains('klein')) { $('uebungsband').classList.add('klein'); zeigeUebung(); }
}

export function einheitName(e) {
  const ladung = e.einheit.mitglieder.filter((o) => o.typ === 'ladung');
  const zaehl = new Map();
  for (const o of ladung) zaehl.set(o.name, (zaehl.get(o.name) ?? 0) + 1);
  let name = [...zaehl].map(([n, k]) => (k > 1 ? `${k} × ${n}` : n)).join(' + ');
  if (!ladung.length) {
    const p = e.einheit.mitglieder.filter((o) => o.typ === 'palette').length;
    return `${p > 1 ? `${p} × ` : ''}EPAL, leer${e.einheit.rhm ? ', RHM darunter' : ''}`;
  }
  if (e.einheit.mitglieder.some((o) => o.typ === 'palette')) name += e.einheit.verbaendert ? ' auf EPAL, verbändert' : ' auf EPAL';
  if (e.einheit.rhm) name += ', RHM darunter';
  return name;
}

/** Kurzer Status der Einheit, zu der ein Objekt gehört: { ok, text } */
export function objektStatus(o) {
  const e = st.ergebnis.ergebnisse.find((x) => x.einheit.mitglieder.some((m) => m.id === o.id));
  if (!e) {
    if (istLueckenfueller(o)) {
      if (st.ergebnis.hinweise.some((h) => h.art === 'lose' && h.id === o.id)) return { ok: false, text: '✗ nicht eingeklemmt: in eine Lücke stellen' };
      if (o.art !== 'staupolster') return { ok: true, text: '✓ füllt die Lücke (Formschluss)' };
      const last = (st.ergebnis.polsterLast?.get(o.id) ?? 0) / 10, zul = o.lc ?? STAUPOLSTER_LC;
      return last > zul + 1e-6 ? { ok: false, text: `✗ überlastet: ${zahl(last, 0)} von ${zahl(zul, 0)} daN` } : { ok: true, text: `✓ füllt die Lücke, trägt ${zahl(last, 0)} von ${zahl(zul, 0)} daN` };
    }
    if (istBalken(o)) {
      const last = (st.ergebnis.balkenLast.get(o.id) ?? 0) / 10;
      return last > (o.lc ?? 800) + 1e-6 ? { ok: false, text: `✗ überlastet: ${zahl(last, 0)} von ${zahl(o.lc ?? 800, 0)} daN` } : { ok: true, text: last > 0 ? `✓ hält ${zahl(last, 0)} von ${zahl(o.lc ?? 800, 0)} daN` : 'hält nichts: direkt an die Ladung setzen' };
    }
    if (st.ergebnis.hinweise.some((h) => h.art === 'lose' && h.id === o.id)) return { ok: false, text: '✗ steht ungesichert' };
    return { ok: true, text: o.hochkant ? '✓ gehalten (Füllmittel oder Lastverteiler)' : 'trägt keine Ladung' };
  }
  const probleme = [];
  for (const [r, d] of Object.entries(e.richtungen)) if (!d.ok) probleme.push(d.block ? (d.block.hat === 0 ? `${RNAME[r]} ungesichert (auch die Ladung ${r === 'vorwaerts' ? 'davor' : 'dahinter'})` : `${RNAME[r]} im Block ${zahl(d.block.auslastung * 100, 0)} %`) : d.hat === 0 ? `${RNAME[r]} ${d.rollt ? 'rollt' : 'ungesichert'}` : `${RNAME[r]} ${zahl(d.auslastung * 100, 0)} %`);
  if (!e.kippen.seitlich.ok) probleme.push('kippt quer');
  if (!e.kippen.laengs.ok) probleme.push('kippt längs');
  const ids = new Set(e.einheit.mitglieder.map((m) => m.id));
  if (st.ergebnis.hinweise.some((h) => h.art === 'kollision' && h.ids.some((i) => ids.has(i)))) probleme.push('überschneidet sich');
  if (st.uebermass.meldungen.some((m) => m.art === 'auflage' && ids.has(m.id))) probleme.push('kippt über die Kante');
  if (!probleme.length) {
    const max = Math.max(...Object.values(e.richtungen).filter((d) => !d.formschluss && d.brauch > 0).map((d) => d.auslastung), 0);
    return { ok: true, text: max > 0 ? `✓ gesichert · höchstens ${zahl(max * 100, 0)} % ausgelastet` : '✓ gesichert' };
  }
  return { ok: false, text: `✗ ${probleme.slice(0, 2).join(', ')}` };
}
export const einheitVon = (o) => st.ergebnis.ergebnisse.find((x) => x.einheit.mitglieder.some((m) => m.id === o.id));
export function gurtStatus(g) {
  const s = gurtStatusText(g);
  const info = st.ergebnis.gurte.find((i) => i.id === g.id);
  if (!s.ok || !info?.punkt) return s;
  const p = info.punkt, begrenzt = info.lcWirksam != null && info.lcWirksam < g.lc - 1e-9;
  const winkel = p.faktor < 1 ? ` (${Math.round(p.theta)}° → ${Math.round(p.faktor * 100)} %)` : '';
  return { ok: true, text: `${s.text} · Zurrpunkt ${zahl(p.last, 0)}/${zahl(p.zul, 0)} daN${winkel}${begrenzt ? ` · zählt mit LC ${zahl(info.lcWirksam, 0)} daN` : ''}` };
}
export function gurtStatusText(g) {
  const info = st.ergebnis.gurte.find((i) => i.id === g.id);
  if (g.art === 'netzgurt') {
    if (info?.mangel) return { ok: false, text: `✗ ${info.mangel}` };
    const n = gurt(g.netz), ecke = n && (Math.abs(g.x - (n.x - n.l / 2)) < 0.1 || Math.abs(g.x - (n.x + n.l / 2)) < 0.1);
    return { ok: true, text: `α ≈ ${zahl(info.winkel, 0)}° · ${info.schraeg ? `schräg gezurrt, Zurrpunkt ${zahl(fahrzeug().laenge / 2 - info.ankerX, 2)} m ab Stirnwand (hält auch längs)` : 'gerade nach unten'} · oben ${zahl(fahrzeug().laenge / 2 - g.x, 2)} m ab Stirnwand` };
  }
  if (g.art === 'netz') {
    if (info?.mangel) return { ok: false, text: `✗ ${info.mangel}` };
    const darueber = st.ergebnis.gurte.filter((i) => (i.netz === g.id || st.zustand.gurte.find((k) => k.id === i.id)?.netz === g.id) && !i.mangel).length;
    return darueber ? { ok: true, text: `✓ deckt ${info.getroffen.length} Einheiten · ${darueber} ${darueber === 1 ? 'Gurt' : 'Gurte'} über dem Netz` } : { ok: false, text: `deckt ${info.getroffen.length} Einheiten · noch keine Gurte darüber („Gurt +“)` };
  }
  if (info?.mangel) return { ok: false, text: `✗ Zurrmittel mangelhaft: ${info.mangel}` };
  if (g.art === 'bucht') {
    if (!info?.getroffen.length) return { ok: false, text: '✗ ohne Ladung' };
    return { ok: true, text: `α ≈ ${zahl(info.winkel, 0)}° · Zurrpunkt ${g.seite === 'l' ? 'links' : 'rechts'}, ${zahl(fahrzeug().laenge / 2 - g.x, 2)} m ab Stirnwand` };
  }
  if (g.art === 'direkt') {
    if (!info?.getroffen.length) return { ok: false, text: '✗ ohne Ladung' };
    if (Math.hypot(info.d.x, info.d.z) < 0.25) return { ok: false, text: '✗ Gurt fast senkrecht, hält kaum: Ladung vom Rand abrücken oder Zurrpunkt weiter weg' };
    const wo = g.ankerX != null ? `Zurrpunkt ${zahl(fahrzeug().laenge / 2 - g.ankerX, 2)} m ab Stirnwand, ${(g.ankerSeite ?? g.ecke[1]) === 'l' ? 'links' : 'rechts'}` : `Zurrpunkt ${laenge(g.abstand)} ${g.ecke[0] === 'v' ? 'davor' : 'dahinter'}`;
    return { ok: true, text: `α ≈ ${zahl(info.winkel, 0)}° · β ≈ ${zahl(info.beta, 0)}° · ${wo}` };
  }
  if (g.art === 'kopf') {
    if (!info?.getroffen.length) return { ok: false, text: '✗ ohne Ladung' };
    const viele = info.getroffen.length > 1 ? ` · um ${info.getroffen.length} Einheiten` : '';
    return { ok: true, text: `α ≈ ${zahl(info.winkel, 0)}° · β ≈ ${zahl(info.beta, 0)}°${viele}${info.lastverteiler ? ` · um ${info.lastverteilerAlle.length > 1 ? `${info.lastverteilerAlle.length} EPAL` : 'EPAL'} als Lastverteiler` : ''}` };
  }
  if (!info?.getroffen.length) return { ok: false, text: '✗ liegt auf keiner Ladung' };
  const gekappt = g.stf > g.lc / 2 ? ` · gerechnet mit ${rechenkraftDaN(g)} daN` : '';
  return { ok: true, text: `α ≈ ${zahl(info.winkel, 0)}° · über ${info.getroffen.length} Einheit${info.getroffen.length === 1 ? '' : 'en'}${gekappt}` };
}

// Achsen einzeln von vorn nach hinten: Zugmaschine bzw. Fahrgestell und beim Sattelzug die Aufliegerachsen 1, 2, 3
export function einzelachsen() {
  const al = fahrzeug().achslast;
  const liste = [];
  for (const a of st.achs.achsen) {
    if (a.kupplung) continue; // Stützlast des Zentralachsanhängers ist keine Achse
    const n = a.raeder.length;
    a.raeder.forEach((x) => liste.push({ x, last: a.last / n, max: a.max / n, gruppe: a === st.achs.achsen.at(-1) && al.art === 'sattel' ? 'auflieger' : 'fahrzeug', name: a.name }));
  }
  liste.sort((p, q) => q.x - p.x);
  let nrFz = 0, nrAuf = 0;
  for (const e of liste) {
    if (al.art === 'sattel' && e.gruppe === 'fahrzeug') e.nr = ++nrFz === 1 ? 'VA' : 'HA';
    else if (e.gruppe === 'auflieger') e.nr = String(++nrAuf);
    else e.nr = String(++nrFz);
  }
  return liste;
}
export function zeigeAnzeige() {
  const schalter = [['reihen', 'Ladereihen', anzeige.reihen], ['kette', 'Maßkette', anzeige.kette], ['achsen', 'Achslasten', anzeige.achsen], ['schwerpunkt', 'Schwerpunkt', st.zeigeSchwerpunkt]];
  $('anzeige').innerHTML = schalter.map(([k, t, an]) => `<button type="button" data-anzeige="${k}" class="${an ? 'an' : ''}" aria-pressed="${an}">${an ? '✓ ' : ''}${k === 'schwerpunkt' ? `${SCHWERPUNKT_SVG(14)} ` : ''}${t}</button>`).join('');
}
export function zeigeAchsbox() {
  const box = $('achsbox');
  if (!st.achs || !anzeige.achsen) { box.textContent = ''; return; }
  const t = (kg) => `${zahl(kg / 1000, 1)} t`;
  const zeile = (nr, last, max, extra = '') => `<div class="zeile ${last > max + 1e-6 ? 'zu' : ''}"><span class="nr ${extra}">${nr}</span><span class="wert">${t(last)}</span><span class="max">/ ${t(max)}</span></div>`;
  const achsen = einzelachsen();
  const sattel = fahrzeug().achslast.art === 'sattel';
  let html = '';
  if (sattel) {
    html += `<div class="gruppe">Zugmaschine</div>${achsen.filter((a) => a.gruppe === 'fahrzeug').map((a) => zeile(a.nr, a.last, a.max)).join('')}`;
    html += `<div class="gruppe">Auflieger</div><div class="zeile"><span class="nr zapfen" title="Königszapfen">⊙</span><span class="wert">${t(st.achs.zapfen.last)}</span><span class="max">Zapfen</span></div>`;
    html += achsen.filter((a) => a.gruppe === 'auflieger').map((a) => zeile(a.nr, a.last, a.max)).join('');
  } else html += achsen.map((a) => zeile(a.nr, a.last, a.max)).join('');
  if (st.achs.zug) html += `<div class="gruppe">Zug gesamt</div><div class="zeile ${st.achs.zug.gesamt > st.achs.zug.max ? 'zu' : ''}"><span class="nr zapfen">Σ</span><span class="wert">${t(st.achs.zug.gesamt)}</span><span class="max">/ ${t(st.achs.zug.max)}${fahrzeug().teil === 'mw' && st.achs.zug.stuetz ? ` · inkl. Stützlast ${t(st.achs.zug.stuetz)}` : ''}</span></div>`;
  const kupplung = st.achs.achsen.find((a) => a.kupplung);
  if (kupplung) html += `<div class="zeile ${kupplung.last > kupplung.max + 1e-6 || kupplung.last < 0 ? 'zu' : ''}"><span class="nr zapfen" title="Stützlast an der Kupplung">⚓</span><span class="wert">${t(kupplung.last)}</span><span class="max">Stützlast / ${t(kupplung.max)}</span></div>`;
  const ok = st.achs.achsen.every((x) => x.ok);
  box.innerHTML = `<div class="kopf"><span>Achslasten ${ok ? '<span class="gut">✓</span>' : '<span class="schlecht">✗</span>'}</span>
    <span class="knoepfchen"><button type="button" data-lvp title="Lastverteilungsplan" aria-label="Lastverteilungsplan">ⓘ</button><span>${box.classList.contains('zu-klein') ? '▸' : '▾'}</span></span></div><div class="inhalt">${html}</div>`;
}
// Antippen klappt das Kästchen ein und aus; bleibt im Browser gespeichert
try { if (localStorage.getItem('lasi3d-achsbox') === 'zu') document.getElementById('achsbox').classList.add('zu-klein'); } catch { /* egal */ }
document.getElementById('achsbox').addEventListener('click', (ev) => {
  const box = document.getElementById('achsbox');
  if (ev.target.closest('[data-lvp]')) {
    oeffneBlatt(`<h3 id="blatt-titel">Lastverteilungsplan</h3>${achslastBlock()}${fuss(false)}`);
    return;
  }
  box.classList.toggle('zu-klein');
  try { localStorage.setItem('lasi3d-achsbox', box.classList.contains('zu-klein') ? 'zu' : 'auf'); } catch { /* egal */ }
  zeigeAchsbox();
});

export function achslastBlock() {
  const f = fahrzeug(), L = f.laenge;
  const nutzlast = st.uebermass.nutzlast;
  const zeilen = st.achs.achsen.map((a) => `<tr><td>${esc(a.name)}</td><td class="${a.ok ? 'gut' : 'schlecht'}">${zahl(a.last / 1000, 2)} t</td><td>max. ${zahl(a.max / 1000, 1)} t</td></tr>`).join('');
  const lenk = st.achs.schwerpunkt.masse > 0 && st.achs.lenkanteil != null ? `<tr><td>Anteil Lenkachse</td><td class="${st.achs.lenkanteil >= 0.2 ? 'gut' : 'schlecht'}">${zahl(st.achs.lenkanteil * 100, 0)} %</td><td>mind. 20 %</td></tr>` : '';
  // Diagramm: waagerecht Abstand des Schwerpunkts von der Stirnwand, senkrecht Masse der Ladung
  const W = 320, H = 150, li = 34, re = 10, ob = 12, un = 26;
  const px = (abstand) => li + (abstand / L) * (W - li - re);
  const py = (m) => ob + (1 - m / nutzlast) * (H - ob - un);
  const plan = lastverteilungsplan(f, nutzlast);
  const linie = plan.map((p, i) => `${i ? 'L' : 'M'}${px(p.abstand).toFixed(1)},${py(p.masse).toFixed(1)}`).join(' ');
  const flaeche = `${linie} L${px(L)},${py(0)} L${px(0)},${py(0)} Z`;
  const achsLinien = st.achs.achsen.flatMap((a) => a.raeder).filter((x) => x <= L / 2 && x >= -L / 2)
    .map((x) => `<line x1="${px(L / 2 - x)}" x2="${px(L / 2 - x)}" y1="${ob}" y2="${H - un}" class="achse"/>`).join('');
  const sp = st.achs.schwerpunkt;
  const punkt = sp.masse > 0 ? `<circle cx="${px(Math.min(Math.max(L / 2 - sp.x, 0), L))}" cy="${py(Math.min(sp.masse, nutzlast * 1.05))}" r="5" class="${st.achs.ok && sp.masse <= nutzlast ? 'ok' : 'nein'}"/>` : '';
  const svg = `<svg class="plan" viewBox="0 0 ${W} ${H}" role="img" aria-label="Lastverteilungsplan">
    <path d="${flaeche}" class="erlaubt"/><path d="${linie}" class="grenze"/>${achsLinien}
    <line x1="${li}" x2="${W - re}" y1="${H - un}" y2="${H - un}" class="achse-x"/>
    <text x="${li}" y="${H - 8}">Stirnwand</text><text x="${W - re}" y="${H - 8}" text-anchor="end">${zahl(L, 1)} m</text>
    <text x="${li - 4}" y="${ob + 4}" text-anchor="end">${zahl(nutzlast / 1000, 1)} t</text><text x="${li - 4}" y="${H - un}" text-anchor="end">0</text>
    ${punkt}</svg>`;
  return `<div class="masse"><b>Achslasten</b><table>${zeilen}${lenk}</table>
    <div class="plan-titel">Lastverteilungsplan <span class="werte">· grün: erlaubte Masse je Lage des Schwerpunkts, Punkt: deine Ladung</span></div>${svg}
    ${st.achs.meldungen.length ? `<ul class="meldungen">${st.achs.meldungen.map((m) => `<li class="schlecht">${esc(m.text)}</li>`).join('')}</ul>` : ''}
    <p class="werte">Leergewichte und zulässige Achslasten sind Beispielwerte; maßgeblich sind Fahrzeugschein und Typenschild.</p></div>`;
}

export function zeigeErgebnis() {
  const r = st.ergebnis;
  const offen = r.ergebnisse.filter((e) => !e.ok).length;
  const leer = r.ergebnisse.length === 0;
  const um = st.uebermass, umFehler = um.meldungen.filter((m) => m.stufe === 'fehler');
  const alles = r.ok && um.ok && st.achs.ok;
  $('status').textContent = leer ? 'Keine Ladung'
    : alles ? `✓ Ladung gesichert${um.meldungen.some((m) => m.stufe === 'pflicht') ? ' · Kennzeichnung nötig' : ''}`
    : `✗ ${[r.hinweise.some((h) => h.art === 'gurt-mangel') ? 'Zurrmittel mangelhaft' : '', r.hinweise.some((h) => h.art === 'zurrpunkt') ? 'Zurrpunkte' : '', offen ? `${offen} nicht gesichert` : '', r.hinweise.some((h) => h.art === 'lose') ? 'lose Teile' : '', umFehler.length ? 'Übermaß' : '', st.achs.ok ? '' : 'Achslast'].filter(Boolean).join(' · ') || 'Hinweise prüfen'}`;
  $('status').className = `status ${leer ? '' : alles ? 'gut' : 'schlecht'}`;
  const zeile = (name, wert, grenze, ok) => `<tr><td>${name}</td><td class="${ok ? 'gut' : 'schlecht'}">${wert}</td><td>${grenze}</td></tr>`;
  const m2 = (v) => `${zahl(v, 2)} m`;
  const masse = `<div class="masse"><b>Maße und Gewicht</b><table>
    ${zeile('Gewicht', `${zahl(um.masse, 0)} kg`, `max. ${zahl(um.nutzlast, 0)} kg`, um.masse <= um.nutzlast)}
    ${zeile('Breite', m2(um.breite), `max. ${m2(GRENZEN.breite)}`, !um.zuBreit)}
    ${zeile('Höhe', m2(um.hoehe), `max. ${m2(GRENZEN.hoehe)}`, !um.zuHoch)}
    ${zeile('Länge', m2(um.laenge), `max. ${m2(um.laengeMax)}`, um.laenge <= um.laengeMax + 1e-9)}
    ${zeile('Überstand hinten', m2(um.ueberHinten), `max. ${m2(GRENZEN.ueberstandHinten)}`, um.ueberHinten <= GRENZEN.ueberstandHinten + 1e-9)}
    </table>${um.meldungen.length ? `<ul class="meldungen">${um.meldungen.map((x) => `<li class="${x.stufe === 'fehler' ? 'schlecht' : x.stufe === 'pflicht' ? 'pflicht' : ''}">${esc(x.text)}</li>`).join('')}</ul>` : ''}</div>`;
  const meldungen = r.hinweise.map((h) => `<li class="${h.art === 'gurt' ? '' : 'schlecht'}">${esc(h.text)}</li>`).join('');
  const wand = r.stirnwandLast > 0 ? `<p class="werte">Stirnwand: ${zahl(r.stirnwandLast / 10, 0)} daN von ${zahl(r.stirnwandMax / 10, 0)} daN (40 % der Nutzlast, max. 5000)</p>` : '';
  const karten = r.ergebnisse.map((e) => {
    const zeilen = Object.entries(e.richtungen).map(([k, d]) => {
      let text;
      const nummern = (ids) => ids.filter((i) => i !== e.id).map((i) => { const r = st.reihen.find((x) => x.ids.includes(i)); return r ? `LR${r.nr}` : null; }).filter(Boolean);
      if (d.formschluss) text = 'Formschluss';
      else if (d.block) text = d.block.hat === 0 ? `ungesichert, auch im Block (${[...new Set(nummern(d.block.ids))].join(', ') || 'Nachbar'} nicht gesichert)` : `im Block mit ${[...new Set(nummern(d.block.ids))].join(', ') || 'Nachbar'} (${d.block.methode === 'direkt' ? 'Direktzurren' : 'Niederzurren'}): ${zahl(d.block.auslastung * 100, 0)} % ausgelastet`;
      else if (d.brauch === 0) text = 'hält durch Reibung';
      else if (d.hat === 0) text = d.rollt ? 'rollt, ungesichert' : 'ungesichert';
      else text = `${{ kopf: 'Kopflashing ', direkt: 'Direktzurren ', bucht: 'Buchtlashing ' }[d.methode] ?? ''}${zahl(d.auslastung * 100, 0)} % ausgelastet`;
      return `<tr><td>${RNAME[k]}</td><td class="${d.ok ? 'gut' : 'schlecht'}">${text}</td></tr>`;
    }).join('');
    const kq = e.kippen.seitlich, kl = e.kippen.laengs;
    const ersteLadung = e.einheit.mitglieder.find((o) => o.typ === 'ladung') ?? e.einheit.mitglieder[0];
    return `<div class="einheit ${e.ok ? '' : 'nein'}" data-waehle="${ersteLadung.id}">
      <b>${st.reihen.find((r) => r.ids.includes(e.id)) ? `<span class="reihe-nr">LR${st.reihen.find((r) => r.ids.includes(e.id)).nr}</span> ` : ''}${esc(einheitName(e))}</b>
      <span class="werte">${zahl(e.einheit.masse, 0)} kg · μ = ${zahl(e.einheit.mu)} · ${e.gurte.length} Gurt${e.gurte.length === 1 ? '' : 'e'}</span>
      <table>${zeilen}
        <tr><td>Kippen quer</td><td class="${kq.ok ? 'gut' : 'schlecht'}">${kq.brauch === 0 ? 'standsicher' : kq.ok ? 'durch Gurte gehalten' : 'kippt'}</td></tr>
        <tr><td>Kippen längs</td><td class="${kl.ok ? 'gut' : 'schlecht'}">${kl.ok ? 'standsicher' : 'kippt, anders sichern'}</td></tr>
      </table></div>`;
  }).join('');
  $('ergebnis').innerHTML = `${masse}${achslastBlock()}${meldungen ? `<ul class="meldungen">${meldungen}</ul>` : ''}${wand}${karten || '<p class="werte">Noch keine Ladung auf der Fläche.</p>'}`;
}

// ---------- Achslasten im Zug ----------
// Stützlast des Zentralachsanhängers belastet die Hinterachse des Motorwagens (Kupplung 0,3 m hinter dem Heck);
// das Zuggesamtgewicht (Motorwagen + Anhänger) ist auf 40 t begrenzt (5 Achsen, § 34 StVZO).
export const ZUG_MAX = 40000;
export function zugAchslasten() {
  const f = fahrzeug();
  if (!f.zug) return null;
  const mw = ladeflaeche(f.zug, 'mw'), anh = ladeflaeche(f.zug, 'anh');
  const ladung = (teil) => (teil === f.teil ? st.zustand.objekte : st.zustand.teile?.[teil]?.objekte ?? []);
  const aAnh = pruefeAchslasten({ objekte: ladung('anh'), fahrzeug: anh });
  const stuetz = Math.max(0, aAnh.achsen.find((a) => a.kupplung)?.last ?? 0);
  const aMw = pruefeAchslasten({ objekte: [...ladung('mw'), ...(stuetz ? [{ id: '_stuetzlast', masse: stuetz, x: -mw.laenge / 2 - 0.3, z: 0 }] : [])], fahrzeug: mw });
  const gesamt = aMw.gesamt + aAnh.gesamt - stuetz;
  const a = f.teil === 'mw' ? aMw : aAnh;
  const meldungen = [...a.meldungen];
  if (f.teil === 'anh' && !aMw.ok) meldungen.push({ art: 'zug', stufe: 'fehler', text: `Motorwagen: ${aMw.meldungen.map((m) => m.text).join(' ')}` });
  if (f.teil === 'mw' && !aAnh.ok) meldungen.push({ art: 'zug', stufe: 'fehler', text: `Anhänger: ${aAnh.meldungen.map((m) => m.text).join(' ')}` });
  if (gesamt > ZUG_MAX + 1e-6) meldungen.push({ art: 'zug', stufe: 'fehler', text: `Zug zu schwer: ${zahl(gesamt / 1000, 1)} t, erlaubt sind 40 t.` });
  // Schwerpunkt/Lenkachse der aktiven Ladefläche ohne die Stützlast anzeigen
  const sp = pruefeAchslasten({ objekte: st.zustand.objekte, fahrzeug: f }).schwerpunkt;
  return { ...a, schwerpunkt: sp, meldungen, ok: !meldungen.length, zug: { gesamt, max: ZUG_MAX, stuetz } };
}
