import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stapeln } from '../src/modell.js';
import { bewegGruppe, ziehGruppe, ueberschneidung, anWand, verschiebe, abstandVorne, unterlage, setzeUnterlage, freierGurtX, vereinigung } from '../src/aktionen.js';

const flaeche = { laenge: 13.6, breite: 2.48 };
let n = 0;
const id = (p) => `${p}${++n}`;
const kiste = (i, x, z = 0, mehr = {}) => ({ id: i, typ: 'ladung', name: 'Kiste', material: 'holz', masse: 500, l: 1.2, b: 1.0, h: 1, x, z, drehung: 0, ...mehr });
const palette = (i, x, z = 0) => ({ id: i, typ: 'palette', art: 'europalette', name: 'Europalette', material: 'holz', masse: 25, l: 1.2, b: 0.8, h: 0.144, x, z, drehung: 0 });
const matte = (i, x, z = 0) => ({ id: i, typ: 'rhm', art: 'rhm', name: 'RHM', material: 'rhm', masse: 0, l: 1.2, b: 0.8, h: 0.008, x, z, drehung: 0 });

test('Ladung auf Palette und RHM bewegt die ganze Einheit, Ladung auf Ladung nur sich', () => {
  const o = [matte('m', 0), palette('p', 0), kiste('k', 0), kiste('oben', 0)];
  const lage = stapeln(o);
  assert.deepEqual(bewegGruppe(o, lage, o[2]).gruppe.map((a) => a.id).sort(), ['k', 'm', 'oben', 'p']);
  assert.deepEqual(bewegGruppe(o, lage, o[3]).gruppe.map((a) => a.id), ['oben']);
});

test('An Wand: bis zur Stirnwand, sonst bis an die Ladung davor', () => {
  const o = [kiste('a', 0)];
  anWand(o, stapeln(o), o[0], flaeche);
  assert.equal(o[0].x, 6.2);
  const zwei = [kiste('vorne', 6.2), kiste('hinten', 0)];
  anWand(zwei, stapeln(zwei), zwei[1], flaeche);
  assert.equal(zwei[1].x, 5.0);
  const daneben = [kiste('vorne', 6.2, -0.7), kiste('hinten', 0, 0.7)];
  anWand(daneben, stapeln(daneben), daneben[1], flaeche);
  assert.equal(daneben[1].x, 6.2); // andere Seite, also bis an die Wand
});

test('Abstand nach vorne', () => {
  const o = [kiste('vorne', 6.2), kiste('hinten', 4.0)];
  const a = abstandVorne(o, stapeln(o), o[1], flaeche);
  assert.ok(Math.abs(a.abstand - 1.0) < 1e-9); // vorne beginnt bei 5,6, hinten endet bei 4,6
  assert.equal(a.bis.id, 'vorne');
  assert.ok(Math.abs(a.stirnwand - 2.2) < 1e-9);
});

test('Verschieben: seitlich bis 0,5 m, hinten bis 4 m Überstand, vorne bis zur Stirnwand', () => {
  const o = [palette('p', 0), kiste('k', 0)];
  verschiebe(o, stapeln(o), o[1], 0, 5, flaeche);
  assert.equal(vereinigung(o).z1, 1.74);
  assert.equal(o[0].z, o[1].z);
  verschiebe(o, stapeln(o), o[1], -20, 0, flaeche);
  assert.ok(Math.abs(vereinigung(o).x0 - -10.8) < 1e-9);
  verschiebe(o, stapeln(o), o[1], 30, 0, flaeche);
  assert.equal(vereinigung(o).x1, 6.8);
});

test('Unterlage wechseln: Palette, RHM, beides, zurück auf die Fläche', () => {
  const o = [kiste('k', 2)];
  assert.equal(unterlage(o, stapeln(o), o[0]).art, 'flaeche');
  assert.equal(setzeUnterlage(o, stapeln(o), o[0], 'palette-matte', id), true);
  let lage = stapeln(o);
  assert.equal(unterlage(o, lage, o[0]).art, 'palette-matte');
  assert.equal(lage.get('k').y, 0.152);
  setzeUnterlage(o, lage, o[0], 'matte', id);
  lage = stapeln(o);
  assert.equal(unterlage(o, lage, o[0]).art, 'matte');
  assert.equal(o.length, 2);
  setzeUnterlage(o, lage, o[0], 'flaeche', id);
  assert.equal(o.length, 1);
});

test('Geteilte Palette wird nicht verändert', () => {
  const o = [palette('p', 0), kiste('a', -0.3, 0, { l: 0.6 }), kiste('b', 0.3, 0, { l: 0.6 })];
  const lage = stapeln(o);
  assert.equal(unterlage(o, lage, o[1]).geteilt, true);
  assert.equal(setzeUnterlage(o, lage, o[1], 'flaeche', id), false);
  assert.equal(o.length, 3);
});

