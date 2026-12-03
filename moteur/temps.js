// Dates et heures de Wattarr.
//
// * Un **jour** est un entier : le nombre de jours depuis le 1er janvier 1970 (calendrier civil, sans fuseau). Rapide
//   à comparer, à additionner, à mettre en clé.
// * Un **instant** est un nombre de millisecondes UTC (comme Date.getTime()).
// * L'heure de Paris est calculée ici, sans Intl (trop lent pour des dizaines de milliers d'heures) : règle de l'Union
//   européenne, en vigueur depuis 1996 — heure d'été (UTC+2) du dernier dimanche de mars à 1h UTC au dernier
//   dimanche d'octobre à 1h UTC, sinon heure d'hiver (UTC+1). tests/temps.test.mjs la vérifie contre Intl.

export const MINUTE = 60_000;
export const HEURE = 3_600_000;
export const DEMI_HEURE = 1_800_000;
export const JOUR_MS = 86_400_000;

// --- Jours ---------------------------------------------------------------------------------------------------

export function jour(annee, mois, j) {
  return Math.floor(Date.UTC(annee, mois - 1, j) / JOUR_MS);
}

/** {a, m, j} : année, mois (1-12), jour du mois. */
export function amj(n) {
  const d = new Date(n * JOUR_MS);
  return { a: d.getUTCFullYear(), m: d.getUTCMonth() + 1, j: d.getUTCDate() };
}

export function annee(n) {
  return new Date(n * JOUR_MS).getUTCFullYear();
}

export function mois(n) {
  return new Date(n * JOUR_MS).getUTCMonth() + 1;
}

/** Jour de la semaine : 0 = lundi … 6 = dimanche (comme Python). */
export function jourSemaine(n) {
  return (((n + 3) % 7) + 7) % 7; // 1er janvier 1970 : un jeudi
}

/** « 2026-03-29 » */
export function iso(n) {
  const { a, m, j } = amj(n);
  return `${a}-${String(m).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
}

/** « 2026-03-29 » → jour ; null si le texte n'est pas une date. */
export function deIso(texte) {
  const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(texte).trim());
  if (!r) return null;
  const n = jour(+r[1], +r[2], +r[3]);
  return iso(n) === r[0] ? n : null;
}

/** « 2026-03 » (clé de mois) */
export function cleMois(n) {
  return iso(n).slice(0, 7);
}

export function joursDuMois(a, m) {
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

/** Le même quantième n mois plus tôt (borné à la fin du mois) : 31/05 moins 3 mois → 28/02. */
export function moinsMois(n, k) {
  const { a, m, j } = amj(n);
  const total = a * 12 + (m - 1) - k;
  const a2 = Math.floor(total / 12);
  const m2 = (total % 12) + 1;
  return jour(a2, m2, Math.min(j, joursDuMois(a2, m2)));
}

// --- Heure de Paris -----------------------------------------------------------------------------------------

const _ete = new Map(); // année → [début, fin) de l'heure d'été, en instants UTC

function dernierDimanche(a, m) {
  const fin = jour(a, m, joursDuMois(a, m));
  return fin - ((jourSemaine(fin) + 1) % 7); // dimanche = 6 : 0 jour à retirer
}

function bornesEte(a) {
  let b = _ete.get(a);
  if (!b) {
    b = [dernierDimanche(a, 3) * JOUR_MS + HEURE, dernierDimanche(a, 10) * JOUR_MS + HEURE];
    _ete.set(a, b);
  }
  return b;
}

/** Décalage de Paris (ms) à l'instant t : 1 h l'hiver, 2 h l'été. */
export function decalage(t) {
  const [debut, fin] = bornesEte(new Date(t).getUTCFullYear());
  return t >= debut && t < fin ? 2 * HEURE : HEURE;
}

/** Heure de Paris d'un instant : {jour, minute} (minute depuis minuit, 0-1439). */
export function local(t) {
  const l = t + decalage(t);
  const n = Math.floor(l / JOUR_MS);
  return { jour: n, minute: Math.floor((l - n * JOUR_MS) / MINUTE) };
}

/** Jour de Paris d'un instant. */
export function jourLocal(t) {
  return Math.floor((t + decalage(t)) / JOUR_MS);
}

/** Instant UTC d'une heure de Paris. Heure en double (passage à l'heure d'hiver) : `pli` 0 = la première (été),
 * 1 = la seconde (hiver). Heure qui n'existe pas (passage à l'heure d'été) : null. */
export function instant(n, minute, pli = 0) {
  const l = n * JOUR_MS + minute * MINUTE;
  const ete = l - 2 * HEURE;
  const hiver = l - HEURE;
  const okEte = decalage(ete) === 2 * HEURE;
  const okHiver = decalage(hiver) === HEURE;
  if (okEte && okHiver) return pli ? hiver : ete;
  if (okEte) return ete;
  if (okHiver) return hiver;
  return null;
}

/** Instant UTC de minuit (heure de Paris) au début du jour n. */
export function minuit(n) {
  return instant(n, 0);
}

/** Heures du jour n à Paris : 24, ou 23 / 25 aux changements d'heure. */
export function heuresDuJour(n) {
  return Math.round((minuit(n + 1) - minuit(n)) / HEURE);
}
