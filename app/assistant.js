// L'assistant du début, en trois écrans : puissance souscrite, heures creuses du compteur (et jour choisi de Zen
// Week-End Plus), fichier de consommation. Une colonne centrée ; dans un cadre, ce qu'il y a à remplir ; dessous, les
// boutons ; plus bas encore, l'accessoire (exemples, frises), replié.

import { CATALOGUE } from "../moteur/catalogue.js";
import { PUISSANCES } from "../moteur/calcul.js";
import { decoupage } from "../moteur/journalier.js";
import { dureeMinutes, lirePlage, PLAGES_DEFAUT, segments, textePlage } from "../moteur/offres.js";
import { FORMATS, decoder, formatsAcceptes, lire } from "../moteur/formats/index.js";
import { JOURS_CHOISIS } from "../moteur/reglages.js";
import { jour, jourLocal } from "../moteur/temps.js";
import { frises as htmlFrises } from "./cartes.js";
import { alerte, bouton, caseACocher, depliant, interrupteur, legende, liste } from "./composants.js";
import * as f from "./format.js";
import { icone } from "./icones.js";

// Exemples de la page EDF « Comprendre les heures creuses » (et le 22h-6h le plus courant)
export const EXEMPLES = {
  "22h – 6h (le plus courant)": [["22:00-06:00"], null],
  "Exemple EDF 1 : 23h – 7h": [["23:00-07:00"], null],
  "Exemple EDF 2 : 23h – 6h et 12h – 13h": [["23:00-06:00", "12:00-13:00"], null],
  "Exemples EDF 3 et 4 : saisonnalisées": [["00:30-06:30", "13:00-15:00"], ["01:30-06:30", "11:30-14:30"]],
};

const enLignes = (plages) => plages.map((p) => p.split("-"));
const DEMI_HEURES = Array.from({ length: 48 }, (_, k) => `${String(Math.floor(k / 2)).padStart(2, "0")}:${k % 2 ? "30" : "00"}`);

/** État neuf de l'assistant, pré-rempli avec les réglages s'il y en a. */
export function nouvelAssistant(reglages = null) {
  const a = { etape: 1, puissance: 9, jour: "mer", inconnues: false, saison: false, hiver: [["22:00", "06:00"]],
    ete: [["22:00", "06:00"]], fichier: null, exemple: "" };
  if (!reglages) return a;
  a.puissance = reglages.puissance_kva;
  a.jour = reglages.jour_choisi;
  const hc = reglages.heures_creuses;
  if (hc === null) {
    a.inconnues = true;
    return a;
  }
  const texte = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  a.saison = hc.plages_ete !== null;
  a.hiver = hc.plages.map(([d, fn]) => [texte(d), texte(fn)]);
  a.ete = (hc.plages_ete ?? hc.plages).map(([d, fn]) => [texte(d), texte(fn)]);
  return a;
}

export function appliquerExemple(a, nom) {
  const choix = EXEMPLES[nom];
  if (!choix) return;
  const [hiver, ete] = choix;
  a.saison = ete !== null;
  a.hiver = enLignes(hiver);
  a.ete = enLignes(ete ?? hiver);
  a.exemple = nom;
}

/** Plages saisies → {plages, problemes}. Une plage peut passer minuit (23:00 → 07:00). */
export function lireTableau(lignes) {
  const plages = [];
  const problemes = [];
  for (const [d, fn] of lignes) {
    if (!d || !fn) continue;
    if (Number(d.slice(3, 5)) % 30 || Number(fn.slice(3, 5)) % 30) {
      problemes.push(`${d}-${fn} : les heures creuses commencent et finissent à l'heure ou à la demi-heure.`);
      continue;
    }
    if (d === fn) {
      problemes.push(`${d}-${fn} : plage vide.`);
      continue;
    }
    plages.push(lirePlage(`${d}-${fn}`));
  }
  const couvertes = plages.flatMap((p) => segments(p).flatMap(([x, y]) => Array.from({ length: (y - x) / 30 }, (_, k) => x + 30 * k)));
  if (couvertes.length !== new Set(couvertes).size) problemes.push("Deux plages se chevauchent.");
  return { plages: plages.sort((p, q) => p[0] - q[0] || p[1] - q[1]), problemes };
}

