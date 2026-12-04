const CACHE = 'thp-cc-v53';
const SHELL = ['./', 'index.html', 'styles.css?v=53', 'tiles.css?v=53', 'dash.css?v=53', 'dash.js?v=53', 'app.js?v=53', 'ui.js?v=53', 'theme.js?v=53', 'boot.js?v=53', 'notes.js?v=53', 'kb.js?v=53', 'widget.js?v=53', 'ecosystem-widgets.js?v=53', 'apps.js?v=53', 'os.js?v=53', 'docs.js?v=53', 'preview.js?v=53', 'fileedit.js?v=53', 'werkwijze.js?v=53', 'native.js?v=53', 'website.js?v=53', 'academy/academy-stub.min.js?v=53', 'academy/academy.min.js?v=53', 'academy/academy.min.css?v=53', 'sb.js?v=53', 'auth.js?v=53', 'leden.js?v=53', 'lock.js?v=53', 'settings.js?v=53', 'notify.js?v=53', 'ios.js?v=53', 'roadmap.js?v=53', 'ecosystem.js?v=53', 'cloud.js?v=53', 'brandkit.js?v=53', 'courses.js?v=53', 'widget/src/quotes.json', 'sync.js?v=53', 'lesmanager.js?v=53', 'lesmanager.css?v=53', 'docs-folders.json', 'widget/THP-Widget.js?v=53', 'widget/quote.html', 'widget/THP-Quote.js', 'manifest.webmanifest?v=53',
  'icons/icon-192-v5.png', 'icons/icon-512-v5.png', 'icons/icon-maskable-192-v5.png', 'icons/icon-maskable-512-v5.png', 'icons/apple-touch-icon-v5.png', 'icons/apple-touch-icon-167-v5.png', 'icons/apple-touch-icon-152-v5.png', 'icons/apple-touch-icon-120-v5.png', 'icons/favicon-32-v5.png', 'icons/favicon-16-v5.png', 'fonts.css?v=53', 'assets/fonts/Urbanist-latin.woff2', 'assets/fonts/Urbanist-latin-ext.woff2', 'assets/fonts/ClashDisplay-500.woff2', 'assets/fonts/ClashDisplay-600.woff2', 'assets/fonts/ClashDisplay-700.woff2',
  'assets/brand/logos/thp-mark-current.svg', 'assets/brand/logos/thp-wordmark-horizontal-current.svg', 'assets/brand/thp-mark.svg', 'assets/brand/the-heart-pulse-wordmark.svg', 'assets/brand/the-heart-pulse-3line.svg', 'assets/brand/logo-stacked.svg'];
const DROP = ['assets/fonts/urbanist-400.woff2', 'assets/fonts/urbanist-500.woff2', 'assets/fonts/urbanist-600.woff2', 'assets/fonts/urbanist-700.woff2', 'convert.js', 'dl.js', 'vendor/lame.min.js', 'vendor/ffmpeg/index.js', 'vendor/ffmpeg/classes.js', 'vendor/ffmpeg/const.js', 'vendor/ffmpeg/errors.js', 'vendor/ffmpeg/types.js', 'vendor/ffmpeg/utils.js', 'vendor/ffmpeg/worker.js'];
self.addEventListener('install', e => {
  self.skipWaiting();
  // Precache best-effort: a single failed file must never block the new version.
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(async keys => {
    const old = keys.filter(k => k !== CACHE && k !== 'thp-reminders' && k !== 'thp-inbox');
    await Promise.all(old.map(k => caches.delete(k)));
    const cur = await caches.open(CACHE);
    await Promise.all(DROP.map(u => cur.delete(u, { ignoreSearch: true })));
    await self.clients.claim();
    // Upgrading from an older version: reload open windows once so they show the new app, not a stale page.
    if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) { try { c.navigate(c.url); } catch (err) {} }
  }));
});
// Versioned files (v query), assets/ and icons/: cache-first (the CACHE name changes every release, so old copies go with the old cache).
// Pages and everything else: network-first (bypassing the HTTP cache), cache only as offline fallback.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Only the app itself (/ or index.html) is stored as the 'index.html' shell; other pages (e.g. widget/quote.html) are cached as themselves.
  const isPage = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
  const put = res => { if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(isPage ? 'index.html' : req, copy)); } return res; };
  if (req.mode !== 'navigate' && (url.searchParams.has('v') || /\/(assets|icons)\//.test(url.pathname))) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req)).then(hit => hit || fetch(req).then(put)));
    return;
  }
  e.respondWith(
    fetch(req, { cache: 'no-store' }).then(put)
      .catch(() => caches.match(isPage ? 'index.html' : req).then(r => r || caches.match(req, { ignoreSearch: true })).then(r => r || (isPage ? caches.match('./') : Response.error())))
  );
});
// Web Push (thp-push edge function): payload {title, body, url, tag, topic}.
// Subscription and the server stay as they are. While a window is visible the payload goes to the in-app inbox
// and the system notification is closed in the same turn (Chrome still requires showNotification). In the background, the system notification stays.
async function queueInbox(item) {
  const c = await caches.open('thp-inbox');
  const prev = await c.match('/__thp_inbox').then(r => r ? r.json() : []).catch(() => []);
  prev.unshift(item);
  await c.put('/__thp_inbox', new Response(JSON.stringify(prev.slice(0, 40)), { headers: { 'Content-Type': 'application/json' } }));
}
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  if (d.badge != null && self.navigator && 'setAppBadge' in self.navigator) { try { (+d.badge > 0 ? self.navigator.setAppBadge(+d.badge) : self.navigator.clearAppBadge()).catch(() => {}); } catch (err) {} }
  const item = { title: d.title || 'THP', body: d.body || '', url: d.url || './', topic: d.tag || d.topic || 'push', at: Date.now() };
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const visible = cs.filter(c => c.visibilityState === 'visible');
    if (visible.length) {
      visible.forEach(c => c.postMessage({ type: 'thp-inapp', item }));
      const tag = 'thp-inapp';
      await self.registration.showNotification(item.title, { body: item.body, silent: true, tag, icon: 'icons/icon-192-v5.png', data: { url: item.url, inapp: true } });
      (await self.registration.getNotifications({ tag })).forEach(n => n.close());
      return;
    }
    await self.registration.showNotification(item.title, { body: item.body, icon: 'icons/icon-192-v5.png', badge: 'icons/icon-192-v5.png', tag: d.tag || d.topic || undefined, data: { url: item.url } });
    if (cs.length) cs.forEach(c => c.postMessage({ type: 'thp-inapp', item, quiet: true }));
    else await queueInbox(item);
  })());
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
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const visible = cs.some(c => c.visibilityState === 'visible');
    for (const it of s.list || []) {
      if (shown[it.k] === day || now < it.at || now - it.at > 3 * 3600e3) continue;
      shown[it.k] = day;
      const item = { title: it.title, body: it.body, url: it.url, topic: it.k, at: Date.now() };
      if (visible) cs.forEach(c => c.postMessage({ type: 'thp-inapp', item }));
      else await self.registration.showNotification(it.title, { body: it.body, icon: 'icons/icon-192-v5.png', tag: 'thp-' + it.k, data: { url: it.url } });
    }
    await c.put('/__thp_shown', new Response(JSON.stringify(shown)));
  })());
});
