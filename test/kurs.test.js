import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kursCode, liesKurs, ergebnisCode, liesErgebnis, stufeFrage, gruppiere } from '../src/kurs.js';
import { TESTFRAGEN } from '../src/testfragen.js';
import { UEBUNGEN } from '../src/uebungen.js';
import { BAUSTEINE, folie } from '../src/folien.js';
import { pptx } from '../src/pptx.js';

test('Kurs-Code: hin und zurück, Tippfehler werden erkannt', () => {
  const fragen = [0, 3, 7, 41], uebungen = ['erste', 'rohr', 'sperrbalken'];
  const code = kursCode(fragen, uebungen);
  assert.equal(code.length, 12);
  assert.deepEqual(liesKurs(gruppiere(code).toLowerCase()), { code, fragen, uebungen });
  let erkannt = 0;
  for (let i = 1; i < code.length; i++) {
    const falsch = code.slice(0, i) + (code[i] === 'Z' ? 'Y' : 'Z') + code.slice(i + 1);
    if (!liesKurs(falsch)) erkannt++;
  }
  assert.ok(erkannt >= 8, `nur ${erkannt} von 11 Tippfehlern erkannt`);
  assert.equal(liesKurs(''), null);
  assert.equal(liesKurs('A0000000000O'), null);
});

test('Ergebnis-Code: gebunden an Kurs und Name', () => {
  const kurs = liesKurs(kursCode([1, 2, 5], ['erste', 'luecke']));
  const erg = { quiz: 2, sterne: { erste: 3, luecke: 0 } };
  const code = ergebnisCode(kurs, 'Max Muster', erg);
  assert.deepEqual(liesErgebnis(kurs, ' max  muster ', code), erg);
  assert.equal(liesErgebnis(kurs, 'Lisa Beispiel', code), null);
  const ohneQuiz = ergebnisCode(kurs, 'A', { quiz: null, sterne: {} });
  assert.deepEqual(liesErgebnis(kurs, 'A', ohneQuiz), { quiz: null, sterne: { erste: 0, luecke: 0 } });
});

test('Jede Quizfrage hat eine Schwierigkeit, jede Übung eine Stufe', () => {
  const zahl = { leicht: 0, mittel: 0, schwer: 0 };
  TESTFRAGEN.forEach((_, i) => zahl[stufeFrage(i)]++);
  assert.ok(Object.values(zahl).every((n) => n >= 8), JSON.stringify(zahl));
  for (const u of UEBUNGEN) assert.ok(['leicht', 'mittel', 'schwer'].includes(u.stufe), u.id);
});

test('Kurs-Code passt zur Länge der Listen (sonst neue Version anlegen)', () => {
  assert.equal(TESTFRAGEN.length, 42);
  assert.equal(UEBUNGEN.length, 9);
});

test('Folien und PowerPoint', () => {
  assert.equal(new Set(BAUSTEINE.map((b) => b.id)).size, BAUSTEINE.length);
  assert.deepEqual(folie({ titel: 'Lager', text: 'a\n\n b ' }), { titel: 'Lager', punkte: ['a', 'b'] });
  const daten = pptx([folie({ baustein: 'warum' }), { titel: 'Ä & <ö>', punkte: [] }]);
  assert.equal(daten[0], 0x50); assert.equal(daten[1], 0x4b); // PK
  const text = new TextDecoder().decode(daten);
  assert.ok(text.includes('ppt/slides/slide2.xml') && text.includes('Ä &amp; &lt;ö&gt;'));
});
