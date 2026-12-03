// Mise en forme à la française (espaces fines entre les milliers, virgule décimale) et petits outils de texte.

import { amj, jourSemaine } from "../moteur/temps.js";

export const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
export const MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre",
  "novembre", "décembre"];
export const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const JOURS_COURTS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];

/** Texte sûr dans du HTML. */
export function esc(texte) {
  return String(texte ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** « **gras** » → <b>gras</b>, le reste échappé. */
export function gras(texte) {
  return esc(texte).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}

export function nombre(x, decimales = 0) {
  if (x === null || x === undefined || Number.isNaN(x)) return "—";
  const [entier, dec] = Math.abs(x).toFixed(decimales).split(".");
  const signe = x < 0 && Number(Math.abs(x).toFixed(decimales)) !== 0 ? "−" : "";
  return signe + entier.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + (dec ? "," + dec : "");
}

export const euros = (x, d = 2) => (x === null || x === undefined ? "—" : `${nombre(x, d)} €`);
export const kwh = (x, d = 0) => (x === null || x === undefined ? "—" : `${nombre(x, d)} kWh`);
export const pct = (x, d = 1) => (x === null || x === undefined ? "—" : `${nombre(x * 100, d)} %`);

/** Ajoute le signe : « −144 € », « +12 € » (vrai signe moins typographique). */
export function signe(x, texte) {
  const sans = texte.replace(/^[-−]/, "");
  if (Math.round(x * 1e6) === 0) return sans;
  return (x < 0 ? "−" : "+") + sans;
}

/** Écart de facture signé : négatif = moins cher. */
export const ecart = (x, d = 0) => (x === null || x === undefined ? "—" : signe(x, euros(Math.abs(x), d)));
export const ecartPct = (x, d = 1) => (x === null || x === undefined ? "—" : signe(x, pct(Math.abs(x), d)));

/** « 2026-03 » → « mars 2026 » */
export function mois(cle) {
  const [a, m] = cle.split("-");
  return `${MOIS[Number(m) - 1]} ${a}`;
}

/** Jour → « 29/03/2026 » */
export function date(n) {
  const { a, m, j } = amj(n);
  return `${String(j).padStart(2, "0")}/${String(m).padStart(2, "0")}/${a}`;
}

/** Jour → « 29/03 » */
export function dateCourte(n) {
  return date(n).slice(0, 5);
}

/** « jeudi 19 novembre 2026 » */
export function dateLongue(n) {
  const { a, m, j } = amj(n);
  return `${JOURS[jourSemaine(n)]} ${j} ${MOIS_LONGS[m - 1]} ${a}`;
}

export const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** ["A", "B", "C"] → « <b>A</b>, <b>B</b> et <b>C</b> » */
export function listeGras(noms) {
  const g = noms.map((n) => `<b>${esc(n)}</b>`);
  return g.length > 1 ? `${g.slice(0, -1).join(", ")} et ${g.at(-1)}` : g.join("");
}

/** ["A", "B", "C"] → « A, B et C » */
export function liste(noms) {
  return noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms.join("");
}
