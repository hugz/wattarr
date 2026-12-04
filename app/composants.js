// Petits morceaux d'interface en HTML, au style de Wattarr (css/wattarr.css). Chaque fonction rend du texte HTML ;
// les actions passent par des attributs `data-action` (et `data-valeur`), traités par app/main.js.

import { amj, annee, iso, jour, jourSemaine, joursDuMois, mois } from "../moteur/temps.js";
import { esc } from "./format.js";
import { icone } from "./icones.js";

/** Bouton. `type` : "primaire" | "secondaire" ; `icone` : nom d'icône (app/icones.js). */
export function bouton(texte, action, { type = "secondaire", ico = null, valeur = null, inactif = false, titre = null, classe = "" } = {}) {
  return `<button type="button" class="bouton ${type} ${classe}" data-action="${action}"${valeur !== null ? ` data-valeur="${esc(valeur)}"` : ""}`
    + `${inactif ? " disabled" : ""}${titre ? ` title="${esc(titre)}" aria-label="${esc(titre)}"` : ""}>`
    + `${ico ? icone(ico) : ""}${texte ? `<span>${texte}</span>` : ""}</button>`;
}

/** Liste déroulante. `options` : [[valeur, libellé], …]. */
export function liste(id, libelle, options, valeur, { aide = null, cache = false, vide = null } = {}) {
  return `<label class="champ" for="${id}">${libelleChamp(libelle, aide, cache)}<span class="select">`
    + `<select id="${id}" data-champ="${id}">${vide !== null ? `<option value="" ${valeur === null ? "selected" : ""} disabled>${esc(vide)}</option>` : ""}`
    + options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(valeur) ? " selected" : ""}>${esc(l)}</option>`).join("")
    + `</select>${icone("bas", "chevron")}</span></label>`;
}

export function libelleChamp(texte, aide = null, cache = false) {
  if (cache) return `<span class="visuellement-cache">${esc(texte)}</span>`;
  return `<span class="libelle"><span>${esc(texte)}</span>${aide ? aideBulle(aide) : ""}</span>`;
}

/** Point d'interrogation qui montre une explication au survol ou au toucher. */
export function aideBulle(texte) {
  return `<span class="aide" tabindex="0" data-info="${esc(texte)}" aria-label="${esc(texte)}">${icone("aide")}</span>`;
}

/** Encadré coloré. `niveau` : info | succes | attention | erreur. `html` : contenu déjà en HTML. */
export function alerte(niveau, html, ico = null) {
  const defaut = { info: "info", succes: "succes", attention: "attention", erreur: "erreur" }[niveau];
  return `<div class="alerte ${niveau}" role="${niveau === "erreur" ? "alert" : "status"}">${icone(ico ?? defaut)}<div>${html}</div></div>`;
}

/** Bloc repliable. */
export function depliant(titre, html, { ouvert = false, ico = null, id = null } = {}) {
  return `<details class="depliant"${ouvert ? " open" : ""}${id ? ` data-depliant="${id}"` : ""}><summary>${icone("droite", "fleche")}`
    + `${ico ? icone(ico) : ""}<span>${esc(titre)}</span></summary><div class="contenu">${html}</div></details>`;
}

/** Case à cocher. */
export function caseACocher(id, texte, coche) {
  return `<label class="case"><input type="checkbox" data-champ="${id}"${coche ? " checked" : ""}><span>${esc(texte)}</span></label>`;
}

/** Interrupteur. */
export function interrupteur(id, texte, actif, aide = null) {
  return `<label class="interrupteur"><input type="checkbox" role="switch" data-champ="${id}"${actif ? " checked" : ""}>`
    + `<span class="glissiere"></span><span>${esc(texte)}</span>${aide ? aideBulle(aide) : ""}</label>`;
}

/** Boutons radio. `options` : [[valeur, libellé], …]. */
export function radios(id, libelle, options, valeur, { horizontal = false, aide = null } = {}) {
  return `<fieldset class="radios${horizontal ? " horizontal" : ""}"><legend>${libelleChamp(libelle, aide)}</legend>`
    + options.map(([v, l]) => `<label><input type="radio" name="${id}" data-champ="${id}" value="${esc(v)}"`
      + `${String(v) === String(valeur) ? " checked" : ""}><span>${esc(l)}</span></label>`).join("")
    + "</fieldset>";
}

/** Choix segmenté (€ / kWh). */
export function segments(id, options, valeur, libelle) {
  return `<div class="segments" role="radiogroup" aria-label="${esc(libelle)}">`
    + options.map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === valeur}" class="${v === valeur ? "choisi" : ""}"`
      + ` data-action="${id}" data-valeur="${esc(v)}">${esc(l)}</button>`).join("") + "</div>";
}

