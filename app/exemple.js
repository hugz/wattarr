// L'exemple de l'étape 3 (« Essayer avec un exemple ») : la consommation réelle d'un foyer, pour voir ce que montre
// Wattarr sans fichier. Exporté de l'espace client EDF (n° de compteur et code postal remplacés par des 9 dans le
// nom du fichier, aucun autre renseignement dedans) ; il montre aussi le format attendu. En mode exemple, rien
// n'est gardé dans le navigateur du visiteur.

import { lirePlage } from "../moteur/offres.js";

export const FICHIER = "exemple/mes-puissances-atteintes-30min-00999999999999-99999.csv";

/** Réglages du foyer de l'exemple. */
export const REGLAGES = { puissance_kva: 9, heures_creuses: { plages: [lirePlage("22:00-06:00")], plages_ete: null }, jour_choisi: "mer" };

export const DESCRIPTION = "9 kVA, heures creuses 22h – 6h";
