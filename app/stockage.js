// Les données du visiteur restent chez lui, dans le stockage local de son navigateur, pour les retrouver à la visite
// suivante : ses réglages et la **courbe** tirée de son fichier (des dates et des watts, sans le n° de PRM ni le nom
// qu'un fichier peut contenir ; une centaine de ko pour un an). Le fichier lui-même n'est jamais gardé, et rien n'est
// envoyé à un serveur. Navigation privée ou stockage refusé : tout marche, mais il faudra redéposer le fichier.

import { courbeDuTexte, courbeEnTexte } from "../moteur/formats/index.js";
import * as rg from "../moteur/reglages.js";

const CLE = "wattarr-donnees-v1";
const CLE_THEME = "wattarr-theme";

/** {reglages, points} gardés, ou null. */
export function lire() {
  try {
    const d = JSON.parse(localStorage.getItem(CLE));
    if (d && d.reglages && d.courbe) return { reglages: rg.lire(d.reglages), points: courbeDuTexte(d.courbe) };
  } catch {
    // stockage indisponible ou abîmé : comme s'il était vide
  }
  return null;
}

/** Garde réglages et courbe ; false si le navigateur refuse (navigation privée, stockage plein). */
export function ecrire(reglages, points) {
  try {
    localStorage.setItem(CLE, JSON.stringify({ reglages: rg.ecrire(reglages), courbe: courbeEnTexte(points) }));
    return true;
  } catch {
    return false;
  }
}

export function effacer() {
  try {
    localStorage.removeItem(CLE);
  } catch {
    // rien à effacer
  }
}

/** Thème choisi : « sombre » (par défaut), « clair » ou « appareil ». */
export function theme() {
  try {
    const t = localStorage.getItem(CLE_THEME);
    return ["sombre", "clair", "appareil"].includes(t) ? t : "sombre";
  } catch {
    return "sombre";
  }
}

export function choisirTheme(t) {
  try {
    localStorage.setItem(CLE_THEME, t);
  } catch {
    // le choix vaudra pour cette visite seulement
  }
}
