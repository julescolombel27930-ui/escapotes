# Frigo

La porte du frigo d'une famille : qui fait quoi, quand, et quoi prendre pour qui aux courses.

C'est une app web installable, comme Escapotes. Pas de compte à créer : on ouvre le lien d'invitation et on touche son prénom.

**L'app : https://julescolombel27930-ui.github.io/escapotes/frigo/** (une fois sur la branche `main`)

## Ce qu'elle fait

- **Courses** : chaque article dit pour qui il est et lequel prendre. « yaourts soja pour Léa » est compris tout seul.
  - **Je vais aux courses** prévient la famille dans l'app. On voit qui a répondu, et ce que les autres prennent d'habitude.
  - **Je suis au magasin** affiche la liste par rayon ou par personne, avec les allergies en rouge. Un article ajouté au dernier moment s'affiche tout de suite.
  - À la fin, l'app retient ce que chacun prend. Un article acheté deux fois est proposé la fois d'après.
- **Planning** : tâches et rendez-vous, une fois ou répétés, avec un tour chacun ou une semaine chacun. Tout le monde peut déplacer, échanger ou sauter une fois sans toucher aux autres.
- **Discussion** : « y a plus de lait » propose de mettre le lait aux courses.
- **Fiche de chacun** : habitudes, allergies, ce qu'on n'aime pas, tailles.

Elle marche sans réseau et envoie tout au retour de la connexion.

**Elle ne fait pas sonner les téléphones** quand elle est fermée : il faudrait un serveur. Un bouton envoie l'annonce sur WhatsApp à la place.

## Mise en route

1. Mettre le dossier sur la branche `main`. GitHub Pages est déjà réglé.
2. Ouvrir la [console Firebase](https://console.firebase.google.com), projet **escapotes**, puis **Firestore Database**, onglet **Règles**. Remplacer tout le texte par [`firestore.rules`](../firestore.rules), puis **Publier**.

Tant que l'étape 2 n'est pas faite, l'app garde tout sur le téléphone et l'écrit en haut de l'écran. Elle envoie tout dès que les règles sont publiées.

**Toute personne qui a le lien d'invitation peut voir et modifier le frigo.** Il ne faut le donner qu'à la famille.

## Modifier

- `js/calcul.js` : dates, répétitions, tours. `js/rayons.js` : produits et rayons. Tests : `node --test frigo/tests/*.test.js`
- `js/base.js` : synchro. `js/appli.js` : écrans. `js/exemple.js` : la famille d'exemple.
- Après une modification, changer le numéro `V` dans `sw.js` : les téléphones se mettent à jour tout seuls.
