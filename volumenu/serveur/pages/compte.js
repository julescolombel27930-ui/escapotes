import { html, logo, page } from '../html.js'
import { Refus, slugLibre, texte } from '../metier.js'
import { chiffrerMdp, fermerSession, limiteur, ouvrirSession, verifierMdp } from '../securite.js'

const formulaire = ({ titre, action, champs, bouton, autre, erreur, valeurs = {} }) => page({
  titre: `${titre}, Volumenu`, classe: 'compte',
  corps: html`<header class="haut"><a href="/">${logo}</a></header>
<main class="etroit"><h1>${titre}</h1>
${erreur && html`<p class="alerte" role="alert">${erreur}</p>`}
<form method="post" action="${action}" class="pile">
${champs.map(c => html`<label>${c.nom}<input name="${c.id}" type="${c.type ?? 'text'}" autocomplete="${c.auto}" value="${valeurs[c.id]}" required ${c.min && html`minlength="${c.min}"`} maxlength="${c.max ?? 200}">${c.aide && html`<small>${c.aide}</small>`}</label>`)}
<button class="bouton">${bouton}</button></form>
<p class="discret">${autre}</p></main>`,
})

const inscription = (valeurs, erreur) => formulaire({
  titre: 'Créer votre carte', action: '/inscription', bouton: 'Créer ma carte', valeurs, erreur,
  champs: [
    { id: 'nom', nom: 'Nom du restaurant', auto: 'organization', max: 80 },
    { id: 'email', nom: 'E-mail', type: 'email', auto: 'email' },
    { id: 'mdp', nom: 'Mot de passe', type: 'password', auto: 'new-password', min: 10, aide: '10 caractères au moins.' },
  ],
  autre: html`Déjà un compte ? <a href="/connexion">Se connecter</a>`,
})
const connexion = (valeurs, erreur) => formulaire({
  titre: 'Se connecter', action: '/connexion', bouton: 'Se connecter', valeurs, erreur,
  champs: [
    { id: 'email', nom: 'E-mail', type: 'email', auto: 'email' },
    { id: 'mdp', nom: 'Mot de passe', type: 'password', auto: 'current-password' },
  ],
  autre: html`Pas encore de carte ? <a href="/inscription">En créer une</a>`,
})

export default async function (app) {
  const { db } = app
  const essaiOk = limiteur(10, 15 * 60 * 1000)
  const creationOk = limiteur(10, 60 * 60 * 1000)
  const entrer = (q, r, id) => {
    const { jeton, maxAge } = ouvrirSession(db, id)
    return r.setCookie('session', jeton, { path: '/', httpOnly: true, sameSite: 'lax', secure: q.adresse().startsWith('https:'), maxAge })
      .redirect('/gestion', 303)
  }

  app.get('/inscription', async (q, r) => q.compte ? r.redirect('/gestion') : r.html(inscription()))
  app.get('/connexion', async (q, r) => q.compte ? r.redirect('/gestion') : r.html(connexion()))

  app.post('/inscription', async (q, r) => {
    const b = q.body ?? {}
    try {
      if (!creationOk(q.ip)) throw new Refus('Trop de créations depuis cette connexion. Réessayez dans une heure.', 429)
      const nom = texte(b.nom, 80, 'le nom du restaurant')
      const email = texte(b.email, 200, "l'e-mail").toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refus("Cet e-mail n'est pas valide.")
      const mdp = String(b.mdp ?? '')
      if (mdp.length < 10 || mdp.length > 200) throw new Refus('Le mot de passe doit faire au moins 10 caractères.')
      if (db.un('SELECT 1 FROM utilisateurs WHERE email = ?', email)) throw new Refus('Cet e-mail a déjà un compte. Connectez-vous.')
      const chiffre = await chiffrerMdp(mdp)
      const id = db.transaction(() => {
        const rest = db.faire('INSERT INTO restaurants (nom, slug) VALUES (?, ?)', nom, slugLibre(db, nom)).lastInsertRowid
        for (const [i, c] of ['Entrées', 'Plats', 'Desserts'].entries()) db.faire('INSERT INTO categories (restaurant_id, nom, ordre) VALUES (?, ?, ?)', rest, c, i)
        return db.faire('INSERT INTO utilisateurs (restaurant_id, email, mdp) VALUES (?, ?, ?)', rest, email, chiffre).lastInsertRowid
      })
      return entrer(q, r, id)
    } catch (e) {
      if (!(e instanceof Refus)) throw e
      return r.code(e.code).html(inscription({ nom: b.nom, email: b.email }, e.message))
    }
  })

  app.post('/connexion', async (q, r) => {
    const email = String(q.body?.email ?? '').trim().toLowerCase()
    if (!essaiOk(q.ip) || !essaiOk('m:' + email)) return r.code(429).html(connexion({ email }, 'Trop d\'essais. Réessayez dans un quart d\'heure.'))
    const u = db.un('SELECT id, mdp FROM utilisateurs WHERE email = ?', email)
    if (!await verifierMdp(String(q.body?.mdp ?? '').slice(0, 200), u?.mdp)) return r.code(401).html(connexion({ email }, 'E-mail ou mot de passe incorrect.'))
    return entrer(q, r, u.id)
  })

  app.post('/deconnexion', async (q, r) => {
    fermerSession(db, q.cookies.session)
    return r.clearCookie('session', { path: '/' }).redirect('/', 303)
  })
}
