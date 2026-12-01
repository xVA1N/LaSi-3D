// Fahrt-Simulation in der Szene und Zeichenschleife
import * as THREE from 'three';
import { MANOEVER, auswertung, schritt, startzustand } from '../fahrt.js';
import { aktualisiere, einheitName } from './anzeige.js';
import { achse, mangelMat } from './bausteine.js';
import { stirnwandHoehe } from './fahrzeugbau.js';
import { fuss, oeffneBlatt, schliesseBlatt } from './fenster.js';
import { st } from './geteilt.js';
import { $, esc } from './hilfen.js';
import { markenFeld, setzeMarken } from './marken.js';
import { begrenzeOben, kamera, ladungGruppe, objektGruppen, renderer, setzeMiniSicht, steuerung, szene, welt } from './szene.js';
import { setzeAnsicht } from './ziehen.js';
import { fahrzeug } from './zustand.js';

// ---------- Fahrt-Simulation ----------
export let fahrt = null;
export let letzteZeit = performance.now();
export const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
export function fahrtSchritt() {
  const jetzt = performance.now(), dt = Math.min(0.05, (jetzt - letzteZeit) / 1000);
  letzteZeit = jetzt;
  if (!fahrt) return;
  const f = fahrzeug();
  const p = fahrt.m.phasen[fahrt.phase];
  let neigung = { x: 0, z: 0 };
  if (p) {
    for (let t = 0; t < dt; t += 0.01) schritt(fahrt.z, p, Math.min(0.01, dt - t), f);
    fahrt.t += dt;
    neigung = p.r === 'vorwaerts' ? { x: 0, z: -0.025 } : p.r === 'rueckwaerts' ? { x: 0, z: 0.015 } : { x: 0.035 * p.dz, z: 0 };
    if (fahrt.t >= p.dauer) { fahrt.phase += 1; fahrt.t = 0; }
  } else if (!fahrt.fertig) {
    for (let t = 0; t < dt; t += 0.01) schritt(fahrt.z, { r: 'vorwaerts', dx: 0, dz: 0 }, Math.min(0.01, dt - t), f); // ausrollen, Herunterfallen zu Ende
    fahrt.nach = (fahrt.nach ?? 0) + dt;
    if (fahrt.nach > 1.2) { fahrt.fertig = true; zeigeFahrtErgebnis(); }
  }
  welt.rotation.x += (neigung.x - welt.rotation.x) * 0.12;
  welt.rotation.z += (neigung.z - welt.rotation.z) * 0.12;
  // Lage der bewegten Einheiten anwenden
  for (const u of fahrt.z) {
    const e = st.ergebnis.ergebnisse.find((x) => x.id === u.id);
    if (!e) continue;
    const y0 = f.hoehe + u.basisY;
    let q = new THREE.Quaternion(), pivot = null;
    if (u.kippRichtung && u.kipp > 0) {
      const [achse, w, px, pz] = { links: [X, -u.kipp, 0, u.f.z0], rechts: [X, u.kipp, 0, u.f.z1], vorne: [Z, -u.kipp, u.f.x1, 0], hinten: [Z, u.kipp, u.f.x0, 0] }[u.kippRichtung];
      q = new THREE.Quaternion().setFromAxisAngle(achse, w);
      pivot = new THREE.Vector3(px + u.x, y0 + u.y, pz + u.z);
    }
    for (const m of e.einheit.mitglieder) {
      const g = objektGruppen.get(m.id);
      if (!g?.userData.basisPos) continue;
      const pos = g.userData.basisPos.clone().add(new THREE.Vector3(u.x, u.y, u.z));
      if (pivot) pos.sub(pivot).applyQuaternion(q).add(pivot);
      g.position.copy(pos);
      g.quaternion.copy(q).multiply(g.userData.basisQuat);
      if (m.form === 'rohr' && u.roll) g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(X, -u.roll));
    }
  }
}

