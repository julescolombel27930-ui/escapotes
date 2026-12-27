import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { creerApp } from '../serveur/app.js'
import { ouvrirBase } from '../serveur/base.js'
import { lireConfig } from '../serveur/config.js'
import { demarrerOuvrier } from '../serveur/ouvrier.js'
import { creerLien, lireLien, typeFichier } from '../serveur/securite.js'
import { lirePrix, slugifier } from '../serveur/metier.js'

const dossier = mkdtempSync(join(tmpdir(), 'volumenu-test-'))
const cfg = lireConfig({ donnees: dossier, adresse: 'https://essai.fr' })
const db = ouvrirBase(dossier)
let app
before(async () => { app = await creerApp(cfg, db) })
after(async () => { await app.close(); db.fermer(); rmSync(dossier, { recursive: true, force: true }) })

const form = o => ({ headers: { 'content-type': 'application/x-www-form-urlencoded', ...o.headers }, payload: new URLSearchParams(o.champs).toString() })
let ip = 1
async function compte(nom, email) {
  const r = await app.inject({ method: 'POST', url: '/inscription', remoteAddress: `10.0.0.${ip++}`, ...form({ champs: { nom, email, mdp: 'motdepasse1' } }) })
  assert.equal(r.statusCode, 303)
  const c = r.cookies.find(c => c.name === 'session')
  assert.ok(c.httpOnly && c.secure && c.sameSite === 'Lax')
  return { cookies: { session: c.value }, resto: db.un('SELECT r.* FROM restaurants r JOIN utilisateurs u ON u.restaurant_id = r.id WHERE u.email = ?', email) }
}
const poster = (moi, url, champs = {}, headers) => app.inject({ method: 'POST', url, cookies: moi?.cookies, ...form({ champs, headers }) })
const lire = (moi, url) => app.inject({ url, cookies: moi?.cookies })
async function plat(moi, champs = {}) {
  const c = db.un('SELECT id FROM categories WHERE restaurant_id = ?', moi.resto.id).id
  const r = await poster(moi, '/gestion/plats', { nom: 'Bar grillé', prix: '24,50', categorie: c, allergenes: 'poissons', ...champs })
  assert.equal(r.statusCode, 303, r.payload.slice(0, 900))
  return Number(/plats\/(\d+)/.exec(r.headers.location)[1])
}
function envoi(lien, octets, nom = 'a.jpg') {
  const b = '----essai'
  return app.inject({ method: 'POST', url: `/api/photo/${lien}/photos`, headers: { 'content-type': `multipart/form-data; boundary=${b}` },
    payload: Buffer.concat([Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="photo"; filename="${nom}"\r\nContent-Type: image/jpeg\r\n\r\n`), octets, Buffer.from(`\r\n--${b}--\r\n`)]) })
}
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 7)])
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypmp42'), Buffer.alloc(500, 7)])
const attendre = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await new Promise(o => setTimeout(o, 30))) { const v = f(); if (v) return v } throw new Error('trop long') }

describe('règles simples', () => {
  it('lit les prix à la française', () => { assert.equal(lirePrix('14,5 €'), 1450); assert.equal(lirePrix('9'), 900); assert.throws(() => lirePrix('gratuit')); assert.throws(() => lirePrix('-3')) })
  it("fabrique l'adresse d'une carte", () => { assert.equal(slugifier('Chez Léon & Œufs'), 'chez-leon-oeufs'); assert.equal(slugifier('***'), 'restaurant') })
  it('reconnaît un fichier à son contenu', () => {
    assert.equal(typeFichier(JPEG.subarray(0, 16)), 'jpg'); assert.equal(typeFichier(MP4.subarray(0, 16)), 'mp4')
    assert.equal(typeFichier(Buffer.from('\0\0\0\x14ftypqt  \0\0\0\0', 'latin1')), 'mov'); assert.equal(typeFichier(Buffer.from('<script>alert(1)')), null)
  })
  it('refuse un lien de prise de vue modifié ou périmé', () => {
    const l = creerLien('s', 12); assert.equal(lireLien('s', l), 12)
    assert.equal(lireLien('s', l.replace('12.', '13.')), null); assert.equal(lireLien('autre', l), null); assert.equal(lireLien('s', creerLien('s', 12, -1)), null); assert.equal(lireLien('s', 'nimporte'), null)
  })
})

describe('comptes', () => {
  it('refuse un mauvais mot de passe et un e-mail déjà pris', async () => {
    await compte('Un', 'un@essai.fr')
    assert.equal((await poster(null, '/connexion', { email: 'un@essai.fr', mdp: 'faux' })).statusCode, 401)
    assert.equal((await poster(null, '/connexion', { email: 'un@essai.fr', mdp: 'motdepasse1' })).statusCode, 303)
    assert.match((await poster(null, '/inscription', { nom: 'X', email: 'UN@essai.fr', mdp: 'motdepasse1' })).payload, /déjà un compte/)
  })
  it('freine les essais de mot de passe', async () => {
    const essai = () => app.inject({ method: 'POST', url: '/connexion', remoteAddress: '10.9.9.9', ...form({ champs: { email: 'cible@essai.fr', mdp: 'x' } }) })
    const codes = []; for (let i = 0; i < 12; i++) codes.push((await essai()).statusCode)
    assert.equal(codes[0], 401); assert.equal(codes.at(-1), 429)
  })
  it('ferme la gestion aux inconnus et aux autres sites', async () => {
    assert.equal((await lire(null, '/gestion')).headers.location, '/connexion')
    const moi = await compte('Origine', 'origine@essai.fr')
    assert.equal((await poster(moi, '/gestion/categories', { nom: 'X' }, { origin: 'https://pirate.fr' })).statusCode, 403)
  })
  it('la déconnexion invalide vraiment la session', async () => {
    const moi = await compte('Sortie', 'sortie@essai.fr')
    await poster(moi, '/deconnexion')
    assert.equal((await lire(moi, '/gestion')).statusCode, 302)
  })
})

describe('carte', () => {
  it('affiche le plat, son prix et ses allergènes, et échappe le HTML', async () => {
    const moi = await compte('Chez Zoé', 'zoe@essai.fr')
    await plat(moi, { nom: '<img src=x onerror=alert(1)>' })
    const { payload } = await lire(null, '/c/chez-zoe')
    assert.match(payload, /24,50/); assert.match(payload, /Poissons/); assert.ok(!payload.includes('<img src=x')); assert.match(payload, /&lt;img src=x/)
  })
  it('barre un plat épuisé', async () => {
    const moi = await compte('Épuisé', 'epuise@essai.fr'); const id = await plat(moi)
    await poster(moi, `/gestion/plats/${id}/disponible`)
    assert.match((await lire(null, '/c/epuise')).payload, /Épuisé<\/span>/)
  })
  it("un restaurant ne touche jamais au plat d'un autre", async () => {
    const a = await compte('Alpha', 'alpha@essai.fr'), b = await compte('Bêta', 'beta@essai.fr'); const id = await plat(a)
    assert.equal((await lire(b, `/gestion/plats/${id}`)).statusCode, 404)
    for (const u of ['', '/supprimer', '/disponible', '/afficher', '/relancer', '/deplacer']) assert.equal((await poster(b, `/gestion/plats/${id}${u}`, { nom: 'volé', prix: '1' })).statusCode, 404, u)
    const cat = db.un('SELECT id FROM categories WHERE restaurant_id = ?', a.resto.id).id
    assert.equal((await poster(b, '/gestion/plats', { nom: 'x', prix: '1', categorie: cat })).statusCode, 404)
    assert.equal((await poster(b, `/gestion/categories/${cat}`, { nom: 'volé' })).statusCode, 404)
    assert.equal(db.un('SELECT nom FROM plats WHERE id = ?', id).nom, 'Bar grillé')
  })
  it('compte les vues sans cookie, et ignore les plats inconnus', async () => {
    const moi = await compte('Vues', 'vues@essai.fr'); const id = await plat(moi)
    for (const plat of [id, id, 99999]) { const r = await app.inject({ method: 'POST', url: '/api/vu', payload: { resto: 'vues', plat, quoi: 'plat' } }); assert.equal(r.statusCode, 204); assert.equal(r.cookies.length, 0) }
    assert.deepEqual(db.tous('SELECT plat_id, n FROM compteurs WHERE restaurant_id = ?', moi.resto.id).map(x => ({ ...x })), [{ plat_id: id, n: 2 }])
  })
  it('un QR code par table', async () => {
    const moi = await compte('Tables', 'tables@essai.fr'); await poster(moi, '/gestion/qr', { tables: 3 })
    const { payload } = await lire(moi, '/gestion/qr')
    assert.equal(payload.match(/class="chevalet"/g).length, 3); assert.match(payload, /https:\/\/essai\.fr\/c\/tables/)
    assert.equal((await poster(moi, '/gestion/qr', { tables: 9999 })).statusCode, 400)
  })
})

describe('de la prise de vue au modèle', () => {
  it('refuse les faux fichiers, et les photos trop peu nombreuses', async () => {
    const moi = await compte('Photo', 'photo@essai.fr'); const id = await plat(moi), lien = creerLien(cfg.secret, id)
    assert.equal((await envoi(lien, Buffer.from('<script>alert(1)</script>'))).statusCode, 415)
    assert.match((await envoi(lien, Buffer.concat([Buffer.from('\0\0\0\x18ftypheic', 'latin1'), Buffer.alloc(99)]))).json().erreur, /HEIC/)
    assert.deepEqual((await envoi(lien, JPEG)).json(), { photos: 1, videos: 0 })
    const r = await app.inject({ method: 'POST', url: `/api/photo/${lien}/lancer`, payload: { largeur: '27' } })
    assert.equal(r.statusCode, 400); assert.match(r.json().erreur, /au moins 20/)
    assert.equal((await poster(moi, `/gestion/plats/${id}/relancer`)).statusCode, 400)
    assert.equal((await app.inject({ url: '/api/photo/1.aaaaaa.' + 'a'.repeat(27) })).statusCode, 404)
  })
  it('une vidéo suffit, le calcul tourne une fois, le modèle arrive sur la carte', async () => {
    const moi = await compte('Vidéo', 'video@essai.fr'); const id = await plat(moi), lien = creerLien(cfg.secret, id)
    assert.deepEqual((await envoi(lien, MP4, 'plat.mp4')).json(), { photos: 0, videos: 1 })
    const lancer = l => app.inject({ method: 'POST', url: `/api/photo/${lien}/lancer`, payload: { largeur: l } })
    assert.equal((await lancer('300')).statusCode, 400); assert.equal((await lancer('27,5')).statusCode, 200); assert.equal((await lancer('27')).statusCode, 409)
    assert.equal((await envoi(lien, MP4)).statusCode, 409, 'pas de nouveau fichier pendant le calcul')
    // faux calcul : on vérifie la file et les fichiers, pas la 3D (voir test_reconstruction.py)
    const faux = join(dossier, 'faux-python')
    writeFileSync(faux, `#!/bin/sh
while [ $# -gt 0 ]; do [ "$1" = --sortie ] && S=$2; [ "$1" = --largeur-cm ] && L=$2; shift; done
echo '{"etape":"relief","progres":0.5}'; printf glTF > $S/plat.glb; printf webp > $S/apercu.webp; echo "{\\"largeur\\":$L}" > $S/bilan.json
`); chmodSync(faux, 0o755)
    const o = demarrerOuvrier({ ...cfg, python: faux }, db, { log: { info() {}, error: console.error }, attente: 20 })
    const t = await attendre(() => db.un(`SELECT * FROM travaux WHERE plat_id = ? AND etat = 'fini'`, id)); await o.arreter()
    assert.equal(JSON.parse(t.bilan).largeur, 27.5)
    assert.match((await lire(null, '/c/video')).payload, /Voir en 3D/)
    const m = await lire(null, `/m/${id}/1/plat.glb`); assert.equal(m.payload, 'glTF'); assert.match(m.headers['cache-control'], /immutable/)
    assert.equal((await lire(null, `/c/video/${id}`)).statusCode, 200)
    assert.equal((await lire(null, `/m/${id}/1/bilan.json`)).statusCode, 404)
    await poster(moi, `/gestion/plats/${id}/afficher`); assert.doesNotMatch((await lire(null, '/c/video')).payload, /Voir en 3D/)
    await poster(moi, `/gestion/plats/${id}/supprimer`); assert.ok(!readdirSync(join(dossier, 'plats')).includes(String(id)))
  })
  it("montre au restaurateur la raison d'un échec, et retente une panne une seule fois", async () => {
    const moi = await compte('Échec', 'echec@essai.fr'); const id = await plat(moi), lien = creerLien(cfg.secret, id)
    const essayer = async corps => {
      await envoi(lien, MP4); await app.inject({ method: 'POST', url: `/api/photo/${lien}/lancer`, payload: { largeur: '27' } })
      const f = join(dossier, 'faux2'); writeFileSync(f, `#!/bin/sh\necho x >> ${dossier}/essais\n${corps}`); chmodSync(f, 0o755); rmSync(join(dossier, 'essais'), { force: true })
      const o = demarrerOuvrier({ ...cfg, python: f }, db, { log: { info() {}, error() {} }, attente: 20 })
      const t = await attendre(() => db.un(`SELECT * FROM travaux WHERE plat_id = ? AND etat = 'echec' ORDER BY id DESC`, id)); await o.arreter(); return t
    }
    const t1 = await essayer(`echo '{"erreur":"Trop sombre."}'; exit 2`); assert.equal(t1.erreur, 'Trop sombre.'); assert.equal(t1.essais, 1)
    assert.match((await lire(moi, `/gestion/plats/${id}`)).payload, /Trop sombre\./)
    db.faire('DELETE FROM travaux WHERE plat_id = ?', id)
    const t2 = await essayer('exit 1'); assert.equal(t2.essais, 2); assert.match(t2.erreur, /de notre côté/)
  })
})
