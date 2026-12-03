// Grilles tarifaires : périodes de validité, prix de l'abonnement et du kWh (TTC, la référence des calculs).
//
// Le moteur reçoit les grilles déjà lues (objets) : il ne lit aucun fichier. Deux formes de grille :
// * une puissance (grilles de la CRE, donnees/tarifs/<offre>-<kVA>kva.json) : `puissance_kva`, et dans chaque période
//   `abonnement_an` (€ TTC par an) et `kwh` ({cadran: € TTC}) ;
// * toutes puissances (grilles saisies à la main, tarifs/<offre>.js) : pas de `puissance_kva`, `abonnement_an` =
//   {kVA: € TTC} dans chaque période, kWh identiques à toutes les puissances.
// Un prix peut être un nombre (TTC) ou {ht, ttc} : seul le TTC est gardé.

import { deIso, iso } from "./temps.js";

const ttc = (v) => (typeof v === "number" ? v : Number(v.ttc));
const date = (v) => (v === null || v === undefined || v === "" ? null : typeof v === "number" ? v : deIso(v));

/** Grille toutes puissances → grille de la puissance `kva` ; grille d'une seule puissance : telle quelle si c'est la
 * bonne. null si l'offre n'existe pas à cette puissance. */
export function pourLaPuissance(donnees, kva) {
  if (donnees.puissance_kva !== undefined) return Number(donnees.puissance_kva) === Number(kva) ? donnees : null;
  const periodes = [];
  for (const p of donnees.periodes) {
    const abonnements = Object.fromEntries(Object.entries(p.abonnement_an).map(([k, v]) => [Number(k), v]));
    if (Number(kva) in abonnements) periodes.push({ ...p, abonnement_an: abonnements[Number(kva)] });
  }
  return periodes.length ? { ...donnees, puissance_kva: kva, periodes } : null;
}

/** Puissances (kVA) proposées par une grille. */
export function puissances(donnees) {
  if (donnees.puissance_kva !== undefined) return [Number(donnees.puissance_kva)];
  const s = new Set();
  for (const p of donnees.periodes) for (const k of Object.keys(p.abonnement_an)) s.add(Number(k));
  return [...s].sort((a, b) => a - b);
}

/** Objet lu → grille prête pour le calcul (dates en jours, prix TTC). */
export function lireGrille(donnees) {
  const periodes = donnees.periodes.map((p) => ({
    debut: date(p.debut),
    fin: date(p.fin),
    abonnement_an: ttc(p.abonnement_an),
    kwh: Object.fromEntries(Object.entries(p.kwh).map(([c, v]) => [c, ttc(v)])),
    source: p.source ?? "",
    note: p.note ?? "",
  })).sort((a, b) => a.debut - b.debut);
  return {
    offre: donnees.offre, nom: donnees.nom ?? donnees.offre, puissance_kva: Number(donnees.puissance_kva), periodes,
    // la première période vaut aussi avant son début (offre récente, prix antérieurs inconnus : comparaison « comme
    // si » elle avait été souscrite à ce prix ; l'interface le signale)
    retroactif: Boolean(donnees.retroactif),
  };
}

export function periode(g, n) {
  for (const p of g.periodes) if (p.debut <= n && (p.fin === null || n <= p.fin)) return p;
  if (g.retroactif && g.periodes.length && n < g.periodes[0].debut) return g.periodes[0];
  return null;
}

/** Jours de [debut, fin] qu'aucune période ne couvre (grille qui commence après le début, trou…). */
export function joursSansTarif(g, debut, fin) {
  const jours = [];
  for (let n = debut; n <= fin; n++) if (periode(g, n) === null) jours.push(n);
  return jours;
}

/** Début de la première grille si elle est appliquée avant ce début pour un calcul qui commence le jour n. */
export function appliqueeAvant(g, n) {
  return g.retroactif && g.periodes.length && n < g.periodes[0].debut ? g.periodes[0].debut : null;
}

/** Chevauchements, trous entre périodes, cadrans différents d'une période à l'autre. */
export function verifierGrille(g) {
  const problemes = [];
  for (let i = 0; i + 1 < g.periodes.length; i++) {
    const a = g.periodes[i], b = g.periodes[i + 1];
    if (a.fin === null || a.fin >= b.debut) {
      problemes.push(`${g.offre} : la période du ${iso(a.debut)} chevauche celle du ${iso(b.debut)}`);
    } else if (a.fin + 1 !== b.debut) {
      problemes.push(`${g.offre} : aucun tarif du ${iso(a.fin + 1)} au ${iso(b.debut - 1)}`);
    }
    if (Object.keys(a.kwh).sort().join() !== Object.keys(b.kwh).sort().join()) {
      problemes.push(`${g.offre} : cadrans différents entre le ${iso(a.debut)} et le ${iso(b.debut)}`);
    }
  }
  return problemes;
}