/** Heures creuses de l'assistant : {hc ({plages, plages_ete}) ou null, problemes}. */
export function heuresCreusesSaisies(a) {
  if (a.inconnues) return { hc: null, problemes: [] };
  const hiver = lireTableau(a.hiver);
  if (a.saison) {
    const ete = lireTableau(a.ete);
    return { hc: hiver.plages.length && ete.plages.length ? { plages: hiver.plages, plages_ete: ete.plages } : null,
      problemes: [...hiver.problemes, ...ete.problemes] };
  }
  return { hc: hiver.plages.length ? { plages: hiver.plages, plages_ete: null } : null, problemes: hiver.problemes };
}

// --- Frises -------------------------------------------------------------------------------------------------

/** Moments de la journée de l'offre (moments les moins chers hachurés). `calendrier` : valeurs de la veille et du
 * jour pour une offre à calendrier. */
function moments(offre, n, plages = [], calendrier = null) {
  const o = CATALOGUE.get(offre);
  const calendriers = {};
  if (o.calendrier && calendrier) {
    calendriers[o.calendrier.nom] = new Map([[n - 1, calendrier.veille], [n, calendrier.jour]].filter(([, v]) => v));
  }
  return decoupage(offre, n, calendriers, plages).map((ph) => {
    const c = o.cadrans_detail[ph.cadran ?? ""];
    return { debut: ph.debut, fin: ph.fin, libelle: c ? c.moment : "inconnu", couleur: o.couleur, clair: Boolean(c && c.creux) };
  });
}

/** Une frise par offre qui suit le compteur (avec ses plages), puis les frises d'exemple des définitions ; les
 * offres à prix unique à la fin. */
export function lignesFrises(hc) {
  const hiver = jour(2026, 1, 15), ete = jour(2026, 7, 15);
  hc = hc ?? { plages: PLAGES_DEFAUT, plages_ete: null };
  const lignes = [];
  for (const o of CATALOGUE.values()) {
    if (!o.suit_le_compteur || o.frises.length) continue; // une offre qui a ses propres frises les montre plus bas
    if (hc.plages_ete === null) lignes.push([`${o.nom} (votre compteur)`, "toute l'année", moments(o.code, hiver, hc.plages)]);
    else {
      lignes.push([`${o.nom} (votre compteur), hiver`, "1er novembre – 31 mars", moments(o.code, hiver, hc.plages)]);
      lignes.push([`${o.nom} (votre compteur), été`, "1er avril – 31 octobre", moments(o.code, ete, hc.plages_ete)]);
    }
  }
  const autres = [...CATALOGUE.values()].filter((o) => o.frises.length)
    .sort((x, y) => Number(x.cadrans.length === 1) - Number(y.cadrans.length === 1));
  for (const o of autres) {
    for (const fr of o.frises) {
      lignes.push([fr.titre + (o.fermee ? ` · fermée à la souscription ${o.fermee}` : ""), fr.sous_titre,
        moments(o.code, fr.jour, o.suit_le_compteur ? hc.plages : [], fr.calendrier)]);
    }
  }
  return lignes;
}

// --- Fichier ------------------------------------------------------------------------------------------------

/** Le fichier est-il une courbe d'un format connu ? {erreur} ou {format, premier, dernier, jours, points}. */
export function verifier(nom, octets) {
  if (!nom.toLowerCase().endsWith(".csv")) return { erreur: `Il faut un fichier CSV (pas un zip) : ${formatsAcceptes()}.` };
  const reconnu = lire(decoder(octets));
  if (!reconnu) return { erreur: `Aucune mesure toutes les 30 minutes dans ce fichier. Fichiers acceptés : ${formatsAcceptes()}.` };
  // chaque point est la FIN d'une demi-heure (UTC) : jour en heure de Paris de la demi-heure elle-même
  const jours = new Set(reconnu.points.map(([t]) => jourLocal(t - 1000)));
  return { erreur: null, format: reconnu.format.nom, premier: Math.min(...jours), dernier: Math.max(...jours), jours: jours.size,
    points: reconnu.points };
}

// --- Écrans -------------------------------------------------------------------------------------------------

