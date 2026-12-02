// Gezeichneter Gurt (Niederzurren) liegt außen auf der Ladung und läuft nicht durch sie hindurch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aussen } from '../src/sim/gurtbau.js';
import { gurtLage } from '../src/modell.js';

const einheit = (id, z0, z1, hoehe, x0 = -0.6, x1 = 0.6) => ({ id, f: { x0, x1, z0, z1 }, hoehe });

/** Kleinster Abstand der gezeichneten Strecken zum Inneren der Ladung (negativ = läuft durch die Ladung) */
function eindringen(weg, einheiten) {
  let tiefste = Infinity;
  for (let i = 0; i < weg.length - 1; i++) {
    for (let t = 0; t <= 1; t += 0.01) {
      const z = weg[i][0] + (weg[i + 1][0] - weg[i][0]) * t, y = weg[i][1] + (weg[i + 1][1] - weg[i][1]) * t;
      for (const e of einheiten) {
        if (z > e.f.z0 && z < e.f.z1 && y < e.hoehe) tiefste = Math.min(tiefste, -Math.min(z - e.f.z0, e.f.z1 - z, e.hoehe - y));
      }
    }
  }
  return tiefste === Infinity ? 0 : tiefste;
}

const faelle = {
  'zwei EPAL-Stapel über die ganze Breite': [einheit('a', -1.2, 0, 1.644), einheit('b', 0, 1.2, 1.644)],
  'Ladung bis an die Kante': [einheit('a', -1.24, 1.24, 1.2)],
  'Mitte höher': [einheit('a', -1.2, -0.4, 1), einheit('b', -0.4, 0.4, 1.6), einheit('c', 0.4, 1.2, 1)],
  'schmal, links': [einheit('a', -1.1, -0.3, 1.2)],
  'flach und breit': [einheit('a', -1.2, 1.2, 0.3)],
};
for (const [name, einheiten] of Object.entries(faelle)) {
  test(`Gurt liegt außen auf der Ladung: ${name}`, () => {
    const gl = gurtLage({ x: 0 }, einheiten, 2.48);
    const weg = aussen(gl.weg, 0.012);
    assert.equal(eindringen(weg, einheiten), 0);
    // Zurrpunkte bleiben unverändert, die Ecken liegen 1–2 cm außerhalb
    assert.deepEqual(weg[0], gl.weg[0]);
    assert.deepEqual(weg.at(-1), gl.weg.at(-1));
    for (let i = 1; i < weg.length - 1; i++) {
      const d = Math.hypot(weg[i][0] - gl.weg[i][0], weg[i][1] - gl.weg[i][1]);
      assert.ok(d >= 0.012 - 1e-9 && d <= 0.025, `Ecke ${i}: ${d}`);
    }
  });
}

test('vorher: rechte Ecke lag innen (Fehler aus dem Bild)', () => {
  const einheiten = faelle['zwei EPAL-Stapel über die ganze Breite'];
  const gl = gurtLage({ x: 0 }, einheiten, 2.48);
  const alt = gl.weg.map(([z, y], i, w) => (y > 0 ? [z + (i <= w.length / 2 ? -0.012 : 0.012), y + 0.012] : [z, y]));
  assert.ok(eindringen(alt, einheiten) < 0);
});
