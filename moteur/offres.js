// Catalogue des offres comparables et cadran de chaque demi-heure, d'après des définitions déclaratives.
//
// Chaque offre est décrite par un fichier `offres/<code>.js` (voir offres/LISEZMOI.md) : noms, couleur, cadrans
// (postes de prix), règles qui disent quel cadran s'applique à quel moment, calendrier de jours éventuel (couleurs
// Tempo, jours EJP), frises d'exemple. Ajouter une offre = écrire ce fichier + sa grille de prix (tarifs/) et
// l'inscrire dans offres/index.js : le calcul, le jour par jour, les couleurs et les frises en découlent.
//
// Règles d'une offre, essayées dans l'ordre (la première qui convient s'applique) :
// * `si` (facultatif) : `saison` (ete = 1er avril - 31 octobre, hiver), `mois`, `jours_semaine` (lun… dim),
//   `jour` (valeur du calendrier de l'offre ce jour-là : « rouge », « pointe »…) ;
// * `plages` : {« 22:00-06:00 »: cadran} ; `compteur` : cadran des heures creuses du compteur (réglages) ;
// * `defaut` : le cadran du reste de la journée.
//
// Calendrier : la valeur d'un jour vaut de `debut_journee` à la même heure le lendemain (Tempo : 6h ; EJP : 1h).
// Hors des `mois` du calendrier, le jour vaut `hors_saison`. Jour inconnu : si toutes ses valeurs possibles donnent
// le même cadran à ce moment-là (EJP de 1h à 7h), il est connu ; sinon le moment ne peut pas être chiffré (null).
//
// Les plages sont à la demi-heure : une heure de consommation = deux demi-heures, chacune avec son cadran (une heure
// à cheval sur deux cadrans est répartie moitié-moitié, en supposant la consommation régulière dans l'heure).
//
// Un moment est donné en heure de Paris : (jour, minute depuis minuit), voir moteur/temps.js.

import { DEMI_HEURE, deIso, jourSemaine, local, mois as moisDu } from "./temps.js";

export const JOURS_SEMAINE = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
export const SAISONS = { ete: [4, 5, 6, 7, 8, 9, 10], hiver: [11, 12, 1, 2, 3] };

// --- Plages horaires ----------------------------------------------------------------------------------------
// Une plage = [début, fin] en minutes depuis minuit ; fin ≤ début : la plage passe minuit.

export const PLAGES_DEFAUT = [[22 * 60, 6 * 60]]; // heures creuses du compteur inconnues : 22h-6h supposé

/** Heures creuses du compteur : {plages, plages_ete} ; plages_ete (facultatif) = du 1er avril au 31 octobre. */
export function saison(n) {
  return SAISONS.ete.includes(moisDu(n)) ? "ete" : "hiver";
}

/** « 22:00-06:00 », « 22h30-6h30 » → [1350, 390]. */
export function lirePlage(texte) {
  const morceaux = String(texte).split("-");
  const minutes = [];
  if (morceaux.length === 2) {
    for (const t of morceaux) {
      const [h, m = "0"] = t.trim().toLowerCase().replace("h", ":").split(":");
      const hh = Number(h), mm = Number(m || 0);
      if (!/^\d+$/.test(h) || !/^\d*$/.test(m) || hh > 24 || mm >= 60) break;
      minutes.push((hh * 60 + mm) % 1440);
    }
  }
  if (minutes.length !== 2) throw new Error(`plage horaire invalide : « ${texte} » (format attendu 22:00-06:00)`);
  return minutes;
}

export function heureCourte(minutes) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

/** [1320, 360] → « 22h-6h » */
export function textePlage([d, f]) {
  return `${heureCourte(d)}-${heureCourte(f)}`;
}

/** « 22:00-06:00 » (pour les réglages) */
export function plageEnTexte([d, f]) {
  const t = (x) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
  return `${t(d)}-${t(f)}`;
}

/** Plage en morceaux sans passage de minuit : [1320, 360] → [[1320, 1440], [0, 360]]. */
export function segments([d, f]) {
  return d < f ? [[d, f]] : [[d, 1440], [0, f]];
}

