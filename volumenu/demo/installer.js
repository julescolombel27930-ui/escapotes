// npm run demo : crée la carte d'essai (/c/demo) à partir des modèles de demo/modeles.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { RACINE, lireConfig } from '../serveur/config.js'
import { ouvrirBase } from '../serveur/base.js'
import { dossierPlat } from '../serveur/ouvrier.js'

const CARTE = [
  ['Entrées', [
    { nom: 'Burrata, tomates anciennes', modele: 'burrata', largeur: 28, prix: 1450, description: 'Burrata des Pouilles, tomates de quatre couleurs, pesto de basilic.', allergenes: ['lait', 'coques'], regimes: ['vegetarien'] },
    { nom: 'Soupe du jour', prix: 750, description: 'Selon le marché. Demandez-nous.', allergenes: ['celeri'], regimes: ['maison'] },
  ]],
  ['Plats', [
    { nom: 'Burger du comptoir, frites', modele: 'burger', largeur: 27, prix: 1690, description: 'Bœuf haché du jour, cheddar fondu, tomate, salade, frites coupées au couteau.', allergenes: ['gluten', 'lait', 'sesame', 'oeufs', 'moutarde'], regimes: ['maison'] },
    { nom: 'Pizza regina', modele: 'pizza', largeur: 32, prix: 1390, description: 'Tomate, mozzarella, jambon blanc, champignons, olives noires, basilic.', allergenes: ['gluten', 'lait'] },
    { nom: 'Poisson du jour', prix: 2150, description: 'Légumes de saison, beurre blanc.', allergenes: ['poissons', 'lait', 'sulfites'], epuise: true },
  ]],
  ['Desserts', [
    { nom: 'Tarte framboises et myrtilles', modele: 'tarte', largeur: 25, prix: 890, description: 'Pâte sablée, crème pâtissière, fruits frais, menthe. À partager.', allergenes: ['gluten', 'lait', 'oeufs'], regimes: ['vegetarien', 'maison'] },
    { nom: 'Café gourmand', prix: 790, description: 'Un café et trois petites douceurs.', allergenes: ['gluten', 'lait', 'oeufs', 'coques'] },
  ]],
]

const cfg = lireConfig(), db = ouvrirBase(cfg.donnees)
const ancien = db.un(`SELECT id FROM restaurants WHERE slug = 'demo'`)
if (ancien) {
  for (const p of db.tous('SELECT id FROM plats WHERE restaurant_id = ?', ancien.id)) rmSync(dossierPlat(cfg, p.id), { recursive: true, force: true })
  db.faire('DELETE FROM restaurants WHERE id = ?', ancien.id)
}
const r = db.faire(`INSERT INTO restaurants (nom, slug, accroche) VALUES ('Le Comptoir d''essai', 'demo', 'Une carte de démonstration, avec des plats virtuels.')`).lastInsertRowid
let en3d = 0
for (const [i, [nom, plats]] of CARTE.entries()) {
  const c = db.faire('INSERT INTO categories (restaurant_id, nom, ordre) VALUES (?, ?, ?)', r, nom, i).lastInsertRowid
  for (const [j, p] of plats.entries()) {
    const source = p.modele && join(RACINE, 'demo/modeles', p.modele), pret = source && existsSync(join(source, 'plat.glb'))
    const id = db.faire('INSERT INTO plats (restaurant_id, categorie_id, nom, description, prix, allergenes, regimes, ordre, disponible, largeur_cm, version, en_3d) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      r, c, p.nom, p.description, p.prix, JSON.stringify(p.allergenes ?? []), JSON.stringify(p.regimes ?? []), j, p.epuise ? 0 : 1, p.largeur ?? null, pret ? 1 : 0, pret ? 1 : 0).lastInsertRowid
    if (!pret) continue
    const dest = join(dossierPlat(cfg, id), 'v1'); mkdirSync(dest, { recursive: true }); en3d++
    for (const f of ['plat.glb', 'apercu.webp']) copyFileSync(join(source, f), join(dest, f))
    db.faire(`INSERT INTO travaux (plat_id, etat, etape, progres, bilan) VALUES (?, 'fini', 'fini', 1, ?)`, id, readFileSync(join(source, 'bilan.json'), 'utf8'))
  }
}
db.fermer()
console.info(`Carte d'essai prête : /c/demo (${en3d} plats en 3D)`)
