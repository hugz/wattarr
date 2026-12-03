// Définition d'une offre (voir LISEZMOI.md dans ce dossier). Les prix sont dans tarifs/.
// Heures creuses : celles du compteur (réglages), éventuellement saisonnalisées.
export default {
  code: "hphc",
  ordre: 20,
  nom: "HP/HC",
  nom_complet: "Tarif Bleu Heures creuses",
  fournisseur: "EDF",
  couleur: "#9b6ad6",
  cre: {"fichier": "Option_HPHC.csv", "colonnes": {"hc": "PART_VARIABLE_HC_", "hp": "PART_VARIABLE_HP_"}},
  cadrans: {
    hc: {
      libelle: "Heures creuses",
      titre: "Heures creuses",
      sous_titre: "tarif HP/HC",
      moment: "heures creuses",
      creux: true
    },
    hp: {
      libelle: "Heures pleines",
      titre: "Heures pleines",
      sous_titre: "tarif HP/HC",
      moment: "heures pleines"
    }
  },
  regles: [{"defaut": "hp", "compteur": "hc"}]
};
