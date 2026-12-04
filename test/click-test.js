/* v49 regressie: elke link/knop in de OS-lijsten (home, dashboard, modules, menu, tabbar) moet klikbaar zijn en navigeren,
   op desktop én met iPhone-gedrag (iOS-UA + touch + thp-nolink). Nep-Supabase, SW geblokkeerd, geen netwerk.
   NODE_PATH=/workspace/thp/node_modules node test/click-test.js [repo-dir] */
const { chromium } = require('playwright'), path = require('path'), { start } = require('/workspace/thp/serve.js');
const APP = path.resolve(process.argv[2] || path.join(__dirname, '..')), PORT = +(process.env.PORT || 8994), UID = 'u-admin';
const FIX = { tasks: [{ title: 'Taak A', priority: 'P1', status: 'Planned', owner: 'THP OS & CC' }, { title: 'Ja/nee B', priority: 'P1', status: 'Wacht op Omar', owner: 'Omar' }], news: [{ date: '2026-12-03 07:00', title: 'Nieuws A' }], modules: { '01': [{ title: 'Huisstijl', notes: 'x' }], '03': [{ title: 'Cursus', status: 'Draft' }] } };
const TH = { accent: '#000000', bg: '#ffffff', surface: '#f2f2f2', text: '#000000' };
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
let n = 0; const fails = []; const ok = (c, m) => { n++; if (!c) fails.push(m); };
(async () => {
  const srv = start(APP, PORT, '/'), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const mode of (process.env.MODES || 'desktop,iphone').split(',')) {
    const ctx = await b.newContext(mode === 'iphone' ? { viewport: { width: 390, height: 844 }, userAgent: IOS, hasTouch: true, isMobile: true, serviceWorkers: 'block' } : { viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { const u = new URL(r.request().url()); if (!/supabase\.co$/.test(u.hostname)) return r.abort(); const t = u.pathname.replace('/rest/v1/', ''), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (t === 'profiles') return j([{ id: UID, display_name: 'Omar', role: 'admin' }]); if (t === 'kb_docs') return j([{ data: FIX, version: 1 }]); if (t === 'rpc/admin_stats') return j({ members: 3, paid: 0, active_7d: 2, new_7d: 1 }); if (r.request().method() !== 'GET') return r.fulfill({ status: 201, body: '' }); return j([]); });
    await ctx.addInitScript(([t, uid, ios]) => { localStorage.setItem('thp-gate', '0'); localStorage.setItem('thp-theme-v1', JSON.stringify(t)); localStorage.setItem('thp-theme-mig', '14'); localStorage.setItem('thp-roadmap-v1', '1'); localStorage.setItem('thp-sync-on', '0');
      localStorage.setItem('thp-sb-session', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: uid, email: 'admin@test.nl' } })); localStorage.setItem('thp-sb-profile', JSON.stringify({ id: uid, display_name: 'Omar', role: 'admin' }));
      if (ios) localStorage.setItem('thp-nolink', '1'); }, [TH, UID, mode === 'iphone']);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errs.push(m.text().slice(0, 150)); });
    const tap = async el => { const d = await el.evaluate(e => e.tagName + '#' + (e.id || '') + '.' + (e.className || '') + ' ' + (e.getAttribute('href') || e.dataset.href || '')).catch(() => '?'); try { await (mode === 'iphone' ? el.tap({ timeout: 2500 }) : el.click({ timeout: 2500 })); } catch (e) { fails.push(`${mode}: tik mislukt op ${d}: ${e.message.split('\n')[0]}`); } };
    await p.goto(`http://127.0.0.1:${PORT}/index.html#/home`); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => !!window.THP_NOLINK) === (mode === 'iphone'), `${mode}: nolink-modus ${mode === 'iphone' ? 'aan' : 'uit'}`);
    const surfaces = process.env.ONLY_MENU ? [] : [['#/home', '#app .dn-home a, #app .dn-home button.dn-row'], ['#/m/00', '#app a.dn-row, #app .dash-grid a, #app a.dn-task'], ['#/home', '#app .thp-tile, #app a.app-tile, #app .apps-grid a'], ['#/m/09', '#app .chips button, #app .chips a']];
    for (const [route, sel] of surfaces) {
      await p.evaluate(h => { location.hash = h; }, route); await p.waitForTimeout(500);
      const count = Math.min(5, await p.evaluate(s => document.querySelectorAll(s).length, sel));
      for (let i = 0; i < count; i++) {
        await p.evaluate(h => { location.hash = h; }, route); await p.waitForTimeout(250);
        const el = (await p.$$(sel))[i]; if (!el || !(await el.isVisible())) continue; await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(80);
        const info = await el.evaluate(e => ({ href: e.getAttribute('href') || e.dataset.href || '', tag: e.tagName, act: e.dataset.act || e.dataset.dash || e.dataset.nact || '', txt: (e.textContent || '').trim().slice(0, 30) }));
        const before = await p.evaluate(() => location.hash + '|' + document.querySelector('#app').innerHTML.length);
        const hit = await el.evaluate(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 20), t = document.elementFromPoint(x, y); return !!t && (e === t || e.contains(t)); });
        ok(hit, `${mode} ${route}: "${info.txt}" niet afgedekt (elementFromPoint)`);
        await tap(el); await p.waitForTimeout(300);
        const after = await p.evaluate(() => location.hash + '|' + document.querySelector('#app').innerHTML.length), dlg = await p.evaluate(() => !!document.querySelector('dialog[open]'));
        if (info.href && info.href.charAt(0) === '#') ok(after.split('|')[0] === info.href || before.split('|')[0] !== after.split('|')[0] || info.href === route, `${mode} ${route}: "${info.txt}" navigeert naar ${info.href} (nu ${after.split('|')[0]})`);
        else if (info.href && !info.href.startsWith('#')) { /* extern/ander: alleen klikbaar */ }
        else ok(before !== after || dlg || info.act, `${mode} ${route}: knop "${info.txt}" doet iets`);
      }
    }
    /* menu (drawer) + tabbar */
    for (const [open, sel, label] of [['#menuBtn', '#drawerNav a', 'menu'], [null, '#tabbar a[data-tab]', 'tabbar']]) {
      const count = await p.evaluate(s => document.querySelectorAll(s).length, sel); ok(count > 3, `${mode} ${label}: ${count} items`);
      if (label === 'tabbar' && mode === 'desktop' && !(await (await p.$(sel)).isVisible())) continue;
      for (let i = 0; i < count; i++) {
        await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForTimeout(400);
        if (open) { const ob = await p.$(open); if (await ob.isVisible()) { await tap(ob); await p.waitForTimeout(400); } }
        if (!(await (await p.$(sel)).isVisible()) && label === 'tabbar') break;
        const el = (await p.$$(sel))[i]; const want = await el.evaluate(e => e.getAttribute('href') || e.dataset.href || '');
        if (/^https?:/.test(want)) { ok(await el.evaluate(e => e.target === '_blank'), `${mode} ${label}: item ${i} (${want}) opent extern in een nieuw tabblad`); await p.evaluate(() => { const c = document.querySelector('#closeDrawer'); if (c) c.click(); }); continue; }
        await tap(el); await p.waitForTimeout(500);
        const h = await p.evaluate(() => location.hash);
        ok(want === '#' || h === want, `${mode} ${label}: item ${i} (${want}) navigeert (nu ${h})`);
      }
    }
    /* nieuw-menu knop */
    await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForTimeout(400); const nb = await p.$('#tabbar [data-nact=newmenu]');
    if (nb && await nb.isVisible()) { await tap(nb); await p.waitForTimeout(500);
    ok(await p.evaluate(() => !!document.querySelector('dialog[open], .thp-dialog[open], [data-nact-menu], .sheet')), `${mode}: Nieuw-menu opent`); }
    ok(!errs.length, `${mode}: geen fouten ${errs.join('; ')}`); await ctx.close();
  }
  await b.close(); srv.close && srv.close();
  if (fails.length) { console.log('FAIL (' + fails.length + '/' + n + '):\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log(`  ✓ click-test ${n}/${n}`);
})().catch(e => { console.log('FAIL: ' + e.message); process.exit(1); });
