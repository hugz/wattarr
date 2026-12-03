// Met à jour les données publiques du site, dans le dossier `donnees/` (ou celui donné par --donnees) :
// * tarifs/<offre>-<kVA>kva.json : grilles des tarifs réglementés (offres avec un bloc `cre`), toutes les puissances,
//   d'après l'open data de la CRE (« Historique des tarifs réglementés de vente d'électricité pour les consommateurs
//   résidentiels », data.gouv.fr), depuis 2022 ;
// * tempo.json : couleurs des jours Tempo, API RTE « Tempo Like Supply Contract » si les identifiants sont donnés
//   (variables d'environnement CLIENT et SECRET), sinon source publique (api-couleur-tempo.fr) ;
// * ejp.json : jours EJP de l'hiver en cours (EDF, relevé par jourtempo.fr) ; les hivers passés sont livrés avec
//   l'app (tarifs/ejp-jours.js) ;
// * tarifs.json : liste des grilles disponibles ({offre: [kVA…]}) ;
// * maj.json : date et compte rendu de la dernière mise à jour (affichés dans l'onglet Réglages).
//
// Jamais bloquant : une source indisponible laisse le fichier précédent tel quel. Les identifiants RTE ne sont
// jamais écrits nulle part.
//
//   node outils/maj-donnees.mjs [--donnees DOSSIER]

import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { CATALOGUE } from "../moteur/catalogue.js";
import { PUISSANCES } from "../moteur/calcul.js";
import { instant, iso, jour, jourLocal } from "../moteur/temps.js";

const DEPUIS = "2022-01-01"; // EDF ne fournit pas plus de 3 ans d'historique Linky : inutile d'aller plus loin
const DELAI = 30_000; // ms
const IDENTIFIANT = "wattarr/0.3"; // le site de la CRE refuse les clients sans identifiant
const CRE = "https://www.cre.fr/fileadmin/Documents/Open_data/Marches_de_detail/";
const PAGE_CRE = "https://www.data.gouv.fr/datasets/historique-des-tarifs-reglementes-de-vente-delectricite-pour-les-consommateurs-residentiels";
const RTE_JETON = "https://digital.iservices.rte-france.com/token/oauth/";
const RTE_CALENDRIER = "https://digital.iservices.rte-france.com/open_api/tempo_like_supply_contract/v1/tempo_like_calendars";
const TEMPO_PUBLIQUE = "https://www.api-couleur-tempo.fr/api/joursTempo?periode=";
const EJP = "https://jourtempo.fr/api/v1/ejp.json";

