/* Dashboard (Nu, modules-raster), Chat-inbox en Feed-composer met nep-Supabase (alle netwerk naar Supabase onderschept, SW geblokkeerd).
   NODE_PATH=/workspace/thp/node_modules node test/dash-test.js [repo-dir] [screenshot-dir]
   DASH_JSON=<pad> gebruikt een echt dashboard-bestand (alleen lokaal; nooit committen) i.p.v. de neutrale fixture. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { start } = require('/workspace/thp/serve.js');
const APP = path.resolve(process.argv[2] || path.join(__dirname, '..')), OUT = process.argv[3] || '', PORT = +(process.env.PORT || 8993);
const FIX = process.env.DASH_JSON ? JSON.parse(fs.readFileSync(process.env.DASH_JSON, 'utf8')) : {
  tasks: [{ title: 'Ledenapp compact maken', priority: 'P1', status: 'Planned', owner: 'THP OS & CC' }, { title: 'Ja/nee: voorstel A', priority: 'P1', status: 'Wacht op Omar', owner: 'Omar' },
    { title: 'Push aanzetten (na v46)', priority: 'P2', status: 'Planned', owner: 'THP Database' }, { title: 'Prijzen aanleveren', priority: 'P2', status: 'Wacht op Omar', owner: 'Omar' }],
  news: [{ date: '2026-11-30 21:20', title: 'Logo\'s live in CC v44' }, { date: '2026-11-30 21:47', title: 'Website compact' }],
  modules: { '01': [{ title: 'Logo test', notes: 'bron' }, { title: 'Huisstijl', notes: 'zwart-wit' }], '03': [{ title: 'Cursus A', notes: 'concept', status: 'Draft' }], '08': [{ title: 'Project A', status: 'Active' }],
    '10': [{ title: 'Kennis A', body: 'b', status: 'Final' }], '11': [{ title: 'Bestand A', category: 'Designs' }], '13': [{ title: 'Check A', notes: 'ok' }] } };
const NMOD = Object.values(FIX.modules || {}).reduce((n, a) => n + a.length, 0);
const TH = { light: { accent: '#000000', bg: '#ffffff', surface: '#f2f2f2', text: '#000000' }, dark: { accent: '#ffffff', bg: '#000000', surface: '#1c1c1c', text: '#ffffff' } };
const UID = 'u-admin', ago = m => new Date(Date.now() - m * 60000).toISOString();
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
function db() { return {
  feed_posts: [{ id: 'p1', member_id: UID, body: 'Welkom bij THP\n\nElke week een update.\n\n#/academy', pillar: null, hidden: false, announcement: true, pinned: true, created_at: ago(300), author: { display_name: 'Omar' } }],
  chat_channels: [{ id: 'dm-sara', member_id: 'u-sara', kind: 'dm', created_at: ago(900), member: { display_name: 'Sara' } }, { id: 'dm-youssef', member_id: 'u-y', kind: 'dm', created_at: ago(800), member: { display_name: 'Youssef' } }],
  chat_messages: [{ id: 'm1', channel_id: 'dm-sara', member_id: 'u-sara', body: 'Hoi! Vraag over de Academy.', created_at: ago(30) }, { id: 'm2', channel_id: 'dm-sara', member_id: 'u-sara', body: 'Wanneer start de cursus?', created_at: ago(20) },
    { id: 'm3', channel_id: 'dm-youssef', member_id: UID, body: 'Welkom Youssef!', created_at: ago(600) }],
  log: [] }; }
(async () => {
  const srv = start(APP, PORT, '/'), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const open = async (theme, opts = {}) => {
    const D = db(), ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
      const u = new URL(r.request().url()), m = r.request().method(), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (!/supabase\.co$/.test(u.hostname)) return r.abort();
      const t = u.pathname.replace('/rest/v1/', ''), q = u.searchParams; D.log.push({ t, m, q: u.search, body: r.request().postData() });
      if (t === 'profiles') return j([{ id: UID, display_name: 'Omar', role: 'admin' }]);
      if (t === 'kb_docs') return j(opts.noKb ? [] : [{ data: FIX, version: 1 }]);
      if (t === 'feed_posts' && m === 'GET') return j(D.feed_posts);
      if (t === 'feed_posts' && m === 'POST') { const x = { id: 'p' + (D.feed_posts.length + 1), member_id: UID, hidden: false, created_at: new Date().toISOString(), ...JSON.parse(r.request().postData()) }; D.feed_posts.unshift(x); return j([x]); }
      if (t === 'feed_posts' && m === 'PATCH') { const id = q.get('id').slice(3), x = D.feed_posts.find(p => p.id === id); Object.assign(x, JSON.parse(r.request().postData())); return j([x]); }
      if (t === 'chat_channels') return j(D.chat_channels);
      if (t === 'chat_messages' && m === 'GET') { const ch = q.get('channel_id') || ''; let rows = D.chat_messages.filter(x => ch.startsWith('eq.') ? x.channel_id === ch.slice(3) : true);
        rows = rows.slice().sort((a, c) => (q.get('order') || '').includes('asc') ? a.created_at.localeCompare(c.created_at) : c.created_at.localeCompare(a.created_at)); return j(rows); }
      if (t === 'chat_messages' && m === 'POST') { D.chat_messages.push({ id: 'n' + D.chat_messages.length, created_at: new Date().toISOString(), ...JSON.parse(r.request().postData()) }); return r.fulfill({ status: 201, body: '' }); }
      if (t === 'rpc/admin_stats') return j({ members: 3, paid: 0, active_7d: 2, new_7d: 1 });
      if (t === 'rpc/admin_members') return j([]);
      return j([]);
    });
    await ctx.addInitScript(([t, uid, seed]) => {
      localStorage.setItem('thp-theme-v1', JSON.stringify(t)); localStorage.setItem('thp-theme-mig', '14');
      localStorage.setItem('thp-sb-session', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: uid, email: 'admin@test.nl' } }));
      localStorage.setItem('thp-sb-profile', JSON.stringify({ id: uid, display_name: 'Omar', role: 'admin' }));
      localStorage.setItem('thp-roadmap-v1', '1');
      if (seed) localStorage.setItem('thp-sync-on', '0');
    }, [TH[theme], UID, true]);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errs.push(m.text()); });
    await p.goto(`http://127.0.0.1:${PORT}/index.html#/m/00`); await p.waitForSelector('#dashNu .dn-row'); await p.waitForTimeout(600);
    /* taken zoals THP Database ze in admin_items zet (sync): ook afwijkende status 'Wacht op Omar' en een tag */
    await p.evaluate(T => { T.forEach((t, i) => state.tasks.push({ id: 'db' + i, created: Date.now() - i * 1000, title: t.title, status: i === 3 ? 'Review' : t.status, labels: i === 3 ? ['wacht-op-omar'] : undefined, group: i === 3 ? 'Beslissingen Omar' : (t.group || ''), owner: i === 3 ? 'Omar' : undefined, notion: i === 3 ? 'https://app.notion.com/p/abc' : undefined, desc: '', deadline: '', pillar: '' })); save(); render(); }, FIX.tasks || []);
    await p.waitForTimeout(200);
    return { ctx, p, errs, D };
  };
  const shot = (p, n, full = true) => OUT ? p.screenshot({ path: path.join(OUT, n), fullPage: full }) : null;
  const go = async (p, h, sel) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForSelector(sel); await p.waitForTimeout(400); };
  try {
    for (const theme of ['light', 'dark']) {
      console.log('· dashboard ' + theme);
      const { ctx, p, errs, D } = await open(theme);
      const s = await p.evaluate(() => { const g = document.querySelector('.dash-grid'), tiles = [...g.children], r = tiles.map(t => t.getBoundingClientRect());
        const rows = [...new Set(r.map(x => Math.round(x.top)))], gw = g.getBoundingClientRect();
        return { n: tiles.length, count: +document.querySelector('.dash-sec .dn-n').textContent, nums: tiles.some(t => /\b(0\d|1[0-4])\b/.test(t.textContent)), rows: rows.length,
          full: rows.every(top => { const rr = r.filter(x => Math.round(x.top) === top); return Math.abs(rr[0].left - gw.left) < 2 && Math.abs(rr[rr.length - 1].right - gw.right) < 2; }),
          same: new Set(r.map(x => Math.round(x.height))).size === 1, txt: document.querySelector('#app').innerText, legend: !!document.querySelector('.status-grid, .seg-track'),
          badge: (() => { const bd = document.querySelector('.dash-badge'); if (!bd) return null; const a = bd.getBoundingClientRect(), i = bd.parentElement.getBoundingClientRect(); return a.right > i.right - 4 && a.top < i.top + 4; })() }; });
      ok(s.n === 13 && s.count === s.n, `modules-teller = zichtbare tegels (${s.count})`);
      ok(!s.nums, 'geen 01–14 nummers op de tegels');
      ok(s.rows === 7 && s.full && s.same, '390px: 2 kolommen × 7 rijen, elke rij gevuld, gelijke tegels');
      ok(s.badge !== false, 'badge rechtsboven op het icoon');
      ok(!s.legend, 'geen status-legenda');
      ok(!/\b(New task|New note|Due today|In progress|Overdue|Recent notes|All notes)\b/.test(s.txt) && /Nieuwe taak/.test(s.txt) && /Nieuwe notitie/.test(s.txt) && /Bezig/.test(s.txt) && /Wacht op Omar/.test(s.txt), 'dashboard in het Nederlands');
      ok(!/\bv\d{1,3}\b|Versie/.test(s.txt), 'geen zichtbare versienummers');
      if (theme === 'light') {
        const n = await p.evaluate(() => ({ imp: !!document.querySelector('[data-dash="import"]'), first: (document.querySelector('.dn-task b') || {}).textContent, pill: !!document.querySelector('.dn-task .dn-pill'),
          news: [...document.querySelectorAll('.dn-news b')].map(x => x.textContent), eco: [...document.querySelectorAll('#dashNu a.dn-row')].map(a => a.getAttribute('href')), badge: (document.querySelector('#dashNu a[href="#/chat"] .dn-badge') || {}).textContent }));
        ok(n.imp, '"Importeren" zichtbaar bij nieuwe onderdeel-rijen');
        ok((process.env.DASH_JSON || n.news.includes('Welkom bij THP')) && n.news.length >= 2, 'Nieuws: bron + Feed-posts');
        ok(['#/chat', '#/leden/feed', 'https://truziqscripting.github.io/thp-members/', '#/ecosystem/widgets', '#/website', 'https://truziqscripting.github.io/thp-website/'].every(h => n.eco.includes(h)), 'Ecosysteem-rijen: chat, feed, ledenapp, widgets, website manager, site, Notion');
        ok(n.badge === '2', 'Chat: 2 ongelezen');
        await shot(p, 'dash-after-light.png');
        const own = (FIX.modules && FIX.modules['01'] || [])[0];
        if (own) await p.evaluate(t => { getCol('m01').push({ id: 'own1', title: t, notes: 'van Omar', status: 'Active', created: 1 }); save(); }, own.title);
        const OSC = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'projects', 'knowledge', 'files', 'm12', 'm13', 'm14'];
        const cnt = () => p.evaluate(c => c.reduce((n, k) => n + getCol(k).length, 0), OSC);
        const before = await p.evaluate(() => state.tasks.length), mb = await cnt();
        await p.click('[data-dash="import"]'); await p.waitForTimeout(300);
        const a1 = await p.evaluate(() => ({ n: state.tasks.length, first: document.querySelector('.dn-task b').textContent, pill: !!document.querySelector('.dn-task .dn-pill'), imp: !!document.querySelector('[data-dash="import"]') }));
        ok(a1.n === before && !a1.imp, 'import zet geen taken (die komen uit admin_items); rij verdwijnt');
        const ma = await cnt();
        ok(ma === mb + NMOD - (own ? 1 : 0), `onderdelen: ${ma - mb} rijen toegevoegd in ${Object.keys(FIX.modules || {}).length} onderdelen`);
        if (own) ok(await p.evaluate(t => getCol('m01').filter(r => r.title === t).length === 1 && getCol('m01').find(r => r.id === 'own1').notes === 'van Omar', own.title), 'rij van Omar met dezelfde titel: niet dubbel, niet overschreven');
        ok(await p.evaluate(() => { const all = [...state.tasks, ...Object.values(state.items).flat(), ...state.knowledge, ...state.files, ...state.projects].filter(r => r.source === 'os-update');
          return all.every(r => !/\bv\d{1,3}\b/.test([r.title, r.desc, r.notes, r.body].join(' '))); }), 'geïmporteerde rijen zonder versienummers');
        if (!process.env.DASH_JSON) {
          const upd = await p.evaluate(F => { const f = JSON.parse(JSON.stringify(F)); f.modules['01'][1].notes = 'zwart-wit, nieuw'; f.modules['03'][0].notes = 'concept 2';
            getCol('m03').find(r => r.title === 'Cursus A').notes = 'aangepast door Omar'; THP_DASH.set(f, 'file'); const pl = THP_DASH.plan(); THP_DASH.import();
            return { pl: pl.map(x => x.op + ':' + x.row.title), h: getCol('m01').find(r => r.title === 'Huisstijl').notes, c: getCol('m03').find(r => r.title === 'Cursus A').notes }; }, FIX);
          ok(upd.pl.join() === 'upd:Huisstijl' && upd.h === 'zwart-wit, nieuw', 'bronwijziging werkt eigen, onaangepaste rij bij' + (upd.pl.join() === 'upd:Huisstijl' ? '' : ' ' + JSON.stringify(upd)));
          ok(upd.c === 'aangepast door Omar', 'eigen rij die Omar aanpaste blijft staan');
          await p.evaluate(F => THP_DASH.set(F, 'kb'), FIX);
        }
        ok(a1.pill && await p.evaluate(t => isWait(state.tasks.find(x => x.title === t)), a1.first), 'wacht-op-Omar-taken bovenaan (status, tag of groep)');
        const pl2 = await p.evaluate(() => THP_DASH.plan().filter(x => x.op === 'add').length); ok(pl2 === 0, 'opnieuw importeren: niets dubbel');
        const st = await p.evaluate(() => { const v = l => +([...document.querySelectorAll('.tc-stats .ts')].find(a => a.querySelector('span').textContent === l) || { textContent: 'NaN' }).querySelector('b').textContent;
          return { open: v('Open'), wait: v('Wacht op Omar'), notes: /Notities/.test(document.querySelector('.tc-stats').textContent), real: state.tasks.filter(t => stOf(t) !== 'Completed').length, w: state.tasks.filter(isWait).length }; });
        ok(st.open === st.real && st.wait === st.w && st.wait >= 1 && !st.notes, `tellers: Open ${st.open}, Wacht op Omar ${st.wait}, geen Notities`);
        await p.click('.tc-stats a[data-tf="Wacht op Omar"]'); await p.waitForSelector('.task-group'); await p.waitForTimeout(300);
        const tm = await p.evaluate(() => ({ sel: [...document.querySelectorAll('.chips [aria-selected="true"]')].map(x => x.textContent).join('|'), rows: document.querySelectorAll('.task-row').length,
          sum: [...document.querySelectorAll('.task-group .tg-t')].length, open: +document.querySelector('.toolbar, .tb').textContent.match(/(\d+) open/)[1] }));
        ok(/Wacht op Omar/.test(tm.sel) && tm.rows === st.w, `Taken: filter Wacht op Omar toont ${tm.rows} taken`);
        ok(tm.open === st.open, 'Taken: open-teller gelijk aan dashboard');
        await p.evaluate(() => { ui.tFilter = 'All'; ui.tGrp = ''; render(); }); await p.waitForTimeout(200);
        const wv = await p.evaluate(() => { const secs = [...document.querySelectorAll('.task-group')], w = secs.find(x => x.querySelector('.tg-t').textContent === 'Wacht op Omar'), r = secs.find(x => x.querySelector('.tg-t').textContent === 'Review');
          const res = !!w && !!w.querySelector('a[href^="https://app.notion.com"]') && /Omar/.test(w.textContent) && (!r || ![...r.querySelectorAll('.task-row .badge-btn')].some(b => /Wacht/.test(b.textContent))); return res || JSON.stringify(secs.map(x => x.querySelector('.tg-t').textContent + ':' + x.querySelectorAll('.task-row').length) + location.hash); }); ok(wv === true, 'Taken: eigen sectie Wacht op Omar (label, niet onder Review), eigenaar en Notion-link' + (wv === true ? '' : ' ' + wv));
        await shot(p, 'dash-tasks-wacht.png', false);
        await go(p, '#/m/00', '#dashNu .dn-row');
        await shot(p, 'dash-after-import-light.png');
        if (process.env.OS_SHOTS) { const per = await p.evaluate(() => Object.entries(THP_DASH.cols).map(([m, c]) => [m, getCol(c).filter(r => r.source === 'os-update' || r.source === 'notion-dashboard').length]));
          console.log('  per onderdeel: ' + per.map(x => x.join(':')).join(' '));
          for (const [m] of per) { await go(p, '#/m/' + m, '#app'); await p.waitForTimeout(250); await shot(p, `os-${m}.png`); } }
        await go(p, '#/home', '.dn-home'); await shot(p, 'dash-home-light.png', false);
        ok(await p.evaluate(() => !!document.querySelector('.dn-home a[href="#/chat"]') && !/Due today|Overdue|Notes<|Edit\b/.test(document.querySelector('#app').innerText)), 'Home: Nu/Chat-regels, Nederlands');
        await go(p, '#/ecosystem', '.eco-grid'); await p.mouse.move(1, 1); await p.waitForTimeout(400); await shot(p, 'dash-eco-light.png', false);
        ok(await p.evaluate(() => ['#/chat', '#/leden/feed', '#/website', 'https://truziqscripting.github.io/thp-website/', new URL('../thp-finance/', location.href).href].every(h => document.querySelector(`.eco-grid a[href="${h}"]`))), 'Ecosysteem-hub linkt naar chat, feed, website manager, site en THP Finance');
        ok(await p.evaluate(() => { const g = document.querySelector('.eco-grid'), r = [...g.children].map(t => t.getBoundingClientRect()), gw = g.getBoundingClientRect(); return [...new Set(r.map(x => Math.round(x.top)))].every(top => { const rr = r.filter(x => Math.round(x.top) === top); return Math.abs(rr[0].left - gw.left) < 2 && Math.abs(rr[rr.length - 1].right - gw.right) < 2; }); }), 'Ecosysteem-hub: raster zonder gaten');
        console.log('· chat');
        await go(p, '#/chats/dm-sara', '.ch-msg');
        ok(await p.evaluate(() => location.hash === '#/chat/dm-sara'), 'oude link #/chats/<id> → #/chat/<id>');
        await go(p, '#/chat', '.ch-row');
        const c = await p.evaluate(() => [...document.querySelectorAll('.ch-row')].map(r => ({ n: r.querySelector('b').textContent, u: (r.querySelector('.dn-badge') || {}).textContent || '' })));
        ok(c.length === 2 && c[0].n === 'Sara', 'inbox: gesprekken per lid, nieuwste eerst');
        await shot(p, 'feed-cc-chat-inbox.png', false);
        await go(p, '#/chat/dm-sara', '.ch-msg');
        await p.fill('[data-chreply] input', 'Maandag om 19:00!'); await p.click('[data-chreply] button'); await p.waitForTimeout(700);
        ok(await p.evaluate(() => /Maandag om 19:00!/.test(document.querySelector('.ch-msgs').innerText) && !!document.querySelector('.ch-msg.own')), 'antwoord verstuurd en zichtbaar');
        await shot(p, 'feed-cc-chat-thread.png', false);
        await go(p, '#/chat', '.ch-row');
        ok(await p.evaluate(() => !document.querySelector('.ch-row .dn-badge')), 'na openen: geen ongelezen meer');
        console.log('· feed-composer');
        await go(p, '#/leden/feed', '[data-ldpost]');
        await p.waitForSelector('.ld-post');
        await p.fill('[data-ldpost] [name=title]', 'Event zaterdag'); await p.fill('[data-ldpost] [name=body]', 'Samen trainen om 10:00.'); await p.fill('[data-ldpost] [name=link]', '#/events');
        await p.check('[data-ldpost] [name=announcement]', { force: true }); await shot(p, 'feed-cc-composer.png', false);
        await p.click('[data-ldpost] .btn-primary'); await p.waitForTimeout(700);
        const np = D.feed_posts[0];
        ok(np.body === 'Event zaterdag\n\nSamen trainen om 10:00.\n\n#/events' && np.announcement === true && np.member_id === 'u-admin', 'Feed: post met titel, tekst, deeplink en aankondiging (= push door de server)');
        await p.waitForSelector('[data-ldedit-post]'); await p.click('[data-ldedit-post]'); await p.waitForTimeout(300);
        ok(await p.evaluate(() => document.querySelector('[data-ldpost] [name=title]').value === 'Event zaterdag'), 'Bewerken laadt de post in de composer');
        await p.fill('[data-ldpost] [name=body]', 'Samen trainen om 11:00.'); await p.click('[data-ldpost] .btn-primary'); await p.waitForTimeout(700);
        ok(D.log.some(x => x.t === 'feed_posts' && x.m === 'PATCH') && /11:00/.test(D.feed_posts[0].body), 'Opslaan na bewerken (PATCH)');
        await shot(p, 'feed-cc-list.png', false);
      }
      ok(!errs.length, 'geen JS-fouten' + (errs.length ? ': ' + errs.join('; ') : ''));
      if (theme === 'dark') await shot(p, 'dash-after-dark.png');
      await ctx.close();
    }
    console.log('· breder scherm (raster zonder gaten)');
    for (const w of [700, 1000]) {
      const { ctx, p } = await open('light', { w });
      const full = await p.evaluate(() => { const g = document.querySelector('.dash-grid'), r = [...g.children].map(t => t.getBoundingClientRect()), gw = g.getBoundingClientRect();
        return [...new Set(r.map(x => Math.round(x.top)))].every(top => { const rr = r.filter(x => Math.round(x.top) === top); return Math.abs(rr[0].left - gw.left) < 2 && Math.abs(rr[rr.length - 1].right - gw.right) < 2; }); });
      ok(full, `${w}px: elke rij gevuld`); if (w === 1000) await shot(p, 'dash-after-1000.png'); await ctx.close();
    }
  } finally { await b.close(); srv.close && srv.close(); }
  console.log(fails ? `FAIL (${fails})` : 'OK dashboard + chat + feed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL: ' + e.stack); process.exit(1); });
