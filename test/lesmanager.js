/* Lesmanager (#/lessen) in de CC, alleen lokaal: statische server op 127.0.0.1, service worker geblokkeerd, nep-Supabase (PostgREST-subset)
   met de echte lesteksten (test/fixtures), elk ander extern verzoek afgebroken. Geen echte login, geen live database.
   Controleert: bereikbaar vanuit Academy en #/lessen, courses → modules → lessen met status en aantallen, parse/schrijf verliesvrij voor alle
   lesteksten, voorbeeld = lessonBody() van de ledenapp, editor (titel, quote, intro, secties, Jouw opdracht, Tools bij de opdracht met toolkeuze),
   opslaan als concept, publiceren/depubliceren met in-app dialoog, conflictbewaking, volgorde, lokale autosave + verlaat-bewaking,
   scripts (zonder zichtbare versie), voltooiingen, 403, escaping, niet-admin, geen versienummers. Screenshots 390px licht en donker.
   Gebruik: NODE_PATH=/tmp/pwt/node_modules node test/lesmanager.js [repo-dir] [screens-dir] */
const puppeteer = require('puppeteer-core'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..')), SH = process.argv[3] || '/workspace/thp-screens', PORT = +(process.env.LM_PORT || 8971), U = `http://127.0.0.1:${PORT}/`;
const MEMBERS_APP = process.env.MEMBERS_APP || ['/workspace/thp-members-app/app.js', '/workspace/thp-members-compact16/app.js'].find(f => fs.existsSync(f));
fs.mkdirSync(SH, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(ROOT, path.normalize(u));
  if (u === '/sw.js' || !f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT, '127.0.0.1');
let n = 0; const fails = []; const ok = (c, m) => { n++; if (c) console.log('  ✓ ' + m); else { fails.push(m); console.log('  ✗ ' + m); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/course-texts-20261204-5weken.json'), 'utf8'));
const UID = '11111111-1111-4111-8111-111111111111';
const TH = { light: { accent: '#000000', bg: '#ffffff', surface: '#f2f2f2', text: '#000000' }, dark: { accent: '#ffffff', bg: '#000000', surface: '#1c1c1c', text: '#ffffff' } };
let clock = Date.parse('2026-11-30T21:00:00Z'); const ts = () => new Date(clock += 1000).toISOString().replace('Z', '+00:00');
function freshDb() {
  const cs = [['c1', 'intro-protocol', 'Intro Protocol'], ['c2', 'the-pulse-within', 'The Pulse Within'], ['c3', 'thp-experience', 'THP Experience']].map(([id, slug, title], i) => ({ id, slug, title, published: false, sort: i + 1, updated_at: ts() }));
  const cnt = {}; const ls = FX.lessons.map((l, i) => { const c = cs.find(x => x.title === l.course); cnt[c.id] = (cnt[c.id] || 0) + 1; return { id: 'l' + (i + 1), course_id: c.id, module: l.module, title: l.title, body: l.body, video_url: i === 0 ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' : null, duration_min: i === 0 ? 12 : null, sort: cnt[c.id], published: false, updated_at: ts() }; });
  return { courses: cs, course_lessons: ls,
    course_lesson_scripts: [{ id: 's1', lesson_id: 'l1', version: 'V1', title: 'Introvideo founder', script: 'Welkom. Ik ben blij dat je er bent.', notes: null, created_at: ts(), updated_at: ts() }, { id: 's2', lesson_id: 'l1', version: 'V2', title: 'Introvideo kort', script: 'Welkom bij THP.', notes: 'Korte versie', created_at: ts(), updated_at: ts() }],
    course_progress: [{ lesson_id: 'l1' }, { lesson_id: 'l1' }, { lesson_id: 'l1' }, { lesson_id: 'l2' }] };
}
let DB = freshDb(), DENY = false, ADMIN = true; const WR = [], EXT = [];
function filt(rows, qs) { for (const [k, v] of qs) { if (['select', 'order', 'limit'].includes(k)) continue; const m = v.match(/^eq\.(.*)$/); if (m) rows = rows.filter(r => String(r[k]) === m[1]); } return rows; }
function sortRows(rows, o) { if (!o) return rows; const keys = o.split(',').map(x => x.split('.')); return rows.slice().sort((a, b) => { for (const [k, d] of keys) { if (a[k] === b[k]) continue; return (a[k] > b[k] ? 1 : -1) * (d === 'desc' ? -1 : 1); } return 0; }); }
function sel(rows, s) { if (!s || s === '*') return rows; const f = s.split(','); return rows.map(r => Object.fromEntries(f.filter(k => k in r).map(k => [k, r[k]]))); }
function supa(r) {
  const u = new URL(r.url()), m = r.method(), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const J = (s, o) => r.respond({ status: s, contentType: 'application/json', headers: H, body: o === undefined ? '' : JSON.stringify(o) });
  if (m === 'OPTIONS') return r.respond({ status: 204, headers: H });
  if (u.pathname.startsWith('/auth/v1/token')) return J(200, { access_token: 'AT', refresh_token: 'RT', expires_in: 3600, user: { id: UID, email: 'admin@test.local' } });
  if (u.pathname.startsWith('/auth/v1/')) return J(200, {});
  if (!u.pathname.startsWith('/rest/v1/')) return J(200, []);
  const t = u.pathname.slice(9), qs = [...u.searchParams.entries()];
  if (t === 'profiles') return J(200, [{ id: UID, display_name: 'Admin', role: ADMIN ? 'admin' : 'lid' }]);
  const T = DB[t]; if (!T) return m === 'GET' ? J(200, []) : J(200, []);
  if (m === 'GET') return J(200, sel(sortRows(filt(T, qs), u.searchParams.get('order')), u.searchParams.get('select')));
  const body = r.postData() ? JSON.parse(r.postData()) : null; WR.push({ t, m, q: u.search, body });
  if (DENY) return J(403, { code: '42501', message: 'new row violates row-level security policy for table "' + t + '"' });
  if (m === 'PATCH') { const rows = filt(T, qs); rows.forEach(x => Object.assign(x, body, { updated_at: ts() })); return J(200, rows.map(x => ({ ...x }))); }
  if (m === 'POST') { const row = { created_at: ts(), updated_at: ts(), ...body }; if (t === 'course_lesson_scripts' && T.some(x => x.lesson_id === row.lesson_id && x.version === row.version)) return J(409, { code: '23505', message: 'duplicate key' }); row.id = row.id || 'n' + T.length; T.push(row); return J(201, [{ ...row }]); }
  return J(405, { message: 'no' });
}
const membersBody = fs.existsSync(MEMBERS_APP) ? (() => { const s = fs.readFileSync(MEMBERS_APP, 'utf8'), a = s.indexOf('const WS_RE'), b = s.indexOf('async function setLessonDone'); return a > 0 && b > a ? s.slice(a, b) : ''; })() : '';
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], userDataDir: fs.mkdtempSync('/tmp/lm-prof-') });
  const errs = [];
  async function page(theme) {
    const g = await b.newPage(); g.on('pageerror', e => errs.push(e.message)); g.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[0-9]/.test(m.text())) errs.push(m.text()); });
    await g.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 }); await g.setBypassServiceWorker(true);
    await g.evaluateOnNewDocument(t => { try { if (navigator.serviceWorker) navigator.serviceWorker.register = () => new Promise(() => {}); } catch (e) {} localStorage.setItem('thp-theme-v1', JSON.stringify(t)); }, TH[theme]);
    await g.setRequestInterception(true);
    g.on('request', r => { const url = r.url(); if (url.startsWith(U) || url.startsWith('data:') || url.startsWith('blob:')) return r.continue(); if (/jspsfhpuxuqzimhobhfv\.supabase\.co/.test(url)) return supa(r); EXT.push(url); r.abort(); });
    await g.goto(U + '#/home', { waitUntil: 'load' }); await W(900);
    return g;
  }
  const ev = (g, f, ...a) => g.evaluate(f, ...a);
  const go = async (g, h, s, ms = 6000) => { await ev(g, x => { location.hash = x; }, h); if (s) await g.waitForSelector(s, { timeout: ms }).catch(() => {}); await W(250); };
  const txt = (g, s) => ev(g, x => { const e = document.querySelector(x); return e ? e.innerText.trim() : ''; }, s);
  const dlg = async (g, okBtn) => { await g.waitForSelector('dialog.ui-dlg[open] .ui-ok', { timeout: 3000 }).catch(() => {}); await W(220); const t = await ev(g, () => { const d = document.querySelector('dialog.ui-dlg[open]'); return d ? d.innerText : ''; }); await ev(g, o => { const d = document.querySelector('dialog.ui-dlg[open]'); d && d.querySelector(o ? '.ui-ok' : '.ui-b.no').click(); }, okBtn); await W(350); return t; };
  const type = async (g, s, v, clear = true) => { await g.focus(s); await ev(g, (x, c) => { const e = document.querySelector(x); if (c) e.select && e.select(); else { const n = e.value.length; e.setSelectionRange(n, n); } }, s, clear); await g.keyboard.type(v); await W(120); };
  const visibleText = g => ev(g, () => document.querySelector('#app').innerText);
  const NOVER = t => !/\bv\d{1,3}\b|\bV\d{1,3}\b|versie/i.test(t);
  try {
    for (const theme of ['light', 'dark']) {
      DB = freshDb(); WR.length = 0; DENY = false; ADMIN = true;
      const g = await page(theme), shot = async nm => g.screenshot({ path: `${SH}/lesmanager-${nm}-${theme}.png` });
      await ev(g, async () => { await THP_SB.signInPassword('admin@test.local', 'goodpassword1'); }); await W(1200);
      console.log('— ' + theme);
      /* bereikbaar vanuit de Academy */
      await go(g, '#/academy', '.ac-courses [data-app=lessen]', 8000);
      ok(await ev(g, () => { const a = document.querySelector('.ac-courses [data-app=lessen]'), c = document.querySelector('.ac-courses [data-app=courses]'); return !!a && a.getAttribute('href') === '#/lessen' && Math.abs(a.getBoundingClientRect().height - c.getBoundingClientRect().height) < 1 && Math.abs(a.getBoundingClientRect().width - c.getBoundingClientRect().width) < 1; }), 'Academy: Lesmanager-kaart naast Courses, even groot');
      if (theme === 'light') await shot('academy');
      await ev(g, () => document.querySelector('.ac-courses [data-app=lessen]').click()); await g.waitForSelector('.lm-list .lm-row', { timeout: 8000 }).catch(() => {}); await W(400);
      ok(await ev(g, () => location.hash) === '#/lessen' && (await txt(g, '#app h1')) === 'Lesmanager', 'route #/lessen opent de Lesmanager');
      const crs = await ev(g, () => [...document.querySelectorAll('.lm-list .lm-row')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));
      ok(crs.length === 3 && /^Intro Protocol 3 modules, 3 lessen, 4 voltooid CONCEPT$/i.test(crs[0]) && /^The Pulse Within 5 modules, 5 lessen CONCEPT$/i.test(crs[1]) && /6 modules, 6 lessen/.test(crs[2]), 'courses: rijen met modules, lessen, voltooid en status (' + crs[0] + ')');
      ok(await ev(g, () => [...document.querySelectorAll('.lm-row')].every(r => r.getBoundingClientRect().height >= 56 && r.getBoundingClientRect().height <= 64)), 'compacte rijen 56–64px');
      ok(await ev(g, () => document.querySelector('.page-solo .app-back') ? /THP Academy/.test(document.querySelector('.app-back').innerText) : true), 'terug naar THP Academy');
      await shot('courses');
      /* The Pulse Within 5 weken: Archief-lessen blijven beheerbaar, tellen niet mee; voorbeeld telt als ledenapp */
      await go(g, '#/lessen/c2', '.lm-row', 8000); await W(300);
      const pm = await ev(g, () => ({ sub: [...document.querySelectorAll('.lm-sub span')].map(x => x.textContent), rows: [...document.querySelectorAll('.lm-list .lm-row b')].map(x => x.textContent) }));
      ok(pm.sub.slice(-2).join('|') === '5 lessen|3 in archief' && pm.rows.slice(0, 5).join('|') === 'Week 1|Week 2|Week 3|Week 4|Week 5' && pm.rows.slice(5).every(x => /^Archief, was Week [357]$/.test(x)), 'The Pulse Within: 5 lessen, 3 in archief (' + pm.sub.join('|') + ' / ' + pm.rows.join('|') + ')');
      await go(g, '#/lessen/c2/l/l8', '.lmp-meta', 8000); await W(300);
      ok(/^Week 5\s*5\/5$/.test((await txt(g, '.lmp-meta')).trim()), 'voorbeeld: Week 5 is 5/5, Archief telt niet (' + (await txt(g, '.lmp-meta')) + ')');
      ok(await ev(g, () => [...document.querySelectorAll('.lmp-lesson .lmp-ws')].length) === 4 && !/#\//.test(await txt(g, '.lmp-lesson')), 'voorbeeld: toolregels als links, geen ruwe #/-tekst');
      await go(g, '#/lessen', '.lm-row', 8000); await W(300);
      /* course → modules */
      await ev(g, () => document.querySelector('.lm-row').click()); await g.waitForSelector('[data-lm=sort]'); await W(300);
      const mods = await ev(g, () => [...document.querySelectorAll('.lm-list .lm-row')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));
      ok(mods.length === 3 && /^Dag 1 1 les · 3 voltooid CONCEPT$/i.test(mods[0]), 'modules: rijen met lessen, voltooid en status (' + mods[0] + ')');
      ok(/Intro Protocol/.test(await txt(g, '#app h1')) && /Lesmanager/.test(await txt(g, '.app-back')), 'course: titel en terug naar Lesmanager');
      await shot('course');
      /* volgorde: module 2 omhoog → sort 1..n opnieuw */
      await ev(g, () => document.querySelector('[data-lm=sort]').click()); await W(250);
      const ob = await ev(g, () => [...document.querySelectorAll('.lm-so [data-lm=mv]')].map(x => Math.round(x.getBoundingClientRect().height) + 'x' + Math.round(x.getBoundingClientRect().width)));
      ok(ob.length === 6 && ob.every(x => +x.split('x')[0] >= 44 && +x.split('x')[1] >= 44), 'volgorde: knoppen omhoog/omlaag, 44px ' + ob.join());
      if (theme === 'light') await shot('volgorde');
      WR.length = 0; await ev(g, () => document.querySelectorAll('.lm-so')[1].querySelector('[data-d="-1"]').click()); await W(700);
      ok(WR.length === 2 && WR.every(w => w.m === 'PATCH' && Object.keys(w.body).join() === 'sort') && DB.course_lessons.find(l => l.id === 'l2').sort === 1 && DB.course_lessons.find(l => l.id === 'l1').sort === 2, 'volgorde: alleen sort van 2 lessen bijgewerkt');
      ok(/^Dag 2/.test(await ev(g, () => document.querySelector('.lm-so').innerText)), 'volgorde: lijst direct bijgewerkt');
      await ev(g, () => document.querySelectorAll('.lm-so')[0].querySelector('[data-d="1"]').click()); await W(700); await ev(g, () => document.querySelector('[data-lm=sort]').click()); await W(250);
      /* course publiceren: in-app dialoog, annuleren schrijft niets */
      WR.length = 0; await ev(g, () => document.querySelector('[data-lm=cpub]').click()); const ct = await dlg(g, false);
      ok(/Course publiceren/.test(ct) && WR.length === 0, 'course publiceren: dialoog, Annuleren schrijft niets');
      /* module → lessen */
      await ev(g, () => document.querySelector('.lm-list .lm-row').click()); await g.waitForSelector('a[aria-label="Nieuwe les"]'); await W(300);
      const les = await ev(g, () => [...document.querySelectorAll('.lm-list .lm-row')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));
      ok(les.length === 1 && /^Welkom bij THP 3 voltooid CONCEPT$/i.test(les[0]), 'module: lesrij met voltooid en status, zonder minuten (' + les[0] + ')');
      await shot('module');
      /* editor */
      await ev(g, () => document.querySelector('.lm-list .lm-row').click()); await g.waitForSelector('[data-lmf=title]'); await W(400);
      const F = await ev(g, () => ({ title: document.querySelector('[data-lmf=title]').value, quote: document.querySelector('[data-lmf=quote]').value, intro: document.querySelector('[data-lmf=intro]').value.slice(0, 20),
        secs: [...document.querySelectorAll('.lm-sec[data-sec]')].map(s => s.querySelector('.lm-st').value), qs: [...document.querySelectorAll('.lm-sec-task .lm-q input')].map(i => i.value), tl: (document.querySelector('.lm-sec-task .lm-lab') || {}).textContent, ws: [...document.querySelectorAll('.lm-sec-task .lm-w')].map(w => [w.querySelector('input').value, w.querySelector('select').value]) }));
      ok(F.title === 'Welkom bij THP' && /^Je bent hier niet per ongeluk/.test(F.quote) && /^Vandaag maak je/.test(F.intro), 'editor: titel, quote en intro gevuld');
      ok(F.secs.join('|') === 'Wat je ontvangt|De kern|Zo werk je vandaag|In één zin|Jouw opdracht', 'editor: secties in volgorde (' + F.secs.join('|') + ')');
      ok(F.qs.length === 2 && /^Waarom denk je/.test(F.qs[0]), 'editor: Jouw opdracht als vragen');
      ok(F.tl === 'Tools bij de opdracht' && F.ws.length === 1 && F.ws[0][0] === 'Notes' && F.ws[0][1] === '#/a/notes', 'editor: Tools bij de opdracht onder Jouw opdracht (' + JSON.stringify(F.ws) + ')');
      ok(!/werkblad/i.test(await visibleText(g)), 'editor en voorbeeld: geen kop voor losse werkbladen (alleen Tools bij de opdracht)');
      ok(await ev(g, () => [...document.querySelectorAll('.lm-ed input,.lm-ed select,.lm-ed textarea')].filter(e => e.offsetParent).every(e => e.getBoundingClientRect().height >= 44)), 'editor: velden minstens 44px');
      ok(await ev(g, () => document.documentElement.scrollWidth <= 390), 'editor: geen horizontale overloop');
      await shot('editor');
      await ev(g, () => document.querySelector('.lm-sec-task').scrollIntoView({ block: 'start' })); await ev(g, () => window.scrollBy(0, -70)); await W(200); await shot('opdracht'); await ev(g, () => window.scrollTo(0, 0));
      ok(NOVER(await visibleText(g)), 'editor: geen versienummers zichtbaar');
      /* bewerken → voorbeeld, status, lokale autosave */
      await type(g, '[data-lmf=title]', 'Welkom bij Project THP');
      ok(/Niet opgeslagen/.test(await txt(g, '[data-lm-state]')), 'status: Niet opgeslagen');
      ok(await ev(g, () => document.querySelector('.lm-pv .lmp-h1').textContent) === 'Welkom bij Project THP', 'voorbeeld volgt de titel direct');
      await W(400); ok(await ev(g, () => { const d = JSON.parse(localStorage.getItem('thp-lm-d:l1') || 'null'); return !!d && d.d.title === 'Welkom bij Project THP'; }), 'autosave: concept op dit apparaat');
      /* Tools bij de opdracht: rij toevoegen, tool kiezen → naam ingevuld, vraag kiezen */
      await ev(g, () => document.querySelector('[data-lm=wadd]').click()); await W(300);
      await g.select('[data-lmf="s.4.w.1.route"]', '#/academy/shock'); await W(300);
      ok(await ev(g, () => document.querySelector('[data-lmf="s.4.w.1.name"]').value) === 'Shock Breakdown Template', 'tool: kiezen vult de naam');
      ok(await ev(g, () => [...document.querySelector('[data-lmf="s.4.w.1.route"]').options].length) === 11, 'tool: keuze uit 10 bestaande tools');
      await g.select('[data-lmf="s.4.w.1.vraag"]', 'vraag 2'); await W(300);
      ok(await ev(g, () => { const r = [...document.querySelectorAll('.lm-pv .lmp-li.lmp-ws, .lm-pv .lmp-wsa')].map(a => a.dataset.lmp + '|' + a.innerText.replace(/\s+/g, ' ').trim()); return r.some(x => x.startsWith('#/academy/shock|Shock Breakdown Template')); }), 'voorbeeld: toolregel met route');
      /* vraag toevoegen */
      await ev(g, () => document.querySelector('[data-lm=qadd]').click()); await W(250);
      ok(await ev(g, () => document.activeElement && document.activeElement.dataset.lmf === 's.4.q.2'), 'vraag toevoegen: focus op de nieuwe vraag');
      await g.keyboard.type('Wat neem je mee naar morgen?'); await W(200);
      /* tab Voorbeeld */
      await ev(g, () => document.querySelector('[data-lm=tab][data-t=pv]').click()); await W(350);
      ok(await ev(g, () => !!document.querySelector('.lm-pv .lmp-h1') && document.querySelector('.lm-pv').offsetParent && !document.querySelector('.lm-form').offsetParent), 'tab Voorbeeld toont alleen de lezer');
      ok(await ev(g, () => [...document.querySelectorAll('.lm-pv .lmp-task .lmp-qs li')].length === 3 && document.querySelector('.lm-pv .lmp-task h2.lmp-h') && document.querySelector('.lm-pv .lmp-lq')), 'voorbeeld: quote, Jouw opdracht open met 3 vragen');
      await shot('voorbeeld');
      await ev(g, () => window.scrollTo(0, document.body.scrollHeight)); await W(200); if (theme === 'light') await shot('voorbeeld-eind');
      await ev(g, () => document.querySelector('[data-lm=tab][data-t=edit]').click()); await W(300);
      /* tekst-Academy: geen videoveld of videovoorbeeld, ook als de les nog een video_url in de DB heeft */
      ok(await ev(g, () => !document.querySelector('[data-lmf=video_url], .lmp-vid, .lm-pv iframe, .lm-pv video') && !/video/i.test([...document.querySelectorAll('.lm-f > span')].map(x => x.textContent).join(' '))), 'geen videoveld en geen videovoorbeeld');
      /* link invoegen: selectie in de intro wordt [tekst](#/route), voorbeeld toont de link */
      await ev(g, () => { const t = document.querySelector('[data-lmf=intro]'); t.focus(); t.setSelectionRange(0, 7); });
      await g.click('[data-lm=link]'); await W(400); await g.waitForSelector('dialog.ui-dlg[open] .ui-in', { timeout: 8000 }); await g.type('dialog.ui-dlg[open] .ui-in', '#/lifestyle/quotes'); await dlg(g, true); await W(400);
      ok(await ev(g, () => document.querySelector('[data-lmf=intro]').value.startsWith('[Vandaag](#/lifestyle/quotes) maak je')), 'link invoegen: selectie wordt [Vandaag](#/lifestyle/quotes)');
      ok(await ev(g, () => [...document.querySelectorAll('.lm-pv .lmp-ln')].some(a => a.dataset.lmp === '#/lifestyle/quotes' && a.textContent === 'Vandaag')), 'voorbeeld: link in de tekst');
      await ev(g, () => { const t = document.querySelector('[data-lmf=intro]'); t.focus(); t.setSelectionRange(0, 0); });
      await g.click('[data-lm=link]'); await W(400); await g.waitForSelector('dialog.ui-dlg[open] .ui-in', { timeout: 8000 }); await g.type('dialog.ui-dlg[open] .ui-in', 'javascript:alert(1)'); await dlg(g, true); const bad = await dlg(g, true);
      ok(/#\/|https/.test(bad) && !/javascript/.test(await ev(g, () => document.querySelector('[data-lmf=intro]').value)), 'link invoegen: alleen #/ of https');
      ok(await ev(g, () => [...document.querySelectorAll('[data-lm=link]')].every(b => b.getBoundingClientRect().height >= 44)), 'knop Link 44px');
      /* verlaat-bewaking */
      await ev(g, () => document.querySelector('.app-back').click()); const gt = await dlg(g, false);
      ok(/Niet opgeslagen/.test(gt) && /\/l\/l1$/.test(await ev(g, () => location.hash)), 'weggaan met wijzigingen: dialoog, Blijven houdt de editor');
      /* opslaan als concept */
      WR.length = 0; await ev(g, () => document.querySelector('[data-lm=save]').click()); await W(800);
      const w1 = WR[0] || {};
      ok(w1.m === 'PATCH' && /id=eq\.l1/.test(w1.q) && /updated_at=eq\./.test(w1.q) && !('published' in w1.body) && w1.body.title === 'Welkom bij Project THP' && !('video_url' in w1.body) && /^\[Vandaag\]\(#\/lifestyle\/quotes\) maak je/m.test(w1.body.body || ''), 'opslaan als concept: PATCH met conflictbewaking, status ongewijzigd, geen video_url, link in de tekst');
      const saved = DB.course_lessons.find(l => l.id === 'l1').body;
      ok(/## Jouw opdracht\n\n[^#]*3\. Wat neem je mee naar morgen\?\n\n- Notes: #\/a\/notes, voor vraag 1 en 2\n- Shock Breakdown Template: #\/academy\/shock, voor vraag 2$/.test(saved) && !/werkblad/i.test(saved.replace(/welkomstblad/gi, '')), 'lestekst: tools onder de vragen in Jouw opdracht, geen aparte toolkop');
      ok(await ev(g, () => localStorage.getItem('thp-lm-d:l1') === null) && !/Niet opgeslagen/.test(await txt(g, '[data-lm-state]')), 'na opslaan: lokaal concept weg, status Opgeslagen');
      /* publiceren / depubliceren */
      WR.length = 0; await ev(g, () => document.querySelector('[data-lm=pub]').click()); const pt = await dlg(g, true);
      ok(/Les publiceren/.test(pt) && /course is nog concept/i.test(pt), 'publiceren: in-app dialoog met uitleg course concept');
      await W(500); ok(WR.length === 1 && WR[0].body.published === true && DB.course_lessons.find(l => l.id === 'l1').published === true, 'publiceren: published = true');
      ok(/GEPUBLICEERD/i.test(await txt(g, '.lm-sub')) && /Depubliceren/.test(await txt(g, '[data-lm=pub]')) && (await txt(g, '[data-lm=save]')) === 'Opslaan', 'na publiceren: chip Gepubliceerd, knop Depubliceren');
      await shot('gepubliceerd');
      await ev(g, () => document.querySelector('[data-lm=pub]').click()); await g.waitForSelector('dialog.ui-dlg[open] .ui-ok'); await W(250);
      ok(await ev(g, () => document.querySelector('dialog.ui-dlg[open] .ui-ok').classList.contains('danger')), 'depubliceren: rode bevestiging');
      if (theme === 'light') await shot('dialoog');
      await dlg(g, true); await W(500); ok(DB.course_lessons.find(l => l.id === 'l1').published === false, 'depubliceren: published = false');
      /* conflict: elders gewijzigd */
      DB.course_lessons.find(l => l.id === 'l1').updated_at = ts();
      await type(g, '[data-lmf=intro]', ' Extra.', false); WR.length = 0;
      await ev(g, () => document.querySelector('[data-lm=save]').click()); const cf = await dlg(g, true); await W(600);
      ok(/elders gewijzigd/.test(cf) && WR.length === 2 && !/updated_at/.test(WR[1].q) && /Extra\.$/m.test(DB.course_lessons.find(l => l.id === 'l1').body.split('\n\n')[1]), 'conflict: dialoog, Overschrijven slaat op');
      /* lokaal concept na herladen */
      await type(g, '[data-lmf=quote]', 'Nieuwe quote'); await W(500);
      let bu = ''; const onD = d => { bu = d.type(); d.accept(); }; g.on('dialog', onD); await g.reload({ waitUntil: 'domcontentloaded' }); g.off('dialog', onD);
      ok(bu === 'beforeunload', 'herladen met wijzigingen: browser vraagt eerst (beforeunload)'); await g.waitForSelector('[data-lmf=quote]', { timeout: 8000 }).catch(() => {}); await W(600);
      ok(await ev(g, () => document.querySelector('[data-lmf=quote]') && document.querySelector('[data-lmf=quote]').value) === 'Nieuwe quote' && /Niet opgeslagen/.test(await txt(g, '[data-lm-state]')), 'herladen: niet opgeslagen tekst hersteld');
      /* 403 */
      DENY = true; await ev(g, () => document.querySelector('[data-lm=save]').click()); await W(700);
      ok(/Geen schrijfrechten/.test(await txt(g, '.lm-form .au-err')), '403: melding Geen schrijfrechten, tekst blijft staan');
      DENY = false; await ev(g, () => document.querySelector('[data-lm=save]').click()); await W(700);
      /* sectie verwijderen: in-app dialoog */
      const before = await ev(g, () => document.querySelectorAll('.lm-sec[data-sec]').length);
      await ev(g, () => document.querySelector('[data-lm=sdel][data-i="3"]').click()); const sd = await dlg(g, false);
      ok(/In één zin/.test(sd) && (await ev(g, () => document.querySelectorAll('.lm-sec[data-sec]').length)) === before, 'sectie verwijderen: dialoog, Annuleren houdt de sectie');
      /* geen Script-tab meer (tekst-Academy zonder video) */
      ok(!(await ev(g, () => document.querySelector('[data-lm=tab][data-t=script]'))) && (await ev(g, () => [...document.querySelectorAll('[data-lm=tab]')].map(b => b.textContent).join('|'))) === 'Bewerken|Voorbeeld', 'geen Script-tab: alleen Bewerken en Voorbeeld');
      ok(!/\d+ min\b/.test(await visibleText(g)), 'geen minuten zichtbaar');
      await ev(g, () => document.querySelector('.app-back').click()); await W(300); if (await ev(g, () => !!document.querySelector('dialog.ui-dlg[open]'))) await dlg(g, true);
      await g.waitForSelector('a[aria-label="Nieuwe les"]', { timeout: 8000 });
      /* nieuwe les */
      await ev(g, () => document.querySelector('a[aria-label="Nieuwe les"]').click()); await g.waitForSelector('[data-lmf=title]'); await W(300);
      await type(g, '[data-lmf=title]', '<img src=x onerror=alert(1)>');
      ok(await ev(g, () => !document.querySelector('.lm-pv img') && /<img/.test(document.querySelector('.lm-pv .lmp-h1').textContent)), 'escaping: titel als tekst');
      await ev(g, () => document.querySelector('[data-lm=sadd][data-k=task]').click()); await W(250); await g.keyboard.type('Eerste vraag'); await W(200);
      WR.length = 0; await ev(g, () => document.querySelector('[data-lm=save]').click()); await W(800);
      const nw = WR[0] || {};
      ok(nw.m === 'POST' && nw.body.published === false && nw.body.course_id === 'c1' && nw.body.module === (await ev(g, () => document.querySelector('[data-lmf=module]').value)) && /## Jouw opdracht\n\n1\. Eerste vraag/.test(nw.body.body) && /\/l\//.test(await ev(g, () => location.hash)), 'nieuwe les: POST als concept, route naar de les');
      await page_close(g);
    }
    /* parse/schrijf verliesvrij + voorbeeld = lezer ledenapp, voor alle lesteksten */
    {
      DB = freshDb(); WR.length = 0; const g = await page('light'); await ev(g, async () => { await THP_SB.signInPassword('admin@test.local', 'goodpassword1'); }); await W(800);
      await go(g, '#/lessen', '.lm-row', 8000); await W(300);
      const R = await ev(g, (bodies, mb) => {
        const out = { rt: [], kinds: {}, par: [], parN: 0 }; let lessonBody = null;
        if (mb) { try { lessonBody = new Function('esc', 'ic', mb + '\nreturn lessonBody;')(esc, () => ''); } catch (e) { out.parErr = e.message; } }
        const MAP = { ln: 'lmp-ln', list: 'lmp-list', 'ws-list': 'lmp-wsl', li: 'lmp-li', ws: 'lmp-ws', 'li-ic': 'lmp-ic', 'li-tx': 'lmp-tx', 'ws-a': 'lmp-wsa', mute: 'lmp-mute', 'lq-qs': 'lmp-qs', lq: 'lmp-lq', ls: 'lmp-ls', 'ls-h': 'lmp-h', 'ls-task': 'lmp-task', 'ls-wb': 'lmp-wb', 'ls-b': 'lmp-b' };
        const normM = h => h.replace(/<svg[^]*?<\/svg>/g, '').replace(/ href="/g, ' data-lmp="').replace(/class="([^"]*)"/g, (m, c) => `class="${c.split(' ').filter(Boolean).map(x => MAP[x] || x).join(' ')}"`);
        const normL = h => h.replace(/<svg[^]*?<\/svg>/g, '').replace(/class="([^"]*)"/g, (m, c) => `class="${c.split(' ').filter(Boolean).join(' ')}"`);
        /* inhoud blijft: elke regel (zonder kop en lijstteken) komt terug; tweede keer parse/schrijf verandert niets; geen aparte toolkop */
        const keep = (a, b) => { const L = x => lmNorm(x).split('\n').filter(l => l.trim() && !/^#{2,4}\s/.test(l)).map(l => l.replace(/^[-*]\s+/, '').replace(/\s+,/g, ',').trim()); const B = L(b); return L(a).every(l => B.includes(l)); };
        const check = (b, tag) => { const s1 = lmSer(lmParse(b)), s2 = lmSer(lmParse(s1)); if (!keep(b, s1) || s1 !== s2 || /^#{2,4}\s+werkblad/im.test(s1)) out.rt.push(tag + b.slice(0, 40)); return s1; };
        bodies.forEach(b => { const d = lmParse(b), s1 = check(b, ''); d.secs.forEach(x => { out.kinds[x.k] = (out.kinds[x.k] || 0) + 1; });
          if (!/^#{2,4}\s+werkblad/im.test(b) && s1 !== lmNorm(b)) out.rt.push('niet verliesvrij: ' + b.slice(0, 30));
          if (lessonBody) { out.parN++; [b, s1].forEach(x => { if (normM(lessonBody(x)) !== normL(lmBody(x))) out.par.push(x.slice(0, 40)); }); } });
        const tricky = ['', 'Alleen tekst', '> q\n> q2\n\ntekst', '## Werkbladen\n\n* ster: #/a/todo\n- Gewoon', '## Jouw opdracht\n\n1. a\n\ntussen\n\n2. b', '### Kop\n\n- a\n- b', '## Werkbladen\n\n- Naam: #/academy/map , voor vraag 1', '## Jouw opdracht\n\n1. a\n\n## Werkblad\n\nPersonal Level Check: een invulblad'];
        tricky.forEach(b => check(b, 'tricky:'));
        /* vernieuwde courses (4 dec): "voor vragen 1 en 2" en toelichtingen zijn ook toolregels, in editor en voorbeeld gelijk aan de ledenapp */
        const vr = lmWsParse('Notes: #/a/notes, voor vragen 1 en 2'); if (vr.vraag !== 'vragen 1 en 2' || vr.route !== '#/a/notes') out.rt.push('vragen niet herkend: ' + JSON.stringify(vr));
        const nb = '## Jouw opdracht\n\n1. a\n2. b\n\n- Notes: #/a/notes, voor vragen 1 en 2\n- To do: #/a/todo, om je actie te plannen';
        check(nb, 'vragen:'); if ((lmBody(nb).match(/lmp-li lmp-ws/g) || []).length !== 2 || !/Vragen 1 en 2/.test(lmBody(nb)) || !/Om je actie te plannen/.test(lmBody(nb))) out.rt.push('vragen: geen 2 toolrijen met label');
        if (lessonBody && normM(lessonBody(nb)) !== normL(lmBody(nb))) out.par.push('vragen');
        /* links in lestekst: [label](#/route) en https, gelijk aan de ledenapp; javascript:, http en HTML blijven tekst */
        const lb = '> Zie [Daily Pulse](#/lifestyle/quotes)\n\nLees [Week 2](#/academy/courses/the-pulse-within/abc-1) en [site](https://truziqscripting.github.io/thp-website/).\n[x](javascript:alert(1)) [y](http://x.nl) [<b>z</b>](#/home)\n\n## Jouw opdracht\n\n1. Open [Notes](#/a/notes)\n\n- Notes: #/a/notes, voor vraag 1';
        check(lb, 'links:'); const lh = lmBody(lb);
        if ((lh.match(/class="lmp-ln"/g) || []).length !== 5 || /<b>z/.test(lh) || /data-lmp="(javascript|http:)/.test(lh)) out.rt.push('links: ' + lh.slice(0, 200));
        if (lessonBody && normM(lessonBody(lb)) !== normL(lmBody(lb))) out.par.push('links');
        return out;
      }, FX.lessons.map(l => l.body), membersBody);
      ok(!R.rt.length, `parse/schrijf: inhoud blijft, stabiel, geen aparte toolkop (${FX.lessons.length} lesteksten + randgevallen) ${R.rt.length ? JSON.stringify(R.rt) : ''}`);
      ok(!R.kinds.wb && (R.kinds.task || 0) === FX.lessons.length, `structuur herkend: ${JSON.stringify(R.kinds)}`);
      if (membersBody) ok(!R.par.length && R.parN === FX.lessons.length && !R.parErr, `voorbeeld gelijk aan lessonBody() van de ledenapp (${R.parN} lessen, voor en na omzetten) ${R.parErr || JSON.stringify(R.par)}`);
      else console.log('  - ledenapp niet gevonden: vergelijking met lessonBody() overgeslagen');
      /* niet-admin */
      ADMIN = false; await ev(g, () => { THP_SB.forget(); }); await go(g, '#/home'); await go(g, '#/lessen'); await W(500);
      ok(await ev(g, () => !document.querySelector('.lm-row') && /Lesmanager/.test(document.querySelector('#app h1').innerText)), 'zonder admin: geen lessen, alleen inloggen');
      ok(!WR.length, 'geen schrijfacties in deze ronde');
      await page_close(g);
    }
    async function page_close(g) { await g.close(); }
  } catch (e) { fails.push('crash: ' + e.stack); console.log(e); }
  ok(!errs.length, 'geen JS-fouten ' + (errs.length ? JSON.stringify(errs.slice(0, 5)) : ''));
  ok(!EXT.filter(u => !/fontshare|jsdelivr/.test(u)).length, 'geen andere externe verzoeken ' + JSON.stringify([...new Set(EXT.filter(u => !/fontshare|jsdelivr/.test(u)))].slice(0, 5)));
  await b.close(); srv.close();
  console.log(`${n - fails.length}/${n} ${fails.length ? 'FAILED' : 'passed'}`);
  process.exit(fails.length ? 1 : 0);
})();