export function oeffneFahrtWahl() {
  oeffneBlatt(`<h3 id="blatt-titel">Fahrt simulieren</h3>
    <p class="werte">Ladung, die laut Prüfung nicht hält, rutscht, rollt oder kippt sichtbar mit dem nicht gehaltenen Teil der Kraft, bis sie anschlägt oder herunterfällt. Ihre Gurte werden ausgeblendet.</p>
    <div class="katalog" style="grid-template-columns:1fr">${Object.entries(MANOEVER).map(([k, m]) => `<button type="button" data-fahrt="${k}"><span>${m.name}<small>${m.text}</small></span></button>`).join('')}</div>
    ${fuss(false)}`);
}
export function starteFahrt(k) {
  schliesseBlatt();
  beendeFahrt(false);
  st.auswahl = null;
  const los = () => {
    aktualisiere();
    for (const g of objektGruppen.values()) { g.userData.basisPos = g.position.clone(); g.userData.basisQuat = g.quaternion.clone(); }
    const m = MANOEVER[k];
    const z = startzustand(st.ergebnis, { ...fahrzeug(), wandHoehe: stirnwandHoehe(fahrzeug()) }, st.ergebnis.lage);
    // Gurte von Einheiten ausblenden, die bei diesem Manöver nicht halten
    const bewegt = new Set(z.filter((u) => m.phasen.some((p) => {
      const d = u.richtungen[p.r];
      return !(d.ok || d.formschluss) || (p.r === 'seitlich' ? !u.kippen.seitlich.ok : !u.kippen.laengs.ok && !d.formschluss);
    })).map((u) => u.id));
    for (const c of ladungGruppe.children) {
      const info = c.userData.gurt && st.ergebnis.gurte.find((i) => i.id === c.userData.gurt);
      if (info?.getroffen?.some((id) => bewegt.has(id))) c.visible = false;
    }
    fahrt = { k, m, z, phase: 0, t: 0, fertig: false };
    markenFeld.style.display = 'none';
    $('leiste').hidden = true;
    $('fahrtband').hidden = false;
    $('fahrtband').innerHTML = `<b>${m.name}</b> · ${m.text}`;
  };
  if (st.ansicht !== '3d') { setzeAnsicht('3d'); requestAnimationFrame(() => requestAnimationFrame(los)); } else los();
}
export function zeigeFahrtErgebnis() {
  const aus = auswertung(fahrt.z).filter((a) => a.was.length);
  const name = (id) => { const e = st.ergebnis.ergebnisse.find((x) => x.id === id); const r = st.reihen.find((x) => x.ids.includes(id)); return `${r ? `LR${r.nr} ` : ''}${einheitName(e)}`; };
  $('fahrtband').innerHTML = `<b>${fahrt.m.name}:</b> ${aus.length ? `<span class="schlecht">${aus.length} ${aus.length === 1 ? 'Einheit hält' : 'Einheiten halten'} nicht</span>` : '<span class="gut">✓ Alles hat gehalten</span>'}
    ${aus.length ? `<ul>${aus.map((a) => `<li>${esc(name(a.id))}: ${esc(a.was.join(', '))}</li>`).join('')}</ul>` : ''}
    <div class="knoepfe"><button type="button" data-fahrt-aktion="nochmal">Nochmal</button><button type="button" class="leise" data-fahrt-aktion="andere">Andere Fahrt</button><button type="button" class="leise" data-fahrt-aktion="ende">Beenden</button></div>`;
}
export function beendeFahrt(neuZeichnen = true) {
  if (!fahrt) return;
  fahrt = null;
  welt.rotation.set(0, 0, 0);
  markenFeld.style.display = '';
  $('fahrtband').hidden = true;
  if (neuZeichnen) aktualisiere();
}

renderer.setAnimationLoop(() => {
  fahrtSchritt();
  steuerung().update();
  if (st.ansicht === 'oben') begrenzeOben();
  mangelMat.opacity = 0.25 + 0.75 * (Math.sin(performance.now() / 160) > 0 ? 1 : 0);
  renderer.render(szene, kamera());
  setzeMarken();
  if (st.ansicht === 'oben') setzeMiniSicht();
});
