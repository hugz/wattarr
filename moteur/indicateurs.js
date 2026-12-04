// Indicateurs de la période : consommation, part en heures creuses du compteur, heures mesurées, chiffres Tempo.

import { CATALOGUE } from "./catalogue.js";
import { cout } from "./couts.js";
import { partCreuse, plagesAu } from "./offres.js";
import { cleMois, HEURE, local, minuit } from "./temps.js";

const ratio = (a, b) => (b ? a / b : null);

/** Heures du jour `debut` 0h au jour `fin` 24h, heure de Paris (changements d'heure compris). */
export function heuresAttendues(debut, fin) {
  return Math.round((minuit(fin + 1) - minuit(debut)) / HEURE);
}

export function energie(heures, debut, fin, hc = null) {
  const e = { kwh: 0, kwh_hc: 0, heures_mesurees: 0, heures_attendues: heuresAttendues(debut, fin) };
  for (const h of heures) {
    const l = local(h.debut);
    if (debut <= l.jour && l.jour <= fin) {
      e.heures_mesurees += 1;
      e.kwh += h.kwh;
      e.kwh_hc += h.kwh * partCreuse(l.minute, plagesAu(hc, l.jour));
    }
  }
  e.part_heures_creuses = ratio(e.kwh_hc, e.kwh);
  e.couverture = ratio(e.heures_mesurees, e.heures_attendues);
  return e;
}

/** Consommation mesurée de chaque mois (heure de Paris) de la période : Map « 2026-03 » → kWh, mois dans l'ordre,
 * un mois sans aucune mesure absent. */
export function consommationParMois(heures, debut, fin) {
  const parMois = new Map();
  for (const h of heures) {
    const l = local(h.debut);
    if (l.jour < debut || l.jour > fin) continue;
    const cle = cleMois(l.jour);
    parMois.set(cle, (parMois.get(cle) ?? 0) + h.kwh);
  }
  return new Map([...parMois].sort(([x], [y]) => (x < y ? -1 : 1)));
}

/** Jours de chaque couleur, coût par cadran et des jours rouges ; null si Tempo ne fait pas partie des offres. */
export function tempo(sim, calendriers) {
  if (!sim.offres.includes("tempo")) return null;
  const couleurs = calendriers.tempo;
  const jours = Object.fromEntries(CATALOGUE.get("tempo").calendrier.valeurs.map((c) => [c, 0]));
  for (let n = sim.debut; n <= sim.fin; n++) {
    const c = couleurs?.get(n);
    if (c !== undefined) jours[c] += 1;
  }
  const c = cout(sim, "tempo");
  const postes = new Map([...c.postes.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, p]) => [k, [p.kwh, p.euros]]));
  let rougeKwh = 0, rougeEuros = 0;
  for (const [k, p] of c.postes) {
    if (k.startsWith("rouge")) { rougeKwh += p.kwh; rougeEuros += p.euros; }
  }
  return { jours, postes, rouge_kwh: rougeKwh, rouge_euros: rougeEuros };
}
