// Tests der einzelnen Schritte der Prüfung (src/modell/*), jeweils ohne den Rest von pruefe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { G, BEIWERTE_STRASSE, SICHERHEIT_NIEDERZURREN, K_FAKTOR } from '../src/berechnung.js';
import { F_MU_DIREKT, ZURRPUNKTE_JE_METER, drehLuecke, LUECKE_MAX } from '../src/modell/grundlagen.js';
import { neuerLauf, gurtWirkung, niederWirkung, kopfWirkung, darunter } from '../src/modell/gurtwirkung.js';
import { zurrpunktLast } from '../src/modell/zurrpunktlast.js';
import { formschluss, luecke, anlageQuer, anlageLaengs, erlaubteLuecke } from '../src/modell/formschluss.js';
import { bewerteEinheit, kippenVon, neueLasten } from '../src/modell/richtungen.js';
import { bestesVerfahren, blockverband, netzBlock } from '../src/modell/blockverband.js';

const flaeche = { laenge: 13.6, breite: 2.48, nutzlast: 24000, zurrpunkt: { art: 'en12640', lc: 2000 } };
const kiste = (id, x, z = 0, mehr = {}) => ({ id, typ: 'ladung', name: `Kiste ${id}`, form: 'quader', material: 'holz', masse: 1000, l: 1.2, b: 0.8, h: 1, x, z, drehung: 0, ...mehr });
const polster = (id, x) => ({ id, typ: 'fuell', art: 'staupolster', name: 'Staupolster', form: 'quader', material: 'papier', masse: 2, l: 0.2, b: 0.8, h: 1, x, z: 0, drehung: 0 });
const balken = (id, x) => ({ id, typ: 'fuell', art: 'sperrbalken', name: 'Sperrbalken', form: 'quader', material: 'stahl', masse: 9, l: 0.08, b: 2.48, h: 0.08, x, z: 0, drehung: 0, lc: 800 });
const nieder = (id, x, mehr = {}) => ({ id, x, stf: 500, lc: 2500, zweiRatschen: false, ...mehr });
const stirn = flaeche.laenge / 2;

// ---------- Gurtwirkung ----------
test('Niederzurren: Reibung je Einheit = k · μ · sin α · F_T (Gurt senkrecht über flacher Kiste)', () => {
  const lauf = neuerLauf({ objekte: [kiste('a', 0, 0, { b: 2.48 })], gurte: [], flaeche });
  const info = niederWirkung(lauf, nieder('g', 0));
  assert.equal(info.winkel, 90);
  const b = lauf.beitrag.get('a');
  assert.ok(Math.abs(b.reib - K_FAKTOR.einSpannelement * 0.45 * 1 * 5000) < 1e-6);
  assert.deepEqual(b.gurte, ['g']);
  assert.equal(lauf.anker.length, 2, 'Belegung links und rechts');
});

test('Niederzurren: zwei Ratschen ergeben k = 2', () => {
  const lauf = neuerLauf({ objekte: [kiste('a', 0, 0, { b: 2.48 })], gurte: [], flaeche });
  niederWirkung(lauf, nieder('g', 0, { zweiRatschen: true }));
  assert.ok(Math.abs(lauf.beitrag.get('a').reib - K_FAKTOR.zweiSpannelemente * 0.45 * 5000) < 1e-6);
});

test('Niederzurren drückt auch die Einheit darunter (Stapel ohne Verbändern)', () => {
  const objekte = [kiste('u', 0, 0, { h: 0.8 }), kiste('o', 0, 0, { h: 0.6, masse: 300 })];
  const lauf = neuerLauf({ objekte, gurte: [], flaeche });
  const oben = lauf.einheiten.find((e) => e.id === 'o');
  assert.deepEqual(darunter(oben).map((e) => e.id), ['u']);
  niederWirkung(lauf, nieder('g', 0));
  assert.ok(lauf.beitrag.get('u').reib > 0 && lauf.beitrag.get('o').reib > 0);
});

