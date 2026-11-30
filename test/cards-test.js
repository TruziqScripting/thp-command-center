/* Cards v2 for THP Academy › THP Tools in the CC (#/academy), local only: static server on 127.0.0.1, service worker blocked
   (register stubbed + sw.js aborted), every non-local request aborted, so nothing reaches live Supabase.
   Checks at 390×844 light and dark: equal compact heights, 2 columns, no overflow, odd last card full width, no chevron, numbers 01–07,
   one sub-line per card, progress bar, black/white only, hover lift / press scale(.98), reduced motion; 3/4 columns on wider screens.
   Usage: NODE_PATH=/tmp/pwt/node_modules node test/cards-test.js [repo-dir] */
const puppeteer = require('puppeteer-core'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..')), PORT = +(process.env.CARDS_PORT || 8966), URL_ = `http://127.0.0.1:${PORT}/`;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(ROOT, path.normalize(u));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT, '127.0.0.1');
let n = 0; const ok = (c, m) => { n++; if (!c) throw new Error('FAIL: ' + m); console.log('  ✓ ' + m); };
const TH = { light: { accent: '#000000', bg: '#ffffff', surface: '#f2f2f2', text: '#000000' }, dark: { accent: '#ffffff', bg: '#000000', surface: '#1c1c1c', text: '#ffffff' } };
/* Gedeelde meting van de Academy-kaarten (.ac-hub > .ac-card), draait in de pagina. Geeft per raster: aantal, kolommen, hoogtes,
   overloop, volle breedte van een losse laatste kaart, chevrons, nummers, sub-regels, afgekapte titels, kleuren (alleen grijstinten). */
function cardsCheck() {
  const neutral = c => { const m = c.match(/[\d.]+/g); return !m || (m[0] === m[1] && m[1] === m[2]) || (m.length === 4 && +m[3] === 0); };
  const box = e => e.getBoundingClientRect();
  return [...document.querySelectorAll('#app .ac-hub')].map(g => {
    const c = [...g.children].filter(x => x.matches('.ac-card')), gb = box(g), last = c[c.length - 1];
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length;
    const cs = c.map(x => getComputedStyle(x));
    return {
      n: c.length, cols, h: [...new Set(c.map(x => Math.round(box(x).height)))], w: [...new Set(c.map(x => Math.round(box(x).width)))],
      over: c.filter(x => { const p = box(x); return x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1 || [...x.children].some(k => { const r = box(k); return r.right > p.right + .5 || r.bottom > p.bottom + .5 || r.left < p.left - .5 || r.top < p.top - .5; }); }).map(x => x.getAttribute('href')),
      clipped: c.filter(x => { const l = x.querySelector('.thp-tile__label'); return !l || l.scrollHeight > l.clientHeight + 1; }).map(x => x.getAttribute('href')),
      lastFull: last ? (c.length % cols === 1 ? Math.abs(box(last).width - gb.width) < 1 : true) : null,
      chev: g.querySelectorAll('.ht-go, .ic-chev').length,
      nr: c.map(x => (x.querySelector('.ac-nr') || {}).textContent || ''),
      sub: c.map(x => ((x.querySelector('.thp-tile__sub') || {}).textContent || '').trim()),
      bars: c.map(x => { const b = x.querySelector('.ac-prog'); return b && !b.classList.contains('is-off') ? (b.firstElementChild.style.width || '') : null; }),
      small: c.filter(x => box(x).height < 44 || box(x).width < 44).length,
      bg: [...new Set(cs.map(s => s.backgroundColor))], fg: [...new Set(cs.map(s => s.color))],
      grey: c.every(x => [x, ...x.querySelectorAll('*')].every(e => { const s = getComputedStyle(e); return neutral(s.color) && neutral(s.backgroundColor) && neutral(s.borderTopColor); })),
      tr: cs[0] && cs[0].transitionProperty, dur: cs[0] && cs[0].transitionDuration
    };
  });
}

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'] }), errs = [], net = [];   // headless has no hover device: act like a mouse
  const open = async (theme, width = 390) => {
    const ctx = await b.createBrowserContext(), p = await ctx.newPage();
    await p.setViewport({ width, height: 844 });
    await p.setRequestInterception(true);
    p.on('request', r => { const u = r.url(); if (!u.startsWith(URL_) || /\/sw\.js/.test(u)) { if (!u.startsWith(URL_)) net.push(u); r.abort(); } else r.continue(); });
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errs.push(m.text()); });
    await p.evaluateOnNewDocument(t => { try { localStorage.setItem('thp-theme-v1', JSON.stringify(t)); localStorage.setItem('thp-theme-mig', '14'); } catch (e) {}
      if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('service worker geblokkeerd in test')); }, TH[theme]);
    await p.goto(URL_ + '#/home'); await new Promise(r => setTimeout(r, 500));
    await p.evaluate(() => { location.hash = '#/academy'; }); await p.waitForFunction(() => window.ACADEMY && document.querySelector('#app .ac-hub .ac-card'));
    await p.evaluate(() => { const d = ACADEMY.data(); d.chall.status.c01 = { s: 'Voltooid' }; d.stories.push({ id: 's1', title: 'x', date: ACADEMY.today(), status: 'Afgerond', steps: {} }); d.shocks.push({ id: 'k1', title: 'x', date: ACADEMY.today(), status: 'Bezig', steps: {} }); ACADEMY_HOST.render(); });
    await new Promise(r => setTimeout(r, 300));
    return { ctx, p };
  };
  const tf = (p, s) => p.$eval(s, e => getComputedStyle(e).transform), wait = ms => new Promise(r => setTimeout(r, ms));
  try {
    for (const theme of ['light', 'dark']) {
      console.log(`· 390×844 ${theme}`);
      const { ctx, p } = await open(theme), [t] = await p.evaluate(cardsCheck);
      ok(t.n === 7 && t.cols === 2, 'THP Tools: 7 cards in 2 columns');
      ok(t.h.length === 1 && t.h[0] <= 120, 'equal compact heights: ' + t.h);
      ok(!t.over.length && !t.clipped.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no overflow, titles fit in 2 lines, no horizontal scroll');
      ok(t.lastFull, 'odd last card (Daily Reflection) spans the full width');
      ok(!t.chev && !(await p.$$('#app .ac-courses .ht-go')).length, 'no chevrons (tools and Courses)');
      ok(t.nr.join(',') === '01,02,03,04,05,06,07', 'numbers 01–07');
      ok(t.sub.every(Boolean) && t.sub[1] === '1/25 voltooid · 4%' && t.bars[1] === '4%' && t.sub[5] === '1/1 afgerond' && t.bars[5] === '100%' && t.bars[0] === null, 'one sub-line per card, bars where meaningful: ' + t.sub.join(' | '));
      ok(!t.small, 'tap targets ≥ 44px');
      ok(await p.evaluate(() => !navigator.serviceWorker || !navigator.serviceWorker.controller), 'service worker blocked (no controller)');
      ok(t.grey && t.bg.join() === (theme === 'dark' ? 'rgb(28, 28, 28)' : 'rgb(242, 242, 242)'), 'black/white only (card ' + t.bg + ')');
      const sel = '.ac-card[href="#/academy/map"]', bx = await (await p.$(sel)).boundingBox();
      await p.mouse.move(bx.x + 20, bx.y + 20); await wait(250); const hv = await tf(p, sel);
      await p.mouse.down(); await wait(250); const pr = await tf(p, sel); await p.mouse.move(2, 2); await p.mouse.up();
      ok(/matrix\(1, 0, 0, 1, 0, -2\)/.test(hv) && /matrix\(0\.98, 0, 0, 0\.98/.test(pr), `hover lift 2px, press scale(.98) (${hv} · ${pr})`);
      await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.mouse.move(bx.x + 20, bx.y + 20); await wait(200);
      ok(await tf(p, sel) === 'none', 'reduced motion: no movement');
      await ctx.close();
    }
    for (const [w, cols] of [[700, 3], [1024, 4]]) {
      const { ctx, p } = await open('light', w), [t] = await p.evaluate(cardsCheck);
      ok(t.cols === cols && !t.over.length && t.h.length === 1 && t.lastFull, `${w}px: ${cols} columns, equal heights, no overflow (${t.h})`);
      await ctx.close();
    }
    ok(!errs.length, 'no console/page errors ' + JSON.stringify(errs));
    console.log(`  · ${net.length} non-local requests aborted (${net.filter(u => /supabase\.co/.test(u)).length} to Supabase): nothing left the box`);
    console.log(`CARDS OK ${n}/${n}`);
  } catch (e) { console.error(e.message); process.exitCode = 1; } finally { await b.close(); srv.close(); }
})();
