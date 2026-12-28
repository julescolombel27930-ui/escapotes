// L'anneau de la vitrine : chaque trait est une photo, celui d'en face s'allume.
const mv = document.querySelector('.plateau model-viewer')
const traits = document.querySelectorAll('.plateau .anneau line'), n = document.querySelector('.compteur b')
if (matchMedia('(prefers-reduced-motion: reduce)').matches) mv.removeAttribute('auto-rotate')
let avant = -1
mv.addEventListener('camera-change', () => {
  const tour = (mv.getCameraOrbit().theta - mv.turntableRotation) / (2 * Math.PI)
  const i = ((Math.round((0.5 - tour) * 50) % 50) + 50) % 50
  if (i === avant) return
  avant = i
  traits.forEach((t, k) => { const d = Math.min(Math.abs(k - i), 50 - Math.abs(k - i)); t.classList.toggle('on', d < 2) })
  n.textContent = i + 1
})