test('Gurt ohne Ladung ist mangelhaft und wirkt nicht', () => {
  const lauf = neuerLauf({ objekte: [kiste('a', 0)], gurte: [], flaeche });
  const info = gurtWirkung(lauf, nieder('g', 3));
  assert.match(info.mangel, /keiner Ladung/);
  assert.equal(lauf.hinweise[0].art, 'gurt-mangel');
  assert.equal(lauf.beitrag.get('a').reib, 0);
});

test('Kopflashing: ohne Platz dahinter mangelhaft, mit Platz hält sie nach hinten', () => {
  const eng = neuerLauf({ objekte: [kiste('a', 0), kiste('b', -1.21)], gurte: [], flaeche });
  assert.match(kopfWirkung(eng, { id: 'k', art: 'kopf', ziel: 'a', seite: 'hinten', abstand: 1, lc: 2500, stf: 500 }).mangel ?? '', /Kein Platz|läuft durch/);
  const frei = neuerLauf({ objekte: [kiste('a', 0)], gurte: [], flaeche });
  const info = kopfWirkung(frei, { id: 'k', art: 'kopf', ziel: 'a', seite: 'hinten', abstand: 1, lc: 2500, stf: 500 });
  assert.equal(info.mangel, undefined);
  const b = frei.beitrag.get('a');
  assert.ok(b.kopf.rueckwaerts > 0 && b.direkt.rueckwaerts === b.kopf.rueckwaerts && b.kopf.vorwaerts === 0);
  assert.ok(b.quellen.rueckwaerts.has('kopf'));
});

// ---------- Zurrpunkte ----------
test('Zurrpunkt: zwei Gurte mit je 60 % am selben Punkt sind überlastet und werden mangelhaft', () => {
  const lauf = neuerLauf({ objekte: [], gurte: [], flaeche });
  lauf.anker.push({ gurt: 'a', x: 0.25, seite: 'l', last: 1200, zul: 2000 }, { gurt: 'b', x: 0.26, seite: 'l', last: 1200, zul: 2000 });
  const info = [{ id: 'a' }, { id: 'b' }];
  const punkte = zurrpunktLast(lauf, info);
  assert.equal(punkte.length, 1);
  assert.ok(Math.abs(punkte[0].auslastung - 1.2) < 1e-9);
  assert.equal(lauf.hinweise.length, 1);
  assert.ok(info.every((i) => /überlastet/.test(i.mangel)));
});

test(`Zurrpunkte: mehr als ${ZURRPUNKTE_JE_METER} Gurte auf einem Meter einer Seite werden gemeldet`, () => {
  const lauf = neuerLauf({ objekte: [], gurte: [], flaeche });
  for (const [i, x] of [0.25, -0.25, 0.75, -0.75].entries()) lauf.anker.push({ gurt: `g${i}`, x, seite: 'r', last: 100, zul: 2000 });
  zurrpunktLast(lauf, []);
  assert.equal(lauf.hinweise.length, 0, 'verteilt auf 1,5 m: in Ordnung');
  lauf.anker.push({ gurt: 'g4', x: 0.2, seite: 'r', last: 100, zul: 2000 });
  zurrpunktLast(lauf, []);
  assert.ok(lauf.hinweise.some((h) => /auf einem Meter/.test(h.text)));
});

test('Zurrschiene: Stellen im 5-cm-Raster statt im 0,5-m-Raster', () => {
  const lauf = neuerLauf({ objekte: [], gurte: [], flaeche: { ...flaeche, zurrpunkt: { art: 'schiene', lc: 800 } } });
  lauf.anker.push({ gurt: 'a', x: 0.10, seite: 'l', last: 500, zul: 800 }, { gurt: 'b', x: 0.30, seite: 'l', last: 500, zul: 800 });
  assert.equal(zurrpunktLast(lauf, []).length, 2);
});

