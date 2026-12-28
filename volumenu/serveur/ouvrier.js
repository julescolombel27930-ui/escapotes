// L'ouvrier prend les reconstructions une par une dans la file et lance le calcul
// Python. Il peut tourner dans le serveur ou seul, sur une machine plus puissante
// qui partage le même dossier de données (npm run ouvrier).
import { spawn } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { RACINE, lireConfig } from './config.js'
import { ouvrirBase } from './base.js'

const MAX_ESSAIS = 2
const DELAI_MAX = 45 * 60 * 1000
const PANNE = "Le calcul s'est arrêté à cause d'un problème de notre côté. Vos photos sont gardées : relancez-le."

export const dossierPlat = (cfg, id) => join(cfg.donnees, 'plats', String(id))

function calculer(cfg, plat, sortie, avance, signal) {
  return new Promise((ok, ko) => {
    const p = spawn(cfg.python, [join(RACINE, 'reconstruction/reconstruire.py'),
      '--photos', join(dossierPlat(cfg, plat.id), 'photos'), '--sortie', sortie,
      '--largeur-cm', String(plat.largeur_cm)], { stdio: ['ignore', 'pipe', 'pipe'], signal })
    const garde = setTimeout(() => p.kill('SIGKILL'), DELAI_MAX)
    let message = null, journal = ''
    p.stderr.on('data', d => { journal = (journal + d).slice(-4000) })
    createInterface({ input: p.stdout }).on('line', l => {
      try {
        const m = JSON.parse(l)
        if (m.erreur) message = m.erreur
        else if (m.etape) avance(m.etape, m.progres)
      } catch { /* ligne qui n'est pas la nôtre */ }
    })
    p.on('error', e => { clearTimeout(garde); ko(e) })
    p.on('close', code => {
      clearTimeout(garde)
      if (code === 0) ok({})
      else if (message) ok({ message })
      else ko(new Error(`reconstruction arrêtée (code ${code})\n${journal}`))
    })
  })
}

export function demarrerOuvrier(cfg, db, { log = console, attente = 1500 } = {}) {
  const arret = new AbortController()
  // Un calcul resté « en cours » vient d'un arrêt brutal : on le remet dans la file.
  db.faire(`UPDATE travaux SET etat = 'attente', etape = NULL, progres = 0 WHERE etat = 'en_cours' AND essais < ${MAX_ESSAIS}`)
  db.faire(`UPDATE travaux SET etat = 'echec', erreur = ? WHERE etat = 'en_cours'`, PANNE)

  async function un(t) {
    const plat = db.un('SELECT * FROM plats WHERE id = ?', t.plat_id)
    const tmp = await mkdtemp(join(tmpdir(), 'volumenu-'))
    try {
      const r = await calculer(cfg, plat, tmp, (e, p) =>
        db.faire('UPDATE travaux SET etape = ?, progres = ? WHERE id = ?', e, p, t.id), arret.signal)
      if (r.message) {
        db.faire(`UPDATE travaux SET etat = 'echec', erreur = ?, fini_le = datetime('now') WHERE id = ?`, r.message, t.id)
        return
      }
      const version = plat.version + 1
      const dest = join(dossierPlat(cfg, plat.id), `v${version}`)
      await mkdir(dest, { recursive: true })
      for (const f of ['plat.glb', 'apercu.webp', 'bilan.json']) await copyFile(join(tmp, f), join(dest, f))
      const bilan = await readFile(join(tmp, 'bilan.json'), 'utf8')
      db.transaction(() => {
        db.faire('UPDATE plats SET version = ?, en_3d = 1 WHERE id = ?', version, plat.id)
        db.faire(`UPDATE travaux SET etat = 'fini', etape = 'fini', progres = 1, bilan = ?, fini_le = datetime('now') WHERE id = ?`, bilan, t.id)
      })
      await rm(join(dossierPlat(cfg, plat.id), `v${version - 1}`), { recursive: true, force: true })
      log.info(`plat ${plat.id} : modèle 3D prêt`)
    } catch (e) {
      if (arret.signal.aborted) return
      log.error(e)
      const fini = t.essais >= MAX_ESSAIS
      db.faire('UPDATE travaux SET etat = ?, erreur = ?, etape = NULL, progres = 0 WHERE id = ?',
        fini ? 'echec' : 'attente', fini ? PANNE : null, t.id)
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  }

  const fin = (async () => {
    while (!arret.signal.aborted) {
      const t = db.un(`UPDATE travaux SET etat = 'en_cours', essais = essais + 1 WHERE id =
        (SELECT id FROM travaux WHERE etat = 'attente' ORDER BY id LIMIT 1) RETURNING *`)
      if (t) await un(t)
      else await new Promise(ok => { const m = setTimeout(ok, attente); arret.signal.addEventListener('abort', () => { clearTimeout(m); ok() }, { once: true }) })
    }
  })()
  return { arreter: () => { arret.abort(); return fin } }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cfg = lireConfig()
  const db = ouvrirBase(cfg.donnees)
  const o = demarrerOuvrier(cfg, db)
  console.info('Ouvrier prêt, en attente de photos.')
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, async () => { await o.arreter(); db.fermer() })
}
