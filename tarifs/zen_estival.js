// EDF Zen Estival (offre de marché : prix fixés librement par EDF, révisables deux fois par an), toutes puissances.
// Prix TTC en euros (EDF ne publie pas le HT) : abonnement par an selon la puissance (kVA: €), énergie par kWh.
// Abonnement annuel = prix mensuel de la grille EDF × 12.
// Pas de mise à jour automatique : nouvelle grille EDF = nouvelle période saisie à la main (fermer la précédente
// avec `fin`), avec sa source.
// retroactif : la première période s'applique aussi avant son début. L'offre date de 2026 et ses prix antérieurs au
// 15/09/2026 ne sont pas publiés ; pour comparer sur une année entière (il faut un été pour juger cette offre), elle
// est chiffrée partout au prix de cette grille, « comme si » elle avait été souscrite à ce prix. L'app le signale.
export default {
  offre: "zen_estival",
  nom: "EDF Zen Estival (offre de marché)",
  retroactif: true,
  periodes: [
    {
      debut: "2026-09-15",
      fin: null,
      abonnement_an: {
        "3": 145.56,
        "6": 190.32,
        "9": 238.56,
        "12": 285.12,
        "15": 328.8,
        "18": 373.68,
        "24": 469.68,
        "30": 557.64,
        "36": 646.56
      },
      kwh: {
        hsc_ete: 0.0991,
        hc_ete: 0.1405,
        hp_ete: 0.1588,
        hsc_hiver: 0.1992,
        hc_hiver: 0.2131,
        hp_hiver: 0.2722
      },
      source: "EDF, grille de prix « Zen Estival » applicable à compter du 15/09/2026 pour toute nouvelle souscription (https://particulier.edf.fr/content/dam/2-Actifs/Documents/Offres/grille-prix-zen-estival.pdf)"
    }
  ]
};
