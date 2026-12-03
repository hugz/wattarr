// Consommation heure par heure, d'après la courbe de 30 minutes du Linky.
//
// Chaque point de la courbe = [fin de la demi-heure (instant UTC, ms), puissance moyenne en W sur la demi-heure]. Une
// heure vaut la somme de ses deux demi-heures ; si une seule est connue, elle compte double et l'heure est marquée
// « estimée ». Une heure sans aucun point n'existe pas dans la liste : elle est manquante, pas nulle.

import { HEURE } from "./temps.js";

/** Heures : [{debut (instant UTC), kwh, estimee}], triées. */
export function heuresDeLaCourbe(points) {
  const energie = new Map();
  const demi = new Map();
  for (const [fin, watts] of points) {
    const h = Math.floor((fin - 1000) / HEURE) * HEURE;
    energie.set(h, (energie.get(h) ?? 0) + (watts * 0.5) / 1000);
    demi.set(h, (demi.get(h) ?? 0) + 1);
  }
  return [...energie.keys()].sort((a, b) => a - b).map((h) => ({
    debut: h, kwh: energie.get(h) * (demi.get(h) === 1 ? 2 : 1), estimee: demi.get(h) === 1,
  }));
}
