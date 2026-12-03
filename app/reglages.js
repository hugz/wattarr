// Onglet « Réglages » : les réglages du visiteur, ses boutons (modifier, effacer), la puissance, les heures de chaque
// offre, la date des données publiques, le thème.

import { CATALOGUE, nom } from "../moteur/catalogue.js";
import { textePlage } from "../moteur/offres.js";
import { JOURS_CHOISIS } from "../moteur/reglages.js";
import { lignesFrises } from "./assistant.js";
import { frises } from "./cartes.js";
import { alerte, bouton, depliant, legende, radios } from "./composants.js";
import * as f from "./format.js";
import { afficherConseilPuissance } from "./tableau.js";

export const THEMES = [["appareil", "Comme l'appareil"], ["clair", "Clair"], ["sombre", "Sombre"]];

export function ongletReglages(etat, d, a, oa, communes, theme) {
  const r = d.reglages;
  const hc = r.heures_creuses;
  let texteHc;
  if (hc === null) texteHc = "inconnues (22h – 6h supposé)";
  else if (hc.plages_ete === null) texteHc = `${hc.plages.map(textePlage).join(" + ")}, toute l'année`;
  else texteHc = `hiver ${hc.plages.map(textePlage).join(" + ")}, été ${hc.plages_ete.map(textePlage).join(" + ")}`;
  const maj = communes.maj;
  let donnees = "";
  if (maj?.date) {
    const quand = new Date(maj.date);
    const texte = `${quand.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} à ${quand.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" })}`;
    donnees = legende(`Tarifs et calendriers mis à jour le ${texte} (avec le site, plusieurs fois par jour).`)
      + (maj.messages?.length ? depliant("Détail de la dernière mise à jour", `<pre style="white-space:pre-wrap;margin:0;font-size:.85rem">${maj.messages.map(f.esc).join("\n")}</pre>`, { id: "maj" }) : "");
  } else {
    donnees = alerte("attention", "Date de mise à jour des tarifs inconnue : les données publiques n'ont pas pu être lues.");
  }
  const fermees = [...CATALOGUE.values()].filter((o) => o.fermee && d.grilles.has(o.code)).map((o) => legende(
    `${f.esc(o.nom)} : offre <b>fermée à la souscription ${f.esc(o.fermee)}</b> (plus proposée aux nouveaux clients). Elle reste dans la comparaison comme référence, signalée « fermée » dans le classement.`)).join("");
  return `<h2>Vos réglages</h2>
    <ul><li>Puissance souscrite : <b>${r.puissance_kva} kVA</b></li><li>Heures creuses du compteur : <b>${f.esc(texteHc)}</b></li>
      <li>Jour choisi pour Zen Week-End Plus : <b>${JOURS_CHOISIS[r.jour_choisi]}</b></li>
      <li>Consommation : ${etat.exemple ? "fichier d'exemple" : "fichier déposé"}, du <b>${f.date(d.premier_jour)}</b> au <b>${f.date(d.dernier_jour)}</b></li></ul>
    ${etat.exemple
      ? `<div class="navigation" style="justify-content:flex-start">${bouton("Comparer avec mon fichier", "quitter-exemple", { type: "primaire", ico: "fichier" })}</div>`
        + legende("Ce sont les réglages du foyer de l'exemple ; rien n'est gardé dans votre navigateur.")
      : `<div class="navigation" style="justify-content:flex-start;flex-wrap:wrap">
      ${bouton("Modifier les réglages ou le fichier", "modifier", { type: "primaire", ico: "modifier" })}
      ${bouton("Effacer mes données de ce navigateur", "effacer", { ico: "effacer", titre: null })}</div>`
        + legende("Réglages et mesures sont gardés seulement dans ce navigateur. Les effacer ramène à l'assistant.")}
    ${etat.refus ? alerte("attention", "Ce navigateur refuse de garder les données (navigation privée, stockage plein ou bloqué) : il faudra redéposer le fichier à la prochaine visite.") : ""}
    ${afficherConseilPuissance(a, d, oa)}
    ${frises(lignesFrises(hc))}
    <h3>Tarifs, couleurs Tempo et jours EJP</h3>
    ${donnees}
    ${legende(`Grilles utilisées : ${[...CATALOGUE.keys()].filter((o) => d.grilles.has(o)).map(nom).join(", ")}.`)}
    ${fermees}
    <h3>Affichage</h3>
    ${radios("theme", "Thème", THEMES, theme, { horizontal: true, aide: "Propre à ce navigateur. S'applique tout de suite." })}`;
}
