// Définition d'une offre (voir LISEZMOI.md dans ce dossier). Les prix sont dans tarifs/ejp.js.
// 22 jours de pointe par hiver (1er novembre - 31 mars), annoncés la veille : pointe de 7h à 1h le lendemain.
// Journée EJP comptée de 1h à 1h : l'heure de 0h à 1h suit la veille ; de 1h à 7h, toujours prix normal.
export default {
  code: "ejp",
  ordre: 50,
  nom: "EJP",
  nom_complet: "Tarif Bleu EJP",
  fournisseur: "EDF",
  couleur: "#d4479b",
  fermee: "depuis 1998",
  calendrier: {
    nom: "ejp",
    debut_journee: "01:00",
    valeurs: ["normal", "pointe"],
    mois: [11, 12, 1, 2, 3],
    hors_saison: "normal",
    inconnu: "jour EJP inconnu",
    libelles: {"pointe": "jour EJP"}
  },
  note_jour: "En EJP, de minuit à 1h, c'est la journée de la veille (la pointe d'un jour EJP finit à 1h).",
  cadrans: {
    normal: {
      libelle: "Prix normal",
      titre: "Prix normal",
      sous_titre: "tarif EJP",
      moment: "prix normal",
      creux: true
    },
    pointe: {"libelle": "Pointe EJP", "titre": "Pointe EJP", "sous_titre": "jour EJP, 7h – 1h", "moment": "pointe"}
  },
  regles: [{"si": {"jour": "pointe"}, "defaut": "pointe", "plages": {"01:00-07:00": "normal"}}, {"defaut": "normal"}],
  frises: [
    {
      titre: "EJP, jour de pointe",
      sous_titre: "22 jours par hiver (1er novembre – 31 mars), de 7h à 1h le lendemain ; les autres jours, prix normal toute la journée",
      jour: "2026-01-15",
      calendrier: {"veille": "normal", "jour": "pointe"}
    }
  ]
};
