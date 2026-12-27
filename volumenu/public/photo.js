// Prise de vue d'un plat : une vidéo où l'on fait tourner l'assiette, ou 50 photos guidées.
const main = document.querySelector('#photo')
const { lien, connecte } = main.dataset
const OBJECTIF = Number(main.dataset.objectif), MIN = Number(main.dataset.min), MAX = Number(main.dataset.max)
const api = `/api/photo/${lien}`
const titre = main.querySelector('h1')
let largeur = main.dataset.largeur

const h = (nom, props = {}, ...enfants) => {
  const e = Object.assign(document.createElement(nom), props)
  e.append(...enfants.filter(x => x != null && x !== false)); return e
}
const montrer = (...e) => main.replaceChildren(titre, ...e.filter(Boolean))
const alerte = m => h('p', { className: 'alerte', role: 'alert', textContent: m })
function anneau(taille, faits = 0, n = OBJECTIF, r1 = 40, r2 = 47) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('class', 'anneau'); s.setAttribute('width', taille); s.setAttribute('height', taille); s.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI - Math.PI / 2, l = document.createElementNS(s.namespaceURI, 'line')
    for (const [k, v] of [['x1', r1 * Math.cos(a)], ['y1', r1 * Math.sin(a)], ['x2', r2 * Math.cos(a)], ['y2', r2 * Math.sin(a)]]) l.setAttribute(k, 50 + v)
    if (i < faits) l.classList.add('on')
    s.append(l)
  }
  return s
}
const remplir = (s, part) => s.querySelectorAll('line').forEach((l, i, t) => l.classList.toggle('on', i < part * t.length))

async function appeler(chemin, options) {
  const r = await fetch(api + chemin, options)
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(d.erreur ?? 'Le réseau ne répond pas. Réessayez.'), { code: r.status })
  return d
}
/** Envoi avec avancement ; réessaie si le réseau coupe, pas si le serveur refuse. */
function envoyer(fichier, nom, avance = () => {}, essai = 0) {
  return new Promise((ok, ko) => {
    const x = new XMLHttpRequest(), f = new FormData()
    f.append('photo', fichier, nom)
    const encore = () => essai < 3 ? setTimeout(() => envoyer(fichier, nom, avance, essai + 1).then(ok, ko), 1000 * 2 ** essai) : ko(new Error("L'envoi n'a pas abouti. Vérifiez le réseau et réessayez."))
    x.upload.onprogress = e => avance(e.loaded / e.total)
    x.onerror = encore
    x.onload = () => {
      let d = {}; try { d = JSON.parse(x.responseText) } catch { /* réponse vide */ }
      x.status < 300 ? ok(d) : x.status >= 500 ? encore() : ko(new Error(d.erreur ?? 'Fichier refusé.'))
    }
    x.open('POST', api + '/photos'); x.send(f)
  })
}
/** Le calcul ne se sert de rien au-delà de cette définition : inutile de l'envoyer. */
const COTE = 2560
async function reduire(fichier) {
  try {
    const im = await createImageBitmap(fichier, { imageOrientation: 'from-image' })
    const e = Math.min(1, COTE / Math.max(im.width, im.height))
    const c = h('canvas', { width: Math.round(im.width * e), height: Math.round(im.height * e) })
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close()
    return await new Promise(ok => c.toBlob(b => ok(b ?? fichier), 'image/jpeg', 0.92))
  } catch { return fichier }
}

