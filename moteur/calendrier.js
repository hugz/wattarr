// Jours fériés nationaux. Les journées décalées (Tempo de 6h à 6h, EJP de 1h à 1h) et les plages de chaque offre
// sont décrites dans sa définition (offres/<code>.js, lue par moteur/offres.js).

import { jour } from "./temps.js";

/** Dimanche de Pâques (calendrier grégorien, algorithme de Meeus/Jones/Butcher). */
export function paques(a) {
  const n = a % 19, b = Math.floor(a / 100), c = a % 100;
  const d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * n + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((n + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31);
  const j = ((h + l - 7 * m + 114) % 31) + 1;
  return jour(a, mois, j);
}

const _feries = new Map();

/** Les 11 jours fériés nationaux de l'article L.3133-1 du Code du travail (sans les fêtes locales d'Alsace-Moselle) :
 * 1er janvier, lundi de Pâques, 1er et 8 mai, Ascension, lundi de Pentecôte, 14 juillet, 15 août, 1er et
 * 11 novembre, 25 décembre. */
export function joursFeries(a) {
  let s = _feries.get(a);
  if (!s) {
    const p = paques(a);
    const fixes = [[1, 1], [5, 1], [5, 8], [7, 14], [8, 15], [11, 1], [11, 11], [12, 25]];
    s = new Set([...fixes.map(([m, j]) => jour(a, m, j)), p + 1, p + 39, p + 50]);
    _feries.set(a, s);
  }
  return s;
}

export function estFerie(n) {
  return joursFeries(new Date(n * 86_400_000).getUTCFullYear()).has(n);
}
