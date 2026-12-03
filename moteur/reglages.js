// Réglages d'un visiteur : la puissance souscrite, les heures creuses du compteur, le jour choisi (Zen Week-End Plus).
// Gardés dans le stockage de son navigateur (app/stockage.js), jamais envoyés. En JSON :
//
//   { "puissance_kva": 9,
//     "heures_creuses": { "plages": ["00:30-06:30", "13:00-15:00"],        // null : inconnues (22h-6h supposé)
//                         "plages_ete": ["01:30-06:30", "11:30-14:30"] },  // facultatif : saisonnalisées
//     "jour_choisi": "mer" }                                               // lun, mer ou ven

import { lirePlage, plageEnTexte } from "./offres.js";
import { PUISSANCES } from "./calcul.js";

export const JOURS_CHOISIS = { lun: "lundi", mer: "mercredi", ven: "vendredi" }; // proposés par Zen Week-End Plus

/** Réglages en mémoire : plages en minutes ([[1320, 360]]). */
export function ecrire(r) {
  const hc = r.heures_creuses;
  return JSON.stringify({
    puissance_kva: r.puissance_kva,
    heures_creuses: hc ? { plages: hc.plages.map(plageEnTexte), ...(hc.plages_ete ? { plages_ete: hc.plages_ete.map(plageEnTexte) } : {}) } : null,
    jour_choisi: r.jour_choisi,
  });
}

export function lire(texte) {
  const brut = JSON.parse(texte);
  const kva = Number(brut.puissance_kva);
  if (!PUISSANCES.includes(kva)) throw new Error(`réglages : puissance inconnue (${brut.puissance_kva})`);
  const jour = brut.jour_choisi || "mer";
  if (!(jour in JOURS_CHOISIS)) throw new Error(`réglages : jour_choisi doit être lun, mer ou ven (et non ${jour})`);
  const hc = brut.heures_creuses;
  return {
    puissance_kva: kva,
    heures_creuses: hc ? { plages: hc.plages.map(lirePlage), plages_ete: hc.plages_ete ? hc.plages_ete.map(lirePlage) : null } : null,
    jour_choisi: jour,
  };
}