test('Neuer Gurt sucht eine freie Stelle', () => {
  const u = { x0: -0.6, x1: 0.6 };
  assert.equal(freierGurtX([], u), 0);
  assert.equal(freierGurtX([{ x: 0 }], u), -0.3);
  assert.equal(freierGurtX([{ x: 0 }, { x: -0.3 }], u), 0.3);
});

test('EPAL-Stellplätze: Sattel 33 längs, 34 quer; kleiner Lkw 15 / 14', async () => {
  const { stellplaetze, platzFrei } = await import('../src/aktionen.js');
  const sattel = { laenge: 13.6, breite: 2.48 }, klein = { laenge: 6.2, breite: 2.4 };
  assert.equal(stellplaetze(sattel, 'laengs').length, 33);
  assert.equal(stellplaetze(sattel, 'quer').length, 34);
  assert.equal(stellplaetze(klein, 'laengs').length, 15);
  assert.equal(stellplaetze(klein, 'quer').length, 14);
  const erster = stellplaetze(sattel, 'laengs')[0];
  assert.deepEqual([erster.x, erster.z, erster.drehung], [6.2, -0.8, 0]); // an der Stirnwand, links
  const belegt = [palette('p', 6.2, -0.8)];
  assert.equal(platzFrei(erster, belegt), false);
  assert.equal(platzFrei(stellplaetze(sattel, 'laengs')[1], belegt), true);
});

test('Alle Plätze voll: EPAL stapeln sich am ersten Platz bis zur Höhengrenze', async () => {
  const { stellplaetze, stapelPlatz } = await import('../src/aktionen.js');
  const sattel = { laenge: 13.6, breite: 2.48 };
  const plaetze = stellplaetze(sattel, 'laengs');
  const objekte = plaetze.map((p, i) => ({ ...palette(`p${i}`, p.x, p.z), drehung: p.drehung }));
  let s = stapelPlatz(plaetze, objekte, stapeln(objekte), 2.8);
  assert.deepEqual([s.platz.x, s.platz.z, s.y], [6.2, -0.8, 0.144]);
  // bis 2,8 m passen 19 EPAL übereinander, dann geht es am zweiten Platz weiter
  for (let n = 2; n <= 19; n++) objekte.push({ ...palette(`s${n}`, 6.2, -0.8) });
  s = stapelPlatz(plaetze, objekte, stapeln(objekte), 2.8);
  assert.deepEqual([s.platz.x, s.platz.z], [6.2, 0]);
  // auf Ladung wird nicht gestapelt
  const mitLadung = [palette('p', 6.2, -0.8), kiste('k', 6.2, -0.8)];
  assert.equal(stapelPlatz([plaetze[0]], mitLadung, stapeln(mitLadung), 2.8), null);
});

test('Mitte: Gruppe quer zentrieren, Abstand zu beiden Bordkanten', async () => {
  const { zentriere, abstandSeiten } = await import('../src/aktionen.js');
  const o = [palette('p', 2, 0.6), kiste('k', 2, 0.6, { b: 0.8 })];
  let s = abstandSeiten(o, stapeln(o), o[1], flaeche);
  assert.ok(Math.abs(s.links - 1.44) < 1e-9 && Math.abs(s.rechts - 0.24) < 1e-9);
  zentriere(o, stapeln(o), o[1]);
  assert.deepEqual([o[0].z, o[1].z], [0, 0]);
  s = abstandSeiten(o, stapeln(o), o[1], flaeche);
  assert.ok(Math.abs(s.links - 0.84) < 1e-9 && Math.abs(s.rechts - 0.84) < 1e-9);
});

test('RHM: Teile auf der Ladefläche ohne RHM, von der Stirnwand nach hinten', async () => {
  const { ohneRhm } = await import('../src/aktionen.js');
  const o = [palette('a', 2), palette('b', 5), matte('m', 5), palette('c', 0), kiste('k', 0)];
  assert.deepEqual(ohneRhm(o, stapeln(o)).map((x) => x.id), ['a', 'c']);
});

