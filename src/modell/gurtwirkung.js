// Wirkung der einzelnen Zurrmittel auf die Ladeeinheiten (ein Schritt von pruefe).
// Jede Funktion bekommt den Rechenlauf `lauf` (siehe neuerLauf), trägt ihren Beitrag je Einheit ein
// (Reibung, Kippmoment, Direktzurrkraft) und gibt die Angaben zum Gurt zurück. Mangelhafte Gurte zählen nicht.
import { K_FAKTOR } from '../berechnung.js';
import { ankerZ, winkelFaktor, rechenkraftDaN, LUFT_KOPF, ZURRPUNKT_STANDARD } from './grundlagen.js';
import { ladeeinheiten } from './stapel.js';
import { gurtLage, kopfReihe, kopfLage, direktLage, buchtLage, direktWirkung, direktKippmomente } from './gurtlage.js';
import { freiraum, gurtKollision } from './raum.js';

const grad = (x) => (Math.asin(Math.min(1, x)) * 180) / Math.PI;
/** Einheiten, die unter einer Einheit im Stapel liegen */
export const darunter = (e) => (e.unten ? [e.unten, ...darunter(e.unten)] : []);
const mitgliedIds = (e, ...mehr) => new Set([...e.mitglieder.map((m) => m.id), ...mehr.filter(Boolean)]);
const leer = () => ({ vorwaerts: 0, rueckwaerts: 0, rechts: 0, links: 0 });

/**
 * Rechenlauf für eine Beladung: Einheiten, Lage, Netze, Beiträge je Einheit, Zurrpunkt-Belegungen und Hinweise.
 * Die Schritte von pruefe lesen und ergänzen ihn.
 */
export function neuerLauf({ objekte, gurte, flaeche }) {
  const { einheiten, lage } = ladeeinheiten(objekte);
  const lauf = {
    objekte, gurte, flaeche, einheiten, lage,
    hinweise: [],
    zp: flaeche.zurrpunkt ?? ZURRPUNKT_STANDARD,
    anker: [], // Belegungen der Zurrpunkte: { gurt, x, seite, last (daN), zul (daN) }
    // hochkant stehende Paletten: Lastverteiler für Kopflashings und Füllmittel für den Formschluss
    verteiler: objekte.filter((o) => o.typ === 'palette' && o.hochkant),
    // Beitrag jedes Gurts zu jeder Einheit
    beitrag: new Map(einheiten.map((e) => [e.id, { reib: 0, kipp: 0, gurte: [], kopf: { vorwaerts: 0, rueckwaerts: 0 }, direkt: leer(), moment: leer(), quellen: { vorwaerts: new Set(), rueckwaerts: new Set(), seitlich: new Set() } }])),
  };
  // LaSi-Netze: decken alle Einheiten ab, deren Mitte unter dem Netz liegt (nur die oberste Lage zählt als bedeckt)
  lauf.netze = gurte.filter((g) => g.art === 'netz').map((n) => {
    const r = { x0: n.x - n.l / 2, x1: n.x + n.l / 2, z0: n.z - n.b / 2, z1: n.z + n.b / 2 };
    const drin = (e) => { const cx = (e.f.x0 + e.f.x1) / 2, cz = (e.f.z0 + e.f.z1) / 2; return cx > r.x0 && cx < r.x1 && cz > r.z0 && cz < r.z1; };
    const einheitenUnter = einheiten.filter((e) => drin(e) && !e.oben.length);
    return { n, r, einheiten: einheitenUnter, oben: einheitenUnter.length ? Math.max(...einheitenUnter.map((e) => e.hoehe)) : 0 };
  });
  return lauf;
}

