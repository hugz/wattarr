// Définition d'une offre (voir LISEZMOI.md dans ce dossier). Les prix sont dans tarifs/.
export default {
  code: "base",
  ordre: 10,
  nom: "Base",
  nom_complet: "Tarif Bleu Base",
  fournisseur: "EDF",
  couleur: "#257de0",
  cre: {"fichier": "Option_Base.csv", "colonnes": {"base": "PART_VARIABLE_"}},
  cadrans: {"base": {"libelle": "Base", "titre": "Base", "sous_titre": "toutes heures", "moment": "toutes heures"}},
  regles: [{"defaut": "base"}],
  frises: [{"titre": "Base", "sous_titre": "un seul prix", "jour": "2026-01-15"}]
};
