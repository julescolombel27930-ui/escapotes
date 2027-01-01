# Escapotes

La carte du monde d'un groupe de potes : pays visités en rouge, projets en bleu, budget de chaque voyage (trajet, logement, ski, repas), monnaies, coût de la vie et partage des dépenses.

On peut avoir plusieurs groupes, chacun avec sa carte, ses voyages et ses comptes. Une catégorie Bivouac propose des spots connus à travers le monde, avec leur règle. « Rando seulement » signale ceux où dormir dehors est interdit.

C'est une app web installable : elle a son icône, s'ouvre en plein écran et marche sans réseau.

**L'app : https://julescolombel27930-ui.github.io/escapotes/**

Les sons et les musiques de chaque pays sont fabriqués par `js/sons.js`, sans fichier audio. Le bouton haut-parleur les coupe.

Après une modification, changer le numéro `V` dans `sw.js` : les téléphones se mettent alors à jour tout seuls.

Une deuxième app vit dans ce dépôt : [Frigo](frigo/), pour les tâches, le planning et les courses d'une famille. Elle utilise la même base.

Les étapes 1 et 2 sont déjà faites pour cette app. Elles servent à refaire l'installation ailleurs.

## 1. Mettre l'app en ligne

1. Dans ce dépôt : **Settings**, puis **Pages**.
2. Sous **Branch**, choisir `main` et `/ (root)`, puis **Save**.
3. Une ou deux minutes plus tard, l'adresse de l'app s'affiche en haut de cette page.

Avec un compte GitHub gratuit, Pages demande un dépôt **public**. Le code est donc visible, mais aucune donnée des groupes n'y est enregistrée.

## 2. Brancher la base partagée

GitHub héberge les fichiers, pas les données. Sans cette étape, l'app marche en solo sur chaque téléphone.

1. Aller sur [console.firebase.google.com](https://console.firebase.google.com) et créer un projet. Google Analytics n'est pas utile. Rester sur l'offre gratuite **Spark**, sans carte bancaire.
2. Ouvrir **Firestore Database**, puis **Créer une base de données**. Choisir un emplacement en Europe et le mode **production**.
3. Dans l'onglet **Règles**, remplacer tout le texte par le contenu de [`firestore.rules`](firestore.rules), puis **Publier**.
4. Dans les **paramètres du projet**, section **Vos applications**, ajouter une application **Web** (`</>`). Firebase affiche un bloc `firebaseConfig`.
5. Copier ce bloc dans [`js/config.js`](js/config.js), à la place de celui qui s'y trouve.

Les valeurs de `firebaseConfig` ne sont pas secrètes. Ce qui protège les données, c'est le code de chaque groupe : 16 signes tirés au hasard, jamais enregistrés dans ce dépôt. **Toute personne qui a le lien d'invitation peut voir et modifier la carte et les comptes.**

## 3. Inviter et installer

- La première personne touche **Créer notre groupe**, puis **Inviter mes potes** pour envoyer le lien.
- **iPhone** : ouvrir le lien dans Safari, bouton Partager, **Sur l'écran d'accueil**. À la première ouverture, l'app peut demander le code du groupe.
- **Un autre groupe** : toucher le nom du groupe sur la carte, puis **Créer un groupe** ou **Rejoindre avec un code**.
- **Android** : ouvrir le lien dans Chrome, puis **Installer**.

## D'où viennent les chiffres

- Forfaits de ski : tarifs publics 2026-2027 relevés sur le web en décembre 2026, sauf mention « estimation ».
- Vols, hôtels, repas, sorties : estimations, à corriger avec « J'ai trouvé un prix ».
- Bivouacs (`js/lieux.js`) : règles et prix relevés sur le web en décembre 2026. Ils changent, à revérifier avant de partir.
- Billets (`js/billets.js`) : aéroports d'après [OurAirports](https://ourairports.com/data/), domaine public. Les liens ouvrent Google Flights, Kayak, SNCF Connect ou Google Maps, sans commission.
- Taux de change : [exchange-api](https://github.com/fawazahmed0/exchange-api), mis à jour une fois par jour.

## Bibliothèques

[D3](https://d3js.org) et [TopoJSON](https://github.com/topojson/topojson-client) (ISC), [Firebase](https://github.com/firebase/firebase-js-sdk) (Apache 2.0), cartes [world-atlas](https://github.com/topojson/world-atlas) d'après Natural Earth. La liste des régions et des villes (`data/endroits.json`) vient aussi de [Natural Earth](https://www.naturalearthdata.com), domaine public.
