// Simulator: lädt die Teile (src/sim/) und startet die Ansicht.
import './sim/zustand.js';
import './sim/szene.js';
import './sim/zeichnen.js';
import './sim/marken.js';
import './sim/fahrtsim.js';
import './sim/anzeige.js';
import './sim/leiste.js';
import './sim/fenster.js';
import './sim/blaetter.js';
import './sim/hinzufuegen.js';
import './sim/ziehen.js';
import './sim/bedienfeld.js';
import './sim/speichern.js';
import './sim/uebung.js';
import * as THREE from 'three';
import { pruefe } from './modell.js';
import { aendere, aktualisiere } from './sim/anzeige.js';
import { fahrt } from './sim/fahrtsim.js';
import { st } from './sim/geteilt.js';
import { baueFahrzeug, groesse, kamera, kamera3d, kameraOben, renderer, steuer3d, steuerOben } from './sim/szene.js';
import { setzeAnsicht } from './sim/ziehen.js';
import { fahrzeug, flaeche, objekt, verlauf } from './sim/zustand.js';

groesse();
verlauf.letzter = JSON.stringify(st.zustand); // Ausgangsstand für Rückgängig
st.ergebnis = pruefe({ ...st.zustand, flaeche: flaeche() });
baueFahrzeug();
setzeAnsicht(st.ansicht, true);

// für die Seitentests
window.lasi = {
  waehle(art, id) { st.auswahl = { art, id }; aktualisiere(); },
  zustand: () => st.zustand, ergebnis: () => st.ergebnis, auswahl: () => st.auswahl, ansicht: () => st.ansicht,
  uebermass: () => st.uebermass,
  fahrt: () => fahrt && { fertig: fahrt.fertig, z: fahrt.z.map((u) => ({ id: u.id, x: u.x, z: u.z, kipp: u.kipp, faellt: u.faellt })) },
  achslasten: () => st.achs,
  obenSicht: () => ({ x: steuerOben.target.x, z: steuerOben.target.z, zoom: kameraOben.zoom, minZoom: steuerOben.minZoom }),
  // Werte eines Objekts direkt setzen (für die Tests)
  setze(id, werte) { Object.assign(objekt(id), werte); aendere(); },
  // Kamera frei setzen (für Bilder in den Tests)
  kamera(ziel, pos) { steuer3d.target.set(...ziel); kamera3d.position.set(...pos); steuer3d.update(); },
  // Kamera nah an einen Punkt der Ladefläche (für Bilder in den Tests)
  nah(x, z, abstand = 3) {
    const H = fahrzeug().hoehe;
    steuer3d.target.set(x, H + 0.5, z);
    kamera3d.position.set(x - abstand, H + abstand * 0.8, z + abstand * 0.9);
    steuer3d.update();
  },
  // Bildschirmposition eines Punkts auf dem Objekt (Standard: Mitte der Oberseite)
  bildschirm(id, dx = 0, anteilHoehe = 1, dz = 0) {
    const o = objekt(id), r = renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector3(o.x + dx, fahrzeug().hoehe + st.ergebnis.lage.get(id).y + o.h * anteilHoehe, o.z + dz).project(kamera());
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  },
};
