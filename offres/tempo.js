// Définition d'une offre (voir LISEZMOI.md dans ce dossier). Les prix sont dans tarifs/.
// Couleur du jour (RTE) valable de 6h à 6h le lendemain ; heures creuses 22h-6h partout en France.
export default {
  code: "tempo",
  ordre: 30,
  nom: "Tempo",
  nom_complet: "Tarif Bleu Tempo",
  fournisseur: "EDF",
  couleur: "#f47230",
  cre: {
    fichier: "Option_Tempo.csv",
    colonnes: {
      bleu_hc: "PART_VARIABLE_HCBleu_",
      bleu_hp: "PART_VARIABLE_HPBleu_",
      blanc_hc: "PART_VARIABLE_HCBlanc_",
      blanc_hp: "PART_VARIABLE_HPBlanc_",
      rouge_hc: "PART_VARIABLE_HCRouge_",
      rouge_hp: "PART_VARIABLE_HPRouge_"
    }
  },
  calendrier: {
    nom: "tempo",
    debut_journee: "06:00",
    valeurs: ["bleu", "blanc", "rouge"],
    couleurs: {"bleu": "#257de0", "blanc": "#a6a6a6", "rouge": "#ec4647"},
    inconnu: "couleur Tempo inconnue",
    libelles: {"bleu": "jour bleu", "blanc": "jour blanc", "rouge": "jour rouge"}
  },
  note_jour: "En Tempo, de minuit à 6h, c'est la journée de la veille (sa couleur, en heures creuses).",
  cadrans: {
    bleu_hc: {
      libelle: "Bleu HC",
      titre: "Jour bleu",
      sous_titre: "heures creuses",
      moment: "heures creuses",
      couleur: "#257de0",
      creux: true
    },
    bleu_hp: {
      libelle: "Bleu HP",
      titre: "Jour bleu",
      sous_titre: "heures pleines",
      moment: "heures pleines",
      couleur: "#257de0"
    },
    blanc_hc: {
      libelle: "Blanc HC",
      titre: "Jour blanc",
      sous_titre: "heures creuses",
      moment: "heures creuses",
      couleur: "#a6a6a6",
      creux: true
    },
    blanc_hp: {
      libelle: "Blanc HP",
      titre: "Jour blanc",
      sous_titre: "heures pleines",
      moment: "heures pleines",
      couleur: "#a6a6a6"
    },
    rouge_hc: {
      libelle: "Rouge HC",
      titre: "Jour rouge",
      sous_titre: "heures creuses",
      moment: "heures creuses",
      couleur: "#ec4647",
      creux: true
    },
    rouge_hp: {
      libelle: "Rouge HP",
      titre: "Jour rouge",
      sous_titre: "heures pleines",
      moment: "heures pleines",
      couleur: "#ec4647"
    }
  },
  regles: [
    {"si": {"jour": "bleu"}, "defaut": "bleu_hp", "plages": {"22:00-06:00": "bleu_hc"}},
    {"si": {"jour": "blanc"}, "defaut": "blanc_hp", "plages": {"22:00-06:00": "blanc_hc"}},
    {"si": {"jour": "rouge"}, "defaut": "rouge_hp", "plages": {"22:00-06:00": "rouge_hc"}}
  ],
  frises: [
    {
      titre: "Tempo",
      sous_titre: "toute l'année, fixé par l'offre",
      jour: "2026-01-15",
      calendrier: {"veille": "bleu", "jour": "bleu"}
    }
  ]
};
