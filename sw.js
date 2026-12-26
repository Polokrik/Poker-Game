// Jeu hors ligne. La version et la liste des fichiers sont écrites par scripts/build.mjs.
const CACHE = 'holdem-__VERSION__';
const FILES = ['./'];
const MUSIC = 'holdem-music-1'; // les morceaux, gardés à la première écoute et d'une version à l'autre
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== MUSIC && /^(holdem|carte-mere)-/.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // images et polices : cache d'abord. Le reste : réseau d'abord, pour recevoir les mises à jour.
  const cached = () => caches.match(e.request, { ignoreSearch: true });
  const net = () => fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(u.pathname.includes('/assets/music/') ? MUSIC : CACHE).then(x => x.put(e.request, c)).catch(() => {}); } return r; });
  e.respondWith(u.pathname.includes('/assets/') ? cached().then(r => r || net()) : net().catch(cached));
});
