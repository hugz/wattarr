// Définition d'une offre (voir LISEZMOI.md dans ce dossier). Les prix sont dans tarifs/zen_week_end_hc.js.
// Option « Heures Creuses + WE » : en semaine, heures pleines et heures creuses du compteur ; le samedi, le dimanche
// et les jours fériés nationaux, prix réduit toute la journée (le même que les heures creuses de la semaine).
export default {
  code: "zen_week_end_hc",
  ordre: 61,
  nom: "Zen Week-End HC",
  nom_complet: "EDF Zen Week-End (option Heures Creuses + WE)",
  fournisseur: "EDF",
  couleur: "#a87b16",
  calendrier: {"nom": "week_end", "valeurs": ["semaine", "reduit"], "libelles": {"reduit": "week-end ou jour férié"}},
  cadrans: {
    hc_semaine: {
      libelle: "Creuses semaine",
      titre: "Heures creuses",
      sous_titre: "Zen Week-End, semaine",
      moment: "heures creuses",
      creux: true
    },
    hp_semaine: {
      libelle: "Pleines semaine",
      titre: "Heures pleines",
      sous_titre: "Zen Week-End, semaine",
      moment: "heures pleines"
    },
    week_end: {
      libelle: "Week-end et fériés",
      titre: "Week-end et fériés",
      sous_titre: "Zen Week-End",
      moment: "prix réduit",
      creux: true
    }
  },
  regles: [{"si": {"jour": "reduit"}, "defaut": "week_end"}, {"defaut": "hp_semaine", "compteur": "hc_semaine"}],
  frises: [
    {
      titre: "Zen Week-End, en semaine",
      sous_titre: "heures creuses du compteur ; samedi, dimanche et jours fériés : prix réduit toute la journée (option Base : un prix en semaine, un prix réduit)",
      jour: "2026-01-15",
      calendrier: {"veille": "semaine", "jour": "semaine"}
    }
  ]
};
