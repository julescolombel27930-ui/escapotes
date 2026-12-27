import { existsSync } from 'node:fs'
import { join } from 'node:path'
import QRCode from 'qrcode'
import { RACINE } from '../config.js'
import { anneau, brut, html, logo, page } from '../html.js'

export default async function (app) {
  const { db } = app
  app.get('/', async (q, r) => {
    const demo = db.un(`SELECT 1 FROM restaurants WHERE slug = 'demo'`)
    const qr = demo && brut(await QRCode.toString(`${q.adresse()}/c/demo`, { type: 'svg', margin: 0, errorCorrectionLevel: 'Q', color: { dark: '#0f1a3a', light: '#0000' } }))
    const planche = existsSync(join(RACINE, 'public/demo/planche.jpg'))
    return r.html(page({
      titre: 'Volumenu, la carte de votre restaurant en 3D', classe: 'vitrine',
      description: 'Filmez vos plats avec votre téléphone. Volumenu en fait des modèles 3D à taille réelle, sur votre carte, derrière un QR code.',
      scripts: ['/s/model-viewer-4.4.0.js', '/s/vitrine.js'],
      corps: html`<header class="haut"><a href="/">${logo}</a><nav aria-label="Compte">${q.compte ? html`<a href="/gestion">Ma carte</a>` : html`<a href="/connexion">Se connecter</a>`}</nav></header>
<main>
<section class="accueil"><div class="accroche"><h1>Vos clients voient l'assiette avant de la commander</h1>
<p>Filmez l'assiette pendant qu'elle tourne, ou prenez-la en photo sous cinquante angles. Le plat apparaît en 3D et à taille réelle sur votre carte, derrière un QR code.</p>
<p class="actions"><a class="bouton" href="/inscription">Créer ma carte</a>${demo && html`<a class="bouton second" href="/c/demo">Ouvrir la carte d'essai</a>`}</p></div>
<div class="plateau">${anneau({ taille: 600, r1: 44.5, r2: 48.5, classe: 'grand', faits: 0 })}
<model-viewer src="/s/demo/burger.glb" poster="/s/demo/burger.webp" alt="Un burger et ses frites en 3D, à faire tourner" camera-controls touch-action="pan-y" disable-zoom interaction-prompt="none" shadow-intensity="0" tone-mapping="neutral" camera-orbit="-20deg 62deg auto" min-camera-orbit="auto 20deg auto" max-camera-orbit="auto 85deg auto" auto-rotate auto-rotate-delay="0" rotation-per-second="10deg"></model-viewer>
<p class="compteur" aria-hidden="true">Vue <b>1</b> sur 50</p></div></section>
<section class="etapes"><h2>De l'assiette à la carte</h2><ol>
<li><h3>Faites tourner l'assiette</h3><p>Trente secondes de vidéo avec votre téléphone, sans vous lever. Volumenu garde les images nettes et ignore la table, les verres et les mains. Pour une assiette toute blanche, un guide déclenche cinquante photos autour du plat.</p>${planche && html`<img src="/s/demo/planche.jpg" alt="Cinquante vues d'un même burger, sous tous les angles" width="1200" height="450" loading="lazy">`}</li>
<li><h3>Laissez faire le calcul</h3><p>Les images deviennent un volume, détouré et mis à l'échelle grâce à la largeur de l'assiette. Quelques minutes par plat, sans rien installer.</p></li>
<li><h3>Posez le QR code</h3><p>Un code par table, prêt à imprimer. Le client scanne, fait tourner le plat, et peut le poser devant lui en réalité augmentée. Aucune application à télécharger.</p></li></ol></section>
<section class="service"><h2>Pensée pour le service</h2><ul>
<li><h3>Épuisé en un geste</h3><p>Le plat du jour est parti ? Un appui, et il est barré sur la carte.</p></li>
<li><h3>Les 14 allergènes</h3><p>À cocher pour chaque plat, affichés par écrit sur la carte.</p></li>
<li><h3>Ce qui attire l'œil</h3><p>Combien de fois chaque plat est regardé en 3D, sans cookie ni donnée sur vos clients.</p></li></ul></section>
${demo && html`<section class="essai"><div class="essai-qr">${qr}</div><div><h2>Essayez comme un client</h2><p>Scannez ce code avec votre téléphone. Les plats de cette carte d'essai sont virtuels : ils ont été modélisés, « photographiés » cinquante fois, puis reconstruits par Volumenu.</p><a class="bouton second" href="/c/demo">Ou ouvrez-la ici</a></div></section>`}
</main><footer class="pied">${logo}</footer>`,
    }))
  })
}
