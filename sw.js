const CACHE = 'thp-cc-v37';
const SHELL = ['./', 'index.html', 'styles.css?v=37', 'app.js?v=37', 'theme.js?v=37', 'notes.js?v=37', 'kb.js?v=37', 'widget.js?v=37', 'apps.js?v=37', 'os.js?v=37', 'docs.js?v=37', 'convert.js?v=37', 'dl.js?v=37', 'preview.js?v=37', 'fileedit.js?v=37', 'werkwijze.js?v=37', 'native.js?v=37', 'academy/academy-stub.min.js?v=37', 'academy/academy.min.js?v=37', 'academy/academy.min.css?v=37', 'sb.js?v=37', 'auth.js?v=37', 'leden.js?v=37', 'widget/THP-Widget.js?v=37', 'widget/quote.html', 'widget/THP-Quote.js', 'manifest.webmanifest?v=37',
  'icons/icon-192-v4.png', 'icons/icon-512-v4.png', 'icons/icon-maskable-512-v4.png', 'icons/apple-touch-icon-v4.png', 'icons/apple-touch-icon-167-v4.png', 'icons/apple-touch-icon-152-v4.png', 'icons/favicon-32-v4.png',
  'assets/brand/thp-mark.svg', 'assets/brand/the-heart-pulse-wordmark.svg', 'assets/brand/the-heart-pulse-3line.svg', 'assets/brand/logo-stacked.svg',
  'vendor/lame.min.js', 'vendor/ffmpeg/index.js', 'vendor/ffmpeg/classes.js', 'vendor/ffmpeg/const.js', 'vendor/ffmpeg/errors.js', 'vendor/ffmpeg/types.js', 'vendor/ffmpeg/utils.js', 'vendor/ffmpeg/worker.js'];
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
  // Only the app itself (/ or index.html) is stored as the 'index.html' shell; other pages (e.g. widget/quote.html) are cached as themselves.
  const isPage = req.mode === 'navigate' && /\/(index\.html)?$/.test(new URL(req.url).pathname);
  e.respondWith(
    fetch(req, { cache: 'no-store' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(isPage ? 'index.html' : req, copy)); }
      return res;
    }).catch(() => caches.match(isPage ? 'index.html' : req).then(r => r || caches.match(req, { ignoreSearch: true })).then(r => r || (isPage ? caches.match('./') : Response.error())))
  );
});
