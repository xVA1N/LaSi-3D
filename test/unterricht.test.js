import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TESTFRAGEN, FRAGEN_JE_TEST, BESTANDEN_AB } from '../src/testfragen.js';

test('Testfragen: eindeutig, je 3 falsche Antworten, genug für einen Durchgang', () => {
  assert.ok(TESTFRAGEN.length >= FRAGEN_JE_TEST);
  assert.equal(new Set(TESTFRAGEN.map((f) => f[0])).size, TESTFRAGEN.length);
  for (const [frage, richtig, falsch] of TESTFRAGEN) {
    assert.equal(falsch.length, 3, frage);
    assert.ok(!falsch.includes(richtig), frage);
    assert.equal(new Set(falsch).size, 3, frage);
  }
  assert.ok(BESTANDEN_AB > 0 && BESTANDEN_AB <= 1);
});

test('Ladeprotokoll: Beförderung, Rechengrundlage, Kontrolle vor Abfahrt und Unterschriften', async () => {
  const { protokollHtml } = await import('../src/sim/protokoll.js');
  const html = protokollHtml({ fahrzeugName: 'Test', ok: true, bild3d: '', bildOben: '', L: 13.6, um: { masse: 1000, nutzlast: 24000, breite: 2.4, hoehe: 2, laenge: 13.6, ueberHinten: 0 }, einheiten: [], gurte: [], achsen: [], stirnwand: null, meldungen: [] });
  for (const t of ['Beförderung', 'Rechengrundlage', 'Kontrolle vor Abfahrt', 'Fahrzeugführer', 'Anhang C']) assert.ok(html.includes(t), t);
});
