// Définition d'une offre (voir LISEZMOI.md dans ce dossier). Les prix sont dans tarifs/zen_week_end_plus.js.
// Option « WE + jour choisi » : prix réduit le samedi, le dimanche, les jours fériés nationaux et un jour de semaine
// choisi (lundi, mercredi ou vendredi : réglage `jour_choisi`), de 0h à minuit ; un prix les autres jours.
export default {
  code: "zen_week_end_plus",
  ordre: 70,
  nom: "Zen Week-End Plus",
  nom_complet: "EDF Zen Week-End Plus (option WE + jour choisi)",
  fournisseur: "EDF",
  couleur: "#5c6bc0",
  calendrier: {"nom": "week_end_plus", "valeurs": ["semaine", "reduit"], "libelles": {"reduit": "jour à prix réduit"}},
  cadrans: {
    semaine: {
      libelle: "Heures semaine",
      titre: "Heures semaine",
      sous_titre: "Zen Week-End Plus",
      moment: "semaine"
    },
    reduit: {
      libelle: "Week-end, fériés, jour choisi",
      titre: "Prix réduit",
      sous_titre: "week-end, férié ou jour choisi",
      moment: "prix réduit",
      creux: true
    }
  },
  regles: [{"si": {"jour": "reduit"}, "defaut": "reduit"}, {"defaut": "semaine"}]
};