/** Gurt als mangelhaft melden: Hinweis und Angabe am Gurt */
function mangel(lauf, g, info, text) {
  lauf.hinweise.push({ art: 'gurt-mangel', id: g.id, text });
  return { ...info, mangel: text };
}
/** Erstes Teil, durch das der Weg läuft */
const durch = (lauf, punkte, ausgenommen) => gurtKollision(punkte, lauf.objekte, lauf.lage, ausgenommen);
/** Belegung eines Zurrpunkts mit Last (daN); zulässig ist LC des Punkts mal Winkelfaktor */
export function punktLast(lauf, g, x, z, last, alpha) {
  const faktor = winkelFaktor(lauf.zp, alpha), zul = lauf.zp.lc * faktor;
  lauf.anker.push({ gurt: g.id, x, seite: z < 0 ? 'l' : 'r', last, zul });
  return { last, zul, faktor, theta: 90 - alpha };
}
const einheitMit = (lauf, id) => lauf.einheiten.find((x) => x.mitglieder.some((m) => m.id === id));

/**
 * Netzgurt: Gurtpaar am Netzrand, links und rechts vom unteren Rand des Netzes zum Zurrpunkt. An den Ecken laufen
 * die Gurte schräg zur Netzmitte (Zurrpunkt 0,8 m nach innen), dazwischen gerade nach unten. Die Vorspannung drückt
 * das Netz auf die Fläche (Niederzurren: je Seite μ · sin α · S_TF); schräge Gurte halten außerdem längs als
 * Direktzurrung (LC). Nach Norm werden die Verfahren getrennt gerechnet.
 */
export function netzgurtWirkung(lauf, g) {
  const { flaeche, zp, beitrag } = lauf;
  const netz = lauf.netze.find((x) => x.n.id === g.netz);
  if (!netz || !netz.einheiten.length) return mangel(lauf, g, { id: g.id, art: 'netzgurt', getroffen: [], winkel: 0 }, 'Netzgurt ohne Netz.');
  const Bz = ankerZ(flaeche);
  const yRand = Math.max(0.05, netz.oben - 0.3);
  const mitte = (netz.r.x0 + netz.r.x1) / 2;
  const ecke = Math.abs(g.x - netz.r.x0) < 0.15 || Math.abs(g.x - netz.r.x1) < 0.15;
  // Zurrpunkt unten: von Hand gesetzt (g.ankerX) oder automatisch – Ecke schräg zur Mitte, sonst gerade darunter
  const ankerAuto = ecke ? g.x + Math.sign(mitte - g.x) * Math.min(0.8, Math.abs(mitte - g.x)) : g.x;
  const ankerX = Math.min(Math.max(g.ankerX ?? ankerAuto, -flaeche.laenge / 2), flaeche.laenge / 2);
  const schraeg = Math.abs(ankerX - g.x) > 0.1; // schräg gezurrt hält auch längs (Direktzurrung)
  const seiten = [[netz.r.z0, -Bz], [netz.r.z1, Bz]].map(([zR, zA]) => {
    const p0 = { x: g.x, y: yRand, z: zR }, a = { x: ankerX, y: 0, z: zA };
    const v = { x: a.x - p0.x, y: a.y - p0.y, z: a.z - p0.z }, n = Math.hypot(v.x, v.y, v.z) || 1;
    const d = { x: v.x / n, y: v.y / n, z: v.z / n };
    return { zR, zA, d, sin: -d.y };
  });
  const info = { id: g.id, art: 'netzgurt', getroffen: netz.einheiten.map((e) => e.id), x: g.x, ankerX, ecke, schraeg, yRand, seiten, winkel: grad((seiten[0].sin + seiten[1].sin) / 2) };
  if (g.x < netz.r.x0 - 1e-6 || g.x > netz.r.x1 + 1e-6) return mangel(lauf, g, info, 'Netzgurt liegt nicht am Netz.');
  info.punkt = punktLast(lauf, g, ankerX, -1, schraeg ? Math.min(g.lc, zp.lc * winkelFaktor(zp, grad(seiten[0].sin))) : rechenkraftDaN(g), grad(seiten[0].sin));
  const rechts = punktLast(lauf, g, ankerX, 1, schraeg ? Math.min(g.lc, zp.lc * winkelFaktor(zp, grad(seiten[1].sin))) : rechenkraftDaN(g), grad(seiten[1].sin));
  if (rechts.zul < info.punkt.zul) info.punkt = rechts;
  if (rechenkraftDaN(g) > info.punkt.zul + 1e-9) return mangel(lauf, g, info, `Vorspannkraft ${rechenkraftDaN(g)} daN ist mehr, als der Zurrpunkt hält (${Math.round(info.punkt.zul)} daN).`);
  const lcWirksam = Math.min(g.lc, info.punkt.zul);
  if (schraeg) info.lcWirksam = lcWirksam;
  const ft = rechenkraftDaN(g) * 10, summe = netz.einheiten.reduce((s2, e) => s2 + e.masseGesamt, 0);
  for (const oben of netz.einheiten) {
    const anteil = oben.masseGesamt / summe;
    for (const e of [oben, ...darunter(oben)]) {
      const b = beitrag.get(e.id);
      b.reib += e.mu * (seiten[0].sin + seiten[1].sin) * ft * anteil;
      b.kipp += ft * e.basis.lz * ((seiten[0].sin + seiten[1].sin) / 2) * anteil;
      if (schraeg) {
        for (const sd of seiten) {
          const w = direktWirkung(sd.d, lcWirksam * 10 * anteil, e.mu);
          for (const r of Object.keys(w)) b.direkt[r] += w[r];
          for (const r of ['vorwaerts', 'rueckwaerts']) if (w[r] > 0) b.quellen[r].add('direkt');
          if (w.rechts > 0 || w.links > 0) b.quellen.seitlich.add('direkt');
        }
      }
      if (!b.gurte.includes(g.id)) b.gurte.push(g.id);
    }
  }
  return info;
}

