import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const NOM = 'Volumenu'
export const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const MIN_PHOTOS = 20
export const NB_PHOTOS = 50
export const MAX_PHOTOS = 120
export const MAX_OCTETS_PHOTO = 15 * 1024 * 1024
export const MAX_OCTETS_VIDEO = 400 * 1024 * 1024

/** Secret de signature des liens de prise de vue : créé une fois, gardé avec les données. */
function secret(donnees) {
  if (process.env.SECRET) return process.env.SECRET
  const f = join(donnees, 'secret')
  if (!existsSync(f)) writeFileSync(f, randomBytes(32).toString('hex'), { mode: 0o600 })
  return readFileSync(f, 'utf8').trim()
}

export function lireConfig(o = {}) {
  const donnees = resolve(o.donnees ?? process.env.DONNEES ?? join(RACINE, 'donnees'))
  mkdirSync(join(donnees, 'plats'), { recursive: true })
  return {
    donnees,
    secret: secret(donnees),
    port: Number(process.env.PORT ?? 3000),
    // Adresse publique : c'est elle qui est imprimée dans les QR codes.
    adresse: (o.adresse ?? process.env.ADRESSE ?? '').replace(/\/$/, ''),
    python: process.env.PYTHON ?? (existsSync(join(RACINE, '.venv/bin/python')) ? join(RACINE, '.venv/bin/python') : 'python3'),
    ouvrierIntegre: (process.env.OUVRIER ?? 'integre') !== 'separe',
  }
}
