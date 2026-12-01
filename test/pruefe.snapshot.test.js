// Vergleichstest: Das Ergebnis von pruefe() für viele Beladungen (alle Beispiele, alle Übungen, dazu Abwandlungen)
// muss genau dem gespeicherten Stand entsprechen. So fällt jede ungewollte Änderung an der Berechnung auf.
// Gespeichert gepackt in test/daten/pruefe-snapshot.json.gz.
// Neu schreiben (nur nach gewollter Änderung der Berechnung): NEU=1 node --test test/pruefe.snapshot.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { pruefe } from '../src/modell.js';
import { LADEFLAECHEN, beispiel } from '../src/daten.js';
import { UEBUNGEN } from '../src/uebungen.js';
import { FAHRZEUGE, ladeflaeche } from '../src/daten.js';

const DATEI = new URL('./daten/pruefe-snapshot.json.gz', import.meta.url);
const r6 = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : String(v)) : v);

/** Ergebnis in vergleichbare Form bringen (ohne Funktionen, Maps und Objektverweise) */
function kurz(r) {
  return {
    ok: r.ok,
    hinweise: r.hinweise.map((h) => `${h.art}|${h.id ?? (h.ids ?? []).join(',')}|${h.text}`),
    einheiten: r.ergebnisse.map((e) => ({
      id: e.id, ok: e.ok, masse: r6(e.einheit.masse), mu: r6(e.einheit.mu), gurte: e.gurte,
      richtungen: Object.fromEntries(Object.entries(e.richtungen).map(([k, d]) => [k, {
        ok: d.ok, methode: d.methode, formschluss: d.formschluss, brauch: r6(d.brauch), hat: r6(d.hat), auslastung: r6(d.auslastung),
        block: d.block ? { ids: d.block.ids, methode: d.block.methode, auslastung: r6(d.block.auslastung), netz: d.block.netz } : null,
      }])),
      kippen: { seitlich: { ok: e.kippen.seitlich.ok, brauch: r6(e.kippen.seitlich.brauch), hat: r6(e.kippen.seitlich.hat) }, laengs: e.kippen.laengs.ok },
    })),
    gurte: r.gurte.map((g) => ({ id: g.id, getroffen: g.getroffen, winkel: r6(g.winkel), mangel: g.mangel ?? null, punkt: g.punkt ? { last: r6(g.punkt.last), zul: r6(g.punkt.zul) } : null, lc: r6(g.lcWirksam), netz: g.netz ?? null })),
    zurrpunkte: r.zurrpunkte.map((p) => ({ x: r6(p.x), seite: p.seite, auslastung: r6(p.auslastung), gurte: [...p.gurte] })),
    stirnwand: [r6(r.stirnwandLast), r6(r.stirnwandMax)],
    balken: [...r.balkenLast].map(([k, v]) => [k, r6(v)]),
    bord: [r6(r.bordLast.links), r6(r.bordLast.rechts), r6(r.bordMax)],
  };
}

// Bausteine für eigene Fälle
const kiste = (id, x, z = 0, mehr = {}) => ({ id, typ: 'ladung', art: 'holzkiste', name: `Kiste ${id}`, form: 'quader', material: 'holz', masse: 1200, l: 1.2, b: 0.8, h: 1, x, z, drehung: 0, ...mehr });
const epal = (id, x, z = 0, mehr = {}) => ({ id, typ: 'palette', art: 'europalette', name: 'EPAL', form: 'quader', material: 'holz', masse: 25, l: 1.2, b: 0.8, h: 0.144, x, z, drehung: 0, ...mehr });
const fuell = (id, art, x, mehr = {}) => ({ id, typ: 'fuell', art, name: art, form: 'quader', material: 'holz', masse: 5, l: 0.2, b: 1.2, h: 1.2, x, z: 0, drehung: 0, ...mehr });
const nieder = (id, x, mehr = {}) => ({ id, x, stf: 500, lc: 2500, zweiRatschen: false, ...mehr });

