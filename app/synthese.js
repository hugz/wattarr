// Onglet « Synthèse » : classement des offres, comparaison de deux offres mois par mois, consommation de la période.

import { CATALOGUE, nom } from "../moteur/catalogue.js";
import { cles, cout, totalDe } from "../moteur/couts.js";
import { jour, joursDuMois } from "../moteur/temps.js";
import { comparateur } from "./cartes.js";
import { depliant } from "./composants.js";
import * as f from "./format.js";
import { icone } from "./icones.js";
import { afficherConseilPuissance, badges, conseilPuissance, notesOffresDeMarche } from "./tableau.js";

/** [[clé, libellé], …] des mois de la période, « (partiel) » si le mois n'est pas entier. */
export function moisLibelles(a) {
  return cles(a.sim).map((cle) => {
    const [an, m] = cle.split("-").map(Number);
    const partiel = jour(an, m, 1) < a.debut || jour(an, m, joursDuMois(an, m)) > a.fin;
    return [cle, f.mois(cle) + (partiel ? " (partiel)" : "")];
  });
}

export function ongletSynthese(a, d, oa, ob) {
  const offres = a.offres.map((o) => ({ code: o, nom: nom(o), cout: a.cout(o), couleur: CATALOGUE.get(o).couleur, badges: badges(a, d, o) }));
  const mois = moisLibelles(a).map(([cle, libelle]) => ({ cle, libelle, ecart: totalDe(cout(a.sim, oa, cle)) - totalDe(cout(a.sim, ob, cle)) }));
  const comparaison = { nomA: nom(oa), nomB: nom(ob), coutA: a.cout(oa), coutB: a.cout(ob), couleurA: CATALOGUE.get(oa).couleur,
    couleurB: CATALOGUE.get(ob).couleur, mois, note: notesOffresDeMarche(a, d, [oa, ob]).join(" ") };
  const e = a.energie;
  const indicateurs = [];
  if (e.couverture !== null) indicateurs.push(["Heures mesurées par le Linky", f.pct(e.couverture)]);
  if (e.part_heures_creuses !== null) indicateurs.push(["Part en heures creuses (votre compteur)", f.pct(e.part_heures_creuses)]);
  if (a.pointe !== null) indicateurs.push(["Pointe (moyenne sur 30 min)", `${f.nombre(a.pointe[1] / 1000, 1)} kW`]);
  if (e.kwh) {
    indicateurs.push([`Prix moyen du kWh en ${nom(oa)}`, f.euros(a.cout(oa) / e.kwh, 4)]);
    if (ob !== oa) indicateurs.push([`Prix moyen du kWh en ${nom(ob)}`, f.euros(a.cout(ob) / e.kwh, 4)]);
  }
  const conso = { kwh: f.kwh(e.kwh), indicateurs,
    phrase: `Du <b>${f.date(a.debut)}</b> au <b>${f.date(a.fin)}</b>, mesurée par le compteur. Tous les montants sont <b>TTC, abonnement compris</b> (prix moyens du kWh aussi).` };
  const conseil = conseilPuissance(a, d, oa);
  const notes = notesOffresDeMarche(a, d, a.offres.filter((o) => o !== oa && o !== ob));
  return `${comparateur(offres, comparaison, conso)}
    ${conseil && conseil[0] !== "adaptee" ? afficherConseilPuissance(a, d, oa) : ""}
    ${depliant("Comment ces chiffres sont calculés", `<ul>
      <li>Chaque offre est appliquée à <b>la même consommation</b>, heure par heure : celle du fichier déposé, c'est-à-dire ce que le Linky a compté.</li>
      <li>Prix <b>TTC</b>, grilles en vigueur à chaque date (tarifs réglementés : historique de la CRE ; offres de marché et EJP : grilles des fournisseurs), <b>abonnement compris</b> (montant annuel ÷ 12, réparti sur les jours du mois).</li>
      <li>Heures creuses : celles de votre compteur pour les offres qui les suivent (onglet <i>Réglages</i>) ; les autres ont leurs propres plages (frises dans <i>Réglages</i>). <b>Tempo</b> et <b>EJP</b> : les vrais jours publiés (RTE, EDF) ; <b>Zen Week-End Plus</b> : le jour choisi dans les réglages.</li>
      <li>Une heure sans mesure dans le fichier n'est comptée pour aucune offre.</li></ul>`, { id: "calcul" })}
    ${notes.map((n) => `<p class="legende"><b>Prix estimé</b> · ${f.esc(n)}</p>`).join("")}
    <p class="legende merci">${icone("coeur")} Merci au <a href="https://comparateur-abonnements-electricite.fr" target="_blank" rel="noopener">Comparateur d'abonnements d'électricité</a>, qui a inspiré cette application.</p>`;
}
