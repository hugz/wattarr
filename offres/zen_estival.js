// Définition d'une offre (voir LISEZMOI.md dans ce dossier). Les prix sont dans tarifs/zen_estival.js.
// Plages fixées par l'offre, les mêmes tous les jours, quelles que soient celles du compteur.
export default {
  code: "zen_estival",
  ordre: 40,
  nom: "Zen Estival",
  nom_complet: "EDF Zen Estival",
  fournisseur: "EDF",
  couleur: "#2eb6d4",
  cadrans: {
    hsc_ete: {
      libelle: "Super creuses été",
      titre: "Heures super creuses",
      sous_titre: "Zen Estival, été",
      moment: "heures super creuses",
      creux: true
    },
    hc_ete: {
      libelle: "Creuses été",
      titre: "Heures creuses",
      sous_titre: "Zen Estival, été",
      moment: "heures creuses",
      creux: true
    },
    hp_ete: {
      libelle: "Pleines été",
      titre: "Heures pleines",
      sous_titre: "Zen Estival, été",
      moment: "heures pleines"
    },
    hsc_hiver: {
      libelle: "Super creuses hiver",
      titre: "Heures super creuses",
      sous_titre: "Zen Estival, hiver",
      moment: "heures super creuses",
      creux: true
    },
    hc_hiver: {
      libelle: "Creuses hiver",
      titre: "Heures creuses",
      sous_titre: "Zen Estival, hiver",
      moment: "heures creuses",
      creux: true
    },
    hp_hiver: {
      libelle: "Pleines hiver",
      titre: "Heures pleines",
      sous_titre: "Zen Estival, hiver",
      moment: "heures pleines"
    }
  },
  regles: [
    {"si": {"saison": "ete"}, "defaut": "hp_ete", "plages": {"11:00-18:00": "hsc_ete", "22:00-07:00": "hc_ete"}},
    {
      si: {"saison": "hiver"},
      defaut: "hp_hiver",
      plages: {"22:00-07:00": "hsc_hiver", "11:00-18:00": "hc_hiver"}
    }
  ],
  frises: [
    {
      titre: "Zen Estival, hiver",
      sous_titre: "1er novembre – 31 mars, fixé par l'offre",
      jour: "2026-01-15"
    },
    {
      titre: "Zen Estival, été",
      sous_titre: "1er avril – 31 octobre, fixé par l'offre",
      jour: "2026-07-15"
    }
  ]
};
