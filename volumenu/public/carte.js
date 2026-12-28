// Carte du client : compter (sans identifier personne), et animer la fiche 3D.
const compter = (el, quoi) => navigator.sendBeacon?.('/api/vu', new Blob([JSON.stringify({ resto: el.dataset.resto, plat: el.dataset.plat, quoi })], { type: 'application/json' }))
for (const el of document.querySelectorAll('[data-vu]')) compter(el, el.dataset.vu)

const mv = document.querySelector('#plat')
if (mv) {
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (calme) mv.removeAttribute('auto-rotate')
  // la visionneuse baisse d'elle-même la définition d'affichage : on limite cette baisse
  customElements.whenDefined('model-viewer').then(() => { customElements.get('model-viewer').minimumRenderScale = 0.79 })
  const traits = mv.querySelectorAll('.anneau line'), charge = mv.querySelector('.p-charge')
  mv.addEventListener('progress', e => {
    const n = Math.round(e.detail.totalProgress * traits.length)
    traits.forEach((t, i) => t.classList.toggle('on', i < n))
    charge.classList.toggle('fini', e.detail.totalProgress === 1)
  })
  mv.addEventListener('camera-change', e => {
    if (e.detail.source !== 'user-interaction') return
    mv.closest('.p-scene').classList.add('vu')
    mv.removeAttribute('auto-rotate')
  })
  mv.addEventListener('ar-status', e => { if (e.detail.status === 'session-started') compter(mv, 'ra') })
  // iPhone : Quick Look n'émet pas « session-started », on compte l'appui.
  mv.querySelector('[slot=ar-button]').addEventListener('click', () => { if (/iPhone|iPad|Macintosh/.test(navigator.userAgent)) compter(mv, 'ra') })
  mv.addEventListener('error', () => { charge.classList.add('fini'); mv.closest('.p-scene').querySelector('.p-geste').textContent = "La 3D n'a pas pu se charger. Rechargez la page." })
}