/** Chiffre clé (comme st.metric). */
export function chiffre(libelle, valeur) {
  return `<div class="chiffre"><span class="l">${esc(libelle)}</span><span class="v">${esc(valeur)}</span></div>`;
}

const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** Champ de date affiché JJ/MM/AAAA, avec son propre calendrier (le calendrier natif des navigateurs se comporte
 * différemment d'un navigateur à l'autre et n'est pas toujours en français). `valeur`, `min`, `max` : jours
 * (moteur/temps.js). `ouvert` : {id, a, m} si un calendrier est ouvert (mois affiché). `semaine` : la semaine
 * entière du jour choisi est mise en évidence. Le jour cliqué part en action « cal-jour » (id|AAAA-MM-JJ). */
export function champDate(id, libelle, valeur, min, max, { aide = null, ouvert = null, semaine = false } = {}) {
  const texte = iso(valeur).split("-").reverse().join("/");
  const estOuvert = ouvert?.id === id;
  return `<div class="champ champ-date">${libelleChamp(libelle, aide)}`
    + `<button type="button" class="date" data-action="cal-ouvrir" data-valeur="${id}|${iso(valeur)}" aria-haspopup="dialog" aria-expanded="${estOuvert}">`
    + `<span>${texte}</span>${icone("calendrier")}</button>`
    + (estOuvert ? calendrier(id, valeur, min, max, ouvert, semaine) : "") + "</div>";
}

function calendrier(id, valeur, min, max, { a, m }, semaine) {
  const premier = jour(a, m, 1);
  const debut = premier - jourSemaine(premier); // lundi de la première ligne
  const fin = jour(a, m, joursDuMois(a, m));
  const lignes = Math.ceil((fin - debut + 1) / 7);
  const lundiChoisi = valeur - jourSemaine(valeur);
  const cases = [];
  for (let n = debut; n < debut + lignes * 7; n++) {
    const classes = [mois(n) !== m ? "autre" : "", n === valeur ? "choisi" : "",
      semaine && n >= lundiChoisi && n < lundiChoisi + 7 ? "dans-semaine" : "", jourSemaine(n) >= 5 ? "we" : ""].filter(Boolean).join(" ");
    const hors = n < min || n > max;
    cases.push(`<button type="button" class="${classes}" data-action="cal-jour" data-valeur="${id}|${iso(n)}"${hors ? " disabled" : ""}`
      + ` aria-label="${amj(n).j} ${NOMS_MOIS[mois(n) - 1]} ${annee(n)}">${amj(n).j}</button>`);
  }
  const aMin = annee(min), aMax = annee(max);
  const annees = [];
  for (let x = aMin; x <= aMax; x++) annees.push(x);
  const precedent = jour(a, m, 1) - 1 >= min, suivant = fin + 1 <= max;
  return `<div class="calendrier" role="dialog" aria-label="Calendrier">`
    + `<div class="cal-tete">${bouton("", "cal-mois", { valeur: -1, ico: "gauche", titre: "Mois précédent", inactif: !precedent, classe: "cal-fleche" })}`
    + `<span class="select"><select data-champ="cal-mois" aria-label="Mois">${NOMS_MOIS.map((nm, k) => `<option value="${k + 1}"${k + 1 === m ? " selected" : ""}>${nm}</option>`).join("")}</select>${icone("bas", "chevron")}</span>`
    + `<span class="select"><select data-champ="cal-annee" aria-label="Année">${annees.map((x) => `<option${x === a ? " selected" : ""}>${x}</option>`).join("")}</select>${icone("bas", "chevron")}</span>`
    + `${bouton("", "cal-mois", { valeur: 1, ico: "droite", titre: "Mois suivant", inactif: !suivant, classe: "cal-fleche" })}</div>`
    + `<div class="cal-grille">${["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."].map((j) => `<span>${j}</span>`).join("")}${cases.join("")}</div></div>`;
}

export function legende(html) {
  return `<p class="legende">${html}</p>`;
}
