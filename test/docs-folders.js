/* Docs folders test: node test/docs-folders.js URL [screens-dir]. Mocked Supabase (no real sign-in, no network writes).
   Checks folder mapping (docs-folders.json), counts, folder view, search across folders, duplicate seed docs, module links,
   no version labels in visible text, no overflow at 390px, and writes light/dark screenshots. Prints JSON {errs, bad, R}. */
const p = require('puppeteer-core');
const fs = require('fs'), path = require('path');
const U = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || '/workspace/thp-screens';
const MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs-folders.json'), 'utf8'));
const KB = Object.keys(MAP.kb).map((slug, i) => ({ slug, category: slug.startsWith('academy') ? 'academy' : 'brand', title: slug === 'brand-v3-boundaries' ? 'Official V3 Boundaries & Document Status' : slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), body: slug === 'content-system' ? 'Instagram @projectthp only.' : 'Body ' + slug, data: {}, visibility: /organization|growth|creative|workflows|v3|command-center|content-system|weekly|quality/.test(slug) ? 'admin' : 'members', version: 2, sort: i, updated_at: '2026-11-30T21:29:18Z' }));
KB.push({ slug: 'new-unmapped', category: 'voice', title: 'New Unmapped Doc', body: 'x', data: {}, visibility: 'members', version: 1, sort: 99, updated_at: '2026-11-30T21:00:00Z' });
KB.push({ slug: 'notion-sources-v1', category: 'ops', title: 'Notion sources', body: '', visibility: 'admin', version: 1, sort: 0, updated_at: '2026-11-30T21:00:00Z',
  data: { items: [{ title: '🗒️ Course', url: 'https://app.notion.com/p/206dce6b3010801aabeae7ae91031ef6', folder: 'academy' }, { title: '🧭 THP Implementatieplan Notion → OS/CC', url: 'https://app.notion.com/p/428dce6b301081e2a3c7fd3402e5a8ea', folder: 'strategie' }, { title: 'Bad', url: 'javascript:alert(1)', folder: 'brand' }] } });