// --- Accueil -------------------------------------------------------------------
const direct = !!navigator.mediaDevices?.getUserMedia
function accueil(etat, message, secours = !direct) {
  const deja = etat.videos ? 'Une vidéo est déjà enregistrée pour ce plat.' : etat.photos ? `${etat.photos} photos sont déjà enregistrées pour ce plat.` : ''
  const choisir = (texte, classe, props) => {
    const input = h('input', { type: 'file', ...props, ariaLabel: texte })
    if (props.capture) input.setAttribute('capture', props.capture)
    input.onchange = () => input.files.length && importer([...input.files], etat)
    return h('label', { className: `bouton ${classe} importer` }, texte, input)
  }
  montrer(message && alerte(message),
    deja && h('p', {}, deja + ' ', h('button', { className: 'lien', textContent: etat.assez ? 'Passer au modèle 3D' : 'Compléter avec des photos', onclick: () => etat.assez ? mesurer() : viser(etat.photos) })),
    h('p', { textContent: "Posez l'appareil au-dessus du bord de la table, le plat entier dans l'image, puis faites tourner l'assiette sur elle-même." }),
    h('ul', { className: 'conseils' },
      h('li', {}, h('b', { textContent: 'Un tour complet, en 30 secondes' }), "Poussez l'assiette par petits gestes, l'appareil ne bouge pas. Un second tour vu de plus haut améliore le résultat."),
      h('li', {}, h('b', { textContent: 'De la lumière, sans flash' }), "Près d'une fenêtre, ou sous la lumière du passe. Dans une salle sombre, les images sont floues."),
      h('li', {}, h('b', { textContent: 'Rien ne doit bouger dans le plat' }), "Dressez, filmez, puis servez. Retirez ce qui dépasse de l'assiette et risque de glisser.")),
    // Filmer ici garde toute la définition. L'appareil photo du téléphone, appelé depuis une page web, compresse souvent la vidéo.
    secours ? choisir('Filmer le plat', '', { accept: 'video/*', capture: 'environment' })
      : h('button', { className: 'bouton', textContent: 'Filmer le plat', onclick: () => viser(0, etat.photos + etat.videos > 0, true) }),
    choisir('Choisir une vidéo ou des photos', 'second', { accept: 'video/*,image/*', multiple: true }),
    h('p', { className: 'discret', textContent: "Vidéo déjà prise ? Choisissez l'original, en 4K si possible. Une vidéo reçue par messagerie est compressée et le plat sera flou." }),
    h('p', { className: 'discret' }, "Assiette blanche et unie ? Posez-la sur un set à motifs ou un journal et ",
      h('button', { className: 'lien', textContent: `prenez ${OBJECTIF} photos en tournant autour`, onclick: () => viser(etat.videos ? 0 : etat.photos, etat.videos) }), '.'))
}

async function importer(fichiers, etat) {
  const videos = fichiers.filter(f => f.type.startsWith('video/')), photos = fichiers.filter(f => !f.type.startsWith('video/')).slice(0, MAX)
  const liste = videos.length ? videos.slice(0, 2) : photos
  if (!videos.length && photos.length + etat.photos < MIN) return accueil(etat, `Il faut au moins ${MIN} photos. Vous en avez choisi ${photos.length}.`)
  const jauge = anneau(200), texte = h('strong', { textContent: 'Envoi…', role: 'status' })
  montrer(h('div', { className: 'jauge' }, jauge, texte, h('p', { className: 'discret', textContent: "Gardez cette page ouverte jusqu'à la fin de l'envoi." })))
  const parts = liste.map(() => 0)
  const maj = () => { const p = parts.reduce((a, b) => a + b, 0) / liste.length; remplir(jauge, p); texte.textContent = `Envoi, ${Math.round(p * 100)} %` }
  try {
    // une vidéo remplace ce qui existait ; des photos s'ajoutent aux photos
    if (videos.length || etat.videos) await appeler('/photos', { method: 'DELETE' })
    const file = liste.map((f, i) => [f, i])
    const un = async () => {
      for (let x; (x = file.shift());) {
        const [f, i] = x
        await envoyer(videos.length ? f : await reduire(f), videos.length ? 'plat.mp4' : 'plat.jpg', p => { parts[i] = p; maj() })
        parts[i] = 1; maj()
      }
    }
    await Promise.all([un(), un(), un()])
    mesurer()
  } catch (e) { accueil(await appeler('').catch(() => etat), e.message) }
}

// --- Photos guidées --------------------------------------------------------------
const TOURS = [
  { n: 20, dire: 'Au ras de la table', aide: "Faites un tour complet autour du plat, l'assiette dans le cercle." },
  { n: 18, dire: 'Montez à mi-hauteur', aide: "Un deuxième tour, l'appareil penché vers le plat." },
  { n: 12, dire: 'Presque au-dessus', aide: 'Un dernier tour, vu du haut.' },
]
/** Le tour d'assiette : l'appareil ne bouge pas, on prend une image nette à chaque petit geste. */
const ROTATION = { assez: 40, voulu: 60, dire: "Faites tourner l'assiette", aide: "Un tour complet, doucement. L'appareil reste immobile, le plat remplit le cercle." }