/** LaSi-Netz: hält selbst nichts, verbindet die Einheiten darunter (Block) und verteilt Gurte darüber */
export function netzWirkung(lauf, g) {
  const netz = lauf.netze.find((x) => x.n === g);
  const info = { id: g.id, art: 'netz', getroffen: netz.einheiten.map((e) => e.id), oben: netz.oben, ...netz.r };
  if (!netz.einheiten.length) return mangel(lauf, g, info, 'Netz liegt auf keiner Ladung.');
  return info;
}

/** Kopflashing (Kopfschlinge mit Endlosschlaufe) um eine Einheit oder eine Reihe; Haltekraft nach Masse verteilt */
export function kopfWirkung(lauf, g) {
  const { flaeche, zp, beitrag } = lauf;
  const e = einheitMit(lauf, g.ziel);
  if (!e) return mangel(lauf, g, { id: g.id, art: 'kopf', getroffen: [], winkel: 0 }, 'Kopflashing ohne Ladung.');
  const { reihe, flaeche: stirn } = kopfReihe(e, lauf.einheiten, g.seite);
  const k = kopfLage(g, stirn, lauf.verteiler, flaeche);
  const info = { id: g.id, art: 'kopf', getroffen: reihe.map((x) => x.id), ...k, faktor: undefined };
  const Bz = ankerZ(flaeche);
  // Weg: Spanngurt – Treffpunkt – um die Stirnfläche – Treffpunkt – Spanngurt, dazu der Ring über die Oberseite
  const weg = [{ x: k.ankerX, y: 0, z: -Bz }, { x: k.xJ, y: k.y, z: k.z0 }, { x: k.x, y: k.y, z: k.z0 }, { x: k.x, y: k.y, z: k.z1 }, { x: k.xJ, y: k.y, z: k.z1 }, { x: k.ankerX, y: 0, z: Bz }];
  const ring = [{ x: k.xJ, y: k.y, z: k.z0 }, { x: k.xJ, y: k.ringOben, z: k.z0 }, { x: k.xJ, y: k.ringOben, z: k.z1 }, { x: k.xJ, y: k.y, z: k.z1 }];
  if (!k.richtigHerum) return mangel(lauf, g, info, 'Zurrpunkt liegt nicht hinter dem Angriffspunkt der Schlaufe: Zurrpunkte weiter entfernt wählen.');
  if (reihe.some((x) => x.oben.length)) return mangel(lauf, g, info, 'Auf der Ladung liegt weitere Ladung: die Schlaufe kann nicht über die Oberseite. Kopflashing an der oberen Lage anlegen oder den Stapel verbändern.');
  const frei = new Set([...reihe.flatMap((x) => x.mitglieder.map((m) => m.id)), ...k.lastverteilerAlle.map((v) => v.id)]);
  const hindernis = durch(lauf, weg, frei) || durch(lauf, ring, frei);
  if (hindernis) return mangel(lauf, g, info, `Kopflashing läuft durch ${hindernis.name}.`);
  // Die Schlinge braucht Platz vor bzw. hinter der Fläche, bei jeder Einheit der Reihe
  const raum = reihe.map((x) => freiraum(lauf.objekte, lauf.lage, x, flaeche, g.seite === 'vorne' ? 'vorne' : 'hinten')).sort((a, b) => a.abstand - b.abstand)[0];
  if (raum.abstand < LUFT_KOPF) return mangel(lauf, g, info, raum.stirnwand ? 'Kopflashing an der Stirnwand geht nicht (dort Formschluss).' : `Kein Platz für die Schlinge: ${raum.hindernis.name} steht direkt ${g.seite === 'vorne' ? 'davor' : 'dahinter'}.`);
  const zulKopf = zp.lc * winkelFaktor(zp, k.winkel), lcKopf = Math.min(g.lc, zulKopf);
  info.punkt = punktLast(lauf, g, k.ankerX, -1, lcKopf, k.winkel);
  punktLast(lauf, g, k.ankerX, 1, lcKopf, k.winkel);
  info.lcWirksam = lcKopf;
  // Haltekraft mit dem kleinsten μ der Reihe, verteilt nach Masse auf die Einheiten
  const kraft = lcKopf * 10 * k.faktor(Math.min(...reihe.map((x) => x.mu)));
  const summe = reihe.reduce((s2, x) => s2 + x.masseGesamt, 0);
  for (const x of reihe) {
    const b = beitrag.get(x.id), anteil = x.masseGesamt / summe;
    b.kopf[k.richtung] += kraft * anteil;
    b.direkt[k.richtung] += kraft * anteil;
    b.quellen[k.richtung].add('kopf');
    b.gurte.push(g.id);
  }
  return info;
}

