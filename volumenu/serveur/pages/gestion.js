import { rm } from 'node:fs/promises'
import QRCode from 'qrcode'
import { connecte } from '../app.js'
import { NB_PHOTOS } from '../config.js'
import { anneau, brut, html, logo, page, prix } from '../html.js'
import { ALLERGENES, REGIMES, Refus, choix, lirePrix, slugifier, texte } from '../metier.js'
import { dossierPlat } from '../ouvrier.js'
import { creerLien } from '../securite.js'
import { etatPlat } from './photos.js'

const cadre = (q, resto, ici, titre, corps, scripts = []) => page({
  titre: `${titre}, ${resto.nom}`, classe: 'gestion', scripts,
  corps: html`<header class="haut"><a href="/gestion">${logo}</a>
<nav aria-label="Gestion">${[['/gestion', 'Carte'], ['/gestion/qr', 'QR codes'], ['/gestion/reglages', 'Réglages']].map(([u, n]) =>
    html`<a href="${u}" ${u === ici && html`aria-current="page"`}>${n}</a>`)}</nav>
<form method="post" action="/deconnexion"><button class="lien">Se déconnecter</button></form></header>
<main>${corps}</main>`,
})

export default async function (app) {
  const { db, cfg } = app
  app.addHook('preHandler', async (q, r) => {
    if (!q.routeOptions.url?.startsWith('/gestion')) return
    const refus = await connecte(q, r)
    if (refus) return refus
    q.resto = db.un('SELECT * FROM restaurants WHERE id = ?', q.compte.restaurant_id)
  })
  app.decorateRequest('resto', null)

  // Toute lecture passe par ces deux fonctions : jamais un plat d'un autre restaurant.
  const lePlat = (q, id = q.params.id) => db.un('SELECT * FROM plats WHERE id = ? AND restaurant_id = ?', Number(id) || 0, q.resto.id)
    ?? (() => { throw new Refus("Ce plat n'existe pas.", 404) })()
  const laCategorie = (q, id) => db.un('SELECT * FROM categories WHERE id = ? AND restaurant_id = ?', Number(id) || 0, q.resto.id)
    ?? (() => { throw new Refus("Cette partie de la carte n'existe pas.", 404) })()
  const categories = q => db.tous('SELECT * FROM categories WHERE restaurant_id = ? ORDER BY ordre, id', q.resto.id)

  // --- La carte -----------------------------------------------------------------
  const badge = p => {
    const e = etatPlat(db, p)
    if (e.etat === 'attente' || e.etat === 'en_cours') return html`<span class="etat calcul">3D en calcul</span>`
    if (e.etat === 'echec') return html`<span class="etat rate">À refilmer</span>`
    if (p.version) return html`<span class="etat ${p.en_3d ? 'pret' : ''}">${p.en_3d ? 'En 3D' : '3D masquée'}</span>`
    return e.photos ? html`<span class="etat">${e.photos} photos</span>` : e.videos ? html`<span class="etat">Vidéo reçue</span>` : ''
  }

  app.get('/gestion', async (q, r) => {
    const cats = categories(q)
    const plats = db.tous('SELECT * FROM plats WHERE restaurant_id = ? ORDER BY ordre, id', q.resto.id)
    const semaine = Object.fromEntries(db.tous(`SELECT quoi, SUM(n) n FROM compteurs WHERE restaurant_id = ? AND jour > date('now', '-7 days') GROUP BY quoi`, q.resto.id).map(x => [x.quoi, x.n]))
    const parPlat = Object.fromEntries(db.tous(`SELECT plat_id, SUM(n) n FROM compteurs WHERE restaurant_id = ? AND quoi = 'plat' AND jour > date('now', '-7 days') GROUP BY plat_id`, q.resto.id).map(x => [x.plat_id, x.n]))
    const chiffres = [['carte', 'cartes ouvertes'], ['plat', 'plats regardés en 3D'], ['ra', 'plats posés sur la table']]
    return r.html(cadre(q, q.resto, '/gestion', 'Votre carte', html`
<div class="titre"><h1>${q.resto.nom}</h1><a class="bouton second" href="/c/${q.resto.slug}" target="_blank" rel="noopener">Voir la carte</a></div>
<dl class="chiffres" aria-label="Sept derniers jours">${chiffres.map(([k, n]) => html`<div><dd>${semaine[k] ?? 0}</dd><dt>${n}</dt></div>`)}<p>sur 7 jours</p></dl>
${cats.map((c, i) => {
      const siens = plats.filter(p => p.categorie_id === c.id)
      return html`<section class="partie" id="c${c.id}">
<div class="partie-tete"><h2>${c.nom}</h2>
<details class="menu"><summary aria-label="Modifier « ${c.nom} »">Modifier</summary><div class="pile">
<form method="post" action="/gestion/categories/${c.id}" class="ligne"><input name="nom" value="${c.nom}" maxlength="60" required aria-label="Nom"><button class="bouton second">Renommer</button></form>
<div class="ligne">
<form method="post" action="/gestion/categories/${c.id}/deplacer"><button class="lien" name="sens" value="-1" ${i === 0 && 'disabled'}>Monter</button></form>
<form method="post" action="/gestion/categories/${c.id}/deplacer"><button class="lien" name="sens" value="1" ${i === cats.length - 1 && 'disabled'}>Descendre</button></form>
${!siens.length && html`<form method="post" action="/gestion/categories/${c.id}/supprimer"><button class="lien danger">Supprimer</button></form>`}</div></div></details></div>
${siens.length ? html`<ul class="plats">${siens.map((p, j) => html`<li class="${p.disponible ? '' : 'epuise'}">
<a class="vignette" href="/gestion/plats/${p.id}" tabindex="-1" aria-hidden="true">${p.version ? html`<img src="/m/${p.id}/${p.version}/apercu.webp" alt="" width="64" height="64" loading="lazy">` : anneau({ n: 20, faits: 0, taille: 44 })}</a>
<div class="nom"><a href="/gestion/plats/${p.id}">${p.nom}</a><span>${prix(p.prix)}${parPlat[p.id] ? html`, vu ${parPlat[p.id]} fois` : ''}</span></div>
${badge(p)}
<form method="post" action="/gestion/plats/${p.id}/deplacer" class="fleches"><button name="sens" value="-1" aria-label="Monter ${p.nom}" ${j === 0 && 'disabled'}>↑</button><button name="sens" value="1" aria-label="Descendre ${p.nom}" ${j === siens.length - 1 && 'disabled'}>↓</button></form>
<form method="post" action="/gestion/plats/${p.id}/disponible"><button class="lien">${p.disponible ? 'Épuisé ?' : 'Remettre'}</button></form></li>`)}</ul>` : html`<p class="vide">Rien ici pour l'instant.</p>`}
<a class="ajouter" href="/gestion/plats/nouveau?categorie=${c.id}">Ajouter un plat</a></section>`
    })}
<form method="post" action="/gestion/categories" class="ligne nouvelle"><input name="nom" placeholder="Boissons, Formules…" maxlength="60" required aria-label="Nouvelle partie de la carte"><button class="bouton second">Ajouter une partie</button></form>`))
  })

  const retour = (r, ancre = '') => r.redirect('/gestion' + ancre, 303)
  const echanger = (table, liste, id, sens) => {
    const i = liste.findIndex(x => x.id === id), j = i + (Number(sens) < 0 ? -1 : 1)
    if (i < 0 || j < 0 || j >= liste.length) return
    ;[liste[i], liste[j]] = [liste[j], liste[i]]
    db.transaction(() => liste.forEach((x, k) => db.faire(`UPDATE ${table} SET ordre = ? WHERE id = ?`, k, x.id)))
  }

  app.post('/gestion/categories', async (q, r) => {
    const nom = texte(q.body?.nom, 60, 'le nom')
    const id = db.faire('INSERT INTO categories (restaurant_id, nom, ordre) VALUES (?, ?, ?)', q.resto.id, nom, categories(q).length).lastInsertRowid
    return retour(r, '#c' + id)
  })
  app.post('/gestion/categories/:id', async (q, r) => {
    const c = laCategorie(q, q.params.id)
    db.faire('UPDATE categories SET nom = ? WHERE id = ?', texte(q.body?.nom, 60, 'le nom'), c.id)
    return retour(r, '#c' + c.id)
  })
  app.post('/gestion/categories/:id/deplacer', async (q, r) => {
    const c = laCategorie(q, q.params.id)
    echanger('categories', categories(q), c.id, q.body?.sens)
    return retour(r, '#c' + c.id)
  })
  app.post('/gestion/categories/:id/supprimer', async (q, r) => {
    const c = laCategorie(q, q.params.id)
    if (db.un('SELECT 1 FROM plats WHERE categorie_id = ?', c.id)) throw new Refus('Déplacez ou supprimez d\'abord ses plats.')
    db.faire('DELETE FROM categories WHERE id = ?', c.id)
    return retour(r)
  })

  // --- Un plat --------------------------------------------------------------------
  const lireFormulaire = q => {
    const b = q.body ?? {}
    return {
      categorie: laCategorie(q, b.categorie).id, nom: texte(b.nom, 100, 'le nom du plat'),
      description: texte(b.description, 500, 'la description', false), prix: lirePrix(b.prix),
      allergenes: JSON.stringify(choix(b.allergenes, ALLERGENES)), regimes: JSON.stringify(choix(b.regimes, REGIMES)),
    }
  }
  const cases = (nom, titre, liste, actifs) => html`<fieldset><legend>${titre}</legend><div class="cases">${Object.entries(liste).map(([k, v]) =>
    html`<label><input type="checkbox" name="${nom}" value="${k}" ${actifs.includes(k) && 'checked'}><span>${v}</span></label>`)}</div></fieldset>`
  const formulaire = (q, p, action, bouton, erreur) => html`${erreur && html`<p class="alerte" role="alert">${erreur}</p>`}
<form method="post" action="${action}" class="pile">
<label>Nom<input name="nom" value="${p.nom}" maxlength="100" required></label>
<div class="deux"><label>Prix en euros<input name="prix" value="${p.prix}" inputmode="decimal" placeholder="14,50" required></label>
<label>Partie de la carte<select name="categorie">${categories(q).map(c => html`<option value="${c.id}" ${c.id === Number(p.categorie_id) && 'selected'}>${c.nom}</option>`)}</select></label></div>
<label>Description<textarea name="description" rows="3" maxlength="500">${p.description}</textarea></label>
${cases('allergenes', 'Allergènes présents', ALLERGENES, p.allergenes)}
${cases('regimes', 'Mentions', REGIMES, p.regimes)}
<button class="bouton">${bouton}</button></form>`
  const repris = b => ({ nom: b?.nom, prix: b?.prix, categorie_id: b?.categorie, description: b?.description, allergenes: choix(b?.allergenes, ALLERGENES), regimes: choix(b?.regimes, REGIMES) })

  app.get('/gestion/plats/nouveau', async (q, r) => {
    if (!categories(q).length) throw new Refus("Ajoutez d'abord une partie à votre carte.")
    return r.html(cadre(q, q.resto, '', 'Nouveau plat', html`<div class="etroit"><h1>Nouveau plat</h1>
${formulaire(q, { categorie_id: q.query.categorie, allergenes: [], regimes: [] }, '/gestion/plats', 'Enregistrer et passer à la 3D')}</div>`))
  })
  app.post('/gestion/plats', async (q, r) => {
    try {
      const f = lireFormulaire(q)
      const { n } = db.un('SELECT COUNT(*) n FROM plats WHERE categorie_id = ?', f.categorie)
      const id = db.faire('INSERT INTO plats (restaurant_id, categorie_id, nom, description, prix, allergenes, regimes, ordre) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        q.resto.id, f.categorie, f.nom, f.description, f.prix, f.allergenes, f.regimes, n).lastInsertRowid
      return r.redirect(`/gestion/plats/${id}#photos`, 303)
    } catch (e) {
      if (!(e instanceof Refus) || e.code !== 400) throw e
      return r.code(400).html(cadre(q, q.resto, '', 'Nouveau plat', html`<div class="etroit"><h1>Nouveau plat</h1>${formulaire(q, repris(q.body), '/gestion/plats', 'Enregistrer et passer à la 3D', e.message)}</div>`))
    }
  })

  const panneau3d = async (q, p) => {
    const e = etatPlat(db, p), lien = creerLien(cfg.secret, p.id), adresse = `${q.adresse()}/photo/${lien}`
    const qr = brut(await QRCode.toString(adresse, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0f1a3a', light: '#0000' } }))
    const photographier = html`<div class="prise"><div class="qr-tel">${qr}</div><div><p>Scannez ce code avec votre téléphone : vous pourrez filmer le plat ou le prendre en photo, sans vous connecter. Le lien marche 12 heures.</p>
<a class="bouton" href="/photo/${lien}">${e.photos || e.videos ? 'Reprendre ici' : 'Filmer ou importer depuis cet appareil'}</a></div></div>`
    if (e.etat === 'attente' || e.etat === 'en_cours') return html`<div class="calcul3d" data-suivi="${lien}">${anneau({ faits: Math.round(e.progres * NB_PHOTOS), taille: 180 })}<p role="status">${e.libelle}</p><p class="discret">Comptez quelques minutes. Vous pouvez fermer cette page.</p></div>`
    return html`${e.etat === 'echec' && html`<p class="alerte" role="alert">${e.erreur}</p>
<form method="post" action="/gestion/plats/${p.id}/relancer"><button class="bouton second">Relancer avec les mêmes images</button></form>`}
${p.version ? html`<model-viewer src="/m/${p.id}/${p.version}/plat.glb" poster="/m/${p.id}/${p.version}/apercu.webp" alt="${p.nom} en 3D" camera-controls touch-action="pan-y" shadow-intensity="0.7" tone-mapping="neutral" min-camera-orbit="auto 5deg auto" max-camera-orbit="auto 88deg auto" camera-orbit="30deg 58deg auto"></model-viewer>
<form method="post" action="/gestion/plats/${p.id}/afficher" class="ligne entre"><span>${p.en_3d ? 'Visible en 3D sur votre carte.' : 'La carte montre seulement la photo.'}</span><button class="bouton second">${p.en_3d ? 'Masquer la 3D' : 'Afficher la 3D'}</button></form>
${e.definition && e.definition < 1800 && html`<p class="discret">Ce modèle vient d'images en ${e.definition} pixels, ce qui limite sa finesse. Pour un plat plus net, refaites la prise de vue avec « Filmer le plat », ou importez la vidéo 4K d'origine.</p>`}
<details class="refaire"><summary>Refaire la prise de vue</summary>${photographier}</details>` : photographier}`
  }
  const pagePlat = async (q, p, valeurs, erreur) => cadre(q, q.resto, '', p.nom, html`
<p class="fil"><a href="/gestion#c${p.categorie_id}">Retour à la carte</a></p>
<div class="fiche"><section>
<h1>${p.nom}</h1>${formulaire(q, valeurs, `/gestion/plats/${p.id}`, 'Enregistrer', erreur)}
<form method="post" action="/gestion/plats/${p.id}/supprimer" data-confirmer="Supprimer « ${p.nom} », ses photos et son modèle 3D ?"><button class="lien danger">Supprimer ce plat</button></form></section>
<section id="photos" class="volet"><h2>Le plat en 3D</h2>${await panneau3d(q, p)}</section></div>`,
  ['/s/gestion.js', p.version && '/s/model-viewer-4.4.0.js'].filter(Boolean))
  const valeursDe = p => ({ ...p, prix: (p.prix / 100).toFixed(2).replace('.', ',').replace(/,00$/, ''), allergenes: JSON.parse(p.allergenes), regimes: JSON.parse(p.regimes) })

  app.get('/gestion/plats/:id', async (q, r) => { const p = lePlat(q); return r.html(await pagePlat(q, p, valeursDe(p))) })
  app.post('/gestion/plats/:id', async (q, r) => {
    const p = lePlat(q)
    try {
      const f = lireFormulaire(q)
      db.faire('UPDATE plats SET categorie_id = ?, nom = ?, description = ?, prix = ?, allergenes = ?, regimes = ? WHERE id = ?', f.categorie, f.nom, f.description, f.prix, f.allergenes, f.regimes, p.id)
      return retour(r, '#c' + f.categorie)
    } catch (e) {
      if (!(e instanceof Refus) || e.code !== 400) throw e
      return r.code(400).html(await pagePlat(q, p, repris(q.body), e.message))
    }
  })
  app.post('/gestion/plats/:id/disponible', async (q, r) => { const p = lePlat(q); db.faire('UPDATE plats SET disponible = 1 - disponible WHERE id = ?', p.id); return retour(r, '#c' + p.categorie_id) })
  app.post('/gestion/plats/:id/afficher', async (q, r) => { const p = lePlat(q); db.faire('UPDATE plats SET en_3d = 1 - en_3d WHERE id = ?', p.id); return r.redirect(`/gestion/plats/${p.id}#photos`, 303) })
  app.post('/gestion/plats/:id/relancer', async (q, r) => {
    const p = lePlat(q)
    if (!p.largeur_cm || !etatPlat(db, p).assez) throw new Refus("Filmez ou photographiez d'abord ce plat.")
    db.faire(`INSERT INTO travaux (plat_id) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM travaux WHERE plat_id = ? AND etat IN ('attente', 'en_cours'))`, p.id, p.id)
    return r.redirect(`/gestion/plats/${p.id}#photos`, 303)
  })
  app.post('/gestion/plats/:id/deplacer', async (q, r) => {
    const p = lePlat(q)
    echanger('plats', db.tous('SELECT id FROM plats WHERE categorie_id = ? ORDER BY ordre, id', p.categorie_id), p.id, q.body?.sens)
    return retour(r, '#c' + p.categorie_id)
  })
  app.post('/gestion/plats/:id/supprimer', async (q, r) => {
    const p = lePlat(q)
    if (db.un(`SELECT 1 FROM travaux WHERE plat_id = ? AND etat = 'en_cours'`, p.id)) throw new Refus('Le modèle 3D est en cours de calcul. Attendez la fin pour supprimer ce plat.', 409)
    db.faire('DELETE FROM plats WHERE id = ?', p.id)
    await rm(dossierPlat(cfg, p.id), { recursive: true, force: true })
    return retour(r, '#c' + p.categorie_id)
  })

  // --- QR codes --------------------------------------------------------------------
  const lienCarte = (q, table) => `${q.adresse()}/c/${q.resto.slug}${table ? `?t=${table}` : ''}`
  app.get('/gestion/qr', async (q, r) => {
    const n = q.resto.tables
    const chevalets = await Promise.all(Array.from({ length: n }, async (_, i) => html`<li class="chevalet">
<p class="ch-nom">${q.resto.nom}</p><div class="ch-qr">${brut(await QRCode.toString(lienCarte(q, i + 1), { type: 'svg', margin: 0, errorCorrectionLevel: 'Q', color: { dark: '#0f1a3a', light: '#0000' } }))}</div>
<p class="ch-dire">Scannez, puis tournez autour des plats</p><p class="ch-table">Table ${i + 1}</p></li>`))
    return r.html(cadre(q, q.resto, '/gestion/qr', 'QR codes', html`
<div class="titre pas-imprimer"><h1>QR codes</h1><button class="bouton" data-imprimer>Imprimer</button></div>
<div class="pas-imprimer"><p>Un code par table, quatre par feuille A4. Tous mènent à <a href="${lienCarte(q)}" target="_blank" rel="noopener">${lienCarte(q)}</a>.</p>
<form method="post" action="/gestion/qr" class="ligne"><label class="court">Nombre de tables<input name="tables" type="number" min="1" max="200" value="${n}" required></label><button class="bouton second">Mettre à jour</button>
<a class="lien" href="/gestion/qr.svg" download="qr-${q.resto.slug}.svg">Télécharger un QR code seul (SVG)</a></form></div>
<ul class="chevalets">${chevalets}</ul>`, ['/s/gestion.js']))
  })
  app.post('/gestion/qr', async (q, r) => {
    const n = Number(q.body?.tables)
    if (!Number.isInteger(n) || n < 1 || n > 200) throw new Refus('Indiquez entre 1 et 200 tables.')
    db.faire('UPDATE restaurants SET tables = ? WHERE id = ?', n, q.resto.id)
    return r.redirect('/gestion/qr', 303)
  })
  app.get('/gestion/qr.svg', async (q, r) => r.type('image/svg+xml').send(await QRCode.toString(lienCarte(q), { type: 'svg', margin: 4, errorCorrectionLevel: 'Q' })))

  // --- Réglages ----------------------------------------------------------------------
  const COULEURS = { '#1c43b8': 'Bleu émail', '#0f6b4f': 'Vert bouteille', '#a3222c': 'Rouge vin', '#8a4b08': 'Caramel', '#5b2a86': 'Aubergine', '#1d1d1f': 'Noir ardoise' }
  const pageReglages = (q, v, erreur) => cadre(q, q.resto, '/gestion/reglages', 'Réglages', html`<div class="etroit"><h1>Réglages</h1>
${erreur && html`<p class="alerte" role="alert">${erreur}</p>`}
<form method="post" action="/gestion/reglages" class="pile">
<label>Nom du restaurant<input name="nom" value="${v.nom}" maxlength="80" required></label>
<label>Phrase d'accueil<input name="accroche" value="${v.accroche}" maxlength="140" placeholder="Cuisine de marché, midi et soir"></label>
<label>Adresse de la carte<span class="prefixe"><span>${q.adresse().replace(/^https?:\/\//, '')}/c/</span><input name="slug" value="${v.slug}" maxlength="40" pattern="[a-z0-9\\-]+" required></span><small>Si vous la changez, les QR codes déjà imprimés ne marcheront plus.</small></label>
<fieldset><legend>Couleur</legend><div class="cases couleurs">${Object.entries(COULEURS).map(([c, n]) => html`<label><input type="radio" name="couleur" value="${c}" ${v.couleur === c && 'checked'}><span style="--c:${c}">${n}</span></label>`)}</div></fieldset>
<fieldset><legend>Ambiance de la carte</legend><div class="cases">${[['clair', 'Claire'], ['sombre', 'Sombre']].map(([k, n]) => html`<label><input type="radio" name="ambiance" value="${k}" ${v.ambiance === k && 'checked'}><span>${n}</span></label>`)}</div></fieldset>
<button class="bouton">Enregistrer</button></form></div>`)
  app.get('/gestion/reglages', async (q, r) => r.html(pageReglages(q, q.resto)))
  app.post('/gestion/reglages', async (q, r) => {
    const b = q.body ?? {}
    try {
      const nom = texte(b.nom, 80, 'le nom du restaurant'), slug = slugifier(texte(b.slug, 40, "l'adresse de la carte"))
      if (db.un('SELECT 1 FROM restaurants WHERE slug = ? AND id <> ?', slug, q.resto.id)) throw new Refus('Cette adresse est déjà prise par un autre restaurant.')
      db.faire('UPDATE restaurants SET nom = ?, accroche = ?, slug = ?, couleur = ?, ambiance = ? WHERE id = ?', nom, texte(b.accroche, 140, "la phrase d'accueil", false), slug,
        Object.hasOwn(COULEURS, b.couleur) ? b.couleur : q.resto.couleur, b.ambiance === 'sombre' ? 'sombre' : 'clair', q.resto.id)
      return retour(r)
    } catch (e) {
      if (!(e instanceof Refus)) throw e
      return r.code(e.code).html(pageReglages(q, { ...q.resto, ...b }, e.message))
    }
  })
}
