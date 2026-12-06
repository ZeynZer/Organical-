// Service worker : garantit que l'appli installée (écran d'accueil) charge toujours la dernière version.
// - La page (index.html) passe par le réseau sans cache HTTP ; la copie gardée ne sert que hors ligne.
// - Les modules versionnés (?v=empreinte) ne changent jamais : servis depuis le cache, téléchargés une seule fois.
//   Quand une nouvelle version d'un module arrive, l'ancienne est retirée du cache.
// - Tout le reste (polices, etc.) passe normalement.
const CACHE = 'zl-app-1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
  if (url.searchParams.has('v')) e.respondWith(versioned(req, url));
});

async function page(req) {
  const c = await caches.open(CACHE), key = new URL('./', self.registration.scope).href;
  try {
    const r = await fetch(req, { cache: 'no-store' });
    if (r.ok) c.put(key, r.clone());
    return r;
  } catch (err) {
    return (await c.match(key)) || Response.error();
  }
}

async function versioned(req, url) {
  const c = await caches.open(CACHE), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) {
    await c.put(req, r.clone());
    // Retire les anciennes versions du même fichier.
    for (const k of await c.keys()) { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); }
  }
  return r;
}