/** Buchtlashing: zwei Schenkel zum selben Zurrpunkt (je mit LC/2 des Punkts) ziehen die Ladung zur Seite */
export function buchtWirkung(lauf, g) {
  const { flaeche, zp, beitrag } = lauf;
  const e = einheitMit(lauf, g.ziel);
  if (!e) return mangel(lauf, g, { id: g.id, art: 'bucht', getroffen: [], winkel: 0 }, 'Buchtlashing ohne Ladung.');
  const k = buchtLage(g, e, flaeche);
  const info = { id: g.id, art: 'bucht', getroffen: [e.id], ...k };
  const hindernis = durch(lauf, [k.oben, k.a], mitgliedIds(e)) || durch(lauf, [k.unten, k.a], mitgliedIds(e));
  if (hindernis) return mangel(lauf, g, info, `Schlinge läuft durch ${hindernis.name}.`);
  if (g.x <= e.f.x0 || g.x >= e.f.x1) return mangel(lauf, g, info, 'Schlinge liegt neben der Ladung.');
  const lcBucht = Math.min(g.lc, (zp.lc * winkelFaktor(zp, k.winkel)) / 2);
  info.punkt = punktLast(lauf, g, k.a.x, k.a.z, 2 * lcBucht, k.winkel);
  info.lcWirksam = lcBucht;
  const b = beitrag.get(e.id);
  for (const d of [k.dOben, k.dUnten]) {
    const w = direktWirkung(d, lcBucht * 10, e.mu);
    const mo = direktKippmomente(d === k.dOben ? k.oben : k.unten, d, lcBucht * 10, e.basis);
    for (const r of Object.keys(w)) { b.direkt[r] += w[r]; b.moment[r] += mo[r]; }
  }
  b.quellen.seitlich.add('bucht');
  b.gurte.push(g.id);
  return info;
}

