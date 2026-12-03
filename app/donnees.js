// Données publiques, téléchargées par le navigateur du visiteur (rien n'est envoyé) : grilles des tarifs réglementés
// (donnees/tarifs/, une par offre et par puissance), couleurs Tempo, jours EJP récents, date de mise à jour. Les
// grilles saisies à la main et l'historique EJP sont livrés avec le code (tarifs/).

import { CATALOGUE } from "../moteur/catalogue.js";
import manuelles from "../tarifs/index.js";
import { HIVERS, POINTE } from "../tarifs/ejp-jours.js";
import { joursEjp, joursTempo } from "./calendriers.js";

const DOSSIER = new URL("../donnees/", import.meta.url);
const enCours = new Map();

async function json(chemin) {
  if (!enCours.has(chemin)) {
    enCours.set(chemin, fetch(new URL(chemin, DOSSIER), { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null));
  }
  return enCours.get(chemin);
}

/** Calendriers publiés et date de mise à jour (lancés dès l'ouverture de la page, pour être prêts au dépôt). */
export async function communes() {
  const [tempo, ejp, maj] = await Promise.all([json("tempo.json"), json("ejp.json"), json("maj.json")]);
  return {
    jours: { tempo: joursTempo(tempo?.jours ?? {}), ejp: joursEjp(HIVERS, POINTE, ejp?.jours ?? {}) },
    maj,
  };
}

/** Grilles CRE des puissances demandées (téléchargées une fois), puis une fonction sources(offre, kVA) pour le moteur. */
export async function grilles(puissances) {
  const cre = new Map();
  const disponibles = (await json("tarifs.json")) ?? {};
  await Promise.all([...CATALOGUE.values()].filter((o) => o.cre).flatMap((o) => puissances
    .filter((kva) => (disponibles[o.code] ?? []).includes(kva))
    .map(async (kva) => { cre.set(`${o.code}-${kva}`, await json(`tarifs/${o.code}-${kva}kva.json`)); })));
  return (offre, kva) => (CATALOGUE.get(offre).cre ? cre.get(`${offre}-${kva}`) ?? null : manuelles[offre] ?? null);
}

/** Démarre les téléchargements sans attendre. */
export function prechargement(puissances = []) {
  communes();
  if (puissances.length) grilles(puissances);
}