function etapes(n) {
  const noms = ["Puissance", "Heures creuses", "Consommation"]; // titres courts des étapes
  return `<p class="etapes">${noms.map((x, i) => (i + 1 === n ? `<b>${i + 1}. ${x}</b>` : `${i + 1}. ${x}`)).join(" → ")}</p>`;
}

function navigation(retour, suivant) {
  return `<div class="navigation">${retour ? bouton("Précédent", "a-etape", { valeur: retour, ico: "precedent" }) : ""}${suivant}</div>`;
}

function etapePuissance(a) {
  return `<section class="cadre"><h2>Puissance souscrite</h2>
    ${liste("a-puissance", "Puissance souscrite (kVA)", PUISSANCES.map((p) => [p, p]), a.puissance,
      { aide: "Indiquée sur la facture d'électricité et dans l'espace client du fournisseur." })}
    ${legende("Elle fixe le prix de l'abonnement de chaque offre. Une fois le fichier déposé, l'onglet <i>Réglages</i> indique si une puissance plus basse suffirait.")}
  </section>${navigation(null, bouton("Suivant", "a-etape", { type: "primaire", valeur: 2, ico: "suivant" }))}`;
}

function tableauPlages(cle, titre, lignes) {
  const heure = (valeur, k, i, nomChamp) => `<span class="select"><select data-champ="a-plage" data-valeur="${cle}:${i}:${k}" aria-label="${nomChamp}">`
    + `<option value=""${valeur ? "" : " selected"} disabled>—</option>`
    + DEMI_HEURES.map((h) => `<option${h === valeur ? " selected" : ""}>${h}</option>`).join("") + `</select>${icone("bas", "chevron")}</span>`;
  const corps = lignes.map(([d, fn], i) => `<div class="ligne">${heure(d, 0, i, "Début")}${heure(fn, 1, i, "Fin")}`
    + `<button type="button" class="retirer" data-action="a-retirer" data-valeur="${cle}:${i}" title="Retirer cette plage" aria-label="Retirer cette plage">${icone("fermer")}</button></div>`).join("");
  const { plages } = lireTableau(lignes);
  let resume = "";
  if (plages.length) {
    const duree = dureeMinutes(plages) / 60;
    const texte = `${plages.map(textePlage).join(" + ")} : ${f.nombre(duree, 1).replace(",0", "")} h`;
    resume = duree === 8 ? legende(texte) : alerte("attention", `${texte} par jour au lieu des 8 h habituelles : vérifier la facture.`);
  }
  return `<div><p style="margin:0 0 .4rem">${titre}</p><div class="tableau-plages"><div class="ligne titres"><span>Début</span><span>Fin</span><span></span></div>`
    + `${corps}<button type="button" class="ajouter" data-action="a-ajouter" data-valeur="${cle}">${icone("suivant")}<span>Ajouter une plage</span></button></div>${resume}</div>`;
}

