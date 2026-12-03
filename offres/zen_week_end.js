// Définition d'une offre (voir LISEZMOI.md dans ce dossier). Les prix sont dans tarifs/zen_week_end.js.
// Option « Week-End » : un prix en semaine, un prix réduit le samedi, le dimanche et les jours fériés nationaux
// (de 0h à minuit). Option heures creuses : offre zen_week_end_hc.
export default {
  code: "zen_week_end",
  ordre: 60,
  nom: "Zen Week-End",
  nom_complet: "EDF Zen Week-End (option Week-End)",
  fournisseur: "EDF",
  couleur: "#e0a526",
  calendrier: {"nom": "week_end", "valeurs": ["semaine", "reduit"], "libelles": {"reduit": "week-end ou jour férié"}},
  cadrans: {
    semaine: {"libelle": "Heures semaine", "titre": "Heures semaine", "sous_titre": "Zen Week-End", "moment": "semaine"},
    week_end: {
      libelle: "Week-end et fériés",
      titre: "Week-end et fériés",
      sous_titre: "Zen Week-End",
      moment: "prix réduit",
      creux: true
    }
  },
  regles: [{"si": {"jour": "reduit"}, "defaut": "week_end"}, {"defaut": "semaine"}]
};
