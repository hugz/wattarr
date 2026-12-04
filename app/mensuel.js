// Onglet « Évolution mensuelle » : coût de chaque offre mois par mois, écart entre les deux offres comparées,
// tableau détaillé.

import { CATALOGUE, nom } from "../moteur/catalogue.js";
import { cout, totalDe } from "../moteur/couts.js";
import { libelleChamp } from "./composants.js";
import * as f from "./format.js";
import { icone } from "./icones.js";
import { barresGroupees, ecarts } from "./graphiques.js";
import { moisLibelles } from "./synthese.js";

/** Libellé de mois sur plusieurs lignes : « août », « 2026 », « (partiel) ». */
const lignesMois = (libelle) => libelle.split(" ");

/** Tableau triable : colonnes [{titre, valeurs, format, classe(v, ligne)}] ; tri = {colonne, sens} ; groupes
 * (facultatif) : [[titre, nombre de colonnes], …], une ligne de titres regroupés au-dessus. */
export function tableau(id, colonnes, nbLignes, tri, groupes = null) {
  const ordre = [...Array(nbLignes).keys()];
  if (tri && tri.colonne !== undefined && colonnes[tri.colonne]) {
    const v = colonnes[tri.colonne].cle ?? colonnes[tri.colonne].valeurs;
    ordre.sort((i, j) => (v[i] < v[j] ? -1 : v[i] > v[j] ? 1 : i - j) * tri.sens);
  }
  const tetes = colonnes.map((c, k) => `<th data-action="trier" data-valeur="${id}:${k}" scope="col">${f.esc(c.titre)}`
    + `${tri?.colonne === k ? (tri.sens > 0 ? " ↑" : " ↓") : ""}</th>`).join("");
  const lignes = ordre.map((i) => `<tr>${colonnes.map((c) => {
    const v = c.valeurs[i];
    const classe = c.classe ? c.classe(v, i) : "";
    return `<td${classe ? ` class="${classe}"` : ""}>${c.format ? c.format(v) : f.esc(v)}</td>`;
  }).join("")}</tr>`).join("");
  const ligneGroupes = groupes ? `<tr class="groupes">${groupes.map(([t, n]) => `<th colspan="${n}" scope="colgroup">${f.esc(t)}</th>`).join("")}</tr>` : "";
  return `<div class="tableau-defile"><table class="tableau"><thead>${ligneGroupes}<tr>${tetes}</tr></thead><tbody>${lignes}</tbody></table></div>`;
}

function multi(etat, autres) {
  const choisies = etat.mensuelAutres.filter((o) => autres.includes(o));
  const puces = choisies.map((o) => `<span class="puce">${f.esc(nom(o))}<button type="button" data-action="m-retirer" data-valeur="${o}" aria-label="Retirer ${f.esc(nom(o))}">${icone("fermer")}</button></span>`).join("");
  const fenetre = etat.multiOuvert ? `<div class="fenetre" data-fenetre="multi">${autres.map((o) => `<label class="case"><input type="checkbox" data-champ="m-offre" value="${o}"${choisies.includes(o) ? " checked" : ""}><span>${f.esc(nom(o))}</span></label>`).join("")}</div>` : "";
  return `<div class="multi champ">${libelleChamp("Ajouter d'autres offres au graphique")}`
    + `<div class="boite" data-action="multi" role="button" tabindex="0">${puces || '<span class="vide">Choisir une ou plusieurs offres</span>'}${icone("bas")}</div>${fenetre}</div>`;
}

