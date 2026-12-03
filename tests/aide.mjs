// Outils communs aux tests : données publiques de test (tests/donnees/, copie figée au format de donnees/).
import { readFileSync, existsSync } from "node:fs";
import { CATALOGUE } from "../moteur/catalogue.js";
import { deIso } from "../moteur/temps.js";
import manuelles from "../tarifs/index.js";
import { HIVERS, POINTE } from "../tarifs/ejp-jours.js";
import { joursEjp } from "../app/calendriers.js";

const ICI = new URL("./donnees/", import.meta.url);

/** Grille d'une offre : CRE (une puissance, tests/donnees/tarifs) ou saisie à la main (tarifs/, toutes puissances). */
export function sources(offre, kva) {
  if (!CATALOGUE.get(offre).cre) return manuelles[offre] ?? null;
  const f = new URL(`tarifs/${offre}-${kva}kva.json`, ICI);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf-8")) : null;
}

export function jours() {
  const tempo = JSON.parse(readFileSync(new URL("tempo.json", ICI), "utf-8")).jours;
  const ejp = JSON.parse(readFileSync(new URL("ejp.json", ICI), "utf-8")).jours;
  return {
    tempo: new Map(Object.entries(tempo).map(([j, c]) => [deIso(j), c])),
    ejp: joursEjp(HIVERS, POINTE, ejp),
  };
}