// ---------- Formschluss ----------
test('Lücke und Anlage: Standard bis 3 cm, mindestens halbe Breite', () => {
  assert.equal(luecke(0.03), true);
  assert.equal(luecke(0.04), false);
  assert.equal(luecke(0.1, 0.15), true);
  assert.equal(luecke(-0.005), true);
  const a = { z0: 0, z1: 1 }, b = { z0: 0.5, z1: 1.5 }, c = { z0: 0.6, z1: 1.6 };
  assert.equal(anlageQuer(a, b), true);
  assert.equal(anlageQuer(a, c), false);
  assert.equal(anlageLaengs({ x0: 0, x1: 1 }, { x0: 0.5, x1: 2 }), true);
});

test('Formschluss: Kette Kiste – Staupolster – Kiste bis zur Stirnwand', () => {
  const objekte = [kiste('a', stirn - 0.6), polster('p', stirn - 1.3), kiste('b', stirn - 2)];
  const lauf = neuerLauf({ objekte, gurte: [], flaeche });
  const fs = formschluss(lauf);
  assert.equal(fs.vorne.get('a'), 'stirnwand');
  assert.equal(fs.vorne.get('p'), 'stirnwand');
  assert.equal(fs.vorne.get('b'), 'stirnwand');
  assert.equal(fs.hinten.size, 0);
});

test('Erlaubte Lücke: so groß, dass sich die Ladung nicht herausdrehen kann, höchstens 15 cm', () => {
  // Kiste 1,2 × 0,8 längs: Diagonale 1,44 m → 24 cm, begrenzt auf 15 cm; quer: 0,8 → 64 cm, ebenfalls 15 cm
  assert.equal(drehLuecke(1.2, 0.8), LUECKE_MAX);
  // schmale Ladung 1,2 × 0,3 dreht sich schon ab 3,7 cm heraus
  assert.ok(Math.abs(drehLuecke(1.2, 0.3) - (Math.hypot(1.2, 0.3) - 1.2)) < 1e-12);
  assert.ok(drehLuecke(1.2, 0.3) < 0.04);
  assert.equal(drehLuecke(2, 0.05), 0.01, 'mindestens 1 cm');
});

test('Formschluss: 10 cm Lücke hält bei einer Kiste, die verkantet; 20 cm nicht', () => {
  const zehn = formschluss(neuerLauf({ objekte: [kiste('a', stirn - 0.6), kiste('b', stirn - 1.9)], gurte: [], flaeche }));
  assert.equal(zehn.vorne.get('b'), 'stirnwand');
  const zwanzig = formschluss(neuerLauf({ objekte: [kiste('a', stirn - 0.6), kiste('b', stirn - 2.0)], gurte: [], flaeche }));
  assert.equal(zwanzig.vorne.has('b'), false);
});

test('Formschluss: schmale Ladung dreht sich schon bei 5 cm heraus', () => {
  const objekte = [kiste('a', stirn - 0.6, 0, { b: 2.4 }), kiste('b', stirn - 1.85, 0, { b: 0.3 })];
  assert.equal(formschluss(neuerLauf({ objekte, gurte: [], flaeche })).vorne.has('b'), false);
  objekte[1].x = stirn - 1.82; // 2 cm
  assert.equal(formschluss(neuerLauf({ objekte, gurte: [], flaeche })).vorne.get('b'), 'stirnwand');
});

test('Formschluss: runde Ladung und Füllmittel nur bis 3 cm', () => {
  const fass = (id, x) => ({ ...kiste(id, x, 0, { form: 'zylinder', l: 0.6, b: 0.6, h: 0.9 }) });
  const lauf = neuerLauf({ objekte: [fass('f', stirn - 0.35)], gurte: [], flaeche });
  assert.equal(erlaubteLuecke(lauf.einheiten[0]).laengs, 0.03);
  assert.equal(formschluss(lauf).vorne.has('f'), false); // 5 cm zur Stirnwand
});

test('Formschluss: Sperrbalken hält in beide Richtungen', () => {
  const lauf = neuerLauf({ objekte: [kiste('a', 0), balken('s', -0.64)], gurte: [], flaeche });
  assert.equal(formschluss(lauf).hinten.get('a'), 's');
});

