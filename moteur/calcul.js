// Les données d'un visiteur (réglages, courbe) avec les grilles et calendriers communs, puis le calcul d'une période.
// Rien ici ne lit de fichier : les grilles et les calendriers arrivent déjà chargés (app/donnees.js dans le
// navigateur, les tests dans Node).

import { CATALOGUE } from "./catalogue.js";
import { estFerie } from "./calendrier.js";
import { heuresDeLaCourbe } from "./conso.js";
import { cout, simuler, totalDe } from "./couts.js";
import { energie as energieDe, tempo as tempoDe } from "./indicateurs.js";
import { JOURS_SEMAINE } from "./offres.js";
import { appliqueeAvant, joursSansTarif, lireGrille, pourLaPuissance, verifierGrille } from "./tarifs.js";
import { jour, jourLocal, jourSemaine, local } from "./temps.js";

export const PUISSANCES = [3, 6, 9, 12, 15, 18, 24, 30, 36];
export const SEUIL_PUISSANCE = 0.7; // pointe sur 30 min sous 70 % d'une puissance : marge jugée suffisante

/** La puissance juste en dessous de `kva` (6 → 3), ou null. */
export function puissanceInferieure(kva) {
  const bas = PUISSANCES.filter((p) => p < kva);
  return bas.length ? bas.at(-1) : null;
}

// --- Calendriers --------------------------------------------------------------------------------------------

const DEPUIS_CALCULES = jour(2015, 1, 1);

/** Calendrier calculé (week-end, jours fériés, jour choisi) : « reduit » ou « semaine » pour chaque jour depuis 2015. */
function calcule(reduit) {
  return { get: (n) => (n < DEPUIS_CALCULES ? undefined : reduit(n) ? "reduit" : "semaine") };
}

/** Les calendriers de jours des offres : `tempo` (Map jour → couleur), `ejp` (Map jour → normal / pointe), et les
 * calendriers calculés `week_end` et `week_end_plus` (jour choisi des réglages). */
export function calendriers({ tempo = new Map(), ejp = new Map() } = {}, jourChoisi = "mer") {
  const choisi = JOURS_SEMAINE.indexOf(jourChoisi || "mer");
  return {
    tempo,
    ejp,
    week_end: calcule((n) => jourSemaine(n) >= 5 || estFerie(n)),
    week_end_plus: calcule((n) => jourSemaine(n) >= 5 || jourSemaine(n) === choisi || estFerie(n)),
  };
}

// --- Chargement ---------------------------------------------------------------------------------------------

/** Les grilles de chaque offre à la puissance `kva`. `sources(offre)` rend l'objet grille d'une offre (une puissance
 * ou toutes) ou null. Offre absente : pas proposée à cette puissance, ou grille pas encore récupérée. */
export function grillesA(sources, kva) {
  const grilles = new Map();
  const avertissements = [];
  for (const offre of CATALOGUE.keys()) {
    const brute = sources(offre, kva);
    const donnees = brute && pourLaPuissance(brute, kva);
    if (donnees) {
      const g = lireGrille(donnees);
      avertissements.push(...verifierGrille(g));
      grilles.set(offre, g);
    }
  }
  return { grilles, avertissements };
}

/** Données d'un visiteur. `reglages` : {puissance_kva, heures_creuses ({plages, plages_ete} ou null), jour_choisi} ;
 * `points` : la courbe ; `sources(offre, kva)` : grilles ; `jours` : {tempo, ejp} (Map jour → valeur). */
export function charger(reglages, points, sources, jours) {
  const { grilles, avertissements } = grillesA(sources, reglages.puissance_kva);
  const bas = puissanceInferieure(reglages.puissance_kva);
  const grillesBas = bas ? grillesA(sources, bas).grilles : new Map();
  const heures = heuresDeLaCourbe(points);
  return {
    reglages, heures, points, grilles, avertissements,
    calendriers: calendriers(jours, reglages.jour_choisi),
    grilles_bas: new Map([...grillesBas].filter(([o]) => grilles.has(o))),
    premier_jour: heures.length ? jourLocal(heures[0].debut) : null,
    // dernier jour COMPLET de données (le jour du téléchargement est souvent partiel)
    dernier_jour: heures.length ? (() => {
      const l = local(heures.at(-1).debut);
      return l.minute >= 23 * 60 ? l.jour : l.jour - 1;
    })() : null,
  };
}

// --- Calcul d'une période -----------------------------------------------------------------------------------

/** Toutes les offres dont on a la grille, sur la même consommation, du jour `debut` au jour `fin`. */
export function analyser(d, debut0, fin0) {
  const debut = Math.max(debut0, d.premier_jour);
  const fin = Math.min(fin0, d.dernier_jour);
  // une offre sans prix pour une partie de la période est retirée de la comparaison : sinon ces jours seraient
  // exclus pour toutes les offres (règle des heures qu'une offre ne sait pas chiffrer)
  const retirees = new Map();
  for (const o of CATALOGUE.keys()) {
    if (!d.grilles.has(o)) continue;
    const j = joursSansTarif(d.grilles.get(o), debut, fin);
    if (j.length) retirees.set(o, j);
  }
  const offres = [...CATALOGUE.keys()].filter((o) => d.grilles.has(o) && !retirees.has(o));
  const bas = new Map([...d.grilles_bas].filter(([o, g]) => offres.includes(o) && !joursSansTarif(g, debut, fin).length));
  const hc = d.reglages.heures_creuses;
  const sim = simuler(d.heures, new Map(offres.map((o) => [o, d.grilles.get(o)])), d.calendriers, debut, fin, { hc });
  let pointe = null;
  for (const p of d.points) {
    const n = jourLocal(p[0] - 1000);
    if (debut <= n && n <= fin && (pointe === null || p[1] > pointe[1])) pointe = p;
  }
  const economies = new Map();
  if (bas.size) { // mêmes offres (donc mêmes heures exclues), certaines à la puissance inférieure
    const simBas = simuler(d.heures, new Map(offres.map((o) => [o, bas.get(o) ?? d.grilles.get(o)])), d.calendriers,
      debut, fin, { hc });
    for (const o of offres) if (bas.has(o)) economies.set(o, totalDe(cout(sim, o)) - totalDe(cout(simBas, o)));
  }
  return {
    debut, fin, offres, sim, retirees, economies_bas: economies, pointe,
    energie: energieDe(d.heures, debut, fin, hc),
    tempo: tempoDe(sim, d.calendriers),
    cout: (o) => totalDe(cout(sim, o)),
  };
}

/** Début de la grille appliquée avant sa première date (offre récente), si c'est le cas sur cette analyse. */
export function prixEstimeDepuis(d, a, offre) {
  const g = d.grilles.get(offre);
  return g ? appliqueeAvant(g, a.debut) : null;
}
