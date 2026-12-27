// L'app s'ouvre sans réseau. Le code est pris en ligne d'abord, pour que chacun ait toujours la dernière version.
// Changer ce numéro à chaque mise en ligne : les téléphones voient alors la nouvelle version
const V = 'escapotes-6';
const FIXE = /\/(lib|data|img|icones)\//;
const BASE = ['./', 'manifest.webmanifest', 'css/app.css', 'css/scenes.css', 'css/appli.css',
  'js/countries.js', 'js/prices.js', 'js/kit.js', 'js/scenes.js', 'js/fx.js', 'js/sons.js', 'js/globe.js', 'js/lieux.js', 'js/saisons.js', 'js/calc.js', 'js/billets.js', 'js/endroits.js', 'js/config.js', 'js/nuage.js', 'js/store.js', 'js/app.js',
  'lib/d3-array.min.js', 'lib/d3-geo.min.js', 'lib/topojson-client.min.js', 'lib/firebase-app-compat.js', 'lib/firebase-firestore-compat.js',
  'data/countries-110m.json', 'data/countries-50m.json', 'data/endroits.json', 'img/flags.webp', 'icones/icone-192.png', 'icones/apple-touch-icon.png', 'icones/favicon-48.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('escapotes-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const garde = async (req, rep) => { if (rep.ok || rep.type === 'opaque') (await caches.open(V)).put(req, rep.clone()); return rep };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const police = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !police) return;
  const cache = () => caches.match(e.request, { ignoreSearch: u.origin === location.origin });
  if (police || FIXE.test(u.pathname)) { e.respondWith(cache().then(r => r || fetch(e.request).then(x => garde(e.request, x)))); return }
  // En ligne d'abord, copie locale si le réseau manque ou traîne
  e.respondWith((async () => {
    const reseau = fetch(e.request, { cache: 'no-cache' }).then(x => garde(e.request, x));
    reseau.catch(() => {});
    const lent = new Promise(r => setTimeout(r, 3500)).then(cache);
    try { return (await Promise.race([reseau, lent])) || await reseau }
    catch { return (await cache()) || (e.request.mode === 'navigate' && await caches.match('./')) || Response.error() }
  })());
});
