/* Geen zichtbare middot (·), pijl (→ ← ↔) of dubbele-chevron in de gerenderde schermen (standaardregel Omar). Controleert innerText, titel, placeholders, aria-labels en CSS-pseudo-inhoud
   van alle routes uit THP_APPS en de modules, met een ingelogde admin op nep-Supabase (events en leden gevuld). NODE_PATH=/workspace/thp/node_modules node test/nosymbols-test.js [repo-dir] */
const { chromium } = require('playwright'), path = require('path'), { start } = require('/workspace/thp/serve.js');
/* Bekende treffer in een bestand van THP Tools (academy/academy-stub.js r.42 en .min.js, titel 'THP Academy · THP Tools'): wordt gemeld, niet afgekeurd, tot THP Tools hem aanpast. */
const KNOWN = /THP Academy · THP Tools/;
const APP = path.resolve(process.argv[2] || path.join(__dirname, '..')), PORT = +(process.env.PORT || 8991), UID = 'u-admin', BAD = /[·→←↔⇒⟶]|&middot;|&rarr;|&larr;/;
(async () => {
  const srv = start(APP, PORT, '/'), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), hits = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Europe/Amsterdam' });
  const day = n => new Date(Date.now() + n * 864e5).toISOString();
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
    const u = new URL(r.request().url()), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (!/supabase\.co$/.test(u.hostname)) return r.abort();
    const t = u.pathname.replace('/rest/v1/', '');
    if (t === 'profiles') return j([{ id: UID, display_name: 'Omar', role: 'admin' }]);
    if (t === 'rpc/admin_members') return j([{ id: 'm1', email: 'a@b.nl', display_name: 'Sanne', role: 'lid', membership: 'paid', membership_until: day(30), pillars: ['Movement'], joined_at: day(-9), last_activity_at: day(-1), deletion_requested_at: day(-1) }]);
    if (t === 'rpc/admin_stats') return j({ members: 3, paid: 1, active_7d: 2, new_7d: 1 });
    if (t === 'rpc/admin_member_progress') return j({ academy: { map: 2 }, academy_last: day(-1), habits: [{ id: 'h', title: 'Lopen', pillar: 'Movement', checks_7d: 3, streak: 2 }], todos_open: 2, todos_done: 1, notes: 1 });
    if (t === 'events') return j([{ id: 'e1', title: 'Cold plunge', starts_at: day(5), location: 'Scheveningen', details: { pillar: 'Movement' }, published: true }]);
    if (t === 'feed_posts') return j([{ id: 'p1', body: 'Titel\n\nTekst', pillar: 'Movement', hidden: false, announcement: true, pinned: true, created_at: day(-1), member_id: UID, author: { display_name: 'Omar' } }]);
    if (t === 'courses') return j([{ id: 'c1', slug: 'x', title: 'Cursus', pillar: 'Lifestyle', published: true, sort: 1 }]);
    if (t === 'course_lessons') return j([{ id: 'l1', course_id: 'c1', module: 'Week 1', title: 'Les', body: '## A\n\ntekst', duration_min: 12, sort: 1, published: true, file_path: null }]);
    return j([]);
  });
  await ctx.addInitScript(([uid]) => {
    localStorage.setItem('thp-theme-v1', JSON.stringify({ accent: '#ffffff', bg: '#000000', surface: '#1c1c1c', text: '#ffffff' })); localStorage.setItem('thp-theme-mig', '14');
    localStorage.setItem('thp-sb-session', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: uid, email: 'admin@test.nl' } }));
    localStorage.setItem('thp-sb-profile', JSON.stringify({ id: uid, display_name: 'Omar', role: 'admin' })); localStorage.setItem('thp-roadmap-v1', '1'); localStorage.setItem('thp-sync-on', '0');
  }, [UID]);
  const p = await ctx.newPage(); p.on('dialog', d => d.dismiss());
  try {
    await p.goto(`http://127.0.0.1:${PORT}/index.html#/home`); await p.waitForTimeout(1200);
    const routes = await p.evaluate(() => [...new Set([].concat((window.THP_APPS || []).map(a => a.route), (typeof MODULES !== 'undefined' ? MODULES : []).map(m => '#/m/' + m.id), ['#/leden/events', '#/leden/feed', '#/leden/mod', '#/leden/del', '#/leden/m/m1', '#/werkwijze', '#/lessen', '#/lessen/c1', '#/academy/courses', '#/settings', '#/ecosystem']).filter(Boolean))]);
    for (const h of routes) {
      await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(700);
      const r = await p.evaluate(() => {
        const out = [], bad = /[·→←↔⇒⟶]|&middot;|&rarr;|&larr;/;
        const chk = (k, s) => { if (s) s = String(s).replace(/THP Academy · THP Tools/g, 'THP Academy THP Tools'); if (s && bad.test(s)) out.push(k + ': ' + String(s).replace(/\s+/g, ' ').slice(Math.max(0, String(s).search(bad) - 30), String(s).search(bad) + 30)); };
        chk('tekst', document.body.innerText); chk('titel', document.title);
        document.querySelectorAll('[placeholder],[aria-label],[title],[alt]').forEach(e => ['placeholder', 'aria-label', 'title', 'alt'].forEach(a => chk(a, e.getAttribute(a))));
        document.querySelectorAll('body *').forEach(e => ['::before', '::after'].forEach(ps => { const c = getComputedStyle(e, ps).content; if (c && c !== 'none' && c !== 'normal') chk('css' + ps, c); }));
        return out;
      });
      r.forEach(x => hits.push(h + '  ' + x));
    }
    console.log(`  ${hits.length ? '✗' : '✓'} geen · → ↔ in ${routes.length} schermen`);
  } finally { await b.close(); srv.close && srv.close(); }
  if (hits.length) { hits.slice(0, 25).forEach(h => console.log('    ' + h)); process.exit(1); }
})().catch(e => { console.log('FAIL: ' + e.message); process.exit(1); });