/** Diagonal-, Schrägzurren oder Einzelgurt von einer Ecke der Ladung zum Zurrpunkt */
export function direktGurtWirkung(lauf, g) {
  const { flaeche, zp, beitrag } = lauf;
  const e = einheitMit(lauf, g.ziel);
  if (!e) return mangel(lauf, g, { id: g.id, art: 'direkt', getroffen: [], winkel: 0 }, 'Direktzurrung ohne Ladung.');
  const k = direktLage(g, e, flaeche);
  const info = { id: g.id, art: 'direkt', getroffen: [e.id], ...k };
  const hindernis = durch(lauf, [k.p, k.a], mitgliedIds(e));
  if (hindernis) return mangel(lauf, g, info, `Gurt läuft durch ${hindernis.name}.`);
  if (Math.hypot(k.d.x, k.d.z) < 0.25) return mangel(lauf, g, info, 'Gurt fast senkrecht, hält so kaum. Ladung vom Rand abrücken oder Zurrpunkt weiter weg wählen.');
  const lcDirekt = Math.min(g.lc, zp.lc * winkelFaktor(zp, k.winkel));
  info.punkt = punktLast(lauf, g, k.a.x, k.a.z, lcDirekt, k.winkel);
  info.lcWirksam = lcDirekt;
  const b = beitrag.get(e.id);
  const w = direktWirkung(k.d, lcDirekt * 10, e.mu);
  const mo = direktKippmomente(k.p, k.d, lcDirekt * 10, e.basis);
  for (const r of Object.keys(w)) { b.direkt[r] += w[r]; b.moment[r] += mo[r]; }
  for (const r of ['vorwaerts', 'rueckwaerts']) if (w[r] > 0) b.quellen[r].add(g.variante);
  if (w.rechts > 0 || w.links > 0) b.quellen.seitlich.add(g.variante);
  b.gurte.push(g.id);
  return info;
}

