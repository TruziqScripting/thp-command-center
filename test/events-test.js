/* CC Leden > Events: aanmaken, bewerken, publiceren/intrekken, verwijderen op de bestaande tabel events (title, starts_at, ends_at, location, pillar, details {text,url}, published; oude rijen met details.pillar blijven leesbaar).
   Nep-Supabase (netwerk onderschept, SW geblokkeerd). NODE_PATH=/workspace/thp/node_modules node test/events-test.js [repo-dir] [screenshot-dir] */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { start } = require('/workspace/thp/serve.js');
const APP = path.resolve(process.argv[2] || path.join(__dirname, '..')), OUT = process.argv[3] || '', PORT = +(process.env.PORT || 8992);
const UID = 'u-admin', day = n => new Date(Date.now() + n * 864e5).toISOString();
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const srv = start(APP, PORT, '/'), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const EV = process.env.EV_EMPTY ? [] : [{ id: 'e1', title: 'Cold plunge sessie', starts_at: day(6), location: 'Scheveningen', details: { pillar: 'Movement', text: 'Samen de kou in.', extra: 'bewaren' }, published: true },
    { id: 'e2', title: 'Concept run', starts_at: day(9), location: null, details: null, published: false }];
  const LOG = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'Europe/Amsterdam' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
    const u = new URL(r.request().url()), m = r.request().method(), j = (x, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) });
    if (!/supabase\.co$/.test(u.hostname)) return r.abort();
    const t = u.pathname.replace('/rest/v1/', ''), body = r.request().postData() ? JSON.parse(r.request().postData()) : null; LOG.push({ t, m, q: u.search, body });
    if (t === 'profiles') return j([{ id: UID, display_name: 'Omar', role: 'admin' }]);
    if (t === 'rpc/admin_members') return j([]); if (t === 'rpc/admin_stats') return j({ members: 3, paid: 0, active_7d: 2, new_7d: 1 });
    if (t === 'events') {
      if (m === 'GET') return j(EV.slice().sort((a, c) => c.starts_at.localeCompare(a.starts_at)));
      if (m === 'POST') { if (!body.title || !body.starts_at) return j({ message: 'null value' }, 400); const x = { id: 'n' + (EV.length + 1), ...body }; EV.push(x); return j([x], 201); }
      const id = (u.searchParams.get('id') || '').slice(3), x = EV.find(e => e.id === id); if (!x) return j([]);
      if (m === 'PATCH') { Object.assign(x, body); return j([x]); }
      if (m === 'DELETE') { EV.splice(EV.indexOf(x), 1); return r.fulfill({ status: 204, body: '' }); }
    }
    return j([]);
  });
  await ctx.addInitScript(([uid]) => {
    localStorage.setItem('thp-theme-v1', JSON.stringify({ accent: '#ffffff', bg: '#000000', surface: '#1c1c1c', text: '#ffffff' })); localStorage.setItem('thp-theme-mig', '14');
    localStorage.setItem('thp-sb-session', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: uid, email: 'admin@test.nl' } }));
    localStorage.setItem('thp-sb-profile', JSON.stringify({ id: uid, display_name: 'Omar', role: 'admin' })); localStorage.setItem('thp-roadmap-v1', '1'); localStorage.setItem('thp-sync-on', '0');
    setInterval(() => { const o = document.querySelector('dialog.ui-dlg[open] [data-ok], .thp-dlg.open .ok'); if (window.__autoOk && o) o.click(); }, 120);
  }, [UID]);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errs.push(m.text()); });
  const W = ms => p.waitForTimeout(ms), txt = () => p.$eval('#app', e => e.innerText), shot = nm => OUT ? p.screenshot({ path: path.join(OUT, nm) }) : null;
  try {
    await p.goto(`http://127.0.0.1:${PORT}/index.html#/leden/events`); await p.waitForSelector('[data-ldevnew]'); await W(700);
    ok(await p.$$eval('.ld-tabs a', a => a.map(x => x.textContent.trim().replace(/\s+/g, ' ')).join('|')).then(s => /Feed\|Events\|Moderatie/.test(s)), 'Leden heeft de tab Events');
    let t = await txt(); if (process.env.DBG) console.log(JSON.stringify(t.slice(0, 600)));
    if (process.env.EV_EMPTY) { ok(/Nog geen events/.test(t), 'leeg: Nog geen events'); await shot('cc-events-empty-dark.png'); }
    else {
      ok(/Cold plunge sessie/.test(t) && /Concept run/.test(t) && /Gepubliceerd/i.test(t) && /Concept/i.test(t), 'lijst met status Gepubliceerd en Concept');
      await shot('cc-events-list-dark.png');
      /* nieuw */
      await p.click('[data-ldevnew]'); await p.waitForSelector('[data-ldevent]');
      await p.fill('[name=title]', 'Ochtendrun <b>x</b>'); await p.fill('[name=starts]', '2026-12-20T08:30'); await p.fill('[name=location]', 'Vondelpark'); await p.fill('[name=text]', 'Rustig 8 km.'); await p.fill('[name=url]', 'http://onveilig.nl');
      await p.selectOption('[name=pillar]', 'Movement'); await p.click('[data-ldevent] .btn-primary'); await W(300);
      ok(/https:\/\//.test(await txt()) && !LOG.some(l => l.t === 'events' && l.m === 'POST'), 'http-link wordt geweigerd, niets opgeslagen');
      await p.fill('[name=url]', 'https://example.com/aanmelden'); await p.fill('[name=ends]', '2026-12-20T07:00'); await p.click('[data-ldevent] .btn-primary'); await W(300);
      ok(/Eindtijd ligt voor de starttijd/.test(await txt()) && !LOG.some(l => l.t === 'events' && l.m === 'POST') && await p.$eval('[name=title]', s => s.value) === 'Ochtendrun <b>x</b>', 'eindtijd voor de start wordt geweigerd, velden blijven staan');
      await p.fill('[name=ends]', '2026-12-20T10:00'); await shot('cc-events-form-dark.png'); await p.click('[data-ldevent] .btn-primary'); await W(500);
      const post = LOG.find(l => l.t === 'events' && l.m === 'POST'); if (process.env.DBG) console.log(JSON.stringify(post));
      ok(post && post.body.title === 'Ochtendrun <b>x</b>' && post.body.starts_at === '2026-12-20T07:30:00.000Z' && post.body.location === 'Vondelpark' && post.body.published === true && post.body.pillar === 'Movement' && post.body.ends_at === '2026-12-20T09:00:00.000Z'
        && JSON.stringify(post.body.details) === JSON.stringify({ text: 'Rustig 8 km.', url: 'https://example.com/aanmelden' }), 'nieuw event: POST met titel, starts_at en ends_at (UTC), plek, kolom pillar, details {text,url}, gepubliceerd');
      t = await txt(); ok(/Ochtendrun/.test(t) && !(await p.$('#app .ld-body b')) && /Opgeslagen/.test(t), 'nieuw event in de lijst, HTML als tekst');
      /* bewerken: bewaart onbekende details-sleutels */
      await p.click('[data-ldevedit=e1]'); await p.waitForSelector('[data-ldevent="e1"]');
      ok(await p.$eval('[name=pillar]', s => s.value) === 'Movement' && await p.$eval('[name=starts]', s => /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s.value)), 'bewerken: pijler (uit oude details.pillar) en datum staan ingevuld');
      await p.fill('[name=location]', 'Zandvoort'); await p.click('[data-ldevent] .btn-primary'); await W(500);
      const pt = LOG.filter(l => l.t === 'events' && l.m === 'PATCH').pop();
      ok(pt && /id=eq\.e1/.test(pt.q) && pt.body.location === 'Zandvoort' && pt.body.details.extra === 'bewaren' && pt.body.pillar === 'Movement' && !('pillar' in pt.body.details) && pt.body.ends_at === null, 'bewerken: PATCH zet pillar in de kolom, details.pillar weg, overige details blijven bewaard');
      /* publiceren / intrekken */
      await p.click('[data-ldevpub=e2]'); await W(400);
      ok(LOG.some(l => l.m === 'PATCH' && /id=eq\.e2/.test(l.q) && l.body.published === true) && (await p.$eval('[data-ldevpub=e2]', e => /Intrekken/.test(e.textContent))), 'concept publiceren, knop wordt Intrekken');
      await p.click('[data-ldevpub=e2]'); await W(400); ok(LOG.some(l => l.m === 'PATCH' && /id=eq\.e2/.test(l.q) && l.body.published === false), 'intrekken zet terug op concept');
      /* verwijderen met in-app bevestiging */
      await p.evaluate(() => { window.__autoOk = true; }); await p.click('[data-ldevdel=e2]'); await W(700);
      ok(LOG.some(l => l.m === 'DELETE' && /id=eq\.e2/.test(l.q)) && !/Concept run/.test(await txt()), 'verwijderen: in-app bevestiging en DELETE');
      /* annuleren */
      await p.click('[data-ldevnew]'); await p.click('[data-ldevx]'); ok(!(await p.$('[data-ldevent]')), 'annuleren sluit het formulier');
    }
    ok(!errs.length, 'geen JS-fouten ' + errs.join('|'));
  } finally { await b.close(); srv.close && srv.close(); }
  console.log(fails ? `${fails} FAILED` : `  ✓ events ${n}/${n}`); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL: ' + e.message); process.exit(1); });
