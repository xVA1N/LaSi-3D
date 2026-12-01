// Kleine Hilfen für Text und Zahlen (deutsches Format)
export const zahl = (v, s = 2) => Number(v).toLocaleString('de-DE', { maximumFractionDigits: s });
export const laenge = (m) => (Math.abs(m) < 1 ? `${Math.round(m * 100)} cm` : `${zahl(m, 2)} m`);
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const RNAME = { vorwaerts: 'vorwärts', rueckwaerts: 'rückwärts', seitlich: 'seitlich' };
export const ZURRART = { diagonal: 'Diagonalzurren', schraeg: 'Schrägzurren', frei: 'Einzelgurt' };
export const SEITE = { hinten: 'hinten', vorne: 'vorne' };
export const $ = (id) => document.getElementById(id);
