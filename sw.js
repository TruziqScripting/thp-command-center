const CACHE = 'thp-cc-v42';
const SHELL = ['./', 'index.html', 'styles.css?v=42', 'tiles.css?v=42', 'app.js?v=42', 'ui.js?v=42', 'theme.js?v=42', 'boot.js?v=42', 'notes.js?v=42', 'kb.js?v=42', 'widget.js?v=42', 'ecosystem-widgets.js?v=42', 'apps.js?v=42', 'os.js?v=42', 'docs.js?v=42', 'convert.js?v=42', 'dl.js?v=42', 'preview.js?v=42', 'fileedit.js?v=42', 'werkwijze.js?v=42', 'native.js?v=42', 'academy/academy-stub.min.js?v=42', 'academy/academy.min.js?v=42', 'academy/academy.min.css?v=42', 'sb.js?v=42', 'auth.js?v=42', 'leden.js?v=42', 'lock.js?v=42', 'settings.js?v=42', 'notify.js?v=42', 'ios.js?v=42', 'roadmap.js?v=42', 'ecosystem.js?v=42', 'cloud.js?v=42', 'brandkit.js?v=42', 'courses.js?v=42', 'widget/src/quotes.json', 'sync.js?v=42', 'widget/THP-Widget.js?v=42', 'widget/quote.html', 'widget/THP-Quote.js', 'manifest.webmanifest?v=42',
  'icons/icon-192-v4.png', 'icons/icon-512-v4.png', 'icons/icon-maskable-512-v4.png', 'icons/apple-touch-icon-v4.png', 'icons/apple-touch-icon-167-v4.png', 'icons/apple-touch-icon-152-v4.png', 'icons/favicon-32-v4.png', 'assets/fonts/urbanist-400.woff2', 'assets/fonts/urbanist-500.woff2', 'assets/fonts/urbanist-600.woff2', 'assets/fonts/urbanist-700.woff2',
  'assets/brand/thp-mark.svg', 'assets/brand/the-heart-pulse-wordmark.svg', 'assets/brand/the-heart-pulse-3line.svg', 'assets/brand/logo-stacked.svg',
  'vendor/lame.min.js', 'vendor/ffmpeg/index.js', 'vendor/ffmpeg/classes.js', 'vendor/ffmpeg/const.js', 'vendor/ffmpeg/errors.js', 'vendor/ffmpeg/types.js', 'vendor/ffmpeg/utils.js', 'vendor/ffmpeg/worker.js'];
self.addEventListener('install', e => {
  self.skipWaiting();
  // Precache best-effort: a single failed file must never block the new version.
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(async keys => {
    const old = keys.filter(k => k !== CACHE && k !== 'thp-reminders');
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
// Web Push (thp-push edge function): payload {title, body, url, tag, topic}
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  if (d.badge != null && self.navigator && 'setAppBadge' in self.navigator) { try { (+d.badge > 0 ? self.navigator.setAppBadge(+d.badge) : self.navigator.clearAppBadge()).catch(() => {}); } catch (err) {} }
  e.waitUntil(self.registration.showNotification(d.title || 'THP', { body: d.body || '', icon: 'icons/icon-192-v4.png', badge: 'icons/icon-192-v4.png', tag: d.tag || d.topic || undefined, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.focus(); return c.navigate(url).catch(() => {}); }
    return self.clients.openWindow(url);
  }));
});
// Local reminders written by the app (notify.js) to cache 'thp-reminders'; shown on periodic background sync where supported.
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'thp-reminders') return;
  e.waitUntil((async () => {
    const c = await caches.open('thp-reminders'), r = await c.match('/__thp_reminders'); if (!r) return;
    const s = await r.json(), shown = await c.match('/__thp_shown').then(x => x ? x.json() : {}).catch(() => ({})), now = Date.now();
    const d = new Date(), day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (s.day !== day) return;
    for (const it of s.list || []) { if (shown[it.k] === day || now < it.at || now - it.at > 3 * 3600e3) continue; shown[it.k] = day; await self.registration.showNotification(it.title, { body: it.body, icon: 'icons/icon-192-v4.png', tag: 'thp-' + it.k, data: { url: it.url } }); }
    await c.put('/__thp_shown', new Response(JSON.stringify(shown)));
  })());
});
