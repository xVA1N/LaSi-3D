import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UEBUNGEN } from '../src/uebungen.js';
import { pruefe, stapeln } from '../src/modell.js';
import { pruefeAchslasten } from '../src/achslast.js';
import { pruefeUebermass } from '../src/uebermass.js';
import { FAHRZEUGE, ladeflaeche } from '../src/daten.js';

const alles = (u, b) => {
  const f = ladeflaeche(FAHRZEUGE.find((x) => x.id === u.fahrzeugId), u.teil);
  const flaeche = { ...f, zurrpunkt: { art: 'en12640', lc: f.zurrpunktLC }, nutzlast: f.nutzlast };
  const r = pruefe({ ...b, flaeche });
  const a = pruefeAchslasten({ objekte: b.objekte, fahrzeug: f });
  const m = pruefeUebermass({ objekte: b.objekte, lage: stapeln(b.objekte), fahrzeug: f });
  return { ok: r.ok && a.ok && m.ok, r, a, m };
};

for (const u of UEBUNGEN) {
  test(`Übung ${u.titel}: Ausgangslage hat Fehler, Musterlösung ist in Ordnung`, () => {
    assert.equal(alles(u, u.start()).ok, false);
    const l = alles(u, u.loesung());
    assert.deepEqual({ ok: l.ok, h: l.r.hinweise.map((h) => h.text), a: l.a.meldungen.map((x) => x.text), m: l.m.meldungen.filter((x) => x.stufe === 'fehler').map((x) => x.text), e: l.r.ergebnisse.filter((e) => !e.ok).map((e) => e.id) }, { ok: true, h: [], a: [], m: [], e: [] });
  });
}