test('Bordwand: Reihe quer über die ganze Breite liegt links und rechts an', () => {
  const lauf = neuerLauf({ objekte: [kiste('a', 0, -0.82), kiste('b', 0, 0), kiste('c', 0, 0.82)], gurte: [], flaeche: { ...flaeche, bord: 0.8 } });
  const fs = formschluss(lauf);
  for (const id of ['a', 'b', 'c']) assert.ok(fs.bordLinks.has(id) && fs.bordRechts.has(id), id);
  const ohne = formschluss(neuerLauf({ objekte: [kiste('a', 0, -0.84)], gurte: [], flaeche }));
  assert.equal(ohne.bordLinks.size, 0, 'ohne Bordwand kein seitlicher Formschluss');
});

// ---------- Bewertung je Einheit ----------
test('Einheit ohne Gurte: Bedarf nach vorne (c − μ) · m · g · f_s, Reibung reicht nicht', () => {
  const lauf = neuerLauf({ objekte: [kiste('a', 0)], gurte: [], flaeche });
  const e = lauf.einheiten[0];
  const r = bewerteEinheit(e, lauf.beitrag.get('a'), formschluss(lauf), neueLasten());
  const soll = (BEIWERTE_STRASSE.vorwaerts.c - 0.45) * 1000 * G * SICHERHEIT_NIEDERZURREN.vorwaerts;
  assert.ok(Math.abs(r.richtungen.vorwaerts.brauch - soll) < 1e-6);
  assert.equal(r.richtungen.vorwaerts.ok, false);
  assert.equal(r.richtungen.seitlich.ok, false, 'seitlich (0,5 − 0,45) · m · g · f_s > 0 ohne Gurt');
});

test('An der Stirnwand: Formschluss nach vorne, Last auf die Stirnwand ohne f_s', () => {
  const lauf = neuerLauf({ objekte: [kiste('a', stirn - 0.6)], gurte: [], flaeche });
  const lasten = neueLasten();
  const r = bewerteEinheit(lauf.einheiten[0], lauf.beitrag.get('a'), formschluss(lauf), lasten);
  assert.equal(r.richtungen.vorwaerts.formschluss, true);
  assert.ok(Math.abs(lasten.stirnwand - (0.8 - 0.45) * 1000 * G) < 1e-6);
});

test('Kein Mischen: Direktzurren zählt mit f_μ = 0,75 nur allein, Reibung aus Niederzurren kommt nicht dazu', () => {
  const lauf = neuerLauf({ objekte: [kiste('a', 0)], gurte: [], flaeche });
  const b = lauf.beitrag.get('a');
  b.reib = 1e9; // Niederzurren hält allein
  b.direkt.vorwaerts = 1; // winzige Direktzurrung
  b.quellen.vorwaerts.add('diagonal');
  const r = bewerteEinheit(lauf.einheiten[0], b, formschluss(lauf), neueLasten());
  assert.equal(r.richtungen.vorwaerts.methode, 'nieder');
  assert.ok(Math.abs(r.richtungen.vorwaerts.verfahren.direkt.brauch - (0.8 - 0.45 * F_MU_DIREKT) * 1000 * G) < 1e-6);
  assert.equal(r.richtungen.vorwaerts.ok, true);
});

test('Kippen: schmale hohe Kiste kippt quer, flache nicht', () => {
  const hoch = neuerLauf({ objekte: [kiste('a', 0, 0, { b: 0.4, h: 2 })], gurte: [], flaeche });
  assert.equal(kippenVon(hoch.einheiten[0], hoch.beitrag.get('a'), formschluss(hoch)).seitlich.ok, false);
  const flach = neuerLauf({ objekte: [kiste('a', 0)], gurte: [], flaeche });
  assert.equal(kippenVon(flach.einheiten[0], flach.beitrag.get('a'), formschluss(flach)).seitlich.ok, true);
});

