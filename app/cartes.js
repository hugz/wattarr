// Cartes en HTML : classement des offres, comparaison de deux offres (avec le mois par mois), consommation de la
// période, carte du jour, frises des heures de chaque offre.
//
// Convention d'affichage : un montant est un **écart de facture**. Négatif = la facture
// baisse (vert), positif = elle augmente (rouge).

import { heureCourte } from "../moteur/offres.js";
import * as f from "./format.js";

const esc = f.esc;

export const RESEAU = "#8c8c8c";
export const ABONNEMENT = "#7cb342"; // vert feuille : coût fixe, distinct des couleurs des offres et de Tempo
export const GAIN = "#2fb760";
export const PERTE = "#f0565c";

const sens = (e) => (e <= -0.005 ? "baisse" : e >= 0.005 ? "hausse" : "");

function montant(e, pct) {
  const p = pct !== null ? `<small>${f.ecartPct(pct)}</small>` : "";
  return `<div class="en-montant en-${sens(e)}">${f.ecart(e)}${p}</div>`;
}

/** « #ec4647 » → la même couleur, plus sombre (pour les hachures). */
export function assombrir(couleur, facteur = 0.5) {
  return "#" + [1, 3, 5].map((i) => Math.round(parseInt(couleur.slice(i, i + 2), 16) * facteur).toString(16).padStart(2, "0")).join("");
}

/** Heures creuses : la même couleur, plus claire (mêlée de blanc), quel que soit le thème. */
export function eclaircir(couleur, part = 0.55) {
  return "#" + [1, 3, 5].map((i) => Math.round(parseInt(couleur.slice(i, i + 2), 16) * part + 255 * (1 - part)).toString(16).padStart(2, "0")).join("");
}

/** Fond d'un moment : hachuré s'il est « creux » (le moins cher), plein sinon. */
export function fond(couleur, creux) {
  return creux ? `background:repeating-linear-gradient(135deg,${couleur} 0 4px,${assombrir(couleur)} 4px 7px)` : `background:${couleur}`;
}

// --- Synthèse -----------------------------------------------------------------------------------------------

/** Écart d'un mois sous sa barre, en euros arrondis (« −12 », « +3 ») ; au dixième sous 1 €. */
function montantMois(x) {
  if (Math.abs(x) < 0.05) return "0";
  return (x < 0 ? "−" : "+") + f.nombre(Math.abs(x), Math.abs(x) < 0.95 ? 1 : 0);
}

/** Graphique mois par mois : sous chaque barre, l'écart en euros puis le mois. Quand la place manque (réglé par
 * ajusterMois après affichage), le mois passe à son initiale, puis les montants s'écrivent sur deux lignes en
 * alternance, sans « € ». */
export function barresMois(mois) {
  if (!mois.length) return "";
  const vmax = Math.max(0, ...mois.map((m) => m.ecart));
  const vmin = Math.min(0, ...mois.map((m) => m.ecart));
  const etendue = vmax - vmin || 1;
  const zero = (vmax / etendue) * 100;
  const plusieursAnnees = new Set(mois.map((m) => m.cle.slice(0, 4))).size > 1;
  const montants = mois.map((m) => montantMois(m.ecart));
  const colonnes = mois.map((m, i) => {
    const haut = ((vmax - Math.max(m.ecart, 0)) / etendue) * 100;
    const taille = (Math.abs(m.ecart) / etendue) * 100;
    const numero = Number(m.cle.slice(5, 7));
    const nom = f.MOIS[numero - 1];
    const barre = Math.abs(m.ecart) < 0.005 ? "" : `<div class="en-barre" style="top:${haut.toFixed(2)}%;height:${taille.toFixed(2)}%;background:var(--${m.ecart < 0 ? "baisse" : "hausse"})"></div>`;
    const annee = plusieursAnnees && (i === 0 || numero === 1) ? `<span class="en-an">${m.cle.slice(0, 4)}</span>` : "";
    return `<div class="en-col" data-info="${esc(m.libelle)} : ${esc(f.ecart(m.ecart, 2))}"><div class="en-zone">${barre}`
      + `<div class="en-zero" style="top:${zero.toFixed(2)}%"></div></div>`
      + `<span class="en-val">${montants[i]}<span class="eur"> €</span></span>`
      + `<span class="en-nom"><span class="long">${nom}</span><span class="court">${nom[0].toUpperCase()}</span></span>${annee}</div>`;
  }).join("");
  const plusLong = Math.max(...montants.map((t) => t.length));
  return `<div class="en-mois" data-mois="${mois.length}" data-long="${plusLong}">${colonnes}</div>`;
}

