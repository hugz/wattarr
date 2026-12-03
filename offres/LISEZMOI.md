# Ajouter une offre

Une offre = **deux fichiers et deux lignes**, sans toucher au code :

1. `offres/<code>.js` : la définition (ce fichier-ci explique le format), inscrite dans `offres/index.js` ;
2. sa grille de prix :
   - offre de marché ou grille relevée à la main : `tarifs/<code>.js`, toutes puissances dans un seul fichier
     (modèle : `tarifs/zen_estival.js`), inscrite dans `tarifs/index.js` ;
   - tarif réglementé publié par la CRE : un bloc `cre` dans la définition suffit, les prix se mettent à jour tout
     seuls (`outils/maj-donnees.mjs`).

Puis `node --test tests/` : chaque offre y est vérifiée automatiquement (`tests/catalogue.test.mjs` : cadrans déclarés
et utilisés, prix pour chaque cadran et chaque période, sources renseignées, chaque heure de l'année chiffrable,
frises, couleurs). Enfin, republier le site (ou reconstruire l'image Docker).

Le calcul, le jour par jour, les couleurs, les frises des réglages et le texte de l'assistant en découlent.

## Définition : `offres/<code>.js`

```js
// Une ligne de commentaire pour dire d'où viennent les règles (page de l'offre, date).
export default {
  code: "total_heures_eco",       // = nom du fichier ; minuscules, chiffres, « _ »
  ordre: 80,                      // place dans les listes (Base 10, HP/HC 20, Tempo 30, Zen Estival 40, EJP 50…)
  nom: "Heures Éco",              // court, pour l'écran
  nom_complet: "TotalEnergies Heures Éco",
  fournisseur: "TotalEnergies",
  couleur: "#e0a526",             // une couleur par offre, distincte des autres (et du vert/rouge des écarts)
  note_jour: "",                  // facultatif : note sous la carte du jour par jour
  fermee: "",                     // facultatif : offre plus souscriptible, ex. "depuis 1998" (signalée à l'écran)
  cadrans: {                      // les postes de prix, dans l'ordre d'affichage
    hc: { libelle: "Heures creuses", titre: "Heures creuses", sous_titre: "Heures Éco", moment: "heures creuses", creux: true },
    hp: { libelle: "Heures pleines", titre: "Heures pleines", sous_titre: "Heures Éco", moment: "heures pleines" },
  },
  regles: [                       // essayées dans l'ordre : la première dont le `si` convient s'applique
    { si: { jours_semaine: ["sam", "dim"] }, defaut: "hc" },          // tout le week-end en heures creuses
    { defaut: "hp", plages: { "23:00-07:00": "hc" } },                // en semaine
  ],
  frises: [                       // exemples de journée, affichés dans l'assistant et dans Réglages
    { titre: "Heures Éco, semaine", sous_titre: "fixé par l'offre", jour: "2026-01-14" },
    { titre: "Heures Éco, week-end", sous_titre: "fixé par l'offre", jour: "2026-01-17" },
  ],
};
```

- **cadrans** : `libelle` (listes), `titre` / `sous_titre` (carte du jour), `moment` (frises), `creux: true` = moment
  le moins cher (plus clair dans les barres, hachuré dans les frises), `couleur` (facultatif ; sinon celle de l'offre).
- **règles** : `si` (facultatif) combine `saison` (`ete` = 1er avril – 31 octobre, `hiver`), `mois: [11, 12]`,
  `jours_semaine: ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"]`, `jour: <valeur du calendrier>`. `plages` :
  plages horaires à la demi-heure (`"22:00-06:00"` passe minuit). `compteur: "hc"` : les heures creuses **du compteur**
  (réglages du visiteur) vont dans ce cadran (offres « heures creuses » classiques). `defaut` : le reste de la journée.
- **calendrier** (offres à jours spéciaux, comme Tempo ou EJP) :

  ```js
  calendrier: {
    nom: "ejp",                   // source des jours (voir plus bas)
    debut_journee: "01:00",       // la valeur d'un jour vaut de 1h à 1h le lendemain (Tempo : "06:00")
    valeurs: ["normal", "pointe"],
    mois: [11, 12, 1, 2, 3],      // facultatif : hors de ces mois, le jour vaut `hors_saison`
    hors_saison: "normal",
    couleurs: {},                 // facultatif : couleur des barres selon la valeur du jour (Tempo)
    libelles: { pointe: "jour EJP" },   // ajouté au titre de la carte du jour
    inconnu: "jour EJP inconnu",        // message quand des jours manquent (heures exclues pour toutes les offres)
  },
  ```

  Calendriers existants : `tempo`, `ejp` (jours publiés, relevés par `outils/maj-donnees.mjs`), `week_end` (samedi,
  dimanche, jours fériés nationaux) et `week_end_plus` (les mêmes + le jour choisi dans les réglages), valeurs
  `semaine` / `reduit`, calculés sans source extérieure (`moteur/calcul.js`, fonction `calendriers`).
- **cre** (seulement les tarifs réglementés publiés par la CRE) : `fichier` (CSV de l'open data) et `colonnes`
  (cadran → colonne du prix, sans « HT »/« TTC »).

## Prix : `tarifs/<code>.js`

```js
// Source, date, choix éventuels, en commentaire d'en-tête.
export default {
  offre: "total_heures_eco",
  nom: "TotalEnergies Heures Éco (offre de marché)",
  retroactif: true,               // facultatif : première période appliquée aussi avant son début (signalé à l'écran)
  periodes: [
    {
      debut: "2026-08-01",
      fin: null,                  // null = en vigueur ; fermer avec la veille de la période suivante
      abonnement_an: { 3: 120.0, 6: 150.0, 9: 180.0 },   // TTC par an, par puissance (kVA) proposée
      kwh: { hc: 0.17, hp: 0.22 },                       // TTC, les mêmes pour toutes les puissances
      source: "Grille tarifaire TotalEnergies du 01/08/2026 (lien)",
    },
  ],
};
```

Une offre absente d'une puissance n'a simplement pas cette puissance dans `abonnement_an` : elle n'est pas proposée
à cette puissance. Les prix sont TTC.

# Ajouter un format de fichier de consommation

Voir `moteur/formats/index.js` : un module de lecture qui rend la courbe (fin de chaque demi-heure, instant UTC en
millisecondes, puissance moyenne en W), une entrée dans `FORMATS`, un test avec un petit fichier d'exemple fabriqué
par le test, **sans aucune donnée personnelle**.