export function dureeMinutes(plages) {
  let s = 0;
  for (const p of plages) for (const [d, f] of segments(p)) s += f - d;
  return s;
}

export function dans(minute, plages) {
  for (const p of plages) for (const [d, f] of segments(p)) if (d <= minute && minute < f) return true;
  return false;
}

/** Plages d'heures creuses du compteur ce jour-là (selon la saison si elles sont saisonnalisées). */
export function plagesAu(hc, n) {
  if (!hc) return PLAGES_DEFAUT;
  return hc.plages_ete && saison(n) === "ete" ? hc.plages_ete : hc.plages;
}

/** Part de l'heure commençant à la minute `m` (heure de Paris) située dans les plages : 0, 1, ou entre les deux. */
export function partCreuse(m, plages) {
  let recouvrement = 0;
  for (const p of plages) {
    for (const [d, f] of segments(p)) recouvrement += Math.max(0, Math.min(m + 60, f) - Math.max(m, d));
  }
  return Math.min(recouvrement, 60) / 60;
}

// --- Définition d'une offre ---------------------------------------------------------------------------------

function heure(texte) {
  const [h, m = "0"] = String(texte).split(":");
  return Number(h) * 60 + Number(m || 0);
}

/** Définition lue (offres/<code>.js) → structure prête pour le calcul. */
export function lireDefinition(d) {
  const couleur = d.couleur;
  const cadrans = {};
  for (const [code, c0] of Object.entries(d.cadrans)) {
    const c = c0 || {};
    const titre = c.titre ?? c.libelle ?? code;
    cadrans[code] = {
      code, libelle: c.libelle ?? titre, titre, sous_titre: c.sous_titre ?? "", moment: c.moment ?? titre.toLowerCase(),
      couleur: c.couleur ?? couleur, creux: Boolean(c.creux),
    };
  }
  const regles = d.regles.map((r) => {
    const si = r.si || {};
    const mois = si.mois ? si.mois : si.saison ? SAISONS[si.saison] : null;
    return {
      defaut: r.defaut,
      plages: Object.entries(r.plages || {}).map(([p, c]) => [lirePlage(p), c]),
      compteur: r.compteur ?? null,
      mois: mois ? new Set(mois) : null,
      jours_semaine: si.jours_semaine ? new Set(si.jours_semaine.map((j) => JOURS_SEMAINE.indexOf(j))) : null,
      jour: si.jour ?? null,
    };
  });
  let calendrier = null;
  if (d.calendrier) {
    const c = d.calendrier;
    calendrier = {
      nom: c.nom, debut_journee: heure(c.debut_journee ?? "00:00"), valeurs: [...c.valeurs],
      mois: c.mois ? new Set(c.mois) : null, hors_saison: c.hors_saison ?? null, couleurs: { ...(c.couleurs || {}) },
      inconnu: c.inconnu ?? "jour inconnu", libelles: { ...(c.libelles || {}) },
    };
  }
  const frises = (d.frises || []).map((f) => ({
    titre: f.titre, sous_titre: f.sous_titre ?? "", jour: deIso(f.jour), calendrier: { ...(f.calendrier || {}) },
  }));
  return {
    code: d.code, nom: d.nom, nom_complet: d.nom_complet ?? d.nom, fournisseur: d.fournisseur ?? "", couleur,
    cadrans_detail: cadrans, cadrans: Object.keys(cadrans), regles, calendrier, cre: d.cre ?? null, frises,
    ordre: Number(d.ordre ?? 0), note_jour: d.note_jour ?? "", fermee: String(d.fermee ?? ""),
    suit_le_compteur: regles.some((r) => r.compteur),
  };
}