function eigeneFaelle() {
  const L2 = 6.8;
  return {
    'Kopfschlinge hinten': { objekte: [kiste('a', 0)], gurte: [nieder('n', 0), { id: 'k', art: 'kopf', ziel: 'a', seite: 'hinten', abstand: 1, lc: 2500, stf: 500 }] },
    'Kopfschlinge mit Lastverteiler': { objekte: [kiste('a', 0), epal('v', -0.672, 0, { hochkant: true, drehung: 90, l: 0.8, b: 1.2, h: 1.2 })], gurte: [{ id: 'k', art: 'kopf', ziel: 'a', seite: 'hinten', abstand: 1.2, lc: 2500, stf: 500 }] },
    'Kopfschlinge Reihe': { objekte: [kiste('a', 0, -0.62), kiste('b', 0, 0.62)], gurte: [{ id: 'k', art: 'kopf', ziel: 'a', seite: 'hinten', abstand: 1, lc: 2500, stf: 500 }, nieder('n', 0)] },
    'Kopfschlinge vorne blockiert': { objekte: [kiste('a', 0), kiste('b', 1.22)], gurte: [{ id: 'k', art: 'kopf', ziel: 'a', seite: 'vorne', abstand: 1, lc: 2500, stf: 500 }] },
    Buchtlashing: { objekte: [kiste('a', 0, 0, { h: 1.6, masse: 2000 })], gurte: ['l', 'r'].flatMap((seite, i) => [0.3, -0.3].map((x, j) => ({ id: `b${i}${j}`, art: 'bucht', ziel: 'a', seite, x: x + (seite === 'l' ? 0.1 : -0.1), lc: 2500, stf: 500 }))) },
    Diagonalzurren: { objekte: [kiste('a', 0, 0, { masse: 3000 })], gurte: ['vl', 'vr', 'hl', 'hr'].map((ecke, i) => ({ id: `d${i}`, art: 'direkt', variante: 'diagonal', gruppe: 'g', ziel: 'a', ecke, abstand: 1, anschlag: 0.5, lc: 2500, stf: 500 })) },
    Schraegzurren: { objekte: [kiste('a', 0, 0, { masse: 3000 })], gurte: ['vl', 'vr', 'hl', 'hr'].map((ecke, i) => ({ id: `s${i}`, art: 'direkt', variante: 'schraeg', gruppe: 'g', ziel: 'a', ecke, abstand: 0, anschlag: 0.5, lc: 2500, stf: 500 })) },
    'Einzelgurt frei': { objekte: [kiste('a', 0)], gurte: [{ id: 'f', art: 'direkt', variante: 'frei', ziel: 'a', ecke: 'hl', ankerSeite: 'l', ankerX: -1.5, anschlag: 0.5, lc: 2500, stf: 500, abstand: 0 }] },
    'Stirnwand mit Staupolster': { objekte: [kiste('a', L2 - 0.6 - 0.2), fuell('p', 'staupolster', L2 - 0.1, { material: 'papier' }), kiste('b', L2 - 0.6 - 0.2 - 1.2)], gurte: [nieder('n1', L2 - 0.8), nieder('n2', L2 - 2)] },
    'Sperrbalken hinten': { objekte: [kiste('a', 0), kiste('b', 1.2), fuell('s', 'sperrbalken', -0.64, { l: 0.08, b: 2.48, h: 0.08, lc: 800, material: 'stahl' })], gurte: [nieder('n', 0.6)] },
    'Klemmbalken überlastet': { objekte: [kiste('a', 0, 0, { masse: 5000 }), fuell('s', 'klemmbalken', -0.64, { l: 0.08, b: 2.48, h: 0.08, lc: 400, material: 'stahl' })], gurte: [] },
    'Kantholz zwischen Kisten': { objekte: [kiste('a', L2 - 0.6), fuell('h', 'kantholz', L2 - 1.25, { l: 0.1, h: 0.1 }), kiste('b', L2 - 1.9)], gurte: [nieder('n', L2 - 1.9)] },
    'Stapel lose': { objekte: [epal('p1', 0), kiste('a', 0, 0, { h: 0.8, masse: 600 }), epal('p2', 0, 0, { stufe: 1 }), kiste('b', 0, 0, { h: 0.8, masse: 400, stufe: 1 })], gurte: [nieder('n1', -0.3), nieder('n2', 0.3)] },
    'Stapel verbändert': { objekte: [epal('p1', 0, 0, { verbaendert: true }), kiste('a', 0, 0, { h: 0.8, masse: 600 }), kiste('b', 0, 0, { h: 0.6, masse: 300 })], gurte: [nieder('n1', -0.3), nieder('n2', 0.3)] },
    'Rohr rollt': { objekte: [{ ...kiste('r', 0, 0, { form: 'rohr', material: 'stahl', l: 6, b: 0.5, h: 0.5, masse: 2000 }) }], gurte: [nieder('n1', -2), nieder('n2', 2)] },
    'Rohr mit Keilen quer': { objekte: [{ ...kiste('r', 0, 0, { form: 'rohr', material: 'stahl', l: 2, b: 0.5, h: 0.6, masse: 900, keile: true, drehung: 90 }) }], gurte: [nieder('n1', 0)] },
    'Netz über Fässern': {
      objekte: [-0.3, 0.3].flatMap((x, i) => [-0.6, 0, 0.6].map((z, j) => ({ id: `f${i}${j}`, typ: 'ladung', art: 'fass', name: 'Fass', form: 'zylinder', material: 'stahl', masse: 250, l: 0.6, b: 0.6, h: 0.9, x, z, drehung: 0 }))),
      gurte: [{ id: 'netz', art: 'netz', x: 0, z: 0, l: 1.3, b: 1.9 }, { id: 'ng1', art: 'netzgurt', netz: 'netz', x: -0.65, lc: 2500, stf: 500 }, { id: 'ng2', art: 'netzgurt', netz: 'netz', x: 0.65, lc: 2500, stf: 500 }, { id: 'ng3', art: 'netzgurt', netz: 'netz', x: 0, lc: 2500, stf: 500, ankerX: 1 }, nieder('über', 0.2)],
    },
    'Bordwand seitlich': { objekte: [kiste('a', 0, -0.84), kiste('b', 0, 0, { b: 0.8 }), kiste('c', 0, 0.84)], gurte: [nieder('n', 0)] },
    'Bordwand einseitig': { objekte: [kiste('a', 2, -0.84, { masse: 2500 })], gurte: [{ id: 'd1', art: 'direkt', variante: 'schraeg', ziel: 'a', ecke: 'vr', abstand: 0, anschlag: 0.5, lc: 2500, stf: 500 }] },
    Kollision: { objekte: [kiste('a', 0), kiste('b', 0.5, 0.5)], gurte: [nieder('n', 0.2)] },
    'Kartons ohne Kantenschutz': { objekte: [kiste('k', 0, 0, { art: 'kartons', material: 'papier', masse: 300 })], gurte: [nieder('n', 0), nieder('m', 0.3, { kantenschutz: true })] },
    'Zurrpunkt überlastet': { objekte: [kiste('a', 0, 0, { b: 2.4, masse: 4000 })], gurte: [0, 0.05, 0.1, 0.15, 0.2].map((x, i) => nieder(`z${i}`, x, { stf: 1000, lc: 4000 })) },
  };
}

