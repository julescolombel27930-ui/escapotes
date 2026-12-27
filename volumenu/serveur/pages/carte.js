import { anneau, html, page, prix } from '../html.js'
import { ALLERGENES, REGIMES, Refus } from '../metier.js'
import { limiteur } from '../securite.js'

const COMPTES = new Set(['carte', 'plat', 'ra'])

export default async function (app) {
  const { db } = app
  const leResto = slug => db.un('SELECT * FROM restaurants WHERE slug = ?', slug)
    ?? (() => { throw new Refus("Cette carte n'existe pas, ou a changé d'adresse.", 404) })()
  const plats = r => db.tous(`SELECT p.*, c.nom AS partie FROM plats p JOIN categories c ON c.id = p.categorie_id
    WHERE p.restaurant_id = ? ORDER BY c.ordre, c.id, p.ordre, p.id`, r.id)
  const visible3d = p => p.version > 0 && p.en_3d === 1
  const mentions = p => {
    const reg = JSON.parse(p.regimes), all = JSON.parse(p.allergenes)
    return html`${reg.length > 0 && html`<span class="regimes">${reg.map(k => html`<span>${REGIMES[k]}</span>`)}</span>`}
${all.length > 0 && html`<span class="allergenes">Allergènes : ${all.map(k => ALLERGENES[k]).join(', ')}</span>`}`
  }
  const habit = (r, reste) => page({ ...reste, classe: `carte ${r.ambiance} ${reste.classe ?? ''}`, style: `--marque:${r.couleur}` })
  const suite = q => /^\d{1,3}$/.test(q.query.t ?? '') ? `?t=${q.query.t}` : ''

  app.get('/c/:slug', async (q, r) => {
    const resto = leResto(q.params.slug), tous = plats(resto)
    const parties = [...new Map(tous.map(p => [p.categorie_id, p.partie]))]
    const t = suite(q)
    return r.header('cache-control', 'no-cache').html(habit(resto, {
      titre: `${resto.nom}, la carte`, description: resto.accroche || `La carte de ${resto.nom}`, scripts: ['/s/carte.js'],
      corps: html`<header class="c-tete" data-vu="carte" data-resto="${resto.slug}"><h1>${resto.nom}</h1>${resto.accroche && html`<p>${resto.accroche}</p>`}${t && html`<p class="c-table">Table ${q.query.t}</p>`}</header>
${parties.length > 1 && html`<nav class="c-parties" aria-label="Parties de la carte">${parties.map(([id, nom]) => html`<a href="#p${id}">${nom}</a>`)}</nav>`}
<main>${parties.length ? parties.map(([id, nom]) => html`<section id="p${id}"><h2>${nom}</h2><ul>${tous.filter(p => p.categorie_id === id).map(p => {
        const corps = html`<span class="c-nom">${p.nom}</span><span class="c-prix">${p.disponible ? prix(p.prix) : 'Épuisé'}</span>
${p.description && html`<span class="c-desc">${p.description}</span>`}${mentions(p)}`
        const epuise = p.disponible ? '' : 'epuise'
        return visible3d(p)
          ? html`<li class="en3d ${epuise}"><a href="/c/${resto.slug}/${p.id}${t}"><span class="c-photo"><img src="/m/${p.id}/${p.version}/apercu.webp" alt="" width="800" height="800" loading="lazy"><span class="c-3d">${anneau({ n: 16, taille: 18, r1: 26, r2: 48 })}Voir en 3D</span></span>${corps}</a></li>`
          : html`<li class="${epuise}">${p.version > 0 && html`<span class="c-photo"><img src="/m/${p.id}/${p.version}/apercu.webp" alt="" width="800" height="800" loading="lazy"></span>`}${corps}</li>`
      })}</ul></section>`) : html`<p class="vide">La carte arrive bientôt.</p>`}</main>
<footer class="c-pied"><p>Une allergie ? Dites-le nous avant de commander.</p><p><a href="/">Carte en 3D par Volumenu</a></p></footer>`,
    }))
  })

  app.get('/c/:slug/:plat', async (q, r) => {
    const resto = leResto(q.params.slug), liste = plats(resto).filter(visible3d)
    const i = liste.findIndex(p => p.id === Number(q.params.plat))
    if (i < 0) throw new Refus("Ce plat n'est plus à la carte.", 404)
    const p = liste[i], t = suite(q), base = `/m/${p.id}/${p.version}`
    const voisin = d => liste.length > 1 ? liste[(i + d + liste.length) % liste.length] : null
    const lien = (v, sens, mot) => v && html`<a href="/c/${resto.slug}/${v.id}${t}" rel="${sens}"><small>${mot}</small>${v.nom}</a>`
    return r.header('cache-control', 'no-cache').html(habit(resto, {
      titre: `${p.nom}, ${resto.nom}`, description: p.description, classe: 'un-plat',
      scripts: ['/s/model-viewer-4.4.0.js', '/s/carte.js'],
      corps: html`<header class="p-tete"><a href="/c/${resto.slug}${t}#p${p.categorie_id}">Retour à la carte</a></header>
<main><div class="p-scene">
<model-viewer id="plat" src="${base}/plat.glb" poster="${base}/apercu.webp" alt="${p.nom}, modèle 3D à faire tourner" data-vu="plat" data-resto="${resto.slug}" data-plat="${p.id}"
 ar ar-modes="webxr scene-viewer quick-look" ar-scale="fixed" ar-placement="floor" camera-controls touch-action="pan-y" interaction-prompt="none" shadow-intensity="0.8" shadow-softness="0.9" tone-mapping="neutral"
 camera-orbit="25deg 58deg auto" min-camera-orbit="auto 8deg auto" max-camera-orbit="auto 88deg auto" auto-rotate auto-rotate-delay="600" rotation-per-second="14deg">
<div class="p-charge" slot="progress-bar">${anneau({ faits: 0, taille: 64 })}</div>
<button slot="ar-button" class="bouton">Poser sur ma table</button></model-viewer>
<p class="p-geste" aria-hidden="true">Faites glisser pour tourner autour</p></div>
<div class="p-texte"><h1>${p.nom}</h1><p class="p-prix">${p.disponible ? prix(p.prix) : 'Épuisé'}</p>
${p.description && html`<p>${p.description}</p>`}${p.largeur_cm && html`<p class="p-taille">${String(p.largeur_cm).replace('.', ',')} cm de large en vrai</p>`}<p>${mentions(p)}</p></div>
${liste.length > 1 && html`<nav class="p-suite" aria-label="Autres plats en 3D">${lien(voisin(-1), 'prev', 'Avant')}${lien(voisin(1), 'next', 'Après')}</nav>`}</main>`,
    }))
  })

  // Comptage sans cookie ni identifiant : un total par jour, rien sur la personne.
  const assez = limiteur(120, 60 * 1000)
  app.post('/api/vu', async (q, r) => {
    const { resto, plat, quoi } = q.body ?? {}
    if (!COMPTES.has(quoi) || !assez(q.ip)) return r.code(204).send()
    const x = db.un('SELECT id FROM restaurants WHERE slug = ?', String(resto ?? ''))
    if (!x) return r.code(204).send()
    const id = quoi === 'carte' ? 0 : db.un('SELECT id FROM plats WHERE id = ? AND restaurant_id = ?', Number(plat) || 0, x.id)?.id
    if (id === undefined) return r.code(204).send()
    db.faire(`INSERT INTO compteurs VALUES (?, ?, ?, date('now'), 1) ON CONFLICT DO UPDATE SET n = n + 1`, x.id, id, quoi)
    return r.code(204).send()
  })
}
