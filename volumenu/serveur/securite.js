import { createHash, createHmac, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(_scrypt)
const PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const JOURS_SESSION = 30

export async function chiffrerMdp(mdp) {
  const sel = randomBytes(16)
  return `${sel.toString('hex')}:${(await scrypt(mdp, sel, 32, PARAMS)).toString('hex')}`
}

const FAUX = `${'0'.repeat(32)}:${'0'.repeat(64)}`
/** Compare aussi quand le compte n'existe pas, pour que le délai ne le révèle pas. */
export async function verifierMdp(mdp, garde = FAUX) {
  const [sel, attendu] = garde.split(':').map(x => Buffer.from(x, 'hex'))
  return timingSafeEqual(await scrypt(mdp, sel, 32, PARAMS), attendu) && garde !== FAUX
}

const empreinte = j => createHash('sha256').update(j).digest('hex')

export function ouvrirSession(db, utilisateurId) {
  const jeton = randomBytes(32).toString('base64url')
  db.faire('DELETE FROM sessions WHERE expire_le < ?', Date.now())
  db.faire('INSERT INTO sessions VALUES (?, ?, ?)', empreinte(jeton), utilisateurId, Date.now() + JOURS_SESSION * 864e5)
  return { jeton, maxAge: JOURS_SESSION * 86400 }
}
export const lireSession = (db, jeton) => jeton && db.un(`
  SELECT u.id, u.email, u.restaurant_id FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id
  WHERE s.empreinte = ? AND s.expire_le > ?`, empreinte(jeton), Date.now())
export const fermerSession = (db, jeton) => jeton && db.faire('DELETE FROM sessions WHERE empreinte = ?', empreinte(jeton))

/** Lien de prise de vue : ouvre un seul plat, sans compte, pendant quelques heures. */
const signer = (secret, corps) => createHmac('sha256', secret).update('photos:' + corps).digest('base64url').slice(0, 27)
export function creerLien(secret, platId, heures = 12) {
  const corps = `${platId}.${Math.floor(Date.now() / 1000 + heures * 3600).toString(36)}`
  return `${corps}.${signer(secret, corps)}`
}
export function lireLien(secret, lien) {
  const m = /^(\d{1,12})\.([0-9a-z]{1,10})\.([\w-]{27})$/.exec(lien ?? '')
  if (!m) return null
  const bon = Buffer.from(signer(secret, `${m[1]}.${m[2]}`))
  if (!timingSafeEqual(bon, Buffer.from(m[3]))) return null
  return parseInt(m[2], 36) * 1000 > Date.now() ? Number(m[1]) : null
}

/** Limite simple en mémoire : n essais par fenêtre et par clé. */
export function limiteur(n, fenetreMs) {
  const vus = new Map()
  return cle => {
    const t = Date.now()
    if (vus.size > 10000) for (const [k, v] of vus) if (v.fin < t) vus.delete(k)
    const v = vus.get(cle)
    if (!v || v.fin < t) { vus.set(cle, { n: 1, fin: t + fenetreMs }); return true }
    return ++v.n <= n
  }
}

/** Type réel d'une photo ou d'une vidéo d'après ses premiers octets, jamais d'après son nom. */
export function typeFichier(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))) return 'png'
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  if (b.toString('latin1', 4, 8) === 'ftyp' && /^(heic|heix|hevc|mif1|msf1|heim|heis)$/.test(b.toString('latin1', 8, 12))) return 'heic'
  if (b.toString('latin1', 4, 8) === 'ftyp') return b.toString('latin1', 8, 10) === 'qt' ? 'mov' : 'mp4'
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'webm'
  return null
}
export const VIDEOS = new Set(['mov', 'mp4', 'webm'])