export function ongletMensuel(etat, a, oa, ob, graphique) {
  const mois = moisLibelles(a);
  const total = (o, cle) => totalDe(cout(a.sim, o, cle));
  // par défaut, seulement les deux offres comparées : neuf barres par mois ne se lisent pas
  const autres = a.offres.filter((o) => o !== oa && o !== ob).sort((x, y) => a.cout(x) - a.cout(y));
  etat.mensuelAutres = etat.mensuelAutres.filter((o) => autres.includes(o)); // une offre devenue « comparée » en sort
  const montrees = a.offres.filter((o) => o === oa || o === ob || etat.mensuelAutres.includes(o));
  const categories = mois.map(([, l]) => ({ lignes: lignesMois(l) }));
  graphique("mensuel-couts", (largeur) => barresGroupees(largeur, {
    categories, titreY: "€ TTC", hauteur: 320,
    series: montrees.map((o) => ({ nom: nom(o), couleur: CATALOGUE.get(o).couleur, valeurs: mois.map(([c]) => total(o, c)),
      infos: mois.map(([c, l]) => `${l}\n${nom(o)} : ${f.euros(total(o, c))}`) })),
  }));
  const valeursEcart = mois.map(([c]) => total(oa, c) - total(ob, c));
  const somme = valeursEcart.reduce((s, x) => s + x, 0);
  const couleur = somme < -0.005 ? "var(--baisse)" : somme > 0.005 ? "var(--hausse)" : "var(--doux)";
  graphique("mensuel-ecarts", (largeur) => ecarts(largeur, {
    categories, valeurs: valeursEcart, titreY: "€", hauteur: 280,
    textes: valeursEcart.map((x) => `${x < 0 ? "−" : x > 0 ? "+" : ""}${f.nombre(Math.abs(x), 0)} €`),
    infos: mois.map(([, l], i) => `${l}\n${nom(oa)} − ${nom(ob)} : ${f.ecart(valeursEcart[i], 2)}`),
  }));
  const ecartTitre = `${nom(oa)} − ${nom(ob)}`;
  const offresTableau = [oa, ob, ...autres];
  const parOffre = Object.fromEntries(a.offres.map((o) => [o, mois.map(([c]) => total(o, c))]));
  const minDeLigne = mois.map((_, i) => Math.min(...a.offres.map((o) => parOffre[o][i])));
  const colonnes = [
    { titre: "Mois", valeurs: mois.map(([, l]) => l), cle: mois.map(([c]) => c) },
    ...[oa, ob].map((o) => colonneOffre(o, parOffre, minDeLigne)),
    { titre: ecartTitre, valeurs: valeursEcart, format: (x) => f.ecart(x, 2), classe: (x) => (x < -0.005 ? "vert" : x > 0.005 ? "rouge" : "") },
    ...offresTableau.slice(2).map((o) => colonneOffre(o, parOffre, minDeLigne)),
  ];
  return `<div class="titre-et-choix"><h4>Coût mensuel : ${f.esc(nom(oa))} et ${f.esc(nom(ob))}</h4>${multi(etat, autres)}</div>
    <div class="legende-graphique">${montrees.map((o) => `<span><i style="background:${CATALOGUE.get(o).couleur}"></i>${f.esc(nom(o))}</span>`).join("")}</div>
    <div data-graphique="mensuel-couts"></div>
    <h3>${f.esc(nom(oa))} face à ${f.esc(nom(ob))} : <span style="color:${couleur}">${f.ecart(somme, 2)}</span></h3>
    <p class="legende">Somme des mois de la période. Sous zéro (vert) : ${f.esc(nom(oa))} moins cher ; au-dessus (rouge) : plus cher.</p>
    <div data-graphique="mensuel-ecarts"></div>
    <h4>Détail mensuel</h4>
    ${tableau("mensuel", colonnes, mois.length, etat.tri.mensuel)}
    <p class="legende">Montants TTC, abonnement compris. Sur fond vert : l'offre la moins chère du mois. Colonne « ${f.esc(ecartTitre)} » : négative (vert) quand ${f.esc(nom(oa))} est moins chère.</p>`;
}

function colonneOffre(o, parOffre, minDeLigne) {
  return { titre: nom(o), valeurs: parOffre[o], format: (x) => f.euros(x), classe: (x, i) => (Math.abs(x - minDeLigne[i]) < 1e-9 ? "min" : "") };
}
