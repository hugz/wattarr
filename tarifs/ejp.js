// EDF Tarif Bleu option EJP (Effacement Jours de Pointe), puissances 9 à 36 kVA (l'option n'existe pas en dessous).
// Prix TTC en euros : abonnement par an selon la puissance (kVA: €), énergie par kWh.
// Tarif réglementé, mais fermé aux nouveaux clients depuis 1998, et absent de l'open data de la CRE : grille saisie à
// la main d'après des relevés publiés (sources ci-dessous), sans mise à jour automatique. Nouvelle grille = nouvelle
// période saisie à la main (fermer la précédente avec `fin`), avec sa source.
// Cadrans : « normal » (toute l'année, et les jours EJP de 1h à 7h) ; « pointe » (22 jours EJP par hiver, du
// 1er novembre au 31 mars, de 7h à 1h le lendemain).
// retroactif : la première période s'applique aussi avant son début (prix antérieurs au 01/02/2025 non retrouvés avec
// leur abonnement). L'app le signale.
export default {
  offre: "ejp",
  nom: "EDF Tarif Bleu EJP (tarif réglementé, option fermée)",
  retroactif: true,
  periodes: [
    {
      debut: "2025-02-01",
      fin: "2025-07-31",
      abonnement_an: {"9": 206.4, "12": 246.0, "15": 286.56, "18": 324.96, "36": 569.04},
      kwh: {"normal": 0.1476, "pointe": 1.1038},
      source: "abonnement : Kelwatt, « ancienne grille » de l'article sur les tarifs d'août 2025 (https://www.kelwatt.fr/actu/nouveaux-tarifs-edf-aout-2025) ; kWh : https://www.fournisseurs-electricite.com/edf/tarifs/ejp/historique"
    },
    {
      debut: "2025-08-01",
      fin: "2026-01-31",
      abonnement_an: {"9": 231.87, "12": 276.43, "15": 321.7, "18": 365.68, "36": 639.8},
      kwh: {"normal": 0.1418, "pointe": 1.0867},
      source: "Kelwatt, tarifs EJP au 1er août 2025 (https://www.kelwatt.fr/actu/nouveaux-tarifs-edf-aout-2025), kWh confirmés par https://www.fournisseurs-electricite.com/edf/tarifs/ejp/historique"
    },
    {
      debut: "2026-02-01",
      fin: "2026-07-31",
      abonnement_an: {"9": 233.69, "12": 276.81, "15": 320.65, "18": 363.34, "36": 628.69},
      kwh: {"normal": 0.1781, "pointe": 0.344},
      source: "Selectra, d'après la délibération CRE 2026-06 (https://selectra.info/energie/actualites/marche/fin-bon-plan-ejp-perte-avantage-tarifaire-fevrier-2026), kWh confirmés par https://www.fournisseurs-electricite.com/edf/tarifs/ejp/historique"
    },
    {
      debut: "2026-08-01",
      fin: null,
      abonnement_an: {"9": 234.24, "12": 277.68, "15": 321.72, "18": 364.44, "36": 631.2},
      kwh: {"normal": 0.1789, "pointe": 0.4324},
      source: "https://www.fournisseurs-electricite.com/edf/tarifs/ejp/historique (Selectra donne les mêmes kWh et un abonnement à quelques centimes près)"
    }
  ]
};
