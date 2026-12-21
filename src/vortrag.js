// Präsentation vorführen (Beamer) und als PowerPoint herunterladen.
import { folie } from './folien.js';
import { kursCode, gruppiere, lehrerKurse } from './kurs.js';
import { pptx } from './pptx.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Folien des Unterrichts, mit Abschlussfolie für den Code */
export function folienVon(u, code) {
  const liste = u.folien.map(folie).filter(Boolean);
  if (code) liste.push({ titel: 'Jetzt seid ihr dran', punkte: ['Seite öffnen: xva1n.github.io/LaSi-3D', '„Kurs beitreten“ antippen', `Code eingeben: ${gruppiere(code)}`, 'Namen eingeben und die Aufgaben lösen'], code });
  return liste;
}

/** .pptx im Browser erzeugen und herunterladen */
export function ladePptx(u, code) {
  const daten = pptx(folienVon(u, code), `LaSi 3D · ${u.titel}`);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([daten], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }));
  a.download = `${u.titel.replace(/[^\p{L}\p{N} _.-]/gu, '').trim() || 'Unterricht'}.pptx`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

let tasten = null;
export function beendeVortrag() {
  document.documentElement.classList.remove('vortrag');
  if (tasten) { window.removeEventListener('keydown', tasten); tasten = null; }
}

/** Vollbild-Folien; bilder: Zeichnungen aus start.js { kraft, nieder, diagonal } */
export function zeigeVortrag(nr, bilder) {
  const u = lehrerKurse()[nr];
  if (!u) { location.hash = '#unterricht'; return; }
  const code = u.fragen.length || u.uebungen.length ? kursCode(u.fragen, u.uebungen) : '';
  const folien = folienVon(u, code);
  let pos = 0;
  document.documentElement.classList.add('vortrag');
  const male = () => {
    const f = folien[pos];
    const bild = f?.bild ? bilder[f.bild[0]]?.(...f.bild.slice(1)) ?? '' : '';
    $('rechner-inhalt').innerHTML = `<div class="folie">${f ? `<h1>${esc(f.titel)}</h1><div class="folie-inhalt${bild ? ' mit-bild' : ''}">
        <ul>${f.punkte.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>${bild ? `<div>${bild}</div>` : ''}</div>
        ${f.code ? `<p class="kurscode gross">${gruppiere(f.code)}</p>` : ''}` : '<h1>Keine Folien</h1><p>Füge im Unterricht Bausteine hinzu.</p>'}
      <div class="folie-fuss"><button type="button" class="leise" data-v="zurueck" aria-label="vorige Folie">◀</button>
        <span>${folien.length ? pos + 1 : 0} / ${folien.length}</span>
        <button type="button" class="leise" data-v="weiter" aria-label="nächste Folie">▶</button>
        <button type="button" class="leise" data-v="ende">Beenden</button></div></div>`;
  };
  const geh = (d) => { pos = Math.min(Math.max(pos + d, 0), Math.max(folien.length - 1, 0)); male(); };
  $('rechner-inhalt').onclick = (ev) => {
    const v = ev.target.closest('[data-v]')?.dataset.v;
    if (v === 'zurueck') geh(-1);
    else if (v === 'weiter') geh(1);
    else if (v === 'ende') location.hash = `#unterricht/${nr}`;
  };
  if (tasten) window.removeEventListener('keydown', tasten);
  tasten = (ev) => {
    if (['ArrowRight', 'PageDown', ' '].includes(ev.key)) { ev.preventDefault(); geh(1); }
    if (['ArrowLeft', 'PageUp'].includes(ev.key)) { ev.preventDefault(); geh(-1); }
    if (ev.key === 'Escape') location.hash = `#unterricht/${nr}`;
  };
  window.addEventListener('keydown', tasten);
  male();
}
