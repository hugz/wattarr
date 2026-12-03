// Petits morceaux d'interface en HTML, au style de Wattarr (css/wattarr.css). Chaque fonction rend du texte HTML ;
// les actions passent par des attributs `data-action` (et `data-valeur`), traités par app/main.js.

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

/** Champ de date affiché JJ/MM/AAAA quelle que soit la langue du navigateur ; un clic ouvre son calendrier.
 * `valeur`, `min`, `max` : « AAAA-MM-JJ ». */
export function champDate(id, libelle, valeur, min, max, { aide = null } = {}) {
  const texte = valeur.split("-").reverse().join("/");
  return `<div class="champ">${libelleChamp(libelle, aide)}<span class="date" data-action="date" role="button" tabindex="0" aria-label="${esc(libelle)} : ${texte}">`
    + `<span>${texte}</span>${icone("calendrier")}<input type="date" tabindex="-1" aria-hidden="true" value="${valeur}" min="${min}" max="${max}" data-champ="${id}"></span></div>`;
}

export function legende(html) {
  return `<p class="legende">${html}</p>`;
}