/** Alle Fälle: Beispiele je Ladefläche, Übungen, und Abwandlungen davon */
function faelle() {
  const liste = [];
  const flaecheVon = (f, zp) => ({ ...f, zurrpunkt: zp ?? { art: 'en12640', lc: f.zurrpunktLC ?? 2000 }, nutzlast: f.nutzlast });
  const kopie = (b) => JSON.parse(JSON.stringify({ objekte: b.objekte, gurte: b.gurte }));
  const abwandeln = (name, f, b) => {
    liste.push([name, { ...kopie(b), flaeche: flaecheVon(f) }]);
    // jeden Gurt einmal weglassen
    b.gurte.forEach((g, i) => { const k = kopie(b); k.gurte.splice(i, 1); liste.push([`${name} ohne ${g.id}`, { ...k, flaeche: flaecheVon(f) }]); });
    // Anschlagpunkte mit Belastungswinkel, Zurrschiene, schwache Zurrpunkte
    liste.push([`${name} winkel`, { ...kopie(b), flaeche: flaecheVon(f, { art: 'winkel', wll: 1, lc: 2000 }) }]);
    liste.push([`${name} schiene`, { ...kopie(b), flaeche: flaecheVon(f, { art: 'schiene', lc: 800 }) }]);
    liste.push([`${name} kleine Nutzlast`, { ...kopie(b), flaeche: { ...flaecheVon(f), nutzlast: 2000 } }]);
    // alles 0,3 m nach hinten, quer verschoben, ohne RHM
    const k = kopie(b); for (const o of k.objekte) o.x -= 0.3; for (const g of k.gurte) if (g.x != null) g.x -= 0.3;
    liste.push([`${name} nach hinten`, { ...k, flaeche: flaecheVon(f) }]);
    const q = kopie(b); for (const o of q.objekte) o.z += 0.1;
    liste.push([`${name} quer`, { ...q, flaeche: flaecheVon(f) }]);
    const o = kopie(b); o.objekte = o.objekte.filter((x) => x.typ !== 'rhm');
    liste.push([`${name} ohne RHM`, { ...o, flaeche: flaecheVon(f) }]);
  };
  for (const f of LADEFLAECHEN) abwandeln(`Beispiel ${f.id}`, f, beispiel(f.id));
  // eigene Fälle für Verfahren, die in den Beispielen fehlen
  const sattel = LADEFLAECHEN.find((f) => f.id === 'sattel'), bord = LADEFLAECHEN.find((f) => f.id === 'sattel_bord');
  for (const [name, b] of Object.entries(eigeneFaelle())) abwandeln(name, name.includes('Bordwand') ? bord : sattel, b);
  for (const u of UEBUNGEN) {
    const f = ladeflaeche(FAHRZEUGE.find((x) => x.id === u.fahrzeugId), u.teil);
    abwandeln(`Übung ${u.id} Start`, f, u.start());
    abwandeln(`Übung ${u.id} Lösung`, f, u.loesung());
  }
  return liste;
}

const jetzt = JSON.parse(JSON.stringify(Object.fromEntries(faelle().map(([name, b]) => [name, kurz(pruefe(b))]))));

if (process.env.NEU) {
  fs.mkdirSync(new URL('./daten/', import.meta.url), { recursive: true });
  fs.writeFileSync(DATEI, gzipSync(`${JSON.stringify(jetzt, null, 1)}\n`, { level: 9 }));
}

const gespeichert = JSON.parse(gunzipSync(fs.readFileSync(DATEI)).toString('utf8'));

test('Vergleich deckt alle Fälle ab', () => {
  assert.deepEqual(Object.keys(jetzt).sort(), Object.keys(gespeichert).sort());
  assert.ok(Object.keys(jetzt).length > 100);
});
for (const name of Object.keys(gespeichert)) {
  test(`pruefe unverändert: ${name}`, () => assert.deepEqual(jetzt[name], gespeichert[name]));
}
