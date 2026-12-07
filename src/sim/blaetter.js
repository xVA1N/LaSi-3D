// Inhalte der Fenster: Objekt, Gurte, Gurtwahl, Kataloge, Netz
import { unterlage } from '../aktionen.js';
import { GURTTYPEN, HILFSMITTEL, LADEGUT, MATERIALIEN, istBalken, istLueckenfueller } from '../daten.js';
import { methoden } from '../methoden.js';
import { MU_RHM, STAUPOLSTER_LC, fugenReibung } from '../modell.js';
import { einheitVon } from './anzeige.js';
import { FARBEN, css } from './bausteine.js';
import { feld, fugenListe, fuss, lcChips, oeffneBlatt, stepper } from './fenster.js';
import { st } from './geteilt.js';
import { ZURRART, esc, zahl } from './hilfen.js';
import { gurtZiel, verteilerPlatz } from './hinzufuegen.js';
import { ECKEN } from './zeichnen.js';
import { fahrzeug, flaeche, gewaehlterGurt, gewaehltesObjekt, objekt } from './zustand.js';

export function oeffneObjektBlatt() {
  const o = gewaehltesObjekt();
  if (!o) return;
  const zyl = o.form === 'zylinder';
  const m = { schritt: 0.05, min: 0.05, max: 15, einheit: '', nk: 2 };
  let lagePalette = '';
  if (o.art === 'europalette') {
    const jetzt = !o.hochkant ? 'liegend' : o.b > 1 ? 'hochkant12' : 'hochkant08';
    const wahl = [['liegend', 'liegend'], ['hochkant12', 'hochkant, 1,2 m breit'], ['hochkant08', 'hochkant, 0,8 m breit']];
    lagePalette = feld('Lage', `<div class="chips">${wahl.map(([k, t]) => `<button type="button" data-lage="${k}" class="${jetzt === k ? 'an' : ''}">${t}</button>`).join('')}</div>
      <p class="werte">Hochkant dient sie als Lastverteiler für ein Kopflashing oder als Füllmittel vor der Stirnwand.</p>`);
  }
  let masse = '';
  if (o.typ !== 'rhm') masse = feld('Masse', stepper('masse', o.masse, { schritt: o.masse >= 500 ? 50 : 10, min: 1, max: 40000, einheit: 'kg', nk: 0 }));
  const masze = o.form === 'rohr'
    ? feld('Maße in m (Länge · Durchmesser)', `<div class="drei" style="grid-template-columns:1fr 1fr">${stepper('l', o.l, { ...m, schritt: 0.5, max: 18 })}${stepper('rohrd', o.b, m)}</div>`)
      + feld('Lagerung', `<div class="chips"><button type="button" data-keile class="${o.keile ? 'an' : ''}">auf Kanthölzern mit Keilen</button></div><p class="werte">${o.keile ? 'Keile verhindern das Rollen.' : 'Ohne Keile rollt die Rolle quer zu ihrer Achse: dann hält nur Formschluss oder eine Zurrung, z. B. Buchtlashing.'}</p>`)
    : o.hochkant || istBalken(o) ? '' : zyl
    ? feld('Maße in m (Durchmesser · Höhe)', `<div class="drei" style="grid-template-columns:1fr 1fr">${stepper('durchmesser', o.l, m)}${stepper('h', o.h, m)}</div>`)
    : o.typ === 'rhm'
      ? feld('Maße in m (Länge · Breite)', `<div class="drei" style="grid-template-columns:1fr 1fr">${stepper('l', o.l, m)}${stepper('b', o.b, m)}</div>`)
      : feld('Maße in m (Länge · Breite · Höhe)', `<div class="drei">${stepper('l', o.l, m)}${stepper('b', o.b, m)}${stepper('h', o.h, { ...m, min: 0.02 })}</div>`);
  let stehtAuf = '';
  if (o.typ !== 'rhm' && o.typ !== 'fuell' && !o.hochkant) {
    const u = unterlage(st.zustand.objekte, st.ergebnis.lage, o);
    const wahl = o.typ === 'ladung'
      ? [['flaeche', 'Ladefläche'], ['matte', 'RHM'], ['palette', 'EPAL'], ['palette-matte', 'EPAL, RHM darunter'], ['matte-palette', 'RHM auf EPAL'], ['matte-palette-matte', 'RHM · EPAL · RHM']]
      : [['flaeche', 'Ladefläche'], ['matte', 'RHM']];
    const gesperrt = u.geteilt || u.art === 'ladung';
    const notiz = u.geteilt ? '<p class="werte">Steht mit anderer Ladung auf derselben Unterlage; dort bearbeiten.</p>' : u.art === 'ladung' ? '<p class="werte">Steht auf anderer Ladung.</p>' : '';
    stehtAuf = feld('Unterlage (von oben nach unten)', `<div class="chips">${wahl.map(([k, t]) => `<button type="button" data-unterlage="${k}" class="${u.art === k ? 'an' : ''}" ${gesperrt ? 'disabled' : ''}>${t}</button>`).join('')}</div>${notiz}${fugenListe(o)}`);
  }
  let mehr = '';
  if (istBalken(o)) mehr = feld('Zulässige Kraft LC', stepper('lc', o.lc ?? 800, { schritt: 50, min: 100, max: 5000, einheit: 'daN', nk: 0 })) + '<p class="werte">Steht auf dem Etikett bzw. in der Herstellerangabe. Der Balken sitzt in den Seitenschienen über die ganze Breite.</p>';
  else if (o.art === 'staupolster') mehr = feld('Zulässige Belastung', stepper('lc', o.lc ?? STAUPOLSTER_LC, { schritt: 100, min: 100, max: 10000, einheit: 'daN', nk: 0 })) + '<p class="werte">Steht in der Herstellerangabe und hängt von Größe und Lückenbreite ab (Voreinstellung 1000 daN ist ein Beispielwert). In die Lücke stellen: Stirnwand, Ladung oder Sperrbalken auf beiden Seiten. Übliche Staupolster füllen bis etwa 30 cm.</p>';
  else if (istLueckenfueller(o)) mehr = '<p class="werte">Staupolster in die Lücke stellen (Stirnwand, Ladung oder Sperrbalken auf beiden Seiten). Länge = Breite der Lücke, übliche Staupolster füllen bis etwa 30 cm.</p>';
  else if (o.typ !== 'rhm' && !o.hochkant) {
    const auto = fugenReibung({ ...o, mu: 0 }, st.ergebnis.lage.get(o.id).traeger);
    const material = o.typ === 'ladung'
      ? `<label>Material der Unterseite<select data-feld="material">${Object.entries(MATERIALIEN).map(([k, n]) => `<option value="${k}" ${k === o.material ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`
      : '';
    mehr = `<details class="mehr"><summary>Mehr: ${o.typ === 'ladung' ? 'Material, ' : ''}Reibbeiwert μ</summary><div class="inhalt">${material}
      ${feld('Reibbeiwert μ der Fuge darunter', `${stepper('mu', o.mu || auto, { schritt: 0.05, min: 0.05, max: 1, nk: 2 })}<div class="chips" style="margin-top:6px"><button type="button" data-mu-auto class="${o.mu ? '' : 'an'}">automatisch (${zahl(auto)})</button></div>`)}
      </div></details>`;
  }
  oeffneBlatt(`<h3 id="blatt-titel">${esc(o.name)}</h3><div class="lage" id="blatt-lage"></div>${masse}${lagePalette}${masze}${stehtAuf}${mehr}${fuss()}`);
}

export function oeffneGurtBlatt() {
  const g = gewaehlterGurt();
  if (!g) return;
  const L = fahrzeug().laenge;
  oeffneBlatt(`<h3 id="blatt-titel">Zurrgurt</h3><div class="lage" id="blatt-lage"></div>
    ${feld('Vorspannkraft S<sub>TF</sub> (vom Etikett)', `${stepper('stf', g.stf, { schritt: 50, min: 50, max: 2000, einheit: 'daN', nk: 0 })}<input type="range" min="50" max="1250" step="10" value="${g.stf}" data-range="stf" aria-label="Vorspannkraft">`)}
    ${feld('Gurttyp übernehmen', `<div class="chips">${GURTTYPEN.map((t) => `<button type="button" data-gurttyp="${t.id}" class="${t.stf === g.stf && t.lc === g.lc ? 'an' : ''}">${esc(t.name.replace('Zurrgurt, ', ''))} · ${t.stf} daN</button>`).join('')}</div>`)}
    <div class="drei" style="grid-template-columns:1fr 1fr">
      ${feld('Zurrkraft LC', stepper('lc', g.lc, { schritt: 500, min: 500, max: 10000, einheit: 'daN', nk: 0 }))}
      ${feld('Abstand Stirnwand', stepper('abstand', L / 2 - g.x, { schritt: 0.05, min: 0, max: L, einheit: 'm', nk: 2 }))}
    </div>
    ${feld('Ratschen', `<div class="chips"><button type="button" data-ratschen="1" class="${g.zweiRatschen ? '' : 'an'}">eine Seite (k = 1,5)</button><button type="button" data-ratschen="2" class="${g.zweiRatschen ? 'an' : ''}">beide Seiten (k = 2)</button></div>`)}
    ${feld('Kantenschutz', `<div class="chips"><button type="button" data-kantenschutz class="${g.kantenschutz ? 'an' : ''}">${g.kantenschutz ? '✓ ' : ''}Kantenschutzwinkel an den Kanten</button></div><p class="werte">Schützt Gurt und Ladung an scharfen oder empfindlichen Kanten (z. B. Kartons, Säcke, Stahl) und verteilt die Kraft.</p>`)}
    ${fuss()}`);
}

export function oeffneKopfBlatt() {
  const g = gewaehlterGurt();
  if (!g) return;
  const info = st.ergebnis.gurte.find((i) => i.id === g.id);
  const mitEpal = !!info?.lastverteiler;
  const ziel = objekt(g.ziel);
  const platz = mitEpal || !ziel ? { ok: true } : verteilerPlatz(ziel, g.seite);
  oeffneBlatt(`<h3 id="blatt-titel">Kopflashing</h3><div class="lage" id="blatt-lage"></div>
    ${feld('Ausführung', `<div class="chips"><button type="button" data-kopfart="schlaufe" class="${mitEpal ? '' : 'an'}">Kopflashing mit Schlaufe</button><button type="button" data-kopfart="epal" class="${mitEpal ? 'an' : ''}" ${platz.ok ? '' : 'disabled'}>mit EPAL als Lastverteiler</button></div>${platz.ok ? '' : `<p class="werte schlecht">✗ EPAL: ${esc(platz.grund)}</p>`}`)}
    ${feld('Seite der Ladung', `<div class="chips"><button type="button" data-seite="hinten" class="${g.seite === 'hinten' ? 'an' : ''}">hinten (hält nach hinten)</button><button type="button" data-seite="vorne" class="${g.seite === 'vorne' ? 'an' : ''}">vorne (hält nach vorne)</button></div>`)}
    <div class="drei" style="grid-template-columns:1fr 1fr">
      ${feld('Zurrkraft LC', stepper('lc', g.lc, { schritt: 500, min: 500, max: 10000, einheit: 'daN', nk: 0 }) + lcChips(g, 'lc'))}
      ${feld('Zurrpunkte entfernt', stepper('zurrabstand', g.abstand, { schritt: 0.05, min: 0.2, max: 8, einheit: 'm', nk: 2 }))}
      ${feld('Höhe der Schlaufe', stepper('kopfhoehe', Math.round((info?.flaecheHoehe ?? 1) * (g.hoehe ?? 0.75) * 100) / 100, { schritt: 0.05, min: 0.05, max: 4, einheit: 'm über Unterkante', nk: 2 }))}
    </div>
    <p class="werte">Gerechnet als Direktzurren: je Schenkel LC · (cos α · cos β + 0,75 · μ · sin α). Je weiter die Zurrpunkte entfernt sind, desto flacher und wirksamer zieht die Schlinge.</p>
    ${fuss()}`);
}

export function oeffneDirektBlatt() {
  const g = gewaehlterGurt();
  if (!g) return;
  const anzahl = st.zustand.gurte.filter((x) => x.gruppe && x.gruppe === g.gruppe).length;
  const ziel = objekt(g.ziel);
  if (g.ankerX != null) {
    // frei gespannter Einzelgurt: Ecke der Ladung, Seite und Zurrpunkt am Rahmen wählen
    const L = fahrzeug().laenge;
    oeffneBlatt(`<h3 id="blatt-titel">Einzelgurt</h3><div class="lage" id="blatt-lage"></div>
      ${feld('Ecke an der Ladung', `<div class="chips">${Object.entries(ECKEN).map(([k, t]) => `<button type="button" data-ecke="${k}" class="${g.ecke === k ? 'an' : ''}">${t}</button>`).join('')}</div>`)}
      ${feld('Zurrpunkt am Rahmen', `<div class="chips" style="margin-bottom:6px"><button type="button" data-ankerseite="l" class="${g.ankerSeite === 'l' ? 'an' : ''}">linker Rahmen</button><button type="button" data-ankerseite="r" class="${g.ankerSeite === 'r' ? 'an' : ''}">rechter Rahmen</button></div>
        ${stepper('ankerab', L / 2 - g.ankerX, { schritt: 0.5, min: 0.25, max: L - 0.25, einheit: 'm ab Stirnwand', nk: 2 })}`)}
      <div class="drei" style="grid-template-columns:1fr 1fr">
        ${feld('Zurrkraft LC', stepper('dlc', g.lc, { schritt: 500, min: 500, max: 10000, einheit: 'daN', nk: 0 }) + lcChips(g, 'dlc'))}
        ${feld('Höhe an der Ladung', stepper('anschlag', g.anschlag, { schritt: 0.05, min: 0.05, max: ziel ? +(st.ergebnis.lage.get(ziel.id).y + ziel.h).toFixed(2) : 4, einheit: 'm', nk: 2 }))}
      </div>
      <p class="werte">Die Zurrpunkte am Rahmen liegen alle 50 cm. Pfeile ▲▼ in der Leiste oder Ziehen springen zum nächsten Zurrpunkt. Je Gurt gilt LC · (cos α · cos β + 0,75 · μ · sin α); ein Gurt hält nur in die Richtung, in die er zieht.</p>
      ${fuss()}`);
    return;
  }
  oeffneBlatt(`<h3 id="blatt-titel">${ZURRART[g.variante]}</h3><div class="lage" id="blatt-lage"></div>
    <div class="drei" style="grid-template-columns:1fr 1fr">
      ${feld('Zurrkraft LC', stepper('dlc', g.lc, { schritt: 500, min: 500, max: 10000, einheit: 'daN', nk: 0 }) + lcChips(g, 'dlc'))}
      ${feld('Zurrpunkt am Rahmen', stepper('dabstand', g.abstand, { schritt: 0.05, min: 0, max: 4, einheit: 'm', nk: 2 }))}
    </div>
    ${feld('Höhe des Zurrpunkts an der Ladung', stepper('anschlag', g.anschlag, { schritt: 0.05, min: 0.05, max: ziel ? +(st.ergebnis.lage.get(ziel.id).y + ziel.h).toFixed(2) : 4, einheit: 'm', nk: 2 }))}
    ${anzahl > 1 ? `<div class="chips"><button type="button" data-alle class="${st.alleVierAn ? 'an' : ''}">für alle ${anzahl} Gurte übernehmen</button></div>` : ''}
    <p class="werte">„Zurrpunkt am Rahmen“: wie weit der Zurrpunkt in Längsrichtung von der Ecke entfernt ist (0 = genau seitlich, Schrägzurren). Je Gurt gilt LC · (cos α · cos β + 0,75 · μ · sin α). Die Ladung braucht eigene Zurrpunkte mit mindestens dieser LC.</p>
    <div class="fuss"><button type="button" class="gefahr" data-blatt="loeschen">Diesen löschen</button>${anzahl > 1 ? '<button type="button" class="gefahr" data-blatt="alle-loeschen">Alle löschen</button>' : ''}<button type="button" data-blatt="fertig">Fertig</button></div>`);
}

export function oeffneBuchtBlatt() {
  const g = gewaehlterGurt();
  if (!g) return;
  const L = fahrzeug().laenge;
  const anzahl = st.zustand.gurte.filter((x) => x.gruppe && x.gruppe === g.gruppe).length;
  oeffneBlatt(`<h3 id="blatt-titel">Buchtlashing</h3><div class="lage" id="blatt-lage"></div>
    ${feld('Verankert am', `<div class="chips"><button type="button" data-buchtseite="l" class="${g.seite === 'l' ? 'an' : ''}">linken Rahmen (hält nach links)</button><button type="button" data-buchtseite="r" class="${g.seite === 'r' ? 'an' : ''}">rechten Rahmen (hält nach rechts)</button></div>`)}
    <div class="drei" style="grid-template-columns:1fr 1fr">
      ${feld('Zurrkraft LC', stepper('dlc', g.lc, { schritt: 500, min: 500, max: 10000, einheit: 'daN', nk: 0 }) + lcChips(g, 'dlc'))}
      ${feld('Abstand Stirnwand', stepper('abstand', L / 2 - g.x, { schritt: 0.05, min: 0, max: L, einheit: 'm', nk: 2 }))}
    </div>
    ${anzahl > 1 ? `<div class="chips"><button type="button" data-alle class="${st.alleVierAn ? 'an' : ''}">LC für alle ${anzahl} Schlingen übernehmen</button></div>` : ''}
    <p class="werte">Die Schlinge läuft vom Zurrpunkt über die Ladung, um die ferne Seite herum und unten zurück zum selben Zurrpunkt. Sie zieht die Ladung zu ihrer Seite, deshalb immer paarweise (links und rechts). Je Schenkel LC · (cos α · cos β + 0,75 · μ · sin α). Bei rollender Ladung zählt keine Reibung.</p>
    <div class="fuss"><button type="button" class="gefahr" data-blatt="loeschen">Diese löschen</button>${anzahl > 1 ? '<button type="button" class="gefahr" data-blatt="alle-loeschen">Alle löschen</button>' : ''}<button type="button" data-blatt="fertig">Fertig</button></div>`);
}

export function oeffneGurtWahl() {
  const o = gewaehltesObjekt();
  const { ladung, seite } = gurtZiel(o);
  const e = ladung ? einheitVon(ladung) : null;
  // jede Methode vorher probeweise anlegen und prüfen, ob sie hier überhaupt geht
  const geht = ladung && !seite ? methoden(st.zustand, flaeche(), ladung.id) : null;
  const k = (art, titel, text) => {
    const nein = geht?.[art]?.ok === false ? geht[art].grund : null;
    const aus = art !== 'nieder' && (!e || (seite && !art.endsWith(seite))) || !!nein;
    return `<button type="button" data-neu="${art}" ${aus ? 'disabled' : ''}><span>${titel}<small>${nein ? `<span class="schlecht">✗ ${esc(nein)}</span>` : text}</small></span></button>`;
  };
  const vt = geht?.verteiler;
  oeffneBlatt(`<h3 id="blatt-titel">Gurt hinzufügen</h3>
    <div class="katalog" style="grid-template-columns:1fr">
      ${k('nieder', 'Niederzurren', 'quer über die Ladung, drückt sie auf die Fläche')}
      ${k('kopf-hinten', 'Kopflashing hinten', 'Schlinge um die Rückseite, hält gegen Rutschen nach hinten')}
      ${k('kopf-vorne', 'Kopflashing vorne', 'Schlinge um die Vorderseite, hält gegen Rutschen nach vorne')}
      ${seite ? '' : k('diagonal', 'Diagonalzurren (4 Gurte)', 'von den Ecken schräg nach außen, hält längs und quer')}
      ${seite ? '' : k('schraeg', 'Schrägzurren (4 Gurte)', 'von den Ecken quer zur Seite, hält seitlich')}
      ${seite ? '' : k('frei', 'Einzelgurt frei spannen', 'von einer Ecke zu einem beliebigen Zurrpunkt am Rahmen')}
      ${seite ? '' : k('bucht', 'Buchtlashing (Schlingen je Seite)', 'Schlinge um die Ladung, paarweise links und rechts; hält seitlich, auch gegen Rollen')}
    </div>
    ${e && !seite ? `<div class="feld"><span>Kopflashing als</span><div class="chips"><button type="button" data-verteiler="schlaufe" class="${st.verteilerAn && vt?.ok !== false ? '' : 'an'}">Kopflashing mit Schlaufe</button><button type="button" data-verteiler="epal" class="${st.verteilerAn && vt?.ok !== false ? 'an' : ''}" ${vt?.ok === false ? 'disabled' : ''}>mit EPAL als Lastverteiler</button></div></div>${vt?.ok === false ? `<p class="werte schlecht">✗ EPAL als Lastverteiler: ${esc(vt.grund)}</p>` : ''}` : ''}
    ${seite ? '<p class="werte">Die Schlinge läuft um diese Palette und die Ladung dahinter.</p>' : ''}
    ${!e ? `<p class="werte">${o?.hochkant ? 'Für ein Kopflashing die Palette direkt an die Ladung stellen (Knopf „An Wand“ oder ziehen).' : 'Für ein Kopflashing zuerst Ladegut antippen.'}</p>` : ''}
    <div style="height:12px"></div>${fuss(false)}`);
}

export function oeffneKatalog() {
  oeffneBlatt(`<h3 id="blatt-titel">Ladegut hinzufügen</h3>
    <div class="katalog">${LADEGUT.map((v) => `<button type="button" data-ladegut="${v.art}"><i style="background:${css(FARBEN[v.art])}"></i><span>${esc(v.name)}<small>${zahl(v.masse, 0)} kg · ${v.form === 'zylinder' ? `Ø ${zahl(v.l)} m` : `${zahl(v.l)} × ${zahl(v.b)} m`}</small></span></button>`).join('')}</div>
    <p class="werte">${gewaehltesObjekt()?.typ === 'palette' || gewaehltesObjekt()?.typ === 'rhm' ? 'Kommt auf die ausgewählte EPAL bzw. RHM.' : 'Kommt an die nächste freie Stelle.'}</p>
    ${fuss(false)}`);
}

export function oeffneHilfsmittel() {
  const sel = gewaehltesObjekt();
  const liste = HILFSMITTEL.map((v) => `<button type="button" data-hilfsmittel="${v.art}"><i style="background:${css(FARBEN[v.art])}"></i><span>${esc(v.name)}<small>${esc(v.info ?? (v.art === 'rhm' ? `rutschhemmend, μ = ${zahl(MU_RHM)}` : 'Europalette 1,2 × 0,8 m'))}</small></span></button>`).join('');
  oeffneBlatt(`<h3 id="blatt-titel">Hilfsmittel hinzufügen</h3>
    <div class="katalog" style="grid-template-columns:1fr">${liste}</div>
    <p class="werte">${sel && sel.typ !== 'rhm' && sel.typ !== 'fuell' ? 'Staupolster und Sperrbalken kommen direkt hinter die ausgewählte Ladung.' : 'Tipp: erst Ladung antippen, dann kommen Staupolster und Sperrbalken direkt dahinter.'}</p>
    ${fuss(false)}`);
}

// Netzgurt: oberen Punkt (am Netzrand) und unteren Punkt (Zurrpunkt am Rahmen) einzeln verschieben
export function oeffneNetzgurtBlatt() {
  const g = gewaehlterGurt();
  if (!g) return;
  const L = fahrzeug().laenge, info = st.ergebnis.gurte.find((i) => i.id === g.id);
  oeffneBlatt(`<h3 id="blatt-titel">Netzgurt (Paar)</h3><div class="lage" id="blatt-lage"></div>
    ${feld('Vorspannkraft S<sub>TF</sub> (vom Etikett)', stepper('stf', g.stf, { schritt: 50, min: 50, max: 2000, einheit: 'daN', nk: 0 }))}
    ${feld('Zurrkraft LC', stepper('lc', g.lc, { schritt: 500, min: 500, max: 10000, einheit: 'daN', nk: 0 }) + lcChips(g, 'lc'))}
    <div class="drei" style="grid-template-columns:1fr 1fr">
      ${feld('Oben am Netzrand (ab Stirnwand)', stepper('ngx', L / 2 - g.x, { schritt: 0.05, min: 0, max: L, einheit: 'm', nk: 2 }))}
      ${feld('Unten am Zurrpunkt (ab Stirnwand)', stepper('nga', L / 2 - (info?.ankerX ?? g.x), { schritt: 0.05, min: 0, max: L, einheit: 'm', nk: 2 }))}
    </div>
    <div class="chips"><button type="button" data-netzanker-auto class="${g.ankerX == null ? 'an' : ''}">Zurrpunkt automatisch (Ecke schräg zur Mitte, sonst gerade)</button></div>
    <p class="werte">Liegt der Zurrpunkt längs versetzt zum oberen Punkt, zieht der Gurt schräg und hält zusätzlich längs (Direktzurrung mit LC). Gerade nach unten wirkt er nur als Niederzurrung (S<sub>TF</sub>). Nach Norm werden die Verfahren getrennt gerechnet.</p>
    ${fuss()}`);
}

export function oeffneNetzBlatt() {
  const g = gewaehlterGurt();
  if (!g) return;
  oeffneBlatt(`<h3 id="blatt-titel">LaSi-Netz</h3><div class="lage" id="blatt-lage"></div>
    <div class="drei" style="grid-template-columns:1fr 1fr">
      ${feld('Länge', stepper('nl', g.l, { schritt: 0.1, min: 0.4, max: 13.6, einheit: 'm', nk: 2 }))}
      ${feld('Breite', stepper('nb', g.b, { schritt: 0.1, min: 0.4, max: 2.6, einheit: 'm', nk: 2 }))}
    </div>
    <p class="werte">Das Netz hält alle Einheiten darunter als Block zusammen, auch zur Seite. „Gurt +“ setzt ein Gurtpaar an den Netzrand (links und rechts, erst an die Ecken, dann dazwischen); gespannt drücken sie das Netz und alle Einheiten darunter auf die Fläche (je Seite μ · sin α · S<sub>TF</sub>). Allein sichert das Netz nichts. Nach Norm wird je Verfahren gerechnet, nicht gemischt.</p>
    ${fuss()}`);
}
