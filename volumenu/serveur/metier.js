// Règles du métier : allergènes, régimes, adresses de carte, lecture des formulaires.

/** Les 14 allergènes à signaler (règlement UE 1169/2011, annexe II). */
export const ALLERGENES = {
  gluten: 'Gluten', crustaces: 'Crustacés', oeufs: 'Œufs', poissons: 'Poissons', arachides: 'Arachides',
  soja: 'Soja', lait: 'Lait', coques: 'Fruits à coque', celeri: 'Céleri', moutarde: 'Moutarde',
  sesame: 'Sésame', sulfites: 'Sulfites', lupin: 'Lupin', mollusques: 'Mollusques',
}
export const REGIMES = { vegetarien: 'Végétarien', vegan: 'Vegan', epice: 'Épicé', maison: 'Fait maison' }

export const ETAPES = {
  tri: 'Tri des photos', poses: 'Repérage des angles de vue', relief: 'Calcul du relief',
  surface: 'Modelage du plat', couleurs: 'Pose des couleurs', fini: 'Terminé',
}

export function slugifier(nom) {
  return nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'restaurant'
}
export function slugLibre(db, nom) {
  const base = slugifier(nom)
  for (let i = 1; ; i++) {
    const s = i === 1 ? base : `${base}-${i}`
    if (!db.un('SELECT 1 FROM restaurants WHERE slug = ?', s)) return s
  }
}

export class Refus extends Error { constructor(message, code = 400) { super(message); this.code = code } }

export const texte = (v, max, nom, obligatoire = true) => {
  const t = String(v ?? '').trim()
  if (obligatoire && !t) throw new Refus(`Il manque ${nom}.`)
  if (t.length > max) throw new Refus(`Trop long : ${nom} (${max} caractères au plus).`)
  return t
}
export function lirePrix(v) {
  const m = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(String(v ?? '').replace(/[\s€\u202f\u00a0]/g, ''))
  if (!m) throw new Refus('Le prix doit être un nombre, par exemple 14,50.')
  return Number(m[1]) * 100 + Number((m[2] ?? '0').padEnd(2, '0'))
}
export function lireLargeur(v) {
  const n = Number(String(v ?? '').replace(',', '.'))
  if (!(n >= 3 && n <= 120)) throw new Refus("La largeur de l'assiette doit être comprise entre 3 et 120 cm.")
  return n
}
export const choix = (v, liste) => [].concat(v ?? []).filter(x => Object.hasOwn(liste, x))
