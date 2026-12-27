# Volumenu

La carte d'un restaurant en 3D. Le restaurateur filme son plat (ou le prend en photo sous une cinquantaine d'angles), Volumenu en fait un modèle 3D à taille réelle, et le client le découvre en scannant le QR code de sa table.

« Volumenu » est un nom de travail. Il se change dans `serveur/config.js`.

## Essayer sur son ordinateur

Il faut [Node.js](https://nodejs.org) 22.13 ou plus, et Python 3.12.

```sh
cd volumenu
npm install
python3.12 -m venv .venv && .venv/bin/pip install -r reconstruction/requirements.txt
npm run demo     # facultatif : une carte d'essai, sur /c/demo
npm start        # http://localhost:3000
```

Sous Linux, ajouter `apt install libegl1 libgl1 libgomp1 libusb-1.0-0`.

L'appareil photo guidé et la réalité augmentée ne marchent qu'en **HTTPS**, ou sur `localhost`. Filmer avec l'appareil photo du téléphone marche partout.

## Mettre en ligne

Sur un serveur avec Docker, et un nom de domaine qui pointe dessus :

```sh
DOMAINE=carte.exemple.fr docker compose up -d --build
```

Caddy s'occupe du certificat HTTPS. Compter 4 cœurs et 8 Go de mémoire : un plat occupe les 4 cœurs pendant quelques minutes, et les plats passent un par un. Aucune carte graphique n'est nécessaire.

**Sauvegardes** : tout est dans le volume `donnees` (la base `volumenu.db`, les prises de vue, les modèles).

| Variable | Rôle |
| --- | --- |
| `ADRESSE` | Adresse publique, imprimée dans les QR codes. À fixer avant d'imprimer |
| `DONNEES` | Dossier des données (`./donnees` par défaut) |
| `PORT` | 3000 par défaut |
| `PROXY` | `1` derrière un proxy HTTPS |
| `OUVRIER` | `separe` pour lancer le calcul à part, avec `npm run ouvrier`, sur le même dossier de données |
| `PYTHON` | Python à utiliser (`.venv` par défaut s'il existe) |

## Bien filmer un plat

1. **L'assiette tourne, le téléphone ne bouge pas.** Un tour complet en une trentaine de secondes, le plat entier dans l'image.
2. **De la lumière, sans flash.** C'est ce qui change le plus le résultat.
3. **Filmer d'assez bas**, vers 45°. Vu de dessus, les côtés du plat restent invisibles et le programme doit les inventer. Un second tour à une autre hauteur aide.
4. **La définition d'origine.** « Filmer le plat », dans l'application, prend des images nettes en haute définition. Pour une vidéo déjà faite, choisir l'original, en 4K si possible (sur iPhone : Réglages, Appareil photo, Enregistrement vidéo). Une vidéo passée par une messagerie est souvent réduite à 720p : le modèle ne peut pas être plus net qu'elle.
5. **De près.** L'assiette doit remplir l'image.
6. **Assiette blanche et unie** : elle n'a pas de repères. La poser sur un set à motifs ou un journal, et tourner autour en prenant 50 photos.

Ce qui passe mal : le verre, le métal poli, les bouillons clairs, tout ce qui est transparent ou fait miroir.

## Comment ça marche

`reconstruction/` contient tout le calcul 3D. Il s'utilise aussi seul :

```sh
.venv/bin/python reconstruction/reconstruire.py --photos dossier/ --sortie resultat/ --largeur-cm 28
```

1. **Tri** : images les plus nettes de la vidéo (`video.py`).
2. **Assiette qui tourne ?** Si le décor reste immobile, il est caché. Sinon le calcul se calerait sur la table.
3. **Angles de vue** : [COLMAP](https://colmap.github.io) retrouve d'où chaque image a été prise.
4. **Relief** : stéréo PatchMatch écrite pour processeur ordinaire (`profondeur.py`).
5. **Surface** : maillage, détourage, bord de l'assiette, mise à l'échelle (`assiette.py`).
6. **Couleurs** : chaque image est recalée au pixel près sur le modèle, puis projetée. La texture va jusqu'à 4096 px si les images le méritent. Un doigt ou un reflet qui contredit les autres vues est écarté (`texture.py`).

Le dessous de l'assiette n'est jamais filmé : c'est une forme simple ajoutée pour ne pas voir à travers.

`serveur/` contient le site (Fastify, SQLite), `public/` ce qui part au navigateur. L'affichage 3D et la réalité augmentée reposent sur [model-viewer](https://modelviewer.dev).

## Tests

```sh
npm test
.venv/bin/python -m unittest tests/test_reconstruction.py
```

## Licences des briques

Toutes sont permissives et permettent un usage commercial : COLMAP et Numba (BSD), OpenCV et model-viewer (Apache 2.0), Open3D, trimesh, xatlas et Fastify (MIT), Archivo (OFL). Les photos HEIC ne sont pas lues côté serveur, exprès : leur décodeur embarque un composant sous GPL.
