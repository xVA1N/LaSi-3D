// Rechenmodell für frei platzierte Ladung, Hilfsmittel und Gurte auf der Ladefläche (EN 12195-1).
// Ohne Browser, damit es mit `npm test` geprüft werden kann. Die Teile liegen in src/modell/:
//   grundlagen  Richtungen, Reibbeiwerte, Grenzen, Fußabdruck, Zurrpunkte
//   stapel      Stapeln, Fugen, Ladeeinheiten, Ladereihen
//   gurtlage    Lage und Winkel der Gurte (Niederzurren, Kopfschlinge, Direkt-, Buchtlashing)
//   raum        Freiraum und Kollision
//   pruefe      Prüfung der Beladung, in Schritten: gurtwirkung, zurrpunktlast, formschluss, richtungen, blockverband
export * from './modell/grundlagen.js';
export * from './modell/stapel.js';
export * from './modell/gurtlage.js';
export * from './modell/raum.js';
export { pruefe } from './modell/pruefe.js';
