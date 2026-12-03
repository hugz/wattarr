// Onglet « Tempo (simulation) » : ce qu'aurait donné Tempo, avec les vraies couleurs des jours publiées par RTE.

import { CATALOGUE, libelle } from "../moteur/catalogue.js";
import { alerte, chiffre } from "./composants.js";
import { eclaircir } from "./cartes.js";
import * as f from "./format.js";
import { barresSimples } from "./graphiques.js";
import { tableau } from "./mensuel.js";

export function ongletTempo(etat, a, graphique) {
  const t = a.tempo;
  const tempo = CATALOGUE.get("tempo");
  const cadrans = tempo.cadrans;
  const kwh = cadrans.map((c) => t.postes.get(c)?.[0] ?? 0);
  const euros = cadrans.map((c) => t.postes.get(c)?.[1] ?? 0);
  const totalKwh = kwh.reduce((s, x) => s + x, 0) || null;
  const totalEur = euros.reduce((s, x) => s + x, 0) || null;
  const couleurs = cadrans.map((c) => {
    const [couleur, plage] = c.split("_");
    const base = tempo.calendrier.couleurs[couleur];
    return plage === "hc" ? eclaircir(base) : base;
  });
  const categories = cadrans.map((c) => ({ lignes: [libelle("tempo", c)] }));
  graphique("tempo-kwh", (l) => barresSimples(l, { categories, valeurs: kwh, couleurs, titreY: "kWh",
    infos: cadrans.map((c, i) => `${libelle("tempo", c)} : ${f.kwh(kwh[i], 2)}`) }));
  graphique("tempo-euros", (l) => barresSimples(l, { categories, valeurs: euros, couleurs, titreY: "€ TTC",
    infos: cadrans.map((c, i) => `${libelle("tempo", c)} : ${f.euros(euros[i])}`) }));
  const colonnes = [
    { titre: "Cadran", valeurs: cadrans.map((c) => libelle("tempo", c)), cle: cadrans.map((_, i) => i) },
    { titre: "kWh", valeurs: kwh, format: (x) => f.nombre(x) },
    { titre: "Coût", valeurs: euros, format: (x) => f.euros(x) },
    { titre: "Prix moyen (€/kWh)", valeurs: kwh.map((k, i) => (k > 0 ? euros[i] / k : null)), format: (x) => f.euros(x, 4) },
    { titre: "Part des kWh", valeurs: kwh.map((k) => (totalKwh ? k / totalKwh : null)), format: (x) => f.pct(x) },
    { titre: "Part du coût", valeurs: euros.map((e) => (totalEur ? e / totalEur : null)), format: (x) => f.pct(x) },
  ];
  return `${alerte("info", "<b>Simulation</b> : ce qu'aurait donné Tempo sur votre consommation, avec les vraies couleurs des jours publiées par RTE.", "science")}
    <div class="cinq">${chiffre("Jours bleus", t.jours.bleu)}${chiffre("Jours blancs", t.jours.blanc)}${chiffre("Jours rouges", t.jours.rouge)}
      ${chiffre("Consommation des jours rouges", f.kwh(t.rouge_kwh))}${chiffre("Coût des jours rouges", f.euros(t.rouge_euros))}</div>
    <div class="rangee deux"><div><h4>Consommation par cadran</h4><div data-graphique="tempo-kwh"></div></div>
      <div><h4>Coût de l'énergie par cadran</h4><div data-graphique="tempo-euros"></div></div></div>
    ${tableau("tempo", colonnes, cadrans.length, etat.tri.tempo)}
    <p class="legende">Heures creuses (HC) en couleur plus claire, heures pleines (HP) en couleur franche.</p>
    <p class="legende">Un jour rouge comprend sa nuit suivante (22h-6h). Hors abonnement.</p>`;
}