/** Après affichage : initiales des mois et montants alternés quand la carte est trop étroite. */
export function ajusterMois(racine) {
  for (const el of racine.querySelectorAll(".en-mois")) {
    const n = Number(el.dataset.mois);
    const largeur = el.clientWidth;
    el.classList.toggle("serre", largeur < n * 40 + (n - 1) * 3);
    el.classList.toggle("tres-serre", largeur < n * (6 * (Number(el.dataset.long) + 2) + 3) + (n - 1) * 3);
  }
}

function duel(lignes) {
  const plusGrand = Math.max(...lignes.map(([, v]) => v)) || 1;
  return `<div class="en-duel">${lignes.map(([nom, v, c]) => `<div class="en-ligne"><span>${esc(nom)}</span>`
    + `<div class="b" style="width:${((v / plusGrand) * 100).toFixed(1)}%;background:${c}"></div><span class="v">${f.euros(v)}</span></div>`).join("")}</div>`;
}

/** Quelle offre aurait coûté le moins ? La moins chère en grand, puis toutes les offres de la moins chère à la plus
 * chère. Les barres montrent le surcoût par rapport à la moins chère (pas le coût total, partout proche). */
export function carteClassement(offres) {
  const tri = [...offres].sort((a, b) => a.cout - b.cout);
  const premiere = tri[0];
  const plusGrand = tri.at(-1).cout - premiere.cout || 1;
  const badges = (o) => o.badges.map(([texte, info]) => `<span class="en-badge" data-info="${esc(info)}" tabindex="0">${esc(texte)}</span>`).join("");
  const suivante = tri.length > 1
    ? ` soit <b>${f.euros(tri[1].cout - premiere.cout, 0)} de moins</b> que ${esc(tri[1].nom)}, la suivante` : "";
  const rangs = tri.map((o, i) => `<div class="en-rang${i === 0 ? " premier" : ""}"><span class="n">${esc(o.nom)}${badges(o)}</span>`
    + `<div class="r"><div class="b" style="width:${(((o.cout - premiere.cout) / plusGrand) * 100).toFixed(1)}%;background:${o.couleur}"></div></div>`
    + `<span class="v">${f.euros(o.cout, 0)}</span><span class="e">${i === 0 ? "" : "+" + f.euros(o.cout - premiere.cout, 0)}</span></div>`).join("");
  return `<div class="en-carte" style="border-top:4px solid ${premiere.couleur}">
  <div class="en-question">Quelle offre aurait coûté le moins ?</div>
  <div class="en-montant" style="color:${premiere.couleur}">${esc(premiere.nom)}<small>${f.euros(premiere.cout, 0)}</small></div>
  <p class="en-phrase">Sur la période, TTC et abonnement compris,${suivante}.</p>
  <div class="en-classement">${rangs}</div>
  <div class="en-etiquette">Barres : surcoût par rapport à ${esc(premiere.nom)}, la moins chère.</div>
</div>`;
}

export function carteComparaison(c) {
  const e = c.coutA - c.coutB;
  return `<div class="en-carte ${sens(e)}">
  <div class="en-question">${esc(c.nomA)} face à ${esc(c.nomB)}</div>
  ${montant(e, c.coutB ? e / c.coutB : null)}
  <p class="en-phrase">${esc(c.nomA)} a coûté <b>${f.euros(Math.abs(e), 0)} ${e < 0 ? "de moins" : "de plus"}</b> que ${esc(c.nomB)} sur
    la période (TTC, abonnement compris).</p>
  ${duel([[c.nomB, c.coutB, c.couleurB], [c.nomA, c.coutA, c.couleurA]])}
  <div class="en-etiquette">Écart mois par mois (vert : ${esc(c.nomA)} moins cher ; rouge : plus cher)</div>
  ${barresMois(c.mois)}
  ${c.note ? `<p class="en-note">${esc(c.note)}</p>` : ""}
</div>`;
}

