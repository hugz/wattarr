// Le tableau de bord : en-tête (titre, période, offres comparées), avertissements, onglets.

import { CATALOGUE, nom } from "../moteur/catalogue.js";
import { PUISSANCES, SEUIL_PUISSANCE, puissanceInferieure } from "../moteur/calcul.js";
import { anneeCivile, anneeEnCours, derniersMois, glissant365 } from "../moteur/periodes.js";
import { appliqueeAvant } from "../moteur/tarifs.js";
import { heureCourte } from "../moteur/offres.js";
import { amj, DEMI_HEURE, iso, local } from "../moteur/temps.js";
import { alerte, bouton, champDate, liste, radios } from "./composants.js";
import * as f from "./format.js";
import { icone } from "./icones.js";

export const SEUIL_COUVERTURE = 0.95;
export const ONGLETS = [
  ["synthese", "Synthèse", "synthese"], ["mensuel", "Évolution mensuelle", "mensuel"], ["jour", "Jour par jour", "jour"],
  ["tempo", "Tempo (simulation)", "calendrier"], ["annuel", "Comparaison N vs N-1", "annuel"], ["reglages", "Réglages", "reglages"],
];
export const PERIODES = [["365", "365 derniers jours"], ["mois", "Derniers mois"], ["annee-en-cours", "Année en cours"],
  ["annee", "Année civile"], ["libre", "Dates libres"]];

// --- Période ------------------------------------------------------------------------------------------------

export function annees(d) {
  const r = [];
  for (let a = amj(d.dernier_jour).a; a >= amj(d.premier_jour).a; a--) r.push(a);
  return r;
}

/** [début, fin] choisis, bornés aux données. */
export function bornes(p, d) {
  const dernier = d.dernier_jour, premier = d.premier_jour;
  let b;
  if (p.choix === "mois") b = derniersMois(p.nbMois, dernier);
  else if (p.choix === "annee-en-cours") b = anneeEnCours(dernier);
  else if (p.choix === "annee") b = anneeCivile(p.annee ?? annees(d)[Math.min(1, annees(d).length - 1)]);
  else if (p.choix === "libre") b = [p.du ?? Math.max(glissant365(dernier)[0], premier), p.au ?? dernier];
  else b = glissant365(dernier);
  return [Math.max(b[0], premier), Math.min(b[1], dernier)];
}

function libellePeriode(p, d) {
  if (p.choix === "mois") return p.nbMois === 1 ? "Dernier mois" : `${p.nbMois} derniers mois`;
  if (p.choix === "annee") return `Année ${p.annee ?? annees(d)[Math.min(1, annees(d).length - 1)]}`;
  return PERIODES.find(([k]) => k === p.choix)[1];
}

function fenetrePeriode(p, d) {
  let detail = "";
  if (p.choix === "mois") {
    detail = `<label class="champ"><span class="libelle">Nombre de mois</span><input type="number" min="1" max="60" value="${p.nbMois}" data-champ="p-mois"></label>`;
  } else if (p.choix === "annee") {
    const a = annees(d);
    detail = liste("p-annee", "Année", a.map((x) => [x, x]), p.annee ?? a[Math.min(1, a.length - 1)]);
  } else if (p.choix === "libre") {
    const [du, au] = bornes(p, d);
    detail = champDate("p-du", "Du", du, d.premier_jour, d.dernier_jour, { ouvert: p.calendrier })
      + champDate("p-au", "Au", au, d.premier_jour, d.dernier_jour, { ouvert: p.calendrier });
  }
  return `<div class="fenetre" data-fenetre="periode">${radios("p-choix", "Période", PERIODES, p.choix)}${detail}</div>`;
}

// --- En-tête ------------------------------------------------------------------------------------------------

/** Logo, titre et sous-titre. Le sous-titre est fait de `parties` (« **gras** » accepté) séparées par « · » ; sur
 * téléphone, seules les `essentielles` premières sont affichées. */
export function marque(parties, essentielles = 2) {
  const morceaux = parties.map((p, i) => {
    const t = (i ? " · " : "") + f.gras(p);
    return i >= essentielles ? `<span class="en-plus">${t}</span>` : t;
  }).join("");
  return `<div class="marque"><img class="logo" src="assets/wattarr.svg" alt=""><div><h1>Wattarr</h1><p>${morceaux}</p></div></div>`;
}

