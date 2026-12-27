// Petits gestes de l'espace de gestion. Tout le reste marche sans JavaScript.
document.querySelector('[data-imprimer]')?.addEventListener('click', () => print())
for (const f of document.querySelectorAll('[data-confirmer]')) f.addEventListener('submit', e => { if (!confirm(f.dataset.confirmer)) e.preventDefault() })

const suivi = document.querySelector('[data-suivi]')
if (suivi) {
  const traits = suivi.querySelectorAll('.anneau line'), texte = suivi.querySelector('[role=status]')
  const regarder = async () => {
    try {
      const e = await (await fetch(`/api/photo/${suivi.dataset.suivi}`)).json()
      if (e.etat === 'fini' || e.etat === 'echec') return location.reload()
      traits.forEach((t, i) => t.classList.toggle('on', i < e.progres * traits.length))
      if (texte.textContent !== e.libelle) texte.textContent = e.libelle
    } catch { /* réseau coupé : on réessaie */ }
    setTimeout(regarder, 2000)
  }
  regarder()
}
