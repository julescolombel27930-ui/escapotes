// node photographier.mjs <plat> <dossier> : 50 photos virtuelles autour d'un plat.
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ici = dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const three = process.env.THREE_DIR ?? join(dirname(require.resolve('three')), '..')
const { chromium } = require('playwright')
const [plat, sortie, seulement] = process.argv.slice(2)

const types = { '.js': 'text/javascript', '.html': 'text/html' }
const serveur = createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x').pathname
  const f = u.startsWith('/three/') ? join(three, u.slice(7)) : join(ici, u)
  try { const d = await readFile(f); r.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }).end(d) } catch { r.writeHead(404).end() }
}).listen(0)
await new Promise(ok => serveur.on('listening', ok))

// Les trois tours conseillés dans l'app : au ras de la table, à 45°, puis de haut.
const prises = [[20, 28, 46], [18, 48, 46], [12, 68, 44]].flatMap(([n, h, d], t) =>
  Array.from({ length: n }, (_, i) => [(i + t / 3) / n * 360, h, d]))

const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await nav.newPage({ viewport: { width: 1600, height: 1200 } })
page.on('pageerror', e => console.error(e.message))
await page.goto(`http://localhost:${serveur.address().port}/studio.html`)
await page.waitForFunction(() => window.pret)
const largeur = await page.evaluate(n => window.preparer(n), plat)
await mkdir(sortie, { recursive: true })
const liste = seulement ? [prises[Number(seulement)]] : prises
for (const [i, p] of liste.entries()) {
  const d = await page.evaluate(p => window.photo(...p), p)
  await writeFile(join(sortie, `${plat}-${String(i).padStart(2, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64'))
}
console.log(JSON.stringify({ plat, largeur, photos: liste.length }))
await nav.close(); serveur.close()