export function entete(etat, d, a) {
  const p = etat.periode;
  const autres = a.offres.filter((o) => o !== etat.offreA);
  const sousTitre = [`du **${f.date(a.debut)}** au **${f.date(a.fin)}**`, `${f.nombre(d.reglages.puissance_kva)} kVA`,
    a.energie.couverture !== null ? `${f.pct(a.energie.couverture)} des heures mesurées` : "", `données jusqu'au ${f.date(d.dernier_jour)}`];
  if (d.calendriers.tempo.size) sousTitre.push(`couleurs Tempo connues jusqu'au ${f.date(Math.max(...d.calendriers.tempo.keys()))}`);
  return `<header class="entete">${marque(sousTitre.filter(Boolean))}
    <div class="reglages-entete">
      <div class="periode">${bouton(`${f.esc(libellePeriode(p, d))} ${icone(p.ouverte ? "haut" : "bas")}`, "periode", { ico: "calendrier", titre: null })}
        ${p.ouverte ? fenetrePeriode({ ...p, calendrier: etat.calendrier }, d) : ""}</div>
      ${liste("offre-a", "Comparer", a.offres.map((o) => [o, nom(o)]), etat.offreA)}
      ${bouton("", "inverser", { ico: "inverser", titre: "Inverser les deux offres", classe: "carre" })}
      ${liste("offre-b", "face à", autres.map((o) => [o, nom(o)]), etat.offreB)}
    </div></header>`;
}

/** Par défaut : la moins chère de la période face à Base (ou face à la suivante, si Base est la moins chère). */
export function choisirOffres(etat, a) {
  const tri = [...a.offres].sort((x, y) => a.cout(x) - a.cout(y));
  if (!a.offres.includes(etat.offreA)) etat.offreA = tri[0];
  const autres = a.offres.filter((o) => o !== etat.offreA);
  if (!autres.includes(etat.offreB)) etat.offreB = autres.includes("base") ? "base" : autres[0];
}

// --- Puissance ----------------------------------------------------------------------------------------------

export function textePointe(a) {
  const fin = local(a.pointe[0]);
  const debut = local(a.pointe[0] - DEMI_HEURE);
  return `**${f.nombre(a.pointe[1] / 1000, 1)} kW** en moyenne sur 30 minutes (le ${f.date(debut.jour)}, `
    + `${heureCourte(debut.minute)} – ${heureCourte(fin.minute)})`;
}

/** Ce que la courbe dit de la puissance souscrite : [« baisse » | « adaptee » | « limite », texte (« **gras** »)]. La
 * courbe donne des moyennes sur 30 minutes : les pointes de quelques minutes, plus hautes, n'y sont pas ; d'où une
 * marge (SEUIL_PUISSANCE) et un renvoi vers la vraie pointe (afficheur du Linky, espace Enedis). */
export function conseilPuissance(a, d, oa) {
  if (a.pointe === null) return null;
  const kva = d.reglages.puissance_kva, kw = a.pointe[1] / 1000;
  const bas = puissanceInferieure(kva);
  const prudence = "Une moyenne sur 30 minutes lisse les pointes de quelques minutes (four, plaques, bouilloire, "
    + "chauffe-eau qui démarrent ensemble), qui montent plus haut ; le Linky, lui, réagit à la puissance "
    + "réelle. Avant de changer, le plus sûr est de lire la vraie pointe : « PUISSANCE APP. MAX » sur "
    + "l'afficheur du Linky, ou la puissance maximale quotidienne dans l'espace client Enedis. "
    + `Repère utilisé ici : une moyenne sur 30 minutes sous ${f.pct(SEUIL_PUISSANCE, 0)} de la puissance.`;
  if (kw > 0.9 * kva) {
    const haut = PUISSANCES.find((p) => p > kva);
    return ["limite", `**Pointe proche de vos ${kva} kVA** : ${textePointe(a)}. Si le compteur coupe parfois, `
      + (haut ? `${haut} kVA serait à envisager. ` : "") + prudence];
  }
  if (bas && kw <= SEUIL_PUISSANCE * bas && a.economies_bas.size) {
    const offre = a.economies_bas.has(oa) ? oa : a.economies_bas.has("base") ? "base" : [...a.economies_bas.keys()][0];
    return ["baisse", `**${bas} kVA suffirait probablement.** Sur la période, la consommation n'a jamais dépassé `
      + `${textePointe(a)}, soit ${f.pct(kw / bas, 0)} de ${bas} kVA. En ${nom(offre)}, passer de `
      + `${kva} à ${bas} kVA aurait coûté **${f.euros(a.economies_bas.get(offre))} de moins** sur la période.\n\n${prudence}`];
  }
  const raison = bas ? `à ${bas} kVA, la marge serait trop faible (${f.pct(kw / bas, 0)} de ${bas} kVA)` : "c'est la plus petite puissance";
  return ["adaptee", `**${kva} kVA semble adapté** : pointe de ${textePointe(a)} ; ${raison}.`];
}

