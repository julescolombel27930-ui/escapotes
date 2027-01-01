// L'app s'ouvre sans réseau. Le code est pris en ligne d'abord, pour que chacun ait toujours la dernière version.
// Changer ce numéro à chaque mise en ligne : les téléphones voient alors la nouvelle version
const V = 'frigo-1';
const FIXE = /\/(lib|icones)\//;
const BASE = ['./', 'manifest.webmanifest', 'css/frigo.css', 'js/calcul.js', 'js/rayons.js', 'js/base.js', 'js/exemple.js', 'js/appli.js', '../js/config.js', '../lib/firebase-app-compat.js', '../lib/firebase-firestore-compat.js', 'icones/icone-192.png', 'icones/apple-touch-icon.png', 'icones/favicon-48.png'];
const ouvre = () => caches.open(V);
self.addEventListener('install', e => e.waitUntil(ouvre().then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('frigo-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const garde = async (req, rep) => { if (rep.ok || rep.type === 'opaque') (await ouvre()).put(req, rep.clone()); return rep };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const police = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (u.origin !== location.origin && !police) return;
  const cache = async () => (await ouvre()).match(e.request, { ignoreSearch: u.origin === location.origin });
  if (police || FIXE.test(u.pathname)) { e.respondWith(cache().then(r => r || fetch(e.request).then(x => garde(e.request, x)))); return }
  // En ligne d'abord, copie locale si le réseau manque ou traîne
  e.respondWith((async () => {
    const reseau = fetch(e.request, { cache: 'no-cache' }).then(x => garde(e.request, x)); reseau.catch(() => {});
    const lent = new Promise(r => setTimeout(r, 3500)).then(cache);
    try { return (await Promise.race([reseau, lent])) || await reseau }
    catch { return (await cache()) || (e.request.mode === 'navigate' && await (await ouvre()).match('./')) || Response.error() }
  })());
});
