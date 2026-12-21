// Unterricht für Lehrende: Präsentation aus Bausteinen, Aufgaben nach Schwierigkeit, Code und Ergebnisse.
import { TESTFRAGEN, BESTANDEN_AB } from './testfragen.js';
import { UEBUNGEN } from './uebungen.js';
import { BAUSTEINE, folie } from './folien.js';
import { STUFEN, stufeFrage, kursCode, liesKurs, liesErgebnis, gruppiere, lehrerKurse, speichereLehrerKurse } from './kurs.js';
import { ladePptx } from './vortrag.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const stufeMarke = (s) => `<span class="stufe ${s}">${s}</span>`;
const sterneText = (n) => (n ? '★'.repeat(n) + '☆'.repeat(3 - n) : '–');
let filter = new Set(STUFEN); // Anzeige der Aufgabenliste

// ---------- Übersicht ----------
export function zeigeUnterrichte() {
  const liste = lehrerKurse();
  $('rechner-inhalt').innerHTML = `<h1><span class="sym">▣</span> Unterricht</h1>
    <p class="unter">Präsentation aus Bausteinen, Aufgaben für die Teilnehmer, Ergebnisse als Nachweis</p>
    <div class="knoepfe"><button type="button" data-k="neu">+ Neuer Unterricht</button></div>
    ${liste.length ? `<div class="unterrichtsliste">${liste.map((u, i) => `<a class="karte" href="#unterricht/${i}"><i>▣</i><span><b>${esc(u.titel)}</b>
      <small>${u.folien.length} Folien · ${u.fragen.length} Fragen · ${u.uebungen.length} 3D-Aufgaben · ${u.teilnehmer.length} Ergebnisse · ${esc(u.datum)}</small></span></a>`).join('')}</div>`
      : '<p class="werte">Noch kein Unterricht angelegt.</p>'}
    <p class="hinweis">Gespeichert nur in diesem Browser. Teilnehmer machen mit unter „Kurs beitreten“ auf der Startseite.</p>`;
  $('rechner-inhalt').onclick = (ev) => {
    if (ev.target.closest('[data-k="neu"]')) {
      const l = lehrerKurse();
      l.unshift({ titel: 'Unterweisung Ladungssicherung', datum: new Date().toLocaleDateString('de-DE'), folien: BAUSTEINE.slice(0, 5).map((b) => ({ baustein: b.id })), fragen: [], uebungen: [], teilnehmer: [] });
      speichereLehrerKurse(l);
      location.hash = '#unterricht/0';
    }
  };
}