async function viser(dejaPrises, effacer = false, tourne = false) {
  let flux
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error()
    flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } })
  } catch { return accueil(await appeler(''), "L'appareil photo n'est pas accessible. Autorisez-le dans les réglages du navigateur, ou choisissez une vidéo.", true) }
  if (effacer) await appeler('/photos', { method: 'DELETE' })
  const video = h('video', { autoplay: true, muted: true, playsInline: true, srcObject: flux })
  const mire = anneau(320), eclair = h('div', { className: 'eclair' }), consigne = h('p', { className: 'consigne', role: 'status' })
  const bouton = h('button', { className: 'bouton', textContent: 'Démarrer' }), sortir = h('button', { className: 'lien', textContent: 'Arrêter' }), compte = h('span')
  const ecran = h('div', { className: 'viseur' }, video, h('div', { className: 'mire' }, mire, eclair), h('div', { className: 'bas' }, consigne, h('div', { className: 'ligne' }, sortir, compte, bouton)))
  document.body.append(ecran)
  const veille = await navigator.wakeLock?.request('screen').catch(() => null)

  let prises = dejaPrises, marche = false, erreur = null, fini = false
  const envois = new Set(), petit = h('canvas', { width: 96, height: 72 }), px = petit.getContext('2d', { willReadFrequently: true })
  let derniere = null, tDerniere = 0, nettetes = []
  const but = tourne ? ROTATION.voulu : OBJECTIF, limite = tourne ? MAX : OBJECTIF
  const tour = () => {
    if (tourne) return prises < ROTATION.voulu ? ROTATION : { dire: 'Presque fini', aide: "Quand l'assiette est revenue à son point de départ, touchez « Tour terminé »." }
     let r = prises; for (const [i, t] of TOURS.entries()) { if (r < t.n) return { ...t, i, r }; r -= t.n } return null }
  const dessiner = () => {
    const t = tour(); remplir(mire, prises / but); compte.textContent = tourne ? `${prises} images` : `${Math.min(prises, OBJECTIF)} sur ${OBJECTIF}`
    if (tourne && marche) bouton.disabled = prises < ROTATION.assez
    if (t) consigne.replaceChildren(t.dire, h('small', { textContent: t.aide }))
  }
  /** Netteté et différence avec la photo précédente, sur une image miniature. */
  const analyser = () => {
    px.drawImage(video, 0, 0, 96, 72)
    const d = px.getImageData(0, 0, 96, 72).data, g = new Float32Array(96 * 72)
    for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11
    let net = 0, ecart = 0, n = 0
    for (let y = 1; y < 71; y++) for (let x = 1; x < 95; x++) { const i = y * 96 + x; net += Math.abs(4 * g[i] - g[i - 1] - g[i + 1] - g[i - 96] - g[i + 96]) }
    // au centre seulement : autour, la table ne bouge pas quand c'est l'assiette qui tourne
    if (derniere) for (let y = 14; y < 58; y++) for (let x = 24; x < 72; x++) { const i = y * 96 + x; ecart += Math.abs(g[i] - derniere[i]); n++ }
    return { g, net, ecart: derniere ? ecart / n : 99 }
  }
  async function prendre(g) {
    derniere = g; tDerniere = performance.now(); prises++
    eclair.classList.remove('on'); void eclair.offsetWidth; eclair.classList.add('on'); navigator.vibrate?.(15)
    const c = h('canvas'), e = Math.min(1, COTE / Math.max(video.videoWidth, video.videoHeight))
    c.width = Math.round(video.videoWidth * e); c.height = Math.round(video.videoHeight * e); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height)
    const avant = TOURS.reduce((a, t) => (a.push((a.at(-1) ?? 0) + t.n), a), [])
    if (!tourne && avant.includes(prises) && prises < OBJECTIF) { marche = false; bouton.textContent = 'Continuer'; navigator.vibrate?.([60, 60, 60]) }
    dessiner()
    const envoi = new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92)).then(b => envoyer(b, 'plat.jpg')).catch(x => { erreur = x; prises--; dessiner() }).finally(() => envois.delete(envoi))
    envois.add(envoi)
    if (prises >= limite) terminer()
  }
  const boucle = () => {
    if (fini) return
    if (marche && video.videoWidth && performance.now() - tDerniere > (tourne ? 380 : 700) && envois.size < 6) {
      const a = analyser(); nettetes = [...nettetes.slice(-20), a.net]
      const mediane = [...nettetes].sort((x, y) => x - y)[nettetes.length >> 1]
      if (a.ecart > (tourne ? 3 : 5) && a.net > 0.75 * mediane) prendre(a.g)
    }
    setTimeout(boucle, 80)
  }
  const fermer = () => { fini = true; flux.getTracks().forEach(t => t.stop()); veille?.release(); ecran.remove() }
  async function terminer() {
    fermer()
    montrer(h('div', { className: 'jauge' }, anneau(200, OBJECTIF), h('strong', { textContent: 'Envoi des dernières images…', role: 'status' })))
    await Promise.all(envois)
    const e = await appeler('').catch(() => null)
    e?.assez ? mesurer() : accueil(e ?? { photos: 0, videos: 0 }, erreur?.message ?? `Il manque des photos : ${e?.photos ?? 0} sur ${MIN} au minimum.`)
  }
  bouton.onclick = () => {
    if (tourne && marche) return terminer()
    marche = !marche
    if (tourne) { bouton.textContent = 'Tour terminé'; return dessiner() }
    bouton.textContent = marche ? 'Pause' : 'Continuer' }
  sortir.onclick = async () => { if (prises >= MIN) return terminer(); fermer(); await Promise.all(envois); accueil(await appeler('')) }
  dessiner(); boucle()
}

