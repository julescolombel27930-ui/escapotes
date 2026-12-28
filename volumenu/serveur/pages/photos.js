import { randomBytes } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { MAX_OCTETS_PHOTO, MAX_PHOTOS, MIN_PHOTOS, NB_PHOTOS } from '../config.js'
import { html, page } from '../html.js'
import { ETAPES, Refus, lireLargeur } from '../metier.js'
import { dossierPlat } from '../ouvrier.js'
import { VIDEOS, lireLien, typeFichier } from '../securite.js'

export const compterFichiers = (db, platId) => db.un('SELECT COALESCE(SUM(1 - video), 0) photos, COALESCE(SUM(video), 0) videos FROM photos WHERE plat_id = ?', platId)

/** Où en est la 3D d'un plat : photos reçues, file d'attente, avancement, échec. */
export function etatPlat(db, plat) {
  const { photos, videos } = compterFichiers(db, plat.id)
  const t = db.un('SELECT * FROM travaux WHERE plat_id = ? ORDER BY id DESC LIMIT 1', plat.id)
  const poids = { tri: [0, 0.02], poses: [0.02, 0.28], relief: [0.3, 0.55], surface: [0.85, 0.05], couleurs: [0.9, 0.1], fini: [1, 0] }
  const [debut, part] = poids[t?.etape] ?? [0, 0]
  let libelle = ''
  if (t?.etat === 'attente') {
    const devant = db.un(`SELECT COUNT(*) n FROM travaux WHERE etat IN ('attente', 'en_cours') AND id < ?`, t.id).n
    libelle = devant ? `En file d'attente, ${devant} plat${devant > 1 ? 's' : ''} avant le vôtre` : 'Le calcul va commencer'
  } else if (t?.etat === 'en_cours') libelle = ETAPES[t.etape] ?? 'Le calcul commence'
  const definition = t?.etat === 'fini' && t.bilan ? JSON.parse(t.bilan).cote_image ?? null : null
  return { photos, videos, assez: videos > 0 || photos >= MIN_PHOTOS, etat: t?.etat ?? 'rien', progres: debut + part * (t?.progres ?? 0), libelle, erreur: t?.etat === 'echec' ? t.erreur : null, version: plat.version, definition }
}

export default async function (app) {
  const { db, cfg } = app
  const ouvrir = q => {
    const id = lireLien(cfg.secret, q.params.lien)
    const p = id && db.un('SELECT * FROM plats WHERE id = ?', id)
    if (!p) throw new Refus('Ce lien de prise de vue a expiré. Ouvrez-en un nouveau depuis la fiche du plat.', 404)
    return p
  }
  const enCalcul = p => db.un(`SELECT 1 FROM travaux WHERE plat_id = ? AND etat IN ('attente', 'en_cours')`, p.id)

  app.get('/photo/:lien', async (q, r) => {
    const p = ouvrir(q)
    return r.header('cache-control', 'no-store').header('referrer-policy', 'no-referrer').html(page({
      titre: `Photographier : ${p.nom}`, classe: 'photo', scripts: ['/s/photo.js'],
      corps: html`<main id="photo" data-lien="${q.params.lien}" data-objectif="${NB_PHOTOS}" data-min="${MIN_PHOTOS}" data-max="${MAX_PHOTOS}" data-largeur="${p.largeur_cm}" data-connecte="${q.compte?.restaurant_id === p.restaurant_id ? `/gestion/plats/${p.id}` : ''}">
<h1>${p.nom}</h1><noscript><p class="alerte">Activez JavaScript pour prendre les photos.</p></noscript></main>`,
    }))
  })

  app.get('/api/photo/:lien', async (q, r) => r.header('cache-control', 'no-store').send(etatPlat(db, ouvrir(q))))

  app.post('/api/photo/:lien/photos', async (q) => {
    const p = ouvrir(q)
    if (enCalcul(p)) throw new Refus('Le modèle est en cours de calcul.', 409)
    const f = await q.file()
    if (!f) throw new Refus('Aucun fichier reçu.')
    const dossier = join(dossierPlat(cfg, p.id), 'photos')
    await mkdir(dossier, { recursive: true })
    const base = `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`
    let type = null, octets = 0, chemin = null
    try {
      // Écrit au fil de l'eau : une vidéo ne doit jamais tenir en mémoire.
      const debut = f.file.read(16) ?? await new Promise(ok => f.file.once('readable', () => ok(f.file.read(16) ?? f.file.read())))
      type = debut?.length === 16 ? typeFichier(debut) : null
      if (!type) { f.file.resume(); throw new Refus("Ce fichier n'est ni une photo (JPEG, PNG, WebP) ni une vidéo (MOV, MP4, WebM).", 415) }
      if (type === 'heic') { f.file.resume(); throw new Refus("Cette photo est au format HEIC. Ouvrez cette page sur l'iPhone, qui la convertira, ou exportez-la en JPEG.", 415) }
      f.file.unshift(debut)
      chemin = join(dossier, `${base}.${type}`)
      const plafond = VIDEOS.has(type) ? Infinity : MAX_OCTETS_PHOTO
      await pipeline(f.file, async function * (flux) {
        for await (const bloc of flux) { if ((octets += bloc.length) > plafond) throw new Refus('Photo trop lourde (15 Mo au plus).', 413); yield bloc }
      }, createWriteStream(chemin))
      if (f.file.truncated) throw new Refus('Vidéo trop lourde (400 Mo au plus). Filmez en 1080p, 40 secondes suffisent.', 413)
      // Compter et inscrire d'un seul geste : plusieurs photos arrivent en même temps.
      const { changes } = db.faire('INSERT INTO photos (plat_id, fichier, octets, video) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM photos WHERE plat_id = ?) < ?',
        p.id, `${base}.${type}`, octets, VIDEOS.has(type) ? 1 : 0, p.id, MAX_PHOTOS)
      if (!changes) throw new Refus(`${MAX_PHOTOS} photos au plus par plat.`, 409)
    } catch (e) {
      if (chemin) await rm(chemin, { force: true })
      throw e
    }
    return compterFichiers(db, p.id)
  })

  app.delete('/api/photo/:lien/photos', async (q) => {
    const p = ouvrir(q)
    if (enCalcul(p)) throw new Refus('Le modèle est en cours de calcul.', 409)
    db.faire('DELETE FROM photos WHERE plat_id = ?', p.id)
    await rm(join(dossierPlat(cfg, p.id), 'photos'), { recursive: true, force: true })
    return { photos: 0, videos: 0 }
  })

  app.post('/api/photo/:lien/lancer', async (q) => {
    const p = ouvrir(q)
    const largeur = lireLargeur(q.body?.largeur)
    const e = etatPlat(db, p)
    if (!e.assez) throw new Refus(`Il faut une vidéo ou au moins ${MIN_PHOTOS} photos, il y en a ${e.photos}.`)
    if (enCalcul(p)) throw new Refus('Le modèle est déjà en cours de calcul.', 409)
    db.faire('UPDATE plats SET largeur_cm = ? WHERE id = ?', largeur, p.id)
    db.faire('INSERT INTO travaux (plat_id) VALUES (?)', p.id)
    return etatPlat(db, p)
  })
}