(async () => {
  const errs = [], bad = [], R = {};
  const prof = '/tmp/prof-docsfolders'; fs.rmSync(prof, { recursive: true, force: true });
  const b = await p.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], userDataDir: prof });
  const g = await b.newPage(); const W = ms => new Promise(r => setTimeout(r, ms)); const ev = (f, ...a) => g.evaluate(f, ...a);
  g.on('pageerror', e => errs.push(e.message)); g.on('console', m => { if (m.type() === 'error' && !/40[0-9]|Failed to load/.test(m.text())) errs.push(m.text()); });
  await g.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const UID = '11111111-1111-1111-1111-111111111111'; const writes = [];
  await g.setRequestInterception(true);
  g.on('request', r => {
    const u = r.url(); if (!u.includes('supabase.co')) return r.continue();
    const m = r.method(), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (m === 'OPTIONS') return r.respond({ status: 204, headers: H });
    const J = (s, o) => r.respond({ status: s, contentType: 'application/json', headers: H, body: JSON.stringify(o) }); const pa = u.replace(/^.*supabase\.co/, '');
    if (pa.startsWith('/auth/v1/token')) return J(200, { access_token: 'AT', refresh_token: 'RT', expires_in: 3600, user: { id: UID, email: 'o@x.nl' } });
    if (pa.startsWith('/rest/v1/profiles')) return J(200, [{ id: UID, role: 'admin' }]);
    if (pa.startsWith('/rest/v1/kb_docs') && m === 'GET') return J(200, KB);
    if (m !== 'GET' && pa.includes('kb_docs')) writes.push(m + ' ' + pa);
    return J(200, []);
  });
  const vis = () => ev(() => document.querySelector('#app').innerText);
  const folderCounts = () => ev(() => Object.fromEntries([...document.querySelectorAll('.df-folder')].map(a => [a.dataset.folder, +a.querySelector('.set-v').textContent])));
  await g.goto(U + '#/docs', { waitUntil: 'networkidle0' }); await W(1500);
  R.out = await folderCounts();
  const exp = { brand: 2, ecosysteem: 2, academy: 0, werkwijze: 3, website: 0 };
  for (const [k, v] of Object.entries(exp)) if (R.out[k] !== v) bad.push(`signed-out ${k}=${R.out[k]} want ${v}`);
  R.folderNames = await ev(() => [...document.querySelectorAll('.df-folder .set-l')].map(x => x.textContent));
  const want = ['Brand', 'Ecosysteem & Platform', 'Academy', 'Lifestyle', 'Movement', 'Apparel', 'Content', 'Website', 'Strategie & Roadmap', 'Werkwijze', 'Archief'];
  if (JSON.stringify(R.folderNames) !== JSON.stringify(want)) bad.push('folder order ' + R.folderNames.join(','));
  if (!await ev(() => !!document.querySelector('[data-pvmode=grid][data-k=docs]') && !!document.querySelector('.doc-group .doc-row'))) bad.push('recent group / pv toggle missing');
  const titles = () => ev(() => [...document.querySelectorAll('#app [title]')].map(el => el.getAttribute('title')));
  R.titles = await titles();
  if (R.titles.length) bad.push('title= tooltip on #/docs ' + R.titles);
  // duplicate seed doc (two devices) collapses to one row
  await ev(async () => { const s = DOCS.find(d => d.seedKey === 'vision'); const c = { ...s, id: 'dupvision', updated: s.updated - 1000 }; DOCS.push(c); await NDB.put('docs', c); const o = { id: 'mydoc1', title: 'Moodboard drop', html: '<p>apparel</p>', folder: 'Shoots', status: 'Draft', pillar: '', taskIds: [], noteIds: [], created: Date.now(), updated: Date.now() }; DOCS.push(o); await NDB.put('docs', o); render(); });
  await W(300); R.afterDup = await folderCounts();
  if (R.afterDup.brand !== 2) bad.push('duplicate seed doc counted ' + R.afterDup.brand);
  if (R.afterDup['x:Shoots'] !== 1) bad.push('custom folder kept: ' + JSON.stringify(R.afterDup));
  // admin (mocked) -> knowledge base + Notion sources join the folders
  await ev(async () => { await THP_SB.signInPassword('o@x.nl', 'goodpassword1'); }); await W(500);
  await ev(() => { location.hash = '#/home'; location.hash = '#/docs'; }); await W(1500);
  R.admin = await folderCounts();
  const expA = { brand: 2 + 8, ecosysteem: 2 + 3, academy: 5 + 1, lifestyle: 1, movement: 1, apparel: 1, content: 7 + 1, strategie: 2 + 1, werkwijze: 3 + 3, website: 0 };
  for (const [k, v] of Object.entries(expA)) if (R.admin[k] !== v) bad.push(`admin ${k}=${R.admin[k]} want ${v}`);
  const total = Object.values(R.admin).reduce((a, c) => a + c, 0); R.total = total;
  if (total !== 7 + 31 + 1 + 2 + 1) bad.push('total ' + total);
  const t1 = await vis(); if (/\bV\d+\b|v\d{2}\b/.test(t1)) bad.push('version label visible on #/docs');
  await g.screenshot({ path: OUT + '/docs-folders-light.png' });
  // folder view
  await ev(() => { location.hash = '#/docs/f/werkwijze'; }); await W(700);
  R.werk = await ev(() => ({ h1: document.querySelector('.page-head h1').textContent, back: document.querySelector('.app-back')?.getAttribute('href'), backs: document.querySelectorAll('.app-back').length, secs: [...document.querySelectorAll('.hub-sec span')].map(x => x.textContent), kb: [...document.querySelectorAll('.df-row[data-kind=kb] .set-l')].map(x => x.textContent), docs: document.querySelectorAll('.doc-row').length }));
  if (R.werk.back !== '#/docs' || R.werk.backs !== 1) bad.push('folder back link ' + JSON.stringify(R.werk));
  if (R.werk.kb.some(t => /V3/.test(t)) || !R.werk.kb.includes('Official Boundaries & Document Status')) bad.push('display title ' + R.werk.kb);
  if (R.werk.docs !== 3) bad.push('werkwijze docs ' + R.werk.docs);
  R.titlesMap = await titles();
  if (R.titlesMap.length) bad.push('title= tooltip on folder ' + R.titlesMap);
  await g.screenshot({ path: OUT + '/docs-folders-map-light.png' });
  await ev(() => { location.hash = '#/docs/f/strategie'; }); await W(500);
  R.notion = await ev(() => [...document.querySelectorAll('.df-row[data-kind=notion]')].map(a => [a.querySelector('.set-l').textContent, a.getAttribute('href'), a.target]));
  if (!R.notion.length || R.notion[0][0] !== 'THP Implementatieplan Notion naar OS/CC' || R.notion[0][2] !== '_blank') bad.push('notion row ' + JSON.stringify(R.notion));
  if (await ev(() => !!document.querySelector('a[href^="javascript"]'))) bad.push('unsafe notion url rendered');
  await ev(() => { location.hash = '#/docs/f/academy'; }); await W(500);
  R.academyKb = await ev(() => document.querySelector('.df-row[data-kind=kb]')?.getAttribute('href'));
  if (!/^#\/brand\/academy-/.test(R.academyKb || '')) bad.push('kb link ' + R.academyKb);
  // new doc from a folder lands in that folder
  await ev(() => document.querySelector('[data-dact=new]').click()); await W(600);
  R.newDoc = await ev(() => { const d = DOCS.find(x => location.hash.endsWith(x.id)); return d && d.folder; });
  if (R.newDoc !== 'Academy') bad.push('new doc folder ' + R.newDoc);
  await ev(() => { const t = document.getElementById('dTitle'); t.value = 'Les 1 werkblad'; t.dispatchEvent(new Event('input', { bubbles: true })); }); await W(700);
  await ev(() => { location.hash = '#/docs'; }); await W(500);
  if ((await folderCounts()).academy !== 7) bad.push('new doc not in Academy');
  // search across folders
  await ev(() => { const i = document.getElementById('dSearch'); i.value = 'projectthp'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await W(400);
  R.search = await ev(() => ({ secs: [...document.querySelectorAll('.hub-sec span')].map(x => x.textContent), rows: document.querySelectorAll('.df-row,.doc-row').length, focus: document.activeElement?.id }));
  if (!R.search.secs.includes('Content') || R.search.focus !== 'dSearch') bad.push('search ' + JSON.stringify(R.search));
  await ev(() => { const i = document.getElementById('dSearch'); i.value = 'brand'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await W(400);
  R.search2 = await ev(() => [...document.querySelectorAll('.hub-sec span')].map(x => x.textContent));
  if (R.search2.length < 2) bad.push('search not across folders ' + R.search2);
  await g.screenshot({ path: OUT + '/docs-folders-search-light.png' });
  await ev(() => { const i = document.getElementById('dSearch'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
  // module links
  R.mods = {};
  for (const [h, f] of [['#/m/03', 'academy'], ['#/m/01', 'brand'], ['#/m/07', 'content'], ['#/brand', 'brand'], ['#/website', 'website']]) {
    await ev(x => { location.hash = x; }, h); await W(900);
    R.mods[h] = await ev(() => document.querySelector('.df-mod')?.getAttribute('href') || null);
    if (R.mods[h] !== '#/docs/f/' + f) bad.push('module link ' + h + ' ' + R.mods[h]);
  }
  await ev(() => { location.hash = '#/m/09'; }); await W(400);
  if (await ev(() => !!document.querySelector('.df-mod'))) bad.push('module link on Task Manager');
  // overflow
  for (const h of ['#/docs', '#/docs/f/brand', '#/docs/f/werkwijze', '#/m/03']) { await ev(x => { location.hash = x; }, h); await W(400); if (await ev(() => document.documentElement.scrollWidth > innerWidth)) bad.push('overflow ' + h); }
  if (writes.length) bad.push('writes to kb_docs ' + writes);
  // dark
  await ev(() => { setTheme(THPTheme.PRESETS.find(p => p.id === 'dark'), true); location.hash = '#/docs'; }); await W(1200);
  R.darkBg = await ev(() => getComputedStyle(document.body).backgroundColor);
  await g.screenshot({ path: OUT + '/docs-folders-dark.png' });
  await ev(() => { location.hash = '#/docs/f/werkwijze'; }); await W(700);
  await g.screenshot({ path: OUT + '/docs-folders-map-dark.png' });
  console.log(JSON.stringify({ errs, bad, R }, null, 1)); await b.close();
  process.exit(errs.length || bad.length ? 1 : 0);
})().catch(e => { console.error('FAIL', e.stack); process.exit(1); });
