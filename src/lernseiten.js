// Lernseiten der Startseite: Lernkarten, Tabellen, Wissenstest (Unterweisung) und Beamer-Modus.
import { LERNKARTEN, tabellen } from './lernen.js';
import { TESTFRAGEN, BESTANDEN_AB, FRAGEN_JE_TEST } from './testfragen.js';
import './unterricht.css';
import './kurs.css';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mische = (liste) => liste.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

// ---------- Lernkarten ----------
export function zeigeLernkarten() {
  let reihe = LERNKARTEN.map((_, i) => i), pos = 0, offen = false, gewusst = 0;
  const mische = () => { reihe = reihe.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); pos = 0; gewusst = 0; offen = false; };
  const male = () => {
    const [frage, antwort] = LERNKARTEN[reihe[pos]];
    $('rechner-inhalt').innerHTML = `<h1><span class="sym">?</span> Lernkarten</h1><p class="unter">Karte ${pos + 1} von ${reihe.length} · gewusst: ${gewusst}</p>
      <button type="button" class="lernkarte ${offen ? 'offen' : ''}" id="karte"><span class="frage">${frage}</span>${offen ? `<span class="antwort">${antwort}</span>` : '<span class="werte">Antippen zum Umdrehen</span>'}</button>
      <div class="knoepfe">${offen ? '<button type="button" data-k="gewusst">✓ Gewusst</button><button type="button" class="leise" data-k="weiter">✗ Noch nicht</button>' : ''}
        <button type="button" class="leise" data-k="zurueck">← Zurück</button><button type="button" class="leise" data-k="mischen">Mischen</button></div>`;
  };
  $('rechner-inhalt').onclick = (ev) => {
    if (ev.target.closest('#karte')) { offen = !offen; male(); return; }
    const k = ev.target.closest('[data-k]')?.dataset.k;
    if (k === 'gewusst') { gewusst++; pos = (pos + 1) % reihe.length; offen = false; }
    if (k === 'weiter') { pos = (pos + 1) % reihe.length; offen = false; }
    if (k === 'zurueck') { pos = (pos - 1 + reihe.length) % reihe.length; offen = false; }
    if (k === 'mischen') mische();
    if (k) male();
  };
  male();
}
// ---------- Tabellen ----------
export function zeigeTabellen() {
  $('rechner-inhalt').onclick = null;
  $('rechner-inhalt').innerHTML = `<h1><span class="sym">≡</span> Tabellen</h1><p class="unter">Zum Nachschlagen – Werte als Lernhilfe</p>
    ${tabellen().map((t) => `<section class="rechenweg"><h2>${t.titel}</h2><table class="tabelle"><tr>${t.kopf.map((k) => `<th>${k}</th>`).join('')}</tr>
      ${t.zeilen.map((z) => `<tr>${z.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>${t.fuss ? `<p class="hinweis">${t.fuss}</p>` : ''}</section>`).join('')}`;
}

// ---------- Wissenstest ----------
export function zeigeTest() {
  let fragen = [], antworten = [], pos = 0, fertig = false;
  const neu = () => { fragen = mische(TESTFRAGEN).slice(0, FRAGEN_JE_TEST).map(([f, r, falsch]) => ({ f, r, wahl: mische([r, ...falsch]) })); antworten = []; pos = 0; fertig = false; };
  const male = () => {
    if (fertig) return maleErgebnis();
    const q = fragen[pos];
    $('rechner-inhalt').innerHTML = `<h1><span class="sym">✓</span> Wissenstest</h1><p class="unter">Frage ${pos + 1} von ${fragen.length}</p>
      <div class="testfrage"><p class="frage">${esc(q.f)}</p>
      <div class="testwahl">${q.wahl.map((w, i) => `<button type="button" data-w="${i}" class="${antworten[pos] === w ? 'an' : ''}">${esc(w)}</button>`).join('')}</div></div>
      <div class="knoepfe">${pos > 0 ? '<button type="button" class="leise" data-k="zurueck">← Zurück</button>' : ''}
        ${antworten.length === fragen.length ? '<button type="button" data-k="auswerten">Auswerten</button>' : ''}</div>`;
  };
  const maleErgebnis = () => {
    const richtig = fragen.filter((q, i) => antworten[i] === q.r).length, anteil = richtig / fragen.length, ok = anteil >= BESTANDEN_AB;
    const datum = new Date().toLocaleDateString('de-DE');
    $('rechner-inhalt').innerHTML = `<h1><span class="sym">✓</span> Wissenstest – Auswertung</h1>
      <div class="testergebnis ${ok ? 'gut' : 'schlecht'}"><b>${richtig} von ${fragen.length} richtig (${Math.round(anteil * 100)} %)</b>
        <span>${ok ? 'Bestanden' : 'Nicht bestanden'} · bestanden ab ${Math.round(BESTANDEN_AB * 100)} %</span></div>
      <label class="nachweis">Name <input id="test-name" type="text" autocomplete="name" placeholder="Vor- und Nachname"></label>
      <p class="werte">Datum: ${datum} · Thema: Ladungssicherung (EN 12195-1)</p>
      <section class="rechenweg"><h2>Antworten</h2><ol class="testliste">${fragen.map((q, i) => `<li class="${antworten[i] === q.r ? 'gut' : 'schlecht'}">${esc(q.f)}<br>
        ${antworten[i] === q.r ? `✓ ${esc(q.r)}` : `✗ ${esc(antworten[i])}<br><b>Richtig:</b> ${esc(q.r)}`}</li>`).join('')}</ol></section>
      <p class="unterschrift">Unterschrift Teilnehmer: ____________________ &nbsp; Unterweisende Person: ____________________</p>
      <div class="knoepfe"><button type="button" data-k="drucken">Drucken / als PDF</button><button type="button" class="leise" data-k="nochmal">Neuer Durchgang</button></div>
      <p class="hinweis">Lernhilfe. Die Werte folgen EN 12195-1, EN 12640, EN 12642 und StVO; maßgebend sind die Normen und Herstellerangaben.</p>`;
  };
  $('rechner-inhalt').onclick = (ev) => {
    const w = ev.target.closest('[data-w]');
    if (w) { antworten[pos] = fragen[pos].wahl[+w.dataset.w]; if (pos < fragen.length - 1) pos++; male(); return; }
    const k = ev.target.closest('[data-k]')?.dataset.k;
    if (k === 'zurueck') { pos--; male(); }
    if (k === 'auswerten') { fertig = true; male(); window.scrollTo(0, 0); }
    if (k === 'drucken') window.print();
    if (k === 'nochmal') { neu(); male(); }
  };
  neu();
  male();
}

// ---------- Beamer-Modus ----------
const BEAMER = 'lasi3d-beamer';
const setzeBeamer = (an) => {
  document.documentElement.classList.toggle('beamer', an);
  for (const k of document.querySelectorAll('.beamer-knopf')) k.setAttribute('aria-pressed', String(an));
  try { localStorage.setItem(BEAMER, an ? '1' : ''); } catch { /* ohne Speicher */ }
};
/** Knopf „Beamer“: große Schrift für den Unterricht; bleibt gespeichert */
export function beamerKnopf() {
  let an = false;
  try { an = localStorage.getItem(BEAMER) === '1'; } catch { /* ohne Speicher */ }
  for (const ort of [document.querySelector('#start header'), document.querySelector('#rechner')]) {
    const k = document.createElement('button');
    k.type = 'button'; k.className = 'leise beamer-knopf'; k.textContent = '⛶ Beamer'; k.title = 'Große Schrift für Beamer und Unterricht';
    k.addEventListener('click', () => setzeBeamer(!document.documentElement.classList.contains('beamer')));
    ort?.prepend(k);
  }
  setzeBeamer(an);
}
