// EDF Zen Week-End Plus, option WE + jour choisi (Base), de 6 à 36 kVA (pas de 3 kVA).
// Prix TTC en euros (EDF ne publie pas le HT) : abonnement par an selon la puissance (kVA: €), énergie par kWh.
// Abonnement annuel = prix mensuel de la grille EDF × 12. Offre de marché : prix révisables deux fois par an ; pas de
// mise à jour automatique (nouvelle grille = nouvelle période saisie à la main, avec sa source).
// retroactif : prix antérieurs au 15/09/2026 non publiés ; la grille est appliquée aussi avant, comme pour Zen
// Estival, et l'app le signale.
export default {
  offre: "zen_week_end_plus",
  nom: "EDF Zen Week-End Plus, option WE + jour choisi (offre de marché)",
  retroactif: true,
  periodes: [
    {
      debut: "2026-09-15",
      fin: null,
      abonnement_an: {
        "6": 190.32,
        "9": 238.56,
        "12": 285.12,
        "15": 328.8,
        "18": 373.68,
        "24": 469.68,
        "30": 557.64,
        "36": 646.56
      },
      kwh: {"semaine": 0.2259, "reduit": 0.1691},
      source: "EDF, grille de prix « Zen Week-End Plus » applicable à compter du 15/09/2026 pour toute nouvelle souscription (https://particulier.edf.fr/content/dam/2-Actifs/Documents/Offres/grille-prix-zen-week-end-plus.pdf)"
    }
  ]
};