function etapeHeuresCreuses(a) {
  const suivent = [...CATALOGUE.values()].filter((o) => o.suit_le_compteur).map((o) => o.nom);
  const { hc, problemes } = heuresCreusesSaisies(a);
  let saisie = "";
  if (!a.inconnues) {
    const tableaux = [tableauPlages("hiver", a.saison ? "Hiver (1er novembre – 31 mars)" : "Toute l'année", a.hiver)];
    if (a.saison) tableaux.push(tableauPlages("ete", "Été (1er avril – 31 octobre)", a.ete));
    saisie = interrupteur("a-saison", "Différentes l'hiver et l'été (heures creuses saisonnalisées)", a.saison,
      "Avec la réforme des heures creuses, Enedis peut fixer d'autres plages l'été (1er avril – 31 octobre) que l'hiver (1er novembre – 31 mars).")
      + `<div class="plages">${tableaux.join("")}</div>`
      + legende("Une ligne par plage ; une plage peut passer minuit (23:00 → 07:00). Heures à l'heure ou à la demi-heure.");
  }
  const pasDePlage = !a.inconnues && hc === null;
  const exemples = a.inconnues ? "" : depliant("Partir d'un exemple",
    liste("a-exemple", "Exemple", Object.keys(EXEMPLES).map((k) => [k, k]), a.exemple || null,
      { cache: true, vide: "Choisir un exemple pour pré-remplir le tableau…" }), { ico: "idee", id: "exemples" });
  return `<section class="cadre"><h2>Heures creuses de votre compteur</h2>
    ${legende(`Écrites sur la facture. Elles servent à ${f.listeGras(suivent)} ; les autres offres ont leurs propres heures (voir plus bas).`)}
    ${saisie}
    ${problemes.map((p) => alerte("erreur", f.esc(p))).join("")}
    ${caseACocher("a-inconnues", "Je ne connais pas mes heures creuses (22h – 6h supposé, à corriger dès que possible)", a.inconnues)}
    <div class="options-offre"><h4>Options par offre</h4>
    ${liste("a-jour", "Zen Week-End Plus : jour de semaine au prix du week-end", Object.entries(JOURS_CHOISIS), a.jour,
      { aide: "Avec cette offre, le client choisit un jour (lundi, mercredi ou vendredi) payé au prix réduit du week-end. Mercredi par défaut ; il ne sert qu'à cette offre." })}</div>
  </section>
  ${navigation(1, bouton("Suivant", "a-etape", { type: "primaire", valeur: 3, ico: "suivant", inactif: problemes.length > 0 || pasDePlage }))}
  ${exemples}
  ${depliant("Les heures de chaque offre", htmlFrises(lignesFrises(hc)), { ico: "horloge", id: "frises-assistant" })}`;
}

function etapeFichier(a, deja) {
  const v = a.fichier;
  let retour = "";
  if (v?.erreur) retour = alerte("erreur", f.esc(v.erreur));
  else if (v) retour = alerte("succes", `Fichier reconnu (${f.esc(v.format)}) : consommation du ${f.date(v.premier)} au ${f.date(v.dernier)} (${v.jours} jours).`);
  else if (v === null && deja) retour = legende("Sans nouveau fichier, celui déjà déposé est gardé.");
  return `<section class="cadre"><h2>Votre consommation</h2>
    <div><p>La consommation toutes les 30 minutes mesurée par le Linky. <b>Un fichier, au choix parmi :</b></p>
    <ul class="formats">${FORMATS.map((fm) => `<li><b>${f.esc(fm.nom)}</b> — ${fm.aide}</li>`).join("")}</ul>
    <p style="margin:0">Il est reconnu tout seul au dépôt. Un an de données, c'est l'idéal : il faut un été et un hiver pour juger les offres.</p></div>
    <label class="depot" data-depot>${icone("fichier")}<span><b>Choisir le fichier</b> ou le glisser ici</span>
      <small>Fichier de consommation (${FORMATS.map((fm) => fm.source).join(" ou ")}) · CSV</small>
      <input type="file" accept=".csv,text/csv" data-champ="a-fichier"></label>
    ${retour}
    <div class="essai">${legende("Pas de fichier sous la main ? Voyez ce que Wattarr montre avec la consommation réelle d'un foyer.")}
      ${bouton("Essayer avec un exemple", "exemple", { ico: "science" })}</div>
    ${legende(`${icone("cadenas")} Vos données ne quittent pas votre ordinateur : le fichier est lu et les calculs sont faits dans votre navigateur, rien n'est envoyé à un serveur. Seules les mesures (dates et puissances, sans n° de compteur ni nom) sont gardées, dans ce navigateur, pour la prochaine visite. Le fichier lui-même n'est pas conservé.`)}
  </section>
  ${navigation(2, bouton("Comparer les offres", "a-terminer", { type: "primaire", ico: "valider", inactif: !(v && !v.erreur) && !deja }))}`;
}

/** L'assistant entier. `deja` : une courbe est déjà gardée (modification des réglages). */
export function vueAssistant(a, deja) {
  const contenu = a.etape === 1 ? etapePuissance(a) : a.etape === 2 ? etapeHeuresCreuses(a) : etapeFichier(a, deja);
  return `<div class="assistant">
    <header class="entete"><div class="marque"><img class="logo" src="assets/wattarr.svg" alt="">
      <div><h1>Wattarr</h1><p>Quelle offre d'électricité aurait coûté le moins avec ma consommation ?</p></div></div></header>
    ${etapes(a.etape)}${contenu}</div>`;
}

