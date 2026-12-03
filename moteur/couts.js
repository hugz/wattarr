// Coût de chaque offre pour la même consommation (celle du Linky), regroupé par mois ou par jour.
//
// * Énergie : prix TTC du cadran (selon la définition de l'offre, moteur/offres.js) de la période en vigueur le jour
//   civil de la consommation (heure de Paris). Une heure à cheval sur deux cadrans est répartie moitié-moitié.
// * Abonnement : comme sur la facture, montant annuel ÷ 12 par mois, au prorata des jours du mois couverts.
// * Une heure qu'une offre ne sait pas chiffrer (jour de calendrier inconnu, pas de tarif ce jour-là) est exclue pour
//   TOUTES les offres, pour comparer à périmètre égal ; leur nombre est rendu.

import { CATALOGUE } from "./catalogue.js";
import { joursInconnus, plagesAu, repartition } from "./offres.js";
import { periode } from "./tarifs.js";
import { amj, cleMois, iso, joursDuMois, jourLocal } from "./temps.js";

export function nouveauCout() {
  return { abonnement: 0, postes: new Map() }; // postes : cadran → {kwh, euros}
}

export function ajouter(cout, cadran, kwh, euros) {
  let p = cout.postes.get(cadran);
  if (!p) {
    p = { kwh: 0, euros: 0 };
    cout.postes.set(cadran, p);
  }
  p.kwh += kwh;
  p.euros += euros;
}

export function cumuler(cout, autre) {
  cout.abonnement += autre.abonnement;
  for (const [c, p] of autre.postes) ajouter(cout, c, p.kwh, p.euros);
  return cout;
}

export const kwhDe = (c) => { let s = 0; for (const p of c.postes.values()) s += p.kwh; return s; };
export const energieDe = (c) => { let s = 0; for (const p of c.postes.values()) s += p.euros; return s; };
export const totalDe = (c) => c.abonnement + energieDe(c);

/** Coût d'une offre : pour une clé (mois « 2026-03 » ou jour « 2026-03-29 »), ou sur toute la période. */
export function cout(sim, offre, cle = null) {
  const parCle = sim.couts.get(offre) ?? new Map();
  if (cle !== null) return parCle.get(cle) ?? nouveauCout();
  const total = nouveauCout();
  for (const c of parCle.values()) cumuler(total, c);
  return total;
}

/** Clés (mois ou jours) de la simulation, triées. */
export function cles(sim) {
  const s = new Set();
  for (const parCle of sim.couts.values()) for (const k of parCle.keys()) s.add(k);
  return [...s].sort();
}

/**
 * `grilles` : Map offre → grille (les offres à chiffrer) ; `calendriers` : {nom: Map(jour → valeur)} ;
 * `hc` : heures creuses du compteur ({plages, plages_ete}), 22h-6h si null ; `parJour` : clés par jour au lieu de
 * par mois.
 */
export function simuler(heures, grilles, calendriers, debut, fin, { hc = null, parJour = false } = {}) {
  const cleDe = parJour ? iso : cleMois;
  const inconnus = new Map();
  const sim = { debut, fin, offres: [...grilles.keys()], couts: new Map(), heures_retenues: 0, heures_exclues: 0, problemes: [] };
  const coutDe = (offre, cle) => {
    let parCle = sim.couts.get(offre);
    if (!parCle) sim.couts.set(offre, (parCle = new Map()));
    let c = parCle.get(cle);
    if (!c) parCle.set(cle, (c = nouveauCout()));
    return c;
  };

  for (let n = debut; n <= fin; n++) { // abonnement, jour par jour
    const cle = cleDe(n);
    const { a, m } = amj(n);
    const jdm = joursDuMois(a, m);
    for (const [offre, g] of grilles) {
      const p = periode(g, n);
      if (p === null) {
        const { j } = amj(n);
        sim.problemes.push(`${offre} : aucun tarif le ${String(j).padStart(2, "0")}/${String(m).padStart(2, "0")}/${a}`);
        continue;
      }
      coutDe(offre, cle).abonnement += p.abonnement_an / 12 / jdm;
    }
  }

  for (const h of heures) { // énergie, heure par heure
    const n = jourLocal(h.debut);
    if (n < debut || n > fin) continue;
    const prix = new Map();
    const plages = plagesAu(hc, n);
    for (const [offre, g] of grilles) {
      const o = CATALOGUE.get(offre);
      const p = periode(g, n);
      const parts = repartition(o, h.debut, calendriers, plages);
      if (parts === null) {
        let s = inconnus.get(offre);
        if (!s) inconnus.set(offre, (s = new Set()));
        for (const j of joursInconnus(o, h.debut, calendriers)) s.add(j);
      }
      if (p === null || parts === null || parts.some(([c]) => !(c in p.kwh))) continue;
      prix.set(offre, parts.map(([c, x]) => [c, x, p.kwh[c]]));
    }
    if (prix.size !== grilles.size) {
      sim.heures_exclues += 1;
      continue;
    }
    sim.heures_retenues += 1;
    const cle = cleDe(n);
    for (const [offre, cadrans] of prix) {
      for (const [cadran, part, ttc] of cadrans) ajouter(coutDe(offre, cle), cadran, h.kwh * part, h.kwh * part * ttc);
    }
  }
  for (const [offre, jours] of inconnus) {
    const cal = CATALOGUE.get(offre).calendrier;
    const liste = [...jours].sort((a, b) => a - b);
    const fr = (x) => iso(x).split("-").reverse().join("/");
    sim.problemes.push(`${cal.inconnu} pour ${liste.length} jour(s) (du ${fr(liste[0])} au ${fr(liste.at(-1))}) : heures exclues`);
  }
  return sim;
}
