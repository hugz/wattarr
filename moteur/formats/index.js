// Formats de fichier de consommation acceptés. Chaque format sait lire son fichier et rendre la courbe du compteur :
// une liste de points [fin de la demi-heure (instant UTC), puissance moyenne en W sur la demi-heure], triés, **sur la
// grille des demi-heures** (minutes 00 et 30 ; une source à l'heure rend deux demi-heures). Le reste de l'app ne
// dépend que de cette courbe : le fichier lui-même n'est jamais gardé (il peut contenir le n° de PRM, un nom),
// seulement la courbe (`courbeEnTexte`, pour le stockage du navigateur).
//
// Ajouter un format (export d'un autre fournisseur…) : un module moteur/formats/<format>.js avec une fonction de
// lecture, puis une entrée dans FORMATS ci-dessous (et un test avec un petit exemple de fichier, sans donnée
// personnelle). Le premier format qui trouve des mesures dans le fichier l'emporte.

import { lireCourbe as lireEdf } from "./edf.js";
import { lireCourbe as lireEnedis } from "./enedis.js";

export const FORMATS = [
  {
    code: "edf", source: "EDF", nom: "Espace client EDF", fichier: "mes-puissances-atteintes-30min.csv",
    aide: "si vous êtes client EDF. <i>Ma consommation</i> → télécharger les données, puis prendre dans le zip le "
      + "fichier <b>mes-puissances-atteintes-30min.csv</b>.",
    lire: (texte) => lireEdf(texte).points,
  },
  {
    code: "enedis", source: "Enedis", nom: "Compte Enedis", fichier: "conso-courbe-30min_….csv",
    aide: "quel que soit votre fournisseur : fichier <b>conso-courbe-30min_….csv</b>. Le site d'Enedis ne donne la "
      + "courbe que semaine par semaine ; pour l'avoir en un seul fichier exploitable, suivez la procédure "
      + "« Depuis Enedis » du <a href=\"https://comparateur-abonnements-electricite.fr/#fonctionnement\" "
      + "target=\"_blank\" rel=\"noopener\">Comparateur d'abonnements d'électricité</a>, que nous remercions pour ce "
      + "travail mis gracieusement à disposition. La collecte de la courbe de charge doit être activée dans le compte "
      + "Enedis.",
    lire: lireEnedis,
  },
];

/** {format, points} ; null si aucun format ne trouve de mesures. */
export function lire(texte) {
  for (const f of FORMATS) {
    let points;
    try {
      points = f.lire(texte);
    } catch {
      continue; // pas ce format
    }
    if (points.length) return { format: f, points };
  }
  return null;
}

/** Les exports EDF sont en Latin-1 ; un fichier réenregistré peut être en UTF-8. */
export function decoder(octets) {
  try {
    const texte = new TextDecoder("utf-8", { fatal: true }).decode(octets);
    return texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte;
  } catch {
    return new TextDecoder("latin1").decode(octets);
  }
}

export function formatsAcceptes() {
  return FORMATS.map((f) => `« ${f.fichier} » (${f.nom})`).join(" ; ");
}

const PAS = 1800; // secondes : une demi-heure

/** La courbe en texte compact (JSON) : premier instant, pas, puis une puissance par demi-heure (null : manquante).
 * Un an tient en une centaine de ko ; rien d'autre que des dates et des watts. */
export function courbeEnTexte(points) {
  if (!points.length) return JSON.stringify({ debut: null, pas: PAS, w: [] });
  const debut = Math.floor(points[0][0] / 1000);
  const w = new Array(Math.floor((Math.floor(points.at(-1)[0] / 1000) - debut) / PAS) + 1).fill(null);
  for (const [t, v] of points) w[Math.floor((Math.floor(t / 1000) - debut) / PAS)] = Number.isInteger(v) ? v : Math.round(v * 10) / 10;
  return JSON.stringify({ debut, pas: PAS, w });
}

export function courbeDuTexte(texte) {
  const d = JSON.parse(texte);
  if (d.debut === null || d.debut === undefined) return [];
  const points = [];
  d.w.forEach((v, i) => { if (v !== null) points.push([(d.debut + i * d.pas) * 1000, Number(v)]); });
  return points;
}
