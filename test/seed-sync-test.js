/* v49: verse browser + cloud heeft al rijen (admin_items) → startertaken/-docs worden NIET gepusht en lokaal opgeruimd; lege cloud → starters wel gepusht;
   gewijzigde startertaak blijft behouden en wordt gepusht. Nep-opslag via THP_SYNC_STORE, nep-Supabase, SW geblokkeerd, geen netwerk.
   NODE_PATH=/workspace/thp/node_modules node test/seed-sync-test.js [repo-dir] */
const { chromium } = require('playwright'), path = require('path'), { start } = require('/workspace/thp/serve.js');
const APP = path.resolve(process.argv[2] || path.join(__dirname, '..')), PORT = +(process.env.PORT || 8995), UID = 'u-admin';
let n = 0; const fails = []; const ok = (c, m) => { n++; if (!c) fails.push(m); };
const run = async (b, remoteRows, edit) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { const u = new URL(r.request().url()); if (!/supabase\.co$/.test(u.hostname)) return r.abort(); const t = u.pathname.replace('/rest/v1/', ''), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (t === 'profiles') return j([{ id: UID, display_name: 'Omar', role: 'admin' }]); if (r.request().method() !== 'GET') return r.fulfill({ status: 201, body: '' }); return j([]); });
  await ctx.addInitScript(([uid, rows]) => { localStorage.setItem('thp-gate', '0'); localStorage.setItem('thp-roadmap-v1', '1'); localStorage.setItem('thp-sync-on', '0');
    localStorage.setItem('thp-sb-session', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: uid, email: 'admin@test.nl' } })); localStorage.setItem('thp-sb-profile', JSON.stringify({ id: uid, display_name: 'Omar', role: 'admin' }));
    window.__pushed = []; window.THP_SYNC_STORE = { pull: async () => rows, push: async r => { window.__pushed.push(...r); }, putBlob: async () => {}, getBlob: async () => null, uid: () => uid }; }, [UID, remoteRows]);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${PORT}/index.html#/home`); await p.waitForFunction(() => typeof docsReady !== 'undefined' && docsReady && typeof notesReady !== 'undefined' && notesReady, null, { timeout: 15000 }); await p.waitForTimeout(500);
  const before = await p.evaluate(() => ({ tasks: state.tasks.length, docs: DOCS.filter(d => d.seedKey).length }));
  if (edit) await p.evaluate(() => { const t = state.tasks[0]; t.title += ' (mijn)'; t.updated = Date.now(); save(); });
  await p.evaluate(() => THP_SYNC.now(true)); await p.waitForTimeout(800);
  const after = await p.evaluate(() => ({ tasks: state.tasks.map(t => t.title), docs: DOCS.filter(d => d.seedKey).length, pushed: window.__pushed.map(r => r.kind + ':' + (r.data.title || '')), err: THP_SYNC.status().err }));
  await ctx.close(); return { before, after, errs };
};
(async () => {
  const srv = start(APP, PORT, '/'), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const cloud = [{ id: 't-cloud', kind: 'task', data: { id: 't-cloud', title: 'Echte cloud-taak', status: 'Planned', created: 1, _u: 1 }, deleted: false, file_path: null, updated_at: '2026-12-01T00:00:00Z' }];
  const a = await run(b, cloud, false);
  ok(a.before.tasks === 5 && a.before.docs >= 1, `verse browser seedt lokaal (${a.before.tasks} taken, ${a.before.docs} docs)`);
  ok(a.after.err === '', 'sync zonder fout ' + a.after.err);
  ok(!a.after.pushed.some(x => /^task:(Finalize THP brand guide|Outline first Academy course|Plan first Movement meetup|Design PULSE drop #1|Set up Command Center)$/.test(x)), 'cloud heeft rijen: startertaken niet gepusht (' + a.after.pushed.join('|') + ')');
  ok(!a.after.pushed.some(x => x.startsWith('doc:')), 'cloud heeft rijen: starterdocs niet gepusht');
  ok(!a.after.tasks.includes('Set up Command Center') && a.after.tasks.includes('Echte cloud-taak'), 'startertaken lokaal opgeruimd, cloud-taak binnen (' + a.after.tasks.join('|') + ')');
  ok(a.after.docs === 0, 'starterdocs lokaal opgeruimd');
  const e = await run(b, cloud, true);
  ok(e.after.tasks.includes('Finalize THP brand guide (mijn)') && e.after.pushed.some(x => x === 'task:Finalize THP brand guide (mijn)'), 'door mij gewijzigde startertaak blijft en wordt gepusht');
  ok(!e.after.tasks.includes('Set up Command Center'), 'overige ongewijzigde startertaken weg');
  const f = await run(b, [], false);
  ok(f.after.pushed.filter(x => x.startsWith('task:')).length === 5, 'lege cloud: 5 startertaken gepusht (eerste browser) (' + f.after.pushed.filter(x => x.startsWith('task:')).length + ')');
  ok(!a.errs.length && !e.errs.length && !f.errs.length, 'geen paginafouten ' + [...a.errs, ...e.errs, ...f.errs].join(';'));
  await b.close(); srv.close && srv.close();
  if (fails.length) { console.log('FAIL (' + fails.length + '/' + n + '):\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log(`  ✓ seed-sync ${n}/${n}`);
})().catch(e => { console.log('FAIL: ' + e.message); process.exit(1); });
