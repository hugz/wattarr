// Lecture du fichier `conso-courbe-30min_<PRM>_<début>-<fin>_ENEDIS.csv` du compte Enedis : la courbe de charge du
// Linky (puissance moyenne en W par demi-heure), quel que soit le fournisseur.
//
// Particularités de la courbe (vérifiées sur deux ans, comparées point par point à l'export EDF du même compteur) :
// * une ligne de titre (« Courbe de charge Linky (pas 30 min) - PRM … »), puis « Horodate fin de pas;Puissance
//   moyenne (W) », puis une ligne par demi-heure, en ordre croissant : « 2024-12-06T00:30:00;530 » ;
// * **malgré l'en-tête, l'horodate est le DÉBUT de la demi-heure** : la valeur notée 08:00 est celle qu'EDF note
//   08:30 (les deux exports concordent à 5 W près une fois décalés d'une demi-heure, pas autrement) ;
// * heure locale sans fuseau ; au passage à l'heure d'hiver, 02:00 et 02:30 n'apparaissent qu'une fois : on ne sait
//   pas de quelle heure il s'agit, ces points sont ignorés (heure manquante) ; un fuseau éventuel (« +01:00 ») est
//   respecté ;
// * puissances arrondies à 10 W ; des jours entiers peuvent manquer (l'export EDF les a parfois).

import { DEMI_HEURE, instant, jour } from "../temps.js";

const LIGNE = /^\s*(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:?\d{2})?\s*;\s*(-?[\d.,]+)\s*(?:;|$)/;

/** Début de la demi-heure (instant UTC) ; null si l'heure locale est ambiguë (heure d'hiver) ou n'existe pas. */
function debut(r) {
  const [a, mo, j, h, mi, s = "0", fuseau] = [+r[1], +r[2], +r[3], +r[4], +r[5], r[6], r[7]];
  if (fuseau) {
    let decalage = 0;
    if (fuseau !== "Z") {
      const f = /([+-])(\d{2}):?(\d{2})/.exec(fuseau);
      decalage = (f[1] === "-" ? -1 : 1) * (+f[2] * 60 + +f[3]) * 60_000;
    }
    return Date.UTC(a, mo - 1, j, h, mi, +s) - decalage;
  }
  if (+s) return null;
  const n = jour(a, mo, j);
  const ete = instant(n, h * 60 + mi, 0);
  const hiver = instant(n, h * 60 + mi, 1);
  return ete !== null && ete === hiver ? ete : null; // sinon heure en double (hiver) ou qui n'existe pas (été)
}

/** Points [fin de demi-heure (instant UTC), W], triés, sur la grille des demi-heures. */
export function lireCourbe(texte) {
  const points = new Map();
  for (const ligne of texte.split(/\r?\n/)) {
    const r = LIGNE.exec(ligne);
    if (!r) continue;
    const t = debut(r);
    if (t === null || t % DEMI_HEURE) continue;
    points.set(t + DEMI_HEURE, Number(r[8].replace(",", ".")));
  }
  return [...points.entries()].sort((a, b) => a[0] - b[0]);
}