test('Beladene EPAL auf beladene EPAL abstellen: eine Stufe höher', async () => {
  const { stufeSetzen } = await import('../src/aktionen.js');
  const { ladeeinheiten } = await import('../src/modell.js');
  const o = [palette('p1', 0), kiste('k1', 0, 0, { b: 0.8, h: 0.8 }), palette('p2', 0), kiste('k2', 0, 0, { b: 0.8, h: 0.8 })];
  assert.equal(stufeSetzen(o, [o[2], o[3]], o[2]), 1);
  const { einheiten, lage } = ladeeinheiten(o);
  assert.equal(einheiten.length, 2);
  assert.ok(Math.abs(lage.get('p2').y - 0.944) < 1e-9); // auf der Kiste darunter
  // wieder auf freie Fläche: Stufe 0
  o[2].x = o[3].x = 3;
  assert.equal(stufeSetzen(o, [o[2], o[3]], o[2]), 0);
  assert.equal(o[2].stufe, undefined);
});

test('Unterlage: RHM zwischen Ladung und EPAL, RHM oben und unten', async () => {
  const { pruefe } = await import('../src/modell.js');
  const flaeche = { laenge: 13.6, breite: 2.48 };
  const o = [kiste('k', 0, 0, { material: 'kunststoff', b: 0.8 })];
  setzeUnterlage(o, stapeln(o), o[0], 'matte-palette', id);
  let lage = stapeln(o);
  assert.equal(unterlage(o, lage, o[0]).art, 'matte-palette');
  assert.equal(lage.get('k').y, 0.152); // 0,144 EPAL + 0,008 RHM
  assert.equal(lage.get('k').traeger.typ, 'rhm');
  // Kiste auf RHM (0,6), EPAL auf Fläche (Holz 0,45): es zählt 0,45
  assert.equal(pruefe({ objekte: o, gurte: [], flaeche }).ergebnisse[0].einheit.mu, 0.45);
  setzeUnterlage(o, lage, o[0], 'matte-palette-matte', id);
  lage = stapeln(o);
  assert.equal(unterlage(o, lage, o[0]).art, 'matte-palette-matte');
  assert.equal(pruefe({ objekte: o, gurte: [], flaeche }).ergebnisse[0].einheit.mu, 0.6);
  setzeUnterlage(o, lage, o[0], 'palette-matte', id);
  assert.equal(unterlage(o, stapeln(o), o[0]).art, 'palette-matte');
  assert.equal(pruefe({ objekte: o, gurte: [], flaeche }).ergebnisse[0].einheit.mu, 0.2); // Kunststoff auf EPAL
});

test('Nicht ineinander schieben: Überschneidung erkennen, Aufeinanderstellen erlaubt', async () => {
  const { ueberschneidung } = await import('../src/aktionen.js');
  const a = kiste('a', 0), b = kiste('b', 1.0); // 1,2 m lang: ragen 0,2 m ineinander
  assert.equal(ueberschneidung([a, b], new Set(['b']))?.id, 'a');
  b.x = 1.2;
  assert.equal(ueberschneidung([a, b], new Set(['b'])), null); // genau aneinander
  const o = [palette('p', 0), kiste('k', 0.1)];               // Kiste steht auf der EPAL
  assert.equal(ueberschneidung(o, new Set(['k'])), null);
  const daneben = [palette('p', 0), kiste('k', 0.9)];         // Mitte neben der EPAL: steht am Boden und ragt hinein
  assert.equal(ueberschneidung(daneben, new Set(['k']))?.id, 'p');
  assert.equal(ueberschneidung([matte('m', 0), kiste('k', 0.3)], new Set(['k'])), null); // RHM stört nicht
});

test('Ziehen: Ladung löst sich von der EPAL, verbändert bleibt sie dran, EPAL nimmt alles mit', () => {
  const o = [matte('m', 0), palette('p', 0), kiste('k', 0), kiste('oben', 0)];
  let lage = stapeln(o);
  const z = ziehGruppe(o, lage, o[2]);
  assert.deepEqual(z.gruppe.map((a) => a.id).sort(), ['k', 'oben']);
  assert.deepEqual(z.unterlage.map((a) => a.id).sort(), ['m', 'p']);
  assert.deepEqual(ziehGruppe(o, lage, o[1]).gruppe.map((a) => a.id).sort(), ['k', 'm', 'oben', 'p']);
  // halb heruntergezogen: Überschneidung mit der eigenen EPAL zählt beim Ziehen nicht
  o[2].x = o[3].x = 0.8; lage = stapeln(o);
  assert.ok(ueberschneidung(o, new Set(['k', 'oben'])));
  assert.equal(ueberschneidung(o, new Set(['k', 'oben']), new Set(['m', 'p'])), null);
  // verbändert: ganze Einheit
  o[2].x = o[3].x = 0; o[1].verbaendert = true; lage = stapeln(o);
  assert.deepEqual(ziehGruppe(o, lage, o[2]).gruppe.map((a) => a.id).sort(), ['k', 'm', 'oben', 'p']);
});
