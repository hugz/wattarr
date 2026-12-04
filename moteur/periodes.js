// Choix de la période d'analyse (jours de Paris, bornes incluses) : [début, fin].

import { amj, jour, moinsMois } from "./temps.js";

/** Les n derniers mois glissants jusqu'au dernier jour de données (ex. 3 mois au 26/11 : 27/08 → 26/11). */
export const derniersMois = (n, dernier) => [moinsMois(dernier, n) + 1, dernier];
export const glissant365 = (dernier) => [dernier - 364, dernier];
export const anneeEnCours = (dernier) => [jour(amj(dernier).a, 1, 1), dernier];
export const anneeCivile = (a) => [jour(a, 1, 1), jour(a, 12, 31)];

/** La même période un an plus tôt (mêmes dates de l'année précédente ; un 29 février devient le 28). */
export const unAnPlusTot = ([debut, fin]) => [moinsMois(debut, 12), moinsMois(fin, 12)];
