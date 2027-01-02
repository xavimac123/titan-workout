/* Service worker: la app funciona sin conexión. Cambia CACHE al publicar cambios de archivos. */
const CACHE = 'titan-workout-v35';
const ASSETS = ['./', './index.html', './styles.css', './manifest.webmanifest', './icon.svg', './fonts/barlow-400.woff2', './fonts/barlow-600.woff2', './fonts/barlow-cond-600.woff2',
  './js/catalog.js', './js/nombres.js', './js/anim.js', './js/ejercicios2.js', './js/ejercicios3.js', './js/ejercicios4.js', './js/ejercicios5.js', './js/anatomia.js', './js/salud.js', './js/config.js', './js/nube.js', './js/malla.js', './js/musculos.js', './js/figura3d.js', './js/poses.js', './js/figura.js', './js/db.js', './js/logic.js', './js/app.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((u) => fetch(new Request(u, { cache: 'reload' })).then((r) => { if (r.ok) return c.put(u, r); })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
/* Con conexión siempre trae la versión más reciente; sin conexión usa la copia guardada. */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request.url, copy)); }
    return res;
  }).catch(() => caches.match(e.request.url).then((hit) => hit || caches.match('./index.html'))));
});
