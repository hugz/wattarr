// Consommation jour par jour, comme sur l'espace client EDF : ce que le Linky a compté et ce que ça aurait coûté
// avec une offre donnée, cadran par cadran, d'après la définition de l'offre (moteur/offres.js).
//
// Jour civil (heure de Paris), de minuit à minuit : quand le calendrier de l'offre commence plus tard (Tempo à 6h,
// EJP à 1h), le début de la nuit suit la valeur de la veille.

import { CATALOGUE } from "./catalogue.js";
import { simuler } from "./couts.js";
import { cadranA, plagesAu, repartition, valeurDuJour } from "./offres.js";
import { periode } from "./tarifs.js";
import { deIso, heuresDuJour, JOUR_MS, local } from "./temps.js";

export const kwhJour = (j) => { let s = 0; for (const p of j.postes.values()) s += p.kwh; return s; };
export const eurosJour = (j) => { let s = 0; for (const p of j.postes.values()) s += p.euros; return s; };
export const totalJour = (j) => eurosJour(j) + j.abonnement;
export const complet = (j) => j.heures > 0 && j.retenues === j.heures;

/** Un jour par jour civil de `debut` à `fin` inclus, même sans données (alors vide), au prix de `offre`. */
export function jours(heures, offre, grille, calendriers, debut, fin, hc = null) {
  // marge d'un jour (en jours UTC, comme le calcul de référence) : les heures proches des bornes
  const proches = heures.filter((h) => {
    const n = Math.floor(h.debut / JOUR_MS);
    return debut - 1 <= n && n <= fin + 1;
  });
  const sim = simuler(proches, new Map([[offre, grille]]), calendriers, debut, fin, { hc, parJour: true });
  const o = CATALOGUE.get(offre);
  const resultat = new Map();
  for (let n = debut; n <= fin; n++) {
    resultat.set(n, {
      jour: n, offre, valeur: o.calendrier ? valeurDuJour(o.calendrier, n, calendriers) : null, postes: new Map(),
      abonnement: 0, heures: heuresDuJour(n), retenues: 0, estimees: 0, phases: [],
    });
  }
  for (const [cle, c] of sim.couts.get(offre) ?? new Map()) {
    const j = resultat.get(deIso(cle));
    j.postes = new Map(c.postes);
    j.abonnement = c.abonnement;
  }
  // heures chiffrées : même règle que la simulation (prix connu ce jour-là, jour du calendrier connu)
  const retenues = new Map();
  for (const h of proches) {
    const n = local(h.debut).jour;
    const j = resultat.get(n);
    if (!j) continue;
    const p = periode(grille, n);
    const parts = repartition(o, h.debut, calendriers, plagesAu(hc, n));
    if (p === null || parts === null || parts.some(([c]) => !(c in p.kwh))) continue;
    j.retenues += 1;
    j.estimees += h.estimee ? 1 : 0;
    if (!retenues.has(n)) retenues.set(n, []);
    retenues.get(n).push(h);
  }
  for (const j of resultat.values()) {
    j.phases = phases(j.jour, retenues.get(j.jour) ?? [], offre, grille, calendriers, plagesAu(hc, j.jour));
  }
  return [...resultat.values()];
}

/** Les moments de la journée et leur cadran, de minuit à minuit, sans consommation (par demi-heure, regroupées). */
export function decoupage(offre, n, calendriers, plages) {
  const o = CATALOGUE.get(offre);
  const morceaux = [];
  for (let m = 0; m < 1440; m += 30) {
    const cadran = cadranA(o, n, m, calendriers, plages);
    const dernier = morceaux.at(-1);
    if (dernier && dernier.cadran === cadran) dernier.fin = m + 30;
    else morceaux.push({ debut: m, fin: m + 30, cadran, kwh: 0, euros: 0 });
  }
  return morceaux;
}

/** Consommation et coût de chaque moment de la journée ; une heure à cheval sur deux moments est répartie au
 * prorata, comme dans le calcul des coûts. `heures` : les heures chiffrées du jour. */
export function phases(n, heures, offre, grille, calendriers, plages) {
  const morceaux = decoupage(offre, n, calendriers, plages);
  const tarif = periode(grille, n);
  for (const h of heures) {
    const m = local(h.debut).minute;
    for (const p of morceaux) {
      const recouvrement = Math.max(0, Math.min(m + 60, p.fin) - Math.max(m, p.debut)) / 60;
      if (recouvrement && h.kwh) {
        const kwh = h.kwh * recouvrement;
        p.kwh += kwh;
        if (tarif && p.cadran in tarif.kwh) p.euros += kwh * tarif.kwh[p.cadran];
      }
    }
  }
  return morceaux;
}
