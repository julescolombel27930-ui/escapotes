import { NOM } from './config.js'

class Brut { constructor(s) { this.s = s } toString() { return this.s } }
export const brut = s => new Brut(String(s))
const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const rendre = v => v == null || v === false || v === true ? ''
  : v instanceof Brut ? v.s
  : Array.isArray(v) ? v.map(rendre).join('')
  : String(v).replace(/[&<>"']/g, c => ENT[c])
/** Gabarit HTML : tout ce qui est inséré est échappé, sauf un autre html`…`. */
export const html = (t, ...v) => new Brut(t.reduce((a, s, i) => a + rendre(v[i - 1]) + s))

const nombre = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2 })
const rond = new Intl.NumberFormat('fr-FR')
export const prix = c => (c % 100 ? nombre : rond).format(c / 100) + '\u00a0€'

/** L'anneau de 50 repères : une photo, un trait. Logo, jauge et décor. */
export function anneau({ n = 50, faits = n, taille = 100, r1 = 38, r2 = 48, classe = '' } = {}) {
  const traits = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    return `<line x1="${(50 + r1 * c).toFixed(2)}" y1="${(50 + r1 * s).toFixed(2)}" x2="${(50 + r2 * c).toFixed(2)}" y2="${(50 + r2 * s).toFixed(2)}"${i < faits ? ' class="on"' : ''}/>`
  }).join('')
  return brut(`<svg class="anneau ${classe}" viewBox="0 0 100 100" width="${taille}" height="${taille}" aria-hidden="true">${traits}</svg>`)
}
export const logo = html`<span class="logo">${anneau({ n: 16, taille: 26, r1: 26, r2: 47 })}<span>${NOM}</span></span>`

export function page({ titre, corps, classe = '', scripts = [], description = '', style = '', tete = '' }) {
  return '<!doctype html>' + html`<html lang="fr"${style && html` style="${style}"`}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${titre}</title>
${description && html`<meta name="description" content="${description}">`}
<link rel="icon" href="/s/icone.svg" type="image/svg+xml">
<link rel="preload" href="/s/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/s/style.css">
${tete}
${scripts.map(s => html`<script type="module" src="${s}"></script>`)}
</head>
<body class="${classe}">${corps}</body>
</html>`
}
