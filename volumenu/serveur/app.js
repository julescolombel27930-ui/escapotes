import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import Fastify from 'fastify'
import compress from '@fastify/compress'
import cookie from '@fastify/cookie'
import formbody from '@fastify/formbody'
import multipart from '@fastify/multipart'
import statique from '@fastify/static'
import { MAX_OCTETS_VIDEO, RACINE } from './config.js'
import { html, page } from './html.js'
import { Refus } from './metier.js'
import { lireSession } from './securite.js'
import { dossierPlat } from './ouvrier.js'
import vitrine from './pages/vitrine.js'
import compte from './pages/compte.js'
import gestion from './pages/gestion.js'
import photos from './pages/photos.js'
import carte from './pages/carte.js'

const CSP = ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:", "connect-src 'self' blob: data:", "worker-src 'self' blob:", "media-src 'self' blob:",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'"].join('; ')

export async function creerApp(cfg, db, options = {}) {
  const app = Fastify({ trustProxy: process.env.PROXY === '1', bodyLimit: 256 * 1024, ...options })
  app.decorate('db', db).decorate('cfg', cfg)
  app.decorateRequest('compte', null)

  await app.register(compress, { global: true, encodings: ['br', 'gzip'] })
  await app.register(cookie)
  await app.register(formbody)
  await app.register(multipart, { limits: { files: 1, fileSize: MAX_OCTETS_VIDEO, fields: 0 } })

  // Adresse publique : celle de la config, sinon celle par laquelle on nous appelle.
  app.decorateRequest('adresse', function () { return cfg.adresse || `${this.protocol}://${this.host}` })
  app.decorateReply('html', function (doc) { return this.type('text/html; charset=utf-8').send(doc) })

  app.addHook('onRequest', async (q, r) => {
    const carteOuverte = q.url.startsWith('/c/')
    r.header('content-security-policy', CSP + (carteOuverte ? '' : "; frame-ancestors 'none'"))
    r.header('x-content-type-options', 'nosniff')
    r.header('referrer-policy', 'strict-origin-when-cross-origin')
    r.header('permissions-policy', 'camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=()')
    // Un formulaire posté depuis un autre site est refusé (en plus du cookie SameSite).
    if (!['GET', 'HEAD'].includes(q.method)) {
      const o = q.headers.origin
      if (o && o !== 'null' && new URL(o).host !== q.host) throw new Refus('Demande venue d\'un autre site.', 403)
      if (o === 'null') throw new Refus('Demande venue d\'un autre site.', 403)
    }
    q.compte = lireSession(db, q.cookies?.session) ?? null
  })

  app.setErrorHandler((e, q, r) => {
    const code = e instanceof Refus ? e.code : e.statusCode ?? 500
    if (code >= 500) q.log.error(e)
    const message = e instanceof Refus ? e.message
      : code === 413 ? 'Fichier trop lourd.' : code >= 500 ? 'Un problème est survenu de notre côté. Réessayez dans un instant.' : 'Demande incorrecte.'
    r.code(code)
    if (q.url.startsWith('/api/')) return r.send({ erreur: message })
    return r.html(pageMessage(message, code === 404 ? 'Page introuvable' : 'Ça coince'))
  })
  app.setNotFoundHandler((q, r) => r.code(404).html(pageMessage("Cette page n'existe pas, ou plus.", 'Page introuvable')))

  // --- Fichiers ----------------------------------------------------------------
  const jsmv = join(RACINE, 'node_modules/@google/model-viewer/dist/model-viewer.min.js')
  const police = join(RACINE, 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2')
  const UN_AN = 'public, max-age=31536000, immutable'
  const fichier = async (r, chemin, type, cache) => {
    const s = await stat(chemin).catch(() => null)
    if (!s) throw new Refus('Fichier introuvable.', 404)
    return r.type(type).header('cache-control', cache).header('content-length', s.size).send(createReadStream(chemin))
  }
  app.get('/s/archivo.woff2', { compress: false }, (q, r) => fichier(r, police, 'font/woff2', UN_AN))
  app.get('/s/model-viewer-4.4.0.js', async (q, r) => r.type('text/javascript').header('cache-control', UN_AN).send(await readFile(jsmv)))
  await app.register(statique, { root: join(RACINE, 'public'), prefix: '/s/', maxAge: '10m' })

  // Le numéro de version est dans l'adresse : un nouveau modèle a une nouvelle adresse.
  app.get('/m/:id/:v/:f', { compress: false }, async (q, r) => {
    const { id, v, f } = q.params
    const type = { 'plat.glb': 'model/gltf-binary', 'apercu.webp': 'image/webp' }[f]
    if (!/^\d+$/.test(id) || !/^\d+$/.test(v) || !type) throw new Refus('Fichier introuvable.', 404)
    r.header('access-control-allow-origin', '*')
    return fichier(r, join(dossierPlat(cfg, id), `v${v}`, f), type, UN_AN)
  })
  app.get('/sante', async () => { db.un('SELECT 1'); return { ok: true } })

  for (const p of [vitrine, compte, gestion, photos, carte]) await app.register(p)
  return app
}

export const pageMessage = (message, titre) => page({
  titre, classe: 'message', corps: html`<main class="etroit"><h1>${titre}</h1><p>${message}</p><p><a class="bouton" href="/">Revenir à l'accueil</a></p></main>`,
})

/** À mettre en preHandler : seules les personnes connectées passent. */
export const connecte = async (q, r) => {
  if (q.compte) return
  if (q.url.startsWith('/api/')) throw new Refus('Reconnectez-vous.', 401)
  return r.redirect('/connexion')
}
