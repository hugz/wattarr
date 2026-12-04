# Wattarr

**Comparateur d'offres d'électricité.**

Quelle offre d'électricité aurait coûté le moins avec **ma** consommation ? Wattarr applique chaque offre à la même
consommation, heure par heure, celle que le compteur Linky a mesurée :

- **Base**, **HP/HC** et **Tempo** (tarifs réglementés d'EDF, historique officiel de la CRE, mis à jour tout seul) ;
- **Zen Estival** (offre de marché d'EDF, grille saisie d'après la grille de prix d'EDF) ;
- **EJP** (option réglementée fermée aux nouveaux clients, à partir de 9 kVA : grille et jours de pointe relevés à la
  main, hiver en cours mis à jour en ligne) ;
- **Zen Week-End** et **Zen Week-End Plus** (offres de marché d'EDF, options Base et heures creuses) : prix réduit le
  week-end et les jours fériés nationaux, et, pour Zen Week-End Plus, un jour de semaine choisi dans les réglages.

Il ne conseille rien : il constate et compare.

Les offres sont décrites par des fichiers de données (`offres/`, `tarifs/`) : en ajouter une, d'EDF ou d'un autre
fournisseur, ne demande pas de code (voir [`offres/LISEZMOI.md`](offres/LISEZMOI.md)).

## Ce qu'il faut

Un seul fichier : la consommation toutes les 30 minutes mesurée par le Linky, **au choix parmi deux formats**
(l'app reconnaît lequel au dépôt) :

- **espace client EDF** (*Ma consommation* → télécharger les données) : dans le zip téléchargé, prendre
  **`mes-puissances-atteintes-30min.csv`** ;
- **compte Enedis**, quel que soit le fournisseur : **`conso-courbe-30min_….csv`**. Le site d'Enedis ne donne la
  courbe de charge que semaine par semaine ; pour l'avoir en un seul fichier exploitable, suivre la procédure
  « Depuis Enedis » du [Comparateur d'abonnements d'électricité](https://comparateur-abonnements-electricite.fr/#fonctionnement),
  que nous remercions pour ce travail mis gracieusement à disposition. La collecte de la courbe de charge doit être
  activée dans le compte Enedis.

Un an de données, c'est l'idéal : il faut un été et un hiver pour juger les offres. Si les deux sont disponibles,
celui d'EDF est souvent plus complet (des jours peuvent manquer dans celui d'Enedis).

### Essayer sans fichier

Le bouton **« Essayer avec un exemple »** (dernière étape de l'assistant) montre les résultats avec la consommation
réelle d'un foyer : deux ans d'export de l'espace client EDF (9 kVA, heures creuses 22h – 6h), dans
[`exemple/`](exemple/). Le n° de compteur et le code postal, présents seulement dans le nom du fichier, y sont
remplacés par des 9. Ce fichier montre aussi le format attendu. En mode exemple, rien n'est gardé dans le
navigateur.

## Vos données ne quittent pas votre ordinateur

Wattarr est un **site statique** en JavaScript : **tout le calcul se fait dans votre navigateur**. Le fichier déposé
est lu sur place, **rien n'est envoyé à un serveur**.

Le fichier lui-même n'est jamais conservé : l'app n'en garde que les mesures (dates et puissances, sans n° de
compteur ni nom) et les réglages, dans le stockage de votre navigateur, pour les retrouver à la visite suivante. Un
bouton de l'onglet *Réglages* les efface. Le serveur ne contient que des données publiques : le code, les grilles
tarifaires, les couleurs Tempo, les jours EJP.

## En ligne

**[hugz.github.io/wattarr](https://hugz.github.io/wattarr/)** : publié par GitHub Pages
(`.github/workflows/publication.yml` : tests, mise à jour des données publiques toutes les 6 h, publication).

## Installation chez soi

### Avec Docker

Dans un dossier vide, créer un fichier `docker-compose.yaml` (modèle : [`docker-compose.exemple.yaml`](docker-compose.exemple.yaml)) :

```
mkdir donnees && sudo chown 1000:1000 donnees     # le conteneur n'est pas root
docker compose up -d --build
```

Puis ouvrir `http://<adresse de la machine>:8502`. Le conteneur sert le site et met à jour ses données publiques au
démarrage puis toutes les 6 h. Il peut être exposé sur internet derrière un proxy HTTPS : il ne reçoit jamais les
données des visiteurs.

### Sur un hébergeur de pages statiques

Le dépôt **est** le site : `index.html` à la racine, sans étape de construction (voir la tâche de publication sur
GitHub Pages pour la liste des fichiers publiés). Il suffit d'y ajouter les données publiques, à mettre à jour
plusieurs fois par jour (tâche planifiée) :

```
node outils/maj-donnees.mjs      # remplit donnees/ (Node ≥ 22, aucune dépendance)
```

À l'ouverture, un assistant en trois écrans :

1. **la puissance souscrite** (sur la facture) ;
2. **les heures creuses du compteur** (sur la facture) : une ou plusieurs plages, à la demi-heure, éventuellement
   **différentes l'hiver et l'été** (heures creuses saisonnalisées) ; des exemples d'EDF pour pré-remplir. Elles ne
   servent qu'aux offres qui suivent le compteur : Tempo, Zen Estival et EJP ont leurs propres heures ;
3. **le fichier** de consommation, d'EDF ou d'Enedis.

Tout se modifie ensuite depuis l'onglet *Réglages*.

## Ce qu'il montre

- *Synthèse* : le classement des offres sur la période (la moins chère en grand) et la comparaison de deux offres
  choisies, mois par mois ; la puissance souscrite, si une plus basse suffirait.
- *Évolution mensuelle* : le coût de chaque offre mois par mois, et l'écart entre les deux offres comparées.
- *Jour par jour* : une semaine, le coût de chaque jour ; un clic sur un jour donne son détail heure par heure.
- *Tempo (simulation)* : jours de chaque couleur, coût des jours rouges.
- *Comparaison N vs N-1* : une période face aux mêmes dates un an plus tôt (consommation et coût), sur la période
  ou mois par mois.

## Couleurs Tempo officielles (facultatif)

Sans rien faire, les couleurs viennent d'une source publique. Pour celles de RTE : créer un compte sur le portail
data de RTE, s'abonner à l'API « Tempo Like Supply Contract », et donner les identifiants à la mise à jour des
données (variables d'environnement, par exemple un fichier `secrets.env` à côté du `docker-compose.yaml`). Ils ne
sont jamais copiés dans le site.

```
CLIENT=…
SECRET=…
```

## Limites

- Les prix de Zen Estival et des offres Zen Week-End antérieurs au 15/09/2026 ne sont pas publiés : leur grille de
  septembre 2026 est appliquée aussi avant, et l'app le signale.
- EJP : la CRE ne publie pas son historique ; grille relevée sur des sites spécialisés (sources dans
  `tarifs/ejp.js`), depuis février 2025 seulement (appliquée aussi avant, signalé). Jours de pointe des hivers
  2021-2022 à 2025-2026 livrés avec l'app (`tarifs/ejp-jours.js`), hiver en cours par jourtempo.fr. Un jour d'hiver
  inconnu est exclu du calcul pour toutes les offres.
- Une heure sans mesure dans le fichier n'est comptée pour aucune offre ; la part des heures mesurées est affichée.

## Développement

```
node --test tests/               # tests (dont : mêmes montants, au centime, que la version de référence)
node outils/maj-donnees.mjs      # données publiques dans donnees/
node outils/serveur.mjs          # le site sur http://localhost:8080
```

## Licence

Le code de Wattarr est sous **licence MIT** (`LICENSE`). Éléments repris, sous leur propre licence :

- Police **Source Sans 3** (Adobe), licence SIL Open Font License 1.1 : `assets/police/OFL.txt`.
- Icônes **Material Symbols** (Google), licence Apache 2.0 : `app/icones.js`, texte de la licence dans
  `assets/LICENCE-icones.txt`.

## Remerciements

Wattarr doit beaucoup au [Comparateur d'abonnements d'électricité](https://comparateur-abonnements-electricite.fr)
([code source](https://github.com/JC144/EDF_Simulateur_Prix)) et à ses contributeurs : l'idée de comparer les offres
à partir de la courbe du Linky, directement dans le navigateur, et la procédure qui permet de récupérer un fichier
Enedis complet. Merci à eux pour ce travail mis gracieusement à disposition. Wattarr en est une réalisation
indépendante : aucun code n'en est repris.