/** Incohérences d'une définition : cadran utilisé mais non déclaré, valeur de calendrier inconnue… */
export function verifierDefinition(o) {
  const problemes = [];
  const utilises = new Set();
  for (const r of o.regles) {
    for (const c of [r.defaut, r.compteur, ...r.plages.map(([, c]) => c)]) if (c) utilises.add(c);
  }
  for (const c of [...utilises].sort()) {
    if (!o.cadrans.includes(c)) problemes.push(`${o.code} : cadran « ${c} » utilisé mais non déclaré`);
  }
  for (const c of [...o.cadrans].sort()) {
    if (!utilises.has(c)) problemes.push(`${o.code} : cadran « ${c} » déclaré mais jamais utilisé`);
  }
  const valeurs = new Set(o.calendrier ? o.calendrier.valeurs : []);
  for (const r of o.regles) {
    if (r.jour && !valeurs.has(r.jour)) problemes.push(`${o.code} : règle pour le jour « ${r.jour} », absent du calendrier`);
  }
  if (o.cre) {
    const colonnes = Object.keys(o.cre.colonnes || {}).sort().join();
    if (colonnes !== [...o.cadrans].sort().join()) problemes.push(`${o.code} : les colonnes CRE ne couvrent pas exactement les cadrans`);
  }
  return problemes;
}

// --- Cadran d'un moment -------------------------------------------------------------------------------------
// `calendriers` : {nom: Map(jour → valeur) ou objet {get(jour)}} ; jour absent = inconnu.

function convient(r, n, valeur) {
  return (r.mois === null || r.mois.has(moisDu(n)))
    && (r.jours_semaine === null || r.jours_semaine.has(jourSemaine(n)))
    && (r.jour === null || r.jour === valeur);
}

function cadranDeRegle(r, minute, plagesCompteur) {
  if (r.compteur && dans(minute, plagesCompteur)) return r.compteur;
  for (const [p, c] of r.plages) if (dans(minute, [p])) return c;
  return r.defaut;
}

function selonRegles(o, n, minute, valeur, plagesCompteur) {
  for (const r of o.regles) if (convient(r, n, valeur)) return cadranDeRegle(r, minute, plagesCompteur);
  return null;
}

export function valeurDuJour(cal, n, calendriers) {
  if (cal.mois && !cal.mois.has(moisDu(n))) return cal.hors_saison;
  const c = calendriers[cal.nom];
  const v = c ? c.get(n) : undefined;
  return v === undefined ? null : v;
}

/** Jour du calendrier auquel appartient le moment (heure de Paris). */
export function jourDuCalendrier(cal, n, minute) {
  return minute >= cal.debut_journee ? n : n - 1;
}

/** Cadran de l'offre au moment (jour, minute) en heure de Paris ; null si impossible à déterminer. */
export function cadranA(o, n, minute, calendriers, plagesCompteur) {
  if (o.calendrier === null) return selonRegles(o, n, minute, null, plagesCompteur);
  const valeur = valeurDuJour(o.calendrier, jourDuCalendrier(o.calendrier, n, minute), calendriers);
  if (valeur !== null) return selonRegles(o, n, minute, valeur, plagesCompteur);
  const possibles = new Set(o.calendrier.valeurs.map((v) => selonRegles(o, n, minute, v, plagesCompteur)));
  return possibles.size === 1 ? [...possibles][0] : null;
}

/** Cadrans de l'offre pour l'heure qui commence à l'instant `t`, avec la part de l'heure qui leur revient :
 * [[cadran, part], …] ; null = impossible à déterminer (jour du calendrier inconnu). */
export function repartition(o, t, calendriers, plages) {
  const parts = [];
  for (let k = 0; k < 2; k++) {
    const l = local(t + k * DEMI_HEURE);
    const c = cadranA(o, l.jour, l.minute, calendriers, plages);
    if (c === null) return null;
    const deja = parts.find((p) => p[0] === c);
    if (deja) deja[1] += 0.5;
    else parts.push([c, 0.5]);
  }
  return parts;
}

/** Jours du calendrier de l'offre, inconnus, dont dépend l'heure qui commence à l'instant `t`. */
export function joursInconnus(o, t, calendriers) {
  const cal = o.calendrier;
  const jours = new Set();
  if (cal === null) return jours;
  for (let k = 0; k < 2; k++) {
    const l = local(t + k * DEMI_HEURE);
    const j = jourDuCalendrier(cal, l.jour, l.minute);
    if (valeurDuJour(cal, j, calendriers) === null) jours.add(j);
  }
  return jours;
}
