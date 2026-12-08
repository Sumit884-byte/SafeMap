/* SafeMap service worker (generated into dist/sw.js at build time: the version and file list below are filled in).
 * - App shell and every built asset are precached so the app opens offline.
 * - Navigations: network first, falling back to the cached shell.
 * - Public report/emergency API GETs: network first with a cached copy for offline viewing.
 * - Fonts and country outlines: stale-while-revalidate.
 * - Never cached: auth, sync, admin, exports, anything that is not a GET, map tiles, third-party data APIs.
 */
const VERSION = '__VERSION__';
const SHELL = `safemap-shell-${VERSION}`;
const RUNTIME = 'safemap-runtime-v1';
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('safemap-shell-') && k !== SHELL).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const PUBLIC_API = [/^\/api\/reports(\?|$)/, /^\/api\/emergency$/, /^\/api\/config$/];

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(request) || (fallbackUrl && await caches.match(fallbackUrl));
    if (hit) return hit;
    throw e;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME);
  const hit = await cache.match(request);
  const refresh = fetch(request).then(res => { if (res.ok || res.type === 'opaque') cache.put(request, res.clone()); return res; }).catch(() => hit);
  return hit || refresh;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/')) {
      if (PUBLIC_API.some(re => re.test(url.pathname + url.search))) event.respondWith(networkFirst(req, RUNTIME));
      return; // everything else (auth, sync, admin, export) goes straight to the network
    }
    if (req.mode === 'navigate') { event.respondWith(networkFirst(req, SHELL, '/index.html')); return; }
    if (url.pathname === '/data/world.geojson') { event.respondWith(staleWhileRevalidate(req)); return; }
    event.respondWith(caches.match(req).then(hit => hit || fetch(req)));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') event.respondWith(staleWhileRevalidate(req));
});
