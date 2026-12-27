import { creerApp } from './app.js'
import { ouvrirBase } from './base.js'
import { lireConfig } from './config.js'
import { demarrerOuvrier } from './ouvrier.js'

const cfg = lireConfig()
const db = ouvrirBase(cfg.donnees)
const app = await creerApp(cfg, db, { logger: { level: process.env.LOG ?? 'warn' } })
const ouvrier = cfg.ouvrierIntegre && demarrerOuvrier(cfg, db)
await app.listen({ port: cfg.port, host: '0.0.0.0' })
console.info(`Volumenu tourne sur http://localhost:${cfg.port}`)
if (!cfg.adresse) console.info('ADRESSE est vide : les QR codes pointeront vers l\'adresse affichée dans le navigateur.')

for (const s of ['SIGINT', 'SIGTERM']) process.once(s, async () => {
  await app.close()
  if (ouvrier) await ouvrier.arreter()
  db.fermer()
  process.exit(0)
})
