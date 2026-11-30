const CACHE = 'thp-cc-v17';
const SHELL = ['./', 'index.html', 'styles.css?v=17', 'app.js?v=17', 'theme.js?v=17', 'manifest.webmanifest?v=17',
  'icons/icon-192.png?v=17', 'icons/icon-512.png?v=17', 'icons/icon-maskable-512.png?v=17', 'icons/apple-touch-icon.png?v=17', 'icons/favicon-32.png?v=17',
  'assets/brand/thp-mark.svg', 'assets/brand/the-heart-pulse-wordmark.svg', 'assets/brand/the-heart-pulse-3line.svg', 'assets/brand/logo-stacked.svg'];
self.addEventListener('install', e => {
  self.skipWaiting();
  // Precache best-effort: a single failed file must never block the new version.
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(async keys => {
    const old = keys.filter(k => k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // Upgrading from an older version: reload open windows once so they show the new app, not a stale page.
    if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) { try { c.navigate(c.url); } catch (err) {} }
  }));
});
// Network-first for everything (bypassing the HTTP cache), cache only as offline fallback.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate';
  e.respondWith(
    fetch(req, { cache: 'no-store' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(isPage ? 'index.html' : req, copy)); }
      return res;
    }).catch(() => caches.match(isPage ? 'index.html' : req).then(r => r || caches.match(req, { ignoreSearch: true })).then(r => r || (isPage ? caches.match('./') : Response.error())))
  );
});