// --- Mesure, calcul, fin -----------------------------------------------------------
function mesurer(message) {
  const champ = h('input', { name: 'largeur', inputMode: 'decimal', value: largeur, placeholder: '27', required: true, maxLength: 6 })
  const f = h('form', { className: 'pile' }, h('label', {}, "Largeur de l'assiette, en centimètres", champ, h('small', { textContent: "D'un bord à l'autre. C'est ce qui donne au plat sa taille réelle sur la table du client." })), h('button', { className: 'bouton', textContent: 'Créer le modèle 3D' }))
  f.onsubmit = async e => {
    e.preventDefault(); f.querySelector('button').disabled = true
    try { largeur = champ.value; suivre(await appeler('/lancer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ largeur }) })) } catch (x) { mesurer(x.message) }
  }
  montrer(message && alerte(message), h('p', { textContent: 'Les images sont bien arrivées.' }), f, h('button', { className: 'lien', textContent: 'Recommencer la prise de vue', onclick: async () => { await appeler('/photos', { method: 'DELETE' }); accueil({ photos: 0, videos: 0 }) } }))
}
function suivre(e) {
  if (e.etat === 'echec') return accueil(e, e.erreur)
  if (e.etat === 'fini') return montrer(h('div', { className: 'jauge' }, anneau(200, OBJECTIF), h('strong', { textContent: 'Le plat est en 3D' })), connecte ? h('a', { className: 'bouton', href: connecte + '#photos', textContent: 'Voir le résultat' }) : h('p', { textContent: 'Il est déjà sur la carte. Vous pouvez fermer cette page.' }))
  const jauge = anneau(200), texte = h('strong', { role: 'status' })
  montrer(h('div', { className: 'jauge' }, jauge, texte, h('p', { className: 'discret', textContent: 'Comptez quelques minutes. Vous pouvez fermer cette page, le calcul continue.' })))
  const maj = x => { remplir(jauge, x.progres); if (texte.textContent !== x.libelle) texte.textContent = x.libelle }
  maj(e)
  const m = setInterval(async () => {
    const x = await appeler('').catch(() => null); if (!x) return
    if (x.etat === 'fini' || x.etat === 'echec') { clearInterval(m); suivre(x) } else maj(x)
  }, 2000)
}

appeler('').then(e => ['attente', 'en_cours'].includes(e.etat) ? suivre(e) : accueil(e, e.erreur)).catch(e => montrer(alerte(e.message)))