async function telecharger(url, options = {}) {
  const r = await fetch(url, { ...options, headers: { "User-Agent": IDENTIFIANT, ...(options.headers || {}) }, signal: AbortSignal.timeout(DELAI) });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${r.statusText} : ${(await r.text()).slice(0, 200)}`);
  return r;
}

async function lireJson(chemin, defaut) {
  try {
    return JSON.parse(await readFile(chemin, "utf-8"));
  } catch {
    return defaut;
  }
}

async function ecrireJson(chemin, valeur, compact = false) {
  const temporaire = `${chemin}.tmp`;
  await writeFile(temporaire, JSON.stringify(valeur, null, compact ? undefined : 1) + "\n", "utf-8");
  await rename(temporaire, chemin);
}

const nombre = (t) => (t && t.trim() ? Number(t.trim().replace(",", ".")) : null);
const dateFr = (t) => (t && t.trim() ? t.trim().split("/").reverse().join("-") : null);

// --- Tarifs réglementés (CRE) -------------------------------------------------------------------------------

/** Lignes du CSV de la CRE → grilles par puissance : {kva: [périodes]}. */
export function grillesCre(texte, offre) {
  const colonnes = CATALOGUE.get(offre).cre.colonnes;
  const lignes = texte.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const entete = lignes[0].split(";").map((c) => c.trim());
  const parKva = {};
  for (const l of lignes.slice(1)) {
    const v = Object.fromEntries(l.split(";").map((x, i) => [entete[i], x]));
    const kva = nombre(v.P_SOUSCRITE);
    const fixe = nombre(v.PART_FIXE_TTC);
    const debut = dateFr(v.DATE_DEBUT);
    if (!PUISSANCES.includes(kva) || fixe === null || debut < DEPUIS) continue;
    const kwh = Object.fromEntries(Object.entries(colonnes).map(([c, col]) => [c, nombre(v[`${col}TTC`])]));
    if (Object.values(kwh).some((x) => x === null)) continue;
    (parKva[kva] ??= []).push({
      debut, fin: dateFr(v.DATE_FIN), abonnement_an: Math.round(fixe * 1e4) / 1e4, kwh,
      source: `CRE, ${CATALOGUE.get(offre).cre.fichier} (${PAGE_CRE})`,
    });
  }
  for (const p of Object.values(parKva)) p.sort((a, b) => (a.debut < b.debut ? -1 : 1));
  return parKva;
}

async function majTarifs(dossier) {
  const messages = [];
  await mkdir(join(dossier, "tarifs"), { recursive: true });
  for (const [offre, o] of CATALOGUE) {
    if (!o.cre) continue; // grilles saisies à la main : livrées avec l'app
    let parKva;
    try {
      parKva = grillesCre(await (await telecharger(CRE + o.cre.fichier)).text(), offre);
    } catch (e) {
      messages.push(`${offre} : récupération CRE impossible (${e.message}) ; grilles conservées`);
      continue;
    }
    let changees = 0;
    for (const [kva, periodes] of Object.entries(parKva)) {
      const chemin = join(dossier, "tarifs", `${offre}-${kva}kva.json`);
      const avant = await lireJson(chemin, null);
      const grille = { offre, nom: `${o.nom_complet} (tarif réglementé EDF)`, puissance_kva: Number(kva), periodes };
      if (JSON.stringify(avant) !== JSON.stringify(grille)) {
        await ecrireJson(chemin, grille);
        changees += 1;
      }
    }
    messages.push(`${offre} : ${Object.keys(parKva).length} puissances, ${changees} grille(s) mise(s) à jour`);
  }
  // liste des grilles disponibles : la page ne demande que celles qui existent
  const index = {};
  for (const nom of (await readdir(join(dossier, "tarifs"))).sort()) {
    const r = /^(.+)-(\d+)kva\.json$/.exec(nom);
    if (r) (index[r[1]] ??= []).push(Number(r[2]));
  }
  for (const k of Object.values(index)) k.sort((a, b) => a - b);
  await ecrireJson(join(dossier, "tarifs.json"), index, true);
  return messages;
}

// --- Couleurs Tempo -----------------------------------------------------------------------------------------

const COULEURS_RTE = { BLUE: "bleu", WHITE: "blanc", RED: "rouge" };
const COULEURS_PUBLIQUES = { 1: "bleu", 2: "blanc", 3: "rouge" };

/** Minuit heure de Paris avec son décalage (+01:00 l'hiver, +02:00 l'été), comme l'exige RTE. */
function minuitRte(n) {
  const t = instant(n, 0);
  const decalage = (n * 86_400_000 - t) / 3_600_000;
  return `${iso(n)}T00:00:00+0${decalage}:00`;
}

async function couleursRte(client, secret, debut, fin) {
  const cle = Buffer.from(`${client}:${secret}`).toString("base64");
  const jeton = (await (await telecharger(RTE_JETON, {
    method: "POST", body: "", headers: { Authorization: `Basic ${cle}`, "Content-Type": "application/x-www-form-urlencoded" },
  })).json()).access_token;
  const couleurs = {};
  for (let morceau = debut; morceau <= fin;) { // l'API limite la durée d'une demande : par tranches de 300 jours
    const jusqua = Math.min(morceau + 300, fin + 1);
    const url = `${RTE_CALENDRIER}?start_date=${encodeURIComponent(minuitRte(morceau))}&end_date=${encodeURIComponent(minuitRte(jusqua))}`;
    const r = await (await telecharger(url, { headers: { Authorization: `Bearer ${jeton}`, Accept: "application/json" } })).json();
    for (const v of r.tempo_like_calendars.values) {
      if (COULEURS_RTE[v.value]) couleurs[v.start_date.slice(0, 10)] = COULEURS_RTE[v.value];
    }
    morceau = jusqua;
  }
  return couleurs;
}

async function couleursPubliques(debut, fin) {
  const couleurs = {};
  const premiere = new Date(debut * 86_400_000).getUTCMonth() >= 8 ? new Date(debut * 86_400_000).getUTCFullYear() : new Date(debut * 86_400_000).getUTCFullYear() - 1;
  const derniere = new Date(fin * 86_400_000).getUTCMonth() >= 8 ? new Date(fin * 86_400_000).getUTCFullYear() : new Date(fin * 86_400_000).getUTCFullYear() - 1;
  for (let a = premiere; a <= derniere; a++) { // saison « 2024-2025 » = du 1er septembre 2024 au 31 août 2025
    for (const j of await (await telecharger(`${TEMPO_PUBLIQUE}${a}-${a + 1}`)).json()) {
      if (COULEURS_PUBLIQUES[j.codeJour] && j.dateJour >= iso(debut) && j.dateJour <= iso(fin)) couleurs[j.dateJour] = COULEURS_PUBLIQUES[j.codeJour];
    }
  }
  return couleurs;
}

async function majTempo(dossier) {
  const chemin = join(dossier, "tempo.json");
  const copie = await lireJson(chemin, { jours: {}, publics: [] });
  const publics = new Set(copie.publics);
  const messages = [];
  const debut = jour(2022, 1, 1);
  const demain = jourLocal(Date.now()) + 1;
  const client = (process.env.CLIENT || "").trim();
  const secret = (process.env.SECRET || "").trim();
  let rte = {};
  if (client && secret) {
    try {
      rte = await couleursRte(client, secret, debut, demain);
    } catch (e) {
      messages.push(`API RTE indisponible (${e.message}) : source publique utilisée`);
    }
  } else {
    messages.push("pas d'identifiants RTE (CLIENT / SECRET, facultatifs) : source publique utilisée");
  }
  let publiques = {};
  const manquants = [];
  for (let n = debut; n <= demain; n++) if (!(iso(n) in rte)) manquants.push(n);
  if (manquants.length) {
    try {
      publiques = await couleursPubliques(manquants[0], manquants.at(-1));
    } catch (e) {
      messages.push(`source publique indisponible (${e.message})`);
    }
  }
  let changees = 0;
  const appliquer = (j, couleur, public_) => {
    const ancienne = copie.jours[j];
    const etaitPublic = publics.has(j);
    // une couleur RTE remplace une couleur publique, jamais l'inverse
    if (ancienne === undefined || (etaitPublic && !public_) || (etaitPublic === public_ && ancienne !== couleur)) {
      if (ancienne !== undefined && ancienne !== couleur) messages.push(`${j} : ${ancienne} remplacé par ${couleur}`);
      copie.jours[j] = couleur;
      if (public_) publics.add(j); else publics.delete(j);
      changees += 1;
    }
  };
  for (const [j, c] of Object.entries(rte)) appliquer(j, c, false);
  for (const [j, c] of Object.entries(publiques)) if (!(j in rte)) appliquer(j, c, true);
  if (changees) {
    const jours = Object.fromEntries(Object.entries(copie.jours).sort(([a], [b]) => (a < b ? -1 : 1)));
    await ecrireJson(chemin, { jours, publics: [...publics].sort() }, true);
  }
  messages.push(`couleurs Tempo : ${changees} jour(s) ajouté(s) ou mis à jour, ${Object.keys(copie.jours).length} connus`);
  return messages;
}

// --- Jours EJP ----------------------------------------------------------------------------------------------

async function majEjp(dossier) {
  const chemin = join(dossier, "ejp.json");
  const copie = await lireJson(chemin, { jours: {} });
  let nouveaux;
  try {
    const d = await (await telecharger(EJP)).json();
    nouveaux = Object.entries(d.jours || {}).filter(([, v]) => v && v.ejp !== null && v.ejp !== undefined)
      .map(([j, v]) => [j, v.ejp ? "pointe" : "normal"]);
  } catch (e) {
    return [`jours EJP : source indisponible (${e.message})`];
  }
  const messages = [];
  let changes = 0;
  for (const [j, v] of nouveaux) {
    if (copie.jours[j] !== v) {
      if (copie.jours[j]) messages.push(`${j} : EJP ${v === "pointe" ? "oui" : "non"} (au lieu de ${copie.jours[j] === "pointe" ? "oui" : "non"})`);
      copie.jours[j] = v;
      changes += 1;
    }
  }
  if (changes) {
    const jours = Object.fromEntries(Object.entries(copie.jours).sort(([a], [b]) => (a < b ? -1 : 1)));
    await ecrireJson(chemin, { jours }, true);
  }
  messages.push(`jours EJP : ${changes} jour(s) ajouté(s) ou mis à jour, ${Object.keys(copie.jours).length} connus`);
  return messages;
}

// --- Tout ---------------------------------------------------------------------------------------------------

export async function mettreAJour(dossier) {
  await mkdir(dossier, { recursive: true });
  const messages = [];
  for (const etape of [majTarifs, majTempo, majEjp]) {
    try {
      messages.push(...(await etape(dossier)));
    } catch (e) { // jamais bloquant
      messages.push(`mise à jour impossible (${etape.name} : ${e.message})`);
    }
  }
  await ecrireJson(join(dossier, "maj.json"), { date: new Date().toISOString(), messages });
  return messages;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf("--donnees");
  const dossier = i > 0 ? process.argv[i + 1] : new URL("../donnees/", import.meta.url).pathname;
  for (const m of await mettreAJour(dossier)) console.log(m);
}
