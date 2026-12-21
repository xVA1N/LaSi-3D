// Kurs für Teilnehmer: Code und Name eingeben, Quiz und 3D-Aufgaben lösen, Ergebnis-Code zeigen.
import { TESTFRAGEN, BESTANDEN_AB } from './testfragen.js';
import { UEBUNGEN } from './uebungen.js';
import { liesKurs, ergebnisCode, gruppiere, fortschritt, speichereFortschritt } from './kurs.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mische = (liste) => liste.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const sterneText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

export function zeigeKurs(codeAusLink = '') {
  let f = fortschritt(), kurs = f && liesKurs(f.code);
  if (codeAusLink && kurs && kurs.code !== liesKurs(codeAusLink)?.code) { f = null; kurs = null; }
  let quiz = null; // { fragen, antworten, pos }
  const box = $('rechner-inhalt');

  const maleBeitreten = (fehler = '') => {
    box.innerHTML = `<h1><span class="sym">▣</span> Kurs beitreten</h1><p class="unter">Code von der Lehrkraft und deinen Namen eingeben</p>
      <form id="beitreten" class="beitreten">
        <label>Code <input id="k-code" value="${esc(codeAusLink)}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="z. B. A7KM-2QXD-9PLR" required></label>
        <label>Dein Name <input id="k-name" autocomplete="name" placeholder="Vor- und Nachname" required></label>
        <p class="fehler" aria-live="polite">${esc(fehler)}</p>
        <button type="submit">Los geht's</button></form>`;
    $(codeAusLink ? 'k-name' : 'k-code').focus();
  };

  const maleListe = () => {
    const erg = ergebnisCode(kurs, f.name, { quiz: f.quiz, sterne: f.sterne });
    const fertig = (kurs.fragen.length ? f.quiz != null : true) && kurs.uebungen.every((id) => f.sterne[id]);
    box.innerHTML = `<h1><span class="sym">▣</span> Meine Aufgaben</h1><p class="unter">${esc(f.name)} · Kurs ${gruppiere(kurs.code)}</p>
      <div class="aufgabenliste">
        ${kurs.fragen.length ? `<button type="button" class="karte" data-k="quiz"><i>✓</i><span><b>Quiz · ${kurs.fragen.length} Fragen</b>
          <small>${f.quiz == null ? 'noch offen' : `${f.quiz} von ${kurs.fragen.length} richtig · antippen zum Wiederholen`}</small></span>
          <em class="${f.quiz == null ? 'offen' : f.quiz / kurs.fragen.length >= BESTANDEN_AB ? 'gut' : 'schlecht'}">${f.quiz == null ? 'offen' : `${Math.round((f.quiz / kurs.fragen.length) * 100)} %`}</em></button>` : ''}
        ${kurs.uebungen.map((id) => { const u = UEBUNGEN.find((x) => x.id === id), s = f.sterne[id] ?? 0;
          return `<a class="karte" href="#uebung/${id}"><i>★</i><span><b>${esc(u.titel)}</b><small>3D-Aufgabe · ${esc(u.stufe)} · ${esc(u.text)}</small></span>
            <em class="${s ? 'gut' : 'offen'}">${s ? sterneText(s) : 'offen'}</em></a>`; }).join('')}
      </div>
      <div class="ergebniscode ${fertig ? 'gut' : ''}"><span>${fertig ? 'Alles erledigt! Zeig der Lehrkraft deinen' : 'Zwischenstand – dein'} Ergebnis-Code:</span><b>${gruppiere(erg)}</b></div>
      <div class="knoepfe"><button type="button" class="leise" data-k="verlassen">Kurs verlassen</button></div>
      <p class="hinweis">Der Fortschritt bleibt in diesem Browser gespeichert. Der Ergebnis-Code passt nur zu deinem Namen.</p>`;
  };

  const maleQuiz = () => {
    const q = quiz.fragen[quiz.pos];
    box.innerHTML = `<h1><span class="sym">✓</span> Quiz</h1><p class="unter">Frage ${quiz.pos + 1} von ${quiz.fragen.length}</p>
      <div class="testfrage"><p class="frage">${esc(q.f)}</p>
      <div class="testwahl">${q.wahl.map((w, i) => `<button type="button" data-w="${i}" class="${quiz.antworten[quiz.pos] === w ? 'an' : ''}">${esc(w)}</button>`).join('')}</div></div>
      <div class="knoepfe">${quiz.pos > 0 ? '<button type="button" class="leise" data-k="q-zurueck">← Zurück</button>' : ''}
        ${quiz.antworten.filter((a) => a != null).length === quiz.fragen.length ? '<button type="button" data-k="q-auswerten">Auswerten</button>' : ''}
        <button type="button" class="leise" data-k="q-abbrechen">Abbrechen</button></div>`;
  };
  const maleAuswertung = () => {
    const richtig = f.quiz;
    box.innerHTML = `<h1><span class="sym">✓</span> Quiz – Auswertung</h1>
      <div class="testergebnis ${richtig / quiz.fragen.length >= BESTANDEN_AB ? 'gut' : 'schlecht'}"><b>${richtig} von ${quiz.fragen.length} richtig</b></div>
      <ol class="testliste">${quiz.fragen.map((q, i) => `<li class="${quiz.antworten[i] === q.r ? 'gut' : 'schlecht'}">${esc(q.f)}<br>
        ${quiz.antworten[i] === q.r ? `✓ ${esc(q.r)}` : `✗ ${esc(quiz.antworten[i])}<br><b>Richtig:</b> ${esc(q.r)}`}</li>`).join('')}</ol>
      <div class="knoepfe"><button type="button" data-k="liste">Weiter zu meinen Aufgaben</button></div>`;
  };

  box.onsubmit = (ev) => {
    ev.preventDefault();
    const k = liesKurs($('k-code').value), name = $('k-name').value.trim();
    if (!k) { codeAusLink = $('k-code').value; maleBeitreten('Code nicht gefunden. Bitte genau abtippen (ohne 0, 1, I und O).'); return; }
    kurs = k; f = { code: k.code, name, quiz: null, sterne: {} };
    speichereFortschritt(f);
    history.replaceState(null, '', `${location.pathname}${location.search}#kurs`);
    maleListe();
  };
  box.onclick = (ev) => {
    const w = ev.target.closest('[data-w]');
    if (w && quiz) { quiz.antworten[quiz.pos] = quiz.fragen[quiz.pos].wahl[+w.dataset.w]; if (quiz.pos < quiz.fragen.length - 1) quiz.pos++; maleQuiz(); return; }
    const k = ev.target.closest('[data-k]')?.dataset.k;
    if (k === 'quiz') { quiz = { fragen: kurs.fragen.map((i) => { const [q, r, falsch] = TESTFRAGEN[i]; return { f: q, r, wahl: mische([r, ...falsch]) }; }), antworten: [], pos: 0 }; maleQuiz(); }
    if (k === 'q-zurueck') { quiz.pos--; maleQuiz(); }
    if (k === 'q-abbrechen') { quiz = null; maleListe(); }
    if (k === 'q-auswerten') { f.quiz = quiz.fragen.filter((q, i) => quiz.antworten[i] === q.r).length; speichereFortschritt(f); maleAuswertung(); window.scrollTo(0, 0); }
    if (k === 'liste') { quiz = null; maleListe(); }
    if (k === 'verlassen' && confirm('Kurs verlassen? Dein Fortschritt wird gelöscht.')) { speichereFortschritt(null); f = null; kurs = null; maleBeitreten(); }
  };
  if (kurs) maleListe(); else maleBeitreten();
}