/** Niederzurren: der Gurt drückt die berührten Einheiten und alles darunter im Stapel auf die Fläche */
export function niederWirkung(lauf, g) {
  const { flaeche, einheiten, netze, beitrag, hinweise } = lauf;
  // Über einem Netz liegt der Gurt auf dem Netz – auch zwischen zwei Reihen trägt das Netz
  const netzX = netze.find((x) => g.x > x.r.x0 && g.x < x.r.x1 && x.einheiten.length);
  const basis = netzX ? einheiten.map((e) => (netzX.einheiten.includes(e) ? { ...e, f: { ...e.f, x0: netzX.r.x0, x1: netzX.r.x1 } } : e)) : einheiten;
  const gl0 = gurtLage(g, basis, flaeche.bord ? 2 * ankerZ(flaeche) : flaeche.breite);
  const gl = { ...gl0, getroffen: gl0.getroffen.map((x) => einheiten.find((e) => e.id === x.id)) };
  const info = { id: g.id, winkel: gl.winkel, getroffen: gl.getroffen.map((e) => e.id), hoehe: gl.hoehe ?? 0, z0: gl.z0, z1: gl.z1, weg: gl.weg };
  if (!gl.getroffen.length) return mangel(lauf, g, info, 'Gurt liegt auf keiner Ladung.');
  const weg = gl.weg.map(([z, y]) => ({ x: g.x, y, z }));
  const gedrueckt = [...new Set(gl.getroffen.flatMap((e) => [e, ...darunter(e)]))];
  const hindernis = durch(lauf, weg, new Set(gedrueckt.flatMap((e) => e.mitglieder.map((m) => m.id))));
  if (hindernis) return mangel(lauf, g, info, `Gurt läuft durch ${hindernis.name}.`);
  if (g.stf > g.lc / 2) hinweise.push({ art: 'gurt', id: g.id, text: `S_TF ${g.stf} daN ist mehr als 0,5 · LC; gerechnet wird mit ${g.lc / 2} daN.` });
  // Empfindliche oder scharfe Kanten (Karton, Papier, Kunststoff, Stahl): Kantenschutz empfehlen
  const kanten = gl.getroffen.flatMap((e) => e.mitglieder).filter((m) => m.typ === 'ladung' && ['papier', 'kunststoff', 'stahl'].includes(m.material) && m.form !== 'zylinder' && m.form !== 'rohr');
  if (!g.kantenschutz && kanten.length) hinweise.push({ art: 'gurt', id: g.id, text: `Kantenschutz verwenden: Gurt läuft über Kanten von ${[...new Set(kanten.map((m) => m.name.split(/[ ,]/)[0]))].join(', ')}.` });
  // Die Vorspannkraft wirkt an beiden Zurrpunkten; sie darf die zulässige Zugkraft des Zurrpunkts nicht übersteigen
  const sinL = (a, b) => { const dz = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]); return dz <= 1e-6 ? 1 : dy / Math.hypot(dz, dy); };
  info.punkt = punktLast(lauf, g, g.x, -1, rechenkraftDaN(g), grad(sinL(gl.weg[0], gl.weg[1])));
  const rechts = punktLast(lauf, g, g.x, 1, rechenkraftDaN(g), grad(sinL(gl.weg.at(-1), gl.weg.at(-2))));
  if (rechts.zul < info.punkt.zul) info.punkt = rechts;
  if (rechenkraftDaN(g) > info.punkt.zul + 1e-9) return mangel(lauf, g, info, `Vorspannkraft ${rechenkraftDaN(g)} daN ist mehr, als der Zurrpunkt hält (${Math.round(info.punkt.zul)} daN).`);
  const ft = rechenkraftDaN(g) * 10; // N
  const k = g.zweiRatschen ? K_FAKTOR.zweiSpannelemente : K_FAKTOR.einSpannelement;
  const druecke = (oben, anteil) => {
    for (const e of [oben, ...darunter(oben)]) {
      const b = beitrag.get(e.id);
      b.reib += k * e.mu * gl.sinAlpha * ft * anteil;
      b.kipp += ft * (e.basis.lz) * gl.sinAlpha * anteil;
      if (!b.gurte.includes(g.id)) b.gurte.push(g.id);
    }
  };
  // Liegt der Gurt über einem Netz, verteilt das Netz die Kraft auf alle Einheiten darunter (nach Masse)
  const netz = netze.find((x) => g.x > x.r.x0 && g.x < x.r.x1 && gl.getroffen.some((e) => x.einheiten.includes(e)));
  if (netz) {
    info.netz = netz.n.id;
    info.getroffen = netz.einheiten.map((e) => e.id);
    const summe = netz.einheiten.reduce((s2, e) => s2 + e.masseGesamt, 0);
    for (const oben of netz.einheiten) druecke(oben, oben.masseGesamt / summe);
    return info;
  }
  for (const oben of gl.getroffen) druecke(oben, 1 / gl.getroffen.length);
  return info;
}

/** Wirkung eines Gurts nach seiner Art */
export function gurtWirkung(lauf, g) {
  if (g.art === 'netzgurt') return netzgurtWirkung(lauf, g);
  if (g.art === 'netz') return netzWirkung(lauf, g);
  if (g.art === 'kopf') return kopfWirkung(lauf, g);
  if (g.art === 'bucht') return buchtWirkung(lauf, g);
  if (g.art === 'direkt') return direktGurtWirkung(lauf, g);
  return niederWirkung(lauf, g);
}
