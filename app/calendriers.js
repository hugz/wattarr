// Jours des calendriers publiés (couleurs Tempo, jours EJP), au format du moteur : Map(jour → valeur).
import { deIso, jour } from "../moteur/temps.js";

/** Jours EJP connus : les hivers complets livrés avec l'app (tarifs/ejp-jours.js : tous les jours de ces hivers,
 * normaux sauf les jours de pointe), complétés par les jours récents relevés en ligne (donnees/ejp.json), qui
 * l'emportent. */
export function joursEjp(hivers, pointe, recents = {}) {
  const jours = new Map();
  for (const a of hivers) for (let n = jour(a, 11, 1); n <= jour(a + 1, 3, 31); n++) jours.set(n, "normal");
  for (const j of pointe) jours.set(deIso(j), "pointe");
  for (const [j, v] of Object.entries(recents)) jours.set(deIso(j), v);
  return jours;
}

export function joursTempo(couleurs = {}) {
  return new Map(Object.entries(couleurs).map(([j, c]) => [deIso(j), c]));
}
