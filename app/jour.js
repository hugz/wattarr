// Onglet « Jour par jour » : une semaine, une barre par jour (coût au prix de la première offre comparée) ; sous
// chaque jour, l'écart avec la seconde et la couleur Tempo ; clic : détail du jour. Semaine choisie ici, indépendante
// de la période.

import { CATALOGUE, nom } from "../moteur/catalogue.js";
import { complet, jours as joursConso, kwhJour, totalJour } from "../moteur/journalier.js";
import { iso, jourSemaine } from "../moteur/temps.js";
import { ABONNEMENT, carteJour, eclaircir, GAIN, PERTE, RESEAU } from "./cartes.js";
import { alerte, bouton, champDate, legende, segments } from "./composants.js";
import * as f from "./format.js";
import { semaine as graphiqueSemaine } from "./graphiques.js";

/** Lundi de la semaine du jour (ou le premier jour de données, s'il est plus tard). */
export const lundiDe = (n, premier) => Math.max(n - jourSemaine(n), premier);

/** Lundi de la dernière semaine dont le dimanche a des données (la semaine en cours n'a souvent qu'un jour ou deux) ;
 * à défaut, celle du dernier jour. */
export function derniereSemaineComplete(premier, dernier) {
  const dimanche = dernier - ((jourSemaine(dernier) + 1) % 7);
  return lundiDe(dimanche - 6 >= premier ? dimanche : dernier, premier);
}

/** Couleur de la valeur du jour (couleur Tempo…) si le calendrier de l'offre en donne une ; sinon celle de l'offre. */
function couleurDuJour(j) {
  const cal = CATALOGUE.get(j.offre).calendrier;
  if (cal && j.valeur in cal.couleurs) return cal.couleurs[j.valeur];
  return CATALOGUE.get(j.offre)?.couleur ?? RESEAU;
}

function posteJour(offre, cadran, p) {
  const c = CATALOGUE.get(offre).cadrans_detail[cadran];
  return { titre: c.titre, sous_titre: c.sous_titre, kwh: p.kwh, euros: p.euros, couleur: c.couleur, clair: c.creux, debut: null, fin: null };
}

const dateJour = (n) => `${f.JOURS_COURTS[jourSemaine(n)]} ${f.dateCourte(n)}`;