export function carteConsommation(c) {
  const indicateurs = c.indicateurs.map(([l, v]) => `<div><span class="l">${esc(l)}</span><span class="v">${esc(v)}</span></div>`).join("");
  return `<div class="en-carte en-large en-conso">
  <div class="en-question">Votre consommation sur la période</div>
  <div class="en-montant">${esc(c.kwh)}</div>
  <p class="en-phrase">${c.phrase}</p>
  ${indicateurs ? `<div class="en-secondaires">${indicateurs}</div>` : ""}
</div>`;
}

/** Synthèse : le classement et la comparaison côte à côte ; en dessous, sur toute la largeur, la consommation. */
export function comparateur(offres, comparaison, conso) {
  return `<div class="en"><div class="en-cartes">${carteClassement(offres)}${carteComparaison(comparaison)}${conso ? carteConsommation(conso) : ""}</div></div>`;
}

// --- Jour par jour ------------------------------------------------------------------------------------------

const REPERES = [0, 6, 12, 18, 24].map((h) => `<span style="left:${Math.round((h / 24) * 100)}%">${h}h</span>`).join("");

/** Détail du jour cliqué : le total en grand, la frise de la journée, puis une ligne par moment dans l'ordre des
 * heures (kWh, prix au kWh, coût) et l'abonnement. Elle réapparaît en fondu à chaque changement de jour.
 * `postes` : [{titre, sous_titre, kwh (null : abonnement), euros, couleur, clair, debut, fin}]. */
export function carteJour(titre, couleur, postes, kwhTotal, total, incomplet, note) {
  const etoile = incomplet ? "*" : "";
  const moments = postes.filter((p) => p.debut !== null && p.fin > p.debut);
  const frise = moments.map((p) => `<div style="width:${((p.fin - p.debut) / 14.4).toFixed(2)}%;${fond(p.couleur, p.clair)}"`
    + ` data-info="${heureCourte(p.debut)} – ${heureCourte(p.fin)} : ${esc(p.titre)}, ${esc(p.sous_titre)}"></div>`).join("");
  const lignes = postes.map((p) => {
    let nom, detail;
    if (p.kwh === null) {
      nom = esc(p.titre);
      detail = "part du jour";
    } else {
      nom = (p.debut !== null ? `${heureCourte(p.debut)} – ${heureCourte(p.fin)} · ` : "") + esc(p.titre);
      detail = `${f.nombre(p.kwh, 2)} kWh${p.kwh ? ` · ${f.euros(p.euros / p.kwh, 4)}/kWh` : ""}`;
    }
    return `<div class="en-jour-ligne"><i style="${fond(p.couleur, p.clair)}"></i><div><b>${nom}</b><span>${esc(p.sous_titre)}</span></div>`
      + `<div class="v"><b>${f.euros(p.euros)}${p.kwh !== null ? etoile : ""}</b><span>${detail}</span></div></div>`;
  }).join("");
  return `<div class="en"><div class="en-carte en-jour" style="border-top:4px solid ${couleur}">
  <div class="en-question">${esc(titre)}</div>
  <div class="en-montant">${f.euros(total)}${etoile}<small>soit ${f.nombre(kwhTotal, 2)} kWh</small></div>
  <div class="en-jour-barre">${frise}</div>
  <div class="en-jour-heures">${REPERES}</div>
  <div class="en-jour-lignes">${lignes}</div>
  ${note ? `<p class="en-note">${esc(note)}</p>` : ""}
</div></div>`;
}

/** Une frise de 0h à 24h par ligne : [titre, précision à droite, moments ({debut, fin, libelle, couleur, clair})]. */
export function frises(lignes) {
  const blocs = lignes.map(([titre, precision, moments]) => {
    const frise = moments.filter((m) => m.fin > m.debut).map((m) => `<div style="width:${((m.fin - m.debut) / 14.4).toFixed(2)}%;${fond(m.couleur, m.clair)}"`
      + ` data-info="${heureCourte(m.debut)} – ${heureCourte(m.fin)} : ${esc(m.libelle)}"></div>`).join("");
    return `<div class="en-frise"><div class="en-frise-titre"><b>${esc(titre)}</b><span>${esc(precision)}</span></div>`
      + `<div class="en-jour-barre">${frise}</div><div class="en-jour-heures">${REPERES}</div></div>`;
  }).join("");
  return `<div class="en"><div class="en-carte"><div class="en-frises">${blocs}</div></div></div>`;
}