// ---------- Netz und Blockverband ----------
const ergebnis = (id, r, nieder, direkt, mehr = {}) => ({
  id, einheit: { unten: null }, kippen: { seitlich: { ok: true }, laengs: { ok: true } },
  richtungen: Object.fromEntries(['vorwaerts', 'rueckwaerts', 'seitlich'].map((k) => [k, k === r
    ? { ok: false, formschluss: false, verfahren: { nieder: { brauch: nieder[0], hat: nieder[1] }, direkt: { brauch: direkt[0], hat: direkt[1] } }, ...mehr }
    : { ok: true, formschluss: false, verfahren: { nieder: { brauch: 0, hat: 0 }, direkt: { brauch: 0, hat: 0 } } }])),
});

test('Bestes Verfahren: Summen je Verfahren, das günstigere zählt', () => {
  const a = ergebnis('a', 'vorwaerts', [100, 50], [80, 0]), b = ergebnis('b', 'vorwaerts', [100, 200], [80, 250]);
  const best = bestesVerfahren([a, b], 'vorwaerts');
  assert.equal(best.methode, 'direkt'); // 160/250 = 0,64 < 200/250 = 0,8
  assert.ok(Math.abs(best.auslastung - 0.64) < 1e-9);
});

test('Blockverband: hintere Einheit schiebt die vordere an und hält gemeinsam', () => {
  const a = ergebnis('a', 'vorwaerts', [100, 0], [80, 0]), b = { ...ergebnis('b', 'vorwaerts', [100, 300], [80, 0]) };
  b.richtungen.vorwaerts.ok = true;
  const glieder = [{ id: 'a', f: { x0: 0, x1: 1, z0: 0, z1: 1 } }, { id: 'b', f: { x0: 1.01, x1: 2, z0: 0, z1: 1 } }];
  blockverband([a, b], glieder);
  assert.deepEqual(a.richtungen.vorwaerts.block.ids.sort(), ['a', 'b']);
  assert.equal(a.richtungen.vorwaerts.ok, true);
  assert.equal(a.ok, true);
});

test('Blockverband: Lücke über 3 cm – kein Block', () => {
  const a = ergebnis('a', 'vorwaerts', [100, 0], [80, 0]), b = ergebnis('b', 'vorwaerts', [100, 300], [80, 0]);
  blockverband([a, b], [{ id: 'a', f: { x0: 0, x1: 1, z0: 0, z1: 1 } }, { id: 'b', f: { x0: 1.05, x1: 2, z0: 0, z1: 1 } }]);
  assert.equal(a.richtungen.vorwaerts.block, undefined);
  assert.equal(a.ok, false);
});

test('Netz: ungesicherte Einheiten unter dem Netz werden als Block gerechnet', () => {
  const a = ergebnis('a', 'seitlich', [100, 0], [80, 0]), b = ergebnis('b', 'seitlich', [100, 250], [80, 0]);
  netzBlock([a, b], [{ einheiten: [{ id: 'a' }, { id: 'b' }] }]);
  assert.equal(a.richtungen.seitlich.block.netz, true);
  assert.equal(a.richtungen.seitlich.ok, true); // 200 / 250
});

test('Staupolster: trägt die Kraft der Ladung dahinter, Hinweis über der zulässigen Belastung', async () => {
  const { pruefe } = await import('../src/modell.js');
  const mit = (lc) => pruefe({ objekte: [kiste('a', stirn - 0.6), polster('p', stirn - 1.3), kiste('b', stirn - 2)].map((o) => (o.id === 'p' && lc ? { ...o, lc } : o)), gurte: [], flaeche });
  const erwartet = (0.8 - 0.45) * 1000 * G; // nur Kiste b drückt über das Staupolster
  const r = mit();
  assert.ok(Math.abs(r.polsterLast.get('p') - erwartet) < 1e-6);
  assert.ok(!r.hinweise.some((h) => h.art === 'staupolster'));
  assert.match(mit(300).hinweise.find((h) => h.art === 'staupolster').text, /überlastet: 343 daN, zulässig 300 daN/);
});