export function ongletJour(etat, d, offre, face, graphique) {
  const premier = d.premier_jour, dernier = d.dernier_jour;
  if (!(etat.semaine >= premier && etat.semaine <= dernier)) etat.semaine = derniereSemaineComplete(premier, dernier);
  const lundi = etat.semaine - jourSemaine(etat.semaine);
  const dimanche = lundi + 6;
  const hc = d.reglages.heures_creuses;
  const semaine = joursConso(d.heures, offre, d.grilles.get(offre), d.calendriers, lundi, dimanche, hc);
  const avecDonnees = semaine.filter((j) => j.retenues);
  const faceJours = new Map();
  if (face && d.grilles.has(face)) {
    for (const j of joursConso(d.heures, face, d.grilles.get(face), d.calendriers, lundi, dimanche, hc)) if (j.retenues) faceJours.set(j.jour, j);
  }
  const enKwh = etat.unite === "kWh";
  const incomplet = avecDonnees.some((j) => !complet(j));
  const etoile = incomplet ? "*" : "";
  const total = enKwh ? f.kwh(avecDonnees.reduce((s, j) => s + kwhJour(j), 0), 1) : f.euros(avecDonnees.reduce((s, j) => s + totalJour(j), 0));
  const ecartDuJour = (j) => {
    const b = faceJours.get(j.jour);
    return !j.retenues || !b ? null : totalJour(j) - totalJour(b);
  };
  const ecartsSemaine = avecDonnees.map(ecartDuJour).filter((e) => e !== null);
  const tempo = CATALOGUE.get("tempo")?.calendrier ?? null;

  let choisi = etat.jourChoisi;
  if (!avecDonnees.some((j) => iso(j.jour) === choisi)) choisi = avecDonnees.length ? iso(avecDonnees.at(-1).jour) : null;
  etat.jourChoisi = choisi;

  const joursGraphique = semaine.map((j) => {
    const e = ecartDuJour(j);
    const parts = [];
    if (j.retenues) {
      const postes = CATALOGUE.get(j.offre).cadrans.filter((c) => j.postes.has(c)).map((c) => posteJour(j.offre, c, j.postes.get(c)));
      // de bas en haut : abonnement (fixe, même hauteur chaque jour), heures creuses, heures pleines
      const empile = [...(enKwh ? [] : [{ titre: "Abonnement", sous_titre: "part du jour", kwh: null, euros: j.abonnement, couleur: ABONNEMENT, clair: false }]),
        ...postes.filter((p) => p.clair), ...postes.filter((p) => !p.clair)];
      const totalTexte = f.euros(totalJour(j)) + (complet(j) ? "" : "*");
      for (const p of empile) {
        const poste = p.kwh !== null ? `${p.titre}, ${p.sous_titre}` : p.titre;
        parts.push({ valeur: enKwh ? p.kwh : p.euros, couleur: p.clair ? eclaircir(p.couleur) : p.couleur,
          info: `${dateJour(j.jour)}\n${poste}\n${f.euros(p.euros)}${p.kwh !== null ? ` · ${f.kwh(p.kwh, 2)}` : ""}\nTotal du jour : ${totalTexte}` });
      }
    }
    const couleurTempo = tempo ? tempo.couleurs[d.calendriers.tempo.get(j.jour)] ?? "" : "";
    return {
      iso: iso(j.jour), date: dateJour(j.jour), parts,
      valeur: j.retenues ? (enKwh ? kwhJour(j) : totalJour(j)) : null,
      montant: j.retenues ? (enKwh ? f.kwh(kwhJour(j), 1) : f.euros(totalJour(j))) + (complet(j) ? "" : "*") : "—",
      ecart: e === null ? "" : f.ecart(e, 2),
      ecartCouleur: e !== null && e < -0.005 ? GAIN : e !== null && e > 0.005 ? PERTE : "var(--pale)",
      tempo: couleurTempo, tempoNom: tempo ? tempo.libelles[d.calendriers.tempo.get(j.jour)] ?? "inconnue" : "",
    };
  });
  graphique("jour-semaine", (largeur) => {
    const style = getComputedStyle(document.documentElement);
    return graphiqueSemaine(largeur, { jours: joursGraphique, choisi, titreY: enKwh ? "kWh" : "€ TTC",
      avecDessous: faceJours.size > 0 || tempo !== null, couleurTexte: style.getPropertyValue("--texte").trim(),
      couleurPale: style.getPropertyValue("--pale").trim(), couleurFond: style.getPropertyValue("--fond").trim() });
  });

  const explications = [];
  if (faceJours.size || tempo) {
    explications.push(legende("Sous chaque jour : "
      + (ecartsSemaine.length ? `l'écart avec <b>${f.esc(nom(face))}</b> (« face à », en haut ; vert : ${f.esc(nom(offre))} moins chère ce jour-là ; sur la semaine : <b>${f.ecart(ecartsSemaine.reduce((s, x) => s + x, 0), 2)}</b>)` : "")
      + (ecartsSemaine.length && tempo ? ", puis " : "") + (tempo ? "la couleur Tempo du jour" : "") + "."));
  }
  explications.push(legende("Clic sur un jour : son détail s'affiche à côté. Dans chaque barre, de bas en haut : "
    + (enKwh ? "" : "abonnement (vert, le même chaque jour), ")
    + "heures creuses (plus clair ici, hachurées dans le détail), heures pleines."
    + (incomplet ? " * Journée incomplète : des heures manquent dans le fichier (ou n'ont pas pu être chiffrées). « — » : aucune donnée." : "")));

  let detail;
  if (!choisi) detail = alerte("info", "Aucune consommation connue cette semaine.");
  else {
    const j = semaine.find((x) => iso(x.jour) === choisi);
    detail = detailJour(j, faceJours.has(j.jour) ? [nom(face), totalJour(faceJours.get(j.jour))] : null);
  }
  const abonnementSemaine = avecDonnees.reduce((s, j) => s + j.abonnement, 0);
  return `<div class="semaine">
      ${bouton("", "semaine", { valeur: -7, ico: "gauche", titre: "Semaine précédente", inactif: lundi <= premier, classe: "carre" })}
      ${champDate("j-date", "Semaine du", Math.max(lundi, premier), premier, dernier, { ouvert: etat.calendrier, semaine: true, aide: "Choisir n'importe quel jour : la semaine qui le contient s'affiche (du lundi au dimanche)." })}
      ${bouton("", "semaine", { valeur: 7, ico: "droite", titre: dimanche < dernier ? "Semaine suivante" : `Pas de données après le ${f.date(dernier)}`, inactif: dimanche >= dernier, classe: "carre" })}
    </div>
    ${dimanche >= dernier ? `<p class="legende" style="text-align:center">Dernière semaine du fichier : mesures jusqu'au ${f.dateLongue(dernier)} (elles sont publiées avec un ou deux jours de retard).</p>` : ""}
    <div class="titre-et-choix"><h3>Du ${f.JOURS_COURTS[0].toLowerCase()} ${f.date(lundi)} au ${f.JOURS_COURTS[6].toLowerCase()} ${f.date(dimanche)} : ${total}${etoile}</h3>
      <div style="width:13rem">${segments("unite", [["€", "€"], ["kWh", "kWh"]], etat.unite, "Unité")}</div></div>
    ${enKwh
      ? legende(`Consommation mesurée par le Linky, en kWh (sans l'abonnement, qui n'en a pas). Découpage en heures creuses et pleines de l'offre <b>${f.esc(nom(offre))}</b> (la première choisie en haut, « Comparer »).`)
      : legende(`Énergie et abonnement TTC (dont ${f.euros(abonnementSemaine)} d'abonnement). Consommation du Linky, au prix de l'offre <b>${f.esc(nom(offre))}</b> (la première choisie en haut, « Comparer »).`)}
    <div class="jour-grille"><div><div data-graphique="jour-semaine"></div>${explications.join("")}</div><div>${detail}</div></div>`;
}

/** Le jour cliqué, en carte : total, frise de la journée, puis chaque moment dans l'ordre des heures, et la part de
 * l'abonnement. */
function detailJour(j, face) {
  const o = CATALOGUE.get(j.offre);
  let contrat = nom(j.offre);
  if (o.calendrier && j.valeur in o.calendrier.libelles) contrat += `, ${o.calendrier.libelles[j.valeur]}`;
  const postes = j.phases.map((ph) => (ph.cadran === null
    ? { titre: "Jour inconnu", sous_titre: "heures non chiffrées", kwh: ph.kwh, euros: ph.euros, couleur: RESEAU, clair: false, debut: ph.debut, fin: ph.fin }
    : { ...posteJour(j.offre, ph.cadran, ph), debut: ph.debut, fin: ph.fin }));
  postes.push({ titre: "Abonnement", sous_titre: "montant annuel ÷ 12, réparti sur les jours du mois", kwh: null, euros: j.abonnement,
    couleur: ABONNEMENT, clair: false, debut: null, fin: null });
  const notes = [];
  if (face) notes.push(`Face à ${face[0]} : ${f.euros(face[1])} ce jour-là, soit ${f.ecart(totalJour(j) - face[1], 2)}.`);
  if (o.note_jour) notes.push(o.note_jour);
  if (!complet(j)) notes.push(`* Journée incomplète : ${j.retenues} heure(s) chiffrée(s) sur ${j.heures}.`);
  if (j.estimees) notes.push(`${j.estimees} heure(s) estimée(s) : une seule des deux demi-heures mesurée.`);
  return carteJour(`${f.majuscule(f.dateLongue(j.jour))} · ${contrat}`, couleurDuJour(j), postes, kwhJour(j), totalJour(j), !complet(j), notes.join(" "));
}