export function afficherConseilPuissance(a, d, oa) {
  const c = conseilPuissance(a, d, oa);
  if (!c) return "";
  const [niveau, texte] = c;
  const html = texte.split("\n\n").map((t) => `<p>${f.gras(t)}</p>`).join("");
  return alerte({ baisse: "succes", limite: "attention", adaptee: "info" }[niveau], html, "compteur");
}

// --- Offres de marché ---------------------------------------------------------------------------------------

/** Petites étiquettes à côté d'une offre : prix estimés (grille appliquée avant sa première date), offre fermée. */
export function badges(a, d, o) {
  const r = [];
  const g = d.grilles.get(o);
  const debut = g ? appliqueeAvant(g, a.debut) : null;
  if (debut !== null) r.push(["prix estimé", `Prix du ${f.date(debut)} appliqués aussi avant cette date (prix antérieurs non disponibles).`]);
  if (CATALOGUE.get(o).fermee) r.push(["fermée", `Offre fermée à la souscription ${CATALOGUE.get(o).fermee} : gardée comme référence.`]);
  return r;
}

/** Ce qu'il faut savoir sur une grille saisie à la main : prix appliqués avant sa première période. Une phrase par
 * date, qui regroupe les offres concernées. */
export function notesOffresDeMarche(a, d, offres) {
  const parDate = new Map();
  for (const o of new Set(offres)) {
    const g = d.grilles.get(o);
    const debut = g ? appliqueeAvant(g, a.debut) : null;
    if (debut !== null) {
      if (!parDate.has(debut)) parDate.set(debut, []);
      parDate.get(debut).push(nom(o));
    }
  }
  return [...parDate.entries()].sort(([x], [y]) => x - y).map(([debut, noms]) => {
    const fin = noms.length === 1 ? "comme si l'offre avait été souscrite à ce prix." : "comme si ces offres avaient été souscrites à ce prix.";
    return `${f.liste(noms)} : prix du ${f.date(debut)} appliqués aussi avant cette date (prix antérieurs non disponibles), ${fin}`;
  });
}

export function texteSansTarif(jours, debut) {
  if (jours[0] === debut && jours.at(-1) - jours[0] + 1 === jours.length) return `pas de tarif avant le ${f.date(jours.at(-1) + 1)}`;
  return `${jours.length} jour(s) sans tarif, du ${f.date(jours[0])} au ${f.date(jours.at(-1))}`;
}

/** Avertissements sous l'en-tête. */
export function avertissements(d, a) {
  const r = [];
  const c = a.energie.couverture;
  if (c !== null && c < SEUIL_COUVERTURE) {
    r.push(alerte("attention", `Seulement ${f.pct(c)} des heures de la période ont une mesure : les montants sont sous-estimés, pour toutes les offres.`));
  }
  if (d.reglages.heures_creuses === null) {
    r.push(alerte("info", "Heures creuses de votre compteur inconnues : 22h – 6h supposé pour l'offre HP/HC (onglet <i>Réglages</i> pour les corriger).", "horloge"));
  }
  for (const m of [...d.avertissements, ...a.sim.problemes]) r.push(alerte("attention", f.esc(m)));
  if (a.retirees.size) {
    r.push(alerte("info", `Hors comparaison sur cette période, faute de prix à ${d.reglages.puissance_kva} kVA : `
      + [...a.retirees].map(([o, j]) => `<b>${f.esc(nom(o))}</b> (${texteSansTarif(j, a.debut)})`).join(" ; ")
      + ". Une période plus courte permet de l'inclure."));
  }
  return r.join("");
}

export function barreOnglets(choisi, avecTempo) {
  return `<nav class="onglets" role="tablist">${ONGLETS.filter(([k]) => avecTempo || k !== "tempo").map(([k, titre, ico]) =>
    `<button type="button" role="tab" aria-selected="${k === choisi}" class="${k === choisi ? "choisi" : ""}" data-action="onglet" data-valeur="${k}">`
    + `${icone(ico)}<span>${titre}</span></button>`).join("")}</nav>`;
}

