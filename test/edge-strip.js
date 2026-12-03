/* iOS 26 bovenrand: geen zachte blur over de header in de beginscherm-app.
   Statusbalkstijl default, edge-strip aanwezig, alleen actief in de iOS-app, fixed, volle breedte, tekent niets, vangt geen aanrakingen. Geen netwerk. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const URL_ = process.argv[2] || 'http://127.0.0.1:8770/thp-command-center/', ROOT = path.resolve(__dirname, '..');
let n = 0; const ok = (c, m) => { n++; if (!c) throw new Error('FAIL: ' + m); console.log('  ✓ ' + m); };
(async () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  ok(/apple-mobile-web-app-status-bar-style" content="default"/.test(html) && /viewport-fit=cover/.test(html), 'statusbalkstijl default, viewport-fit cover');
  ok(/<body>\s*<div class="edge-strip" aria-hidden="true"><\/div>/.test(html), 'edge-strip direct na body');
  const m = /@supports \(-webkit-touch-callout:none\)\{@media \(display-mode:standalone\),\(display-mode:fullscreen\)\{(\.edge-strip\{[^}]*\})\}\}/.exec(css);
  ok(!!m, 'edge-strip-regel alleen voor iOS beginscherm-app');
  const b = await chromium.launch(), errs = [];
  for (const theme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(t => { localStorage.setItem('thp-gate', '0'); localStorage.setItem('thp-theme-v1', JSON.stringify(t === 'dark' ? { accent: '#ffffff', bg: '#000000', surface: '#1c1c1c', text: '#ffffff' } : { accent: '#000000', bg: '#ffffff', surface: '#f2f2f2', text: '#000000' })); localStorage.setItem('thp-theme-mig', '14'); }, theme);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL_ + 'index.html#/home'); await p.waitForTimeout(1200);
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('.edge-strip')).display === 'none'), theme + ': edge-strip verborgen buiten de iOS-app');
    await p.addStyleTag({ content: m[1] });
    const e = await p.evaluate(() => { const el = document.querySelector('.edge-strip'), c = getComputedStyle(el), r = el.getBoundingClientRect(); return { pos: c.position, pe: c.pointerEvents, clip: c.backgroundClip || c.webkitBackgroundClip, bg: c.backgroundColor, body: getComputedStyle(document.body).backgroundColor, w: r.width, h: r.height, top: r.top, vw: innerWidth }; });
    ok(e.pos === 'fixed' && e.pe === 'none' && e.clip === 'text' && e.bg === e.body && e.bg === (theme === 'dark' ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)') && e.w === e.vw && e.h > 10 && e.top === 0, theme + ': fixed, volle breedte, hoger dan 10px, kleur van het thema, tekent niets ' + JSON.stringify(e));
    ok(!/edge-strip/.test(await p.evaluate(() => document.elementFromPoint(195, 4).className)), theme + ': edge-strip vangt geen aanrakingen');
    await ctx.close();
  }
  await b.close(); ok(!errs.length, 'geen fouten ' + errs.join('|'));
  console.log(`EDGE-STRIP OK ${n}/${n}`);
})().catch(e => { console.error(e.message); process.exit(1); });
