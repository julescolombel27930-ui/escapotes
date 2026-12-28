import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'

// Chaque entrée s'applique une seule fois, dans l'ordre. Ne jamais modifier une
// entrée déjà déployée : en ajouter une nouvelle.
const MIGRATIONS = [`
CREATE TABLE restaurants (
  id INTEGER PRIMARY KEY, nom TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
  accroche TEXT NOT NULL DEFAULT '', couleur TEXT NOT NULL DEFAULT '#1c43b8',
  ambiance TEXT NOT NULL DEFAULT 'clair', tables INTEGER NOT NULL DEFAULT 10,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE utilisateurs (
  id INTEGER PRIMARY KEY, restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE, mdp TEXT NOT NULL, cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE sessions (
  empreinte TEXT PRIMARY KEY, utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  expire_le INTEGER NOT NULL
);
CREATE TABLE categories (
  id INTEGER PRIMARY KEY, restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  nom TEXT NOT NULL, ordre INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE plats (
  id INTEGER PRIMARY KEY, restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  categorie_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  nom TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', prix INTEGER NOT NULL,
  allergenes TEXT NOT NULL DEFAULT '[]', regimes TEXT NOT NULL DEFAULT '[]',
  disponible INTEGER NOT NULL DEFAULT 1, ordre INTEGER NOT NULL DEFAULT 0,
  largeur_cm REAL, version INTEGER NOT NULL DEFAULT 0, en_3d INTEGER NOT NULL DEFAULT 0,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX plats_restaurant ON plats(restaurant_id, categorie_id, ordre);
CREATE TABLE photos (
  id INTEGER PRIMARY KEY, plat_id INTEGER NOT NULL REFERENCES plats(id) ON DELETE CASCADE,
  fichier TEXT NOT NULL, octets INTEGER NOT NULL, video INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX photos_plat ON photos(plat_id);
CREATE TABLE travaux (
  id INTEGER PRIMARY KEY, plat_id INTEGER NOT NULL REFERENCES plats(id) ON DELETE CASCADE,
  etat TEXT NOT NULL DEFAULT 'attente', etape TEXT, progres REAL NOT NULL DEFAULT 0,
  erreur TEXT, bilan TEXT, essais INTEGER NOT NULL DEFAULT 0,
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), fini_le TEXT
);
CREATE INDEX travaux_etat ON travaux(etat, id);
CREATE INDEX travaux_plat ON travaux(plat_id, id);
CREATE UNIQUE INDEX travaux_un_seul ON travaux(plat_id) WHERE etat IN ('attente', 'en_cours');
CREATE TABLE compteurs (
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  plat_id INTEGER NOT NULL DEFAULT 0, quoi TEXT NOT NULL, jour TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (restaurant_id, plat_id, quoi, jour)
);
`]

export function ouvrirBase(donnees) {
  const db = new DatabaseSync(donnees === ':memory:' ? donnees : join(donnees, 'volumenu.db'))
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
  const { user_version: v } = db.prepare('PRAGMA user_version').get()
  for (let i = v; i < MIGRATIONS.length; i++) {
    db.exec(`BEGIN; ${MIGRATIONS[i]}; PRAGMA user_version = ${i + 1}; COMMIT;`)
  }
  const cache = new Map()
  const p = sql => cache.get(sql) ?? cache.set(sql, db.prepare(sql)).get(sql)
  return {
    un: (sql, ...a) => p(sql).get(...a),
    tous: (sql, ...a) => p(sql).all(...a),
    faire: (sql, ...a) => p(sql).run(...a),
    transaction(f) {
      db.exec('BEGIN IMMEDIATE')
      try { const r = f(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e }
    },
    fermer: () => db.close(),
  }
}