// ---------- Ein Unterricht ----------
export function zeigeUnterricht(nr) {
  const liste = lehrerKurse(), u = liste[nr];
  if (!u) { location.hash = '#unterricht'; return; }
  const sichere = () => speichereLehrerKurse(liste);
  const code = () => (u.fragen.length || u.uebungen.length ? kursCode(u.fragen, u.uebungen) : '');
  const male = () => {
    const c = code(), kurs = c && liesKurs(c);
    $('rechner-inhalt').innerHTML = `<p><a class="zurueck" href="#unterricht">← Alle Unterrichte</a></p>
      <h1><span class="sym">▣</span> <input id="u-titel" class="titelfeld" value="${esc(u.titel)}" aria-label="Titel"></h1>

      <section class="rechenweg"><h2>1 · Präsentation</h2>
        <div class="baukasten"><div><h3>Bausteine</h3><div class="bausteine">
          ${BAUSTEINE.map((b) => `<button type="button" class="leise" data-plus="${b.id}">+ ${esc(b.titel)}</button>`).join('')}
          <button type="button" class="leise" data-plus="eigen">+ Eigene Folie</button></div></div>
        <div><h3>Meine Folien (${u.folien.length})</h3><ol class="folienliste">
          ${u.folien.map((f, i) => `<li>${f.baustein ? `<span>${esc(folie(f)?.titel ?? '?')}</span>`
            : `<span class="eigen"><input data-ft="${i}" value="${esc(f.titel)}" aria-label="Titel der Folie"><textarea data-fx="${i}" rows="3" aria-label="Punkte, je Zeile einer" placeholder="Je Zeile ein Punkt">${esc(f.text)}</textarea></span>`}
            <span class="pfeile"><button type="button" class="leise" data-hoch="${i}" aria-label="nach oben">↑</button><button type="button" class="leise" data-runter="${i}" aria-label="nach unten">↓</button><button type="button" class="leise" data-weg="${i}" aria-label="entfernen">✕</button></span></li>`).join('')}
        </ol></div></div>
        <div class="knoepfe"><a class="knopf" href="#vortrag/${nr}">▶ Vorführen</a><button type="button" class="leise" data-k="pptx">Als PowerPoint</button></div>
      </section>

      <section class="rechenweg"><h2>2 · Aufgaben</h2>
        <div class="chips stufenfilter" role="group" aria-label="Schwierigkeit anzeigen">${STUFEN.map((s) => `<button type="button" data-filter="${s}" aria-pressed="${filter.has(s)}" class="${filter.has(s) ? 'an' : ''}">${s}</button>`).join('')}</div>
        <h3>Quizfragen · ${u.fragen.length} gewählt <button type="button" class="leise klein" data-k="alle-fragen">sichtbare wählen</button> <button type="button" class="leise klein" data-k="keine-fragen">keine</button></h3>
        <div class="auswahl">${TESTFRAGEN.map((f, i) => [f, i]).filter(([, i]) => filter.has(stufeFrage(i))).map(([f, i]) => `<label><input type="checkbox" data-frage="${i}" ${u.fragen.includes(i) ? 'checked' : ''}> <span>${esc(f[0])}</span>${stufeMarke(stufeFrage(i))}</label>`).join('')}</div>
        <h3>3D-Aufgaben im Simulator · ${u.uebungen.length} gewählt</h3>
        <div class="auswahl">${UEBUNGEN.filter((x) => filter.has(x.stufe)).map((x) => `<label><input type="checkbox" data-ueb="${x.id}" ${u.uebungen.includes(x.id) ? 'checked' : ''}> <span>${esc(x.titel)}<small>${esc(x.text)}</small></span>${stufeMarke(x.stufe)}</label>`).join('')}</div>
      </section>

      <section class="rechenweg"><h2>3 · Code und Ergebnisse</h2>
        ${c ? `<p class="kurscode">${gruppiere(c)}</p><p class="werte">Teilnehmer öffnen die Seite, tippen auf „Kurs beitreten“ und geben diesen Code und ihren Namen ein. Der Code steht auch auf der letzten Folie.</p>
          <form id="erg-form" class="ergform"><input id="erg-name" placeholder="Name" autocomplete="off" required><input id="erg-code" placeholder="Ergebnis-Code" autocomplete="off" required><button type="submit">Eintragen</button></form>
          <p id="erg-meldung" class="werte" aria-live="polite"></p>
          ${u.teilnehmer.length ? `<table class="tabelle"><tr><th>Name</th>${kurs.fragen.length ? '<th>Quiz</th>' : ''}${kurs.uebungen.map((id) => `<th>${esc(UEBUNGEN.find((x) => x.id === id).titel)}</th>`).join('')}<th></th></tr>
            ${u.teilnehmer.map((t, i) => `<tr><td>${esc(t.name)}</td>${kurs.fragen.length ? `<td>${t.quiz == null ? '–' : `${t.quiz}/${kurs.fragen.length} ${t.quiz / kurs.fragen.length >= BESTANDEN_AB ? '✓' : '✗'}`}</td>` : ''}${kurs.uebungen.map((id) => `<td>${sterneText(t.sterne[id])}</td>`).join('')}<td><button type="button" class="leise klein" data-tweg="${i}" aria-label="Zeile löschen">✕</button></td></tr>`).join('')}</table>
            <div class="knoepfe"><button type="button" class="leise" data-k="drucken">Liste drucken / als PDF</button></div>` : ''}`
          : '<p class="werte">Wähle mindestens eine Aufgabe, dann erscheint der Code.</p>'}
      </section>`;
  };
  // Aufgaben ändern: alte Ergebnisse gehören zum alten Code
  const aendereAufgaben = (fn) => {
    if (u.teilnehmer.length && !confirm('Die eingetragenen Ergebnisse gehören zum bisherigen Code und werden gelöscht. Trotzdem ändern?')) { male(); return; }
    u.teilnehmer = []; fn(); sichere(); male();
  };
  const box = $('rechner-inhalt');
  box.onclick = (ev) => {
    const d = ev.target.closest('button')?.dataset ?? {};
    if (d.plus) { u.folien.push(d.plus === 'eigen' ? { titel: 'Eigene Folie', text: '' } : { baustein: d.plus }); sichere(); male(); }
    else if (d.hoch > 0 || d.runter != null) {
      const i = +(d.hoch ?? d.runter), j = d.hoch != null ? i - 1 : i + 1;
      if (j >= 0 && j < u.folien.length) { [u.folien[i], u.folien[j]] = [u.folien[j], u.folien[i]]; sichere(); male(); }
    } else if (d.weg != null) { u.folien.splice(+d.weg, 1); sichere(); male(); }
    else if (d.filter) { if (filter.has(d.filter) && filter.size > 1) filter.delete(d.filter); else filter.add(d.filter); male(); }
    else if (d.tweg != null) { u.teilnehmer.splice(+d.tweg, 1); sichere(); male(); }
    else if (d.k === 'alle-fragen') aendereAufgaben(() => { u.fragen = [...new Set([...u.fragen, ...TESTFRAGEN.map((_, i) => i).filter((i) => filter.has(stufeFrage(i)))])].sort((a, b) => a - b); });
    else if (d.k === 'keine-fragen') aendereAufgaben(() => { u.fragen = []; });
    else if (d.k === 'pptx') ladePptx(u, code());
    else if (d.k === 'drucken') window.print();
  };
  box.onchange = (ev) => {
    const t = ev.target, d = t.dataset;
    if (t.id === 'u-titel') { u.titel = t.value.trim() || 'Unterricht'; sichere(); }
    else if (d.ft != null) { u.folien[+d.ft].titel = t.value; sichere(); }
    else if (d.fx != null) { u.folien[+d.fx].text = t.value; sichere(); }
    else if (d.frage != null) aendereAufgaben(() => { const i = +d.frage; u.fragen = t.checked ? [...u.fragen, i].sort((a, b) => a - b) : u.fragen.filter((x) => x !== i); });
    else if (d.ueb) aendereAufgaben(() => { u.uebungen = UEBUNGEN.map((x) => x.id).filter((id) => (id === d.ueb ? t.checked : u.uebungen.includes(id))); });
  };
  box.onsubmit = (ev) => {
    ev.preventDefault();
    const name = $('erg-name').value.trim(), kurs = liesKurs(code()), e = liesErgebnis(kurs, name, $('erg-code').value);
    if (!e) { $('erg-meldung').textContent = '✗ Code passt nicht zu diesem Namen und Kurs. Bitte Schreibweise prüfen.'; return; }
    u.teilnehmer = u.teilnehmer.filter((t) => t.name.toLowerCase() !== name.toLowerCase());
    u.teilnehmer.push({ name, ...e });
    sichere(); male();
    $('erg-meldung').textContent = `✓ ${name} eingetragen.`;
    $('erg-name').focus();
  };
  male();
}
