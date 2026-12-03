// Définition d'une offre (voir LISEZMOI.md dans ce dossier). Les prix sont dans tarifs/zen_week_end_plus_hc.js.
// Option « Heures Creuses + WE + jour choisi » : les autres jours, heures pleines et heures creuses du compteur ; le
// samedi, le dimanche, les jours fériés nationaux et le jour choisi (réglage `jour_choisi`), prix réduit toute la
// journée (le même que les heures creuses).
export default {
  code: "zen_week_end_plus_hc",
  ordre: 71,
  nom: "Zen Week-End Plus HC",
  nom_complet: "EDF Zen Week-End Plus (option Heures Creuses + WE + jour choisi)",
  fournisseur: "EDF",
  couleur: "#303f9f",
  calendrier: {"nom": "week_end_plus", "valeurs": ["semaine", "reduit"], "libelles": {"reduit": "jour à prix réduit"}},
  cadrans: {
    hc_semaine: {
      libelle: "Creuses semaine",
      titre: "Heures creuses",
      sous_titre: "Zen Week-End Plus, semaine",
      moment: "heures creuses",
      creux: true
    },
    hp_semaine: {
      libelle: "Pleines semaine",
      titre: "Heures pleines",
      sous_titre: "Zen Week-End Plus, semaine",
      moment: "heures pleines"
    },
    reduit: {
      libelle: "Week-end, fériés, jour choisi",
      titre: "Prix réduit",
      sous_titre: "week-end, férié ou jour choisi",
      moment: "prix réduit",
      creux: true
    }
  },
  regles: [{"si": {"jour": "reduit"}, "defaut": "reduit"}, {"defaut": "hp_semaine", "compteur": "hc_semaine"}],
  frises: [
    {
      titre: "Zen Week-End Plus, en semaine",
      sous_titre: "heures creuses du compteur ; samedi, dimanche, jours fériés et le jour choisi : prix réduit toute la journée",
      jour: "2026-01-15",
      calendrier: {"veille": "semaine", "jour": "semaine"}
    }
  ]
};
