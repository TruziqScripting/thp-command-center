/* Release gate smoke test: page loads without console errors, the service worker registers, core routes render.
   Usage: NODE_PATH=<dir with puppeteer-core> node test/smoke.js <url> [chrome-path]
   Exit code 0 = pass. */
const puppeteer = require('puppeteer-core');
const [, , URL_ = 'http://localhost:8765/', CHROME = '/usr/bin/google-chrome'] = process.argv;
const ROUTES = ['#/home', '#/m/00', '#/m/09', '#/notes', '#/docs', '#/m/11', '#/convert', '#/dl', '#/academy', '#/leden', '#/cloud', '#/m/14', '#/m/14/notif', '#/m/14/theme', '#/werkwijze', '#/ecosystem', '#/ecosystem/members', '#/ecosystem/widgets'];
(async () => {
  const prof = require('fs').mkdtempSync(require('os').tmpdir() + '/thp-smoke-');
  const b = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'], userDataDir: prof });
  const g = await b.newPage(), errs = [];
  g.on('pageerror', e => errs.push('pageerror: ' + e.message));
  g.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET|ERR_NAME/.test(m.text())) errs.push('console: ' + m.text()); });
  await g.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await g.goto(URL_ + '#/home', { waitUntil: 'networkidle0' });
  const sw = await g.evaluate(async () => { const r = await Promise.race([navigator.serviceWorker.ready, new Promise(ok => setTimeout(() => ok(null), 8000))]); return r ? (r.active && r.active.scriptURL) || 'registered' : null; });
  const bad = [];
  for (const r of ROUTES) {
    await g.evaluate(h => { location.hash = h; }, r); await new Promise(ok => setTimeout(ok, 700));
    const o = await g.evaluate(() => ({ h1: (document.querySelector('#app h1') || {}).textContent || '', fatal: !!document.querySelector('#app .boot, #app .fatal'), len: document.querySelector('#app').innerText.length }));
    if (o.fatal || o.len < 10) bad.push(r + ' ' + JSON.stringify(o));
  }
  console.log(JSON.stringify({ url: URL_, sw, routes: ROUTES.length, bad, errs }, null, 1));
  await b.close(); require('fs').rmSync(prof, { recursive: true, force: true });
  process.exit(sw && !bad.length && !errs.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
