// Le catalogue : les définitions de offres/ (offres/index.js), lues et triées par `ordre`.
import definitions from "../offres/index.js";
import { lireDefinition } from "./offres.js";

/** code → définition lue, dans l'ordre d'affichage. */
export const CATALOGUE = new Map(
  definitions.map(lireDefinition).sort((a, b) => a.ordre - b.ordre || (a.code < b.code ? -1 : 1)).map((o) => [o.code, o]),
);

export function nom(code) {
  return CATALOGUE.get(code)?.nom ?? code;
}

export function libelle(offre, cadran) {
  return CATALOGUE.get(offre)?.cadrans_detail[cadran]?.libelle ?? cadran;
}
