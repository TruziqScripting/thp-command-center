/* Lesmanager-voorbeeld met alle 14 gepubliceerde lessen (echte teksten, 5 dec 2026): geen foto, echte h2-koppen, linkregels als rijen,
   geen zichtbare '#', '#/', '](', '**' of '- '. Gebruikt lmBody() uit lesmanager.js zelf. NODE_PATH=/workspace/thp/node_modules node test/lessons-live-test.js */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SHOT = process.env.SHOT || '';
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/live-lessons-14.json'), 'utf8')), src = fs.readFileSync(path.join(ROOT, 'lesmanager.js'), 'utf8');
const a = src.indexOf('const LM_WSR'), b = src.indexOf('function lmPreview'); if (a < 0 || b < a) { console.log('FAIL: lmBody niet gevonden'); process.exit(1); }
const css = ['styles.css', 'lesmanager.css'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
let n = 0; const fail = []; const ok = (c, m) => { n++; if (!c) fail.push(m); };
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await (await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  await p.setContent(`<!doctype html><html data-theme="dark"><head><style>${css}:root{--bg:#000;--panel:#1C1C1C;--panel2:#1C1C1C;--text:#fff;--sec:rgba(255,255,255,.72);--mute:rgba(255,255,255,.5);--line:rgba(255,255,255,.09);--accent:#fff;--on-accent:#000;--display:system-ui}body{background:#000;color:#fff;margin:0;padding:16px;font-family:system-ui}</style></head><body><div class="lmp-reader" id="o"></div></body></html>`);
  const html = await p.evaluate(([code, L]) => { const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), ic = () => '<svg class="ic"></svg>';
    const f = new Function('esc', 'ic', code + '\nreturn lmBody;')(esc, ic); window.__f = f; return L.map(l => f(l.body)); }, [src.slice(a, b), FX.course_lessons]);
  for (let k = 0; k < FX.course_lessons.length; k++) {
    const l = FX.course_lessons[k], body = l.body, t = `${l.module} ${l.title}`;
    await p.evaluate(h => { document.querySelector('#o').innerHTML = `<div class="lmp-lesson">${h}</div>`; }, html[k]);
    const r = await p.evaluate(() => { const o = document.querySelector('#o'); return { txt: o.innerText, imgs: o.querySelectorAll('img,picture,video,iframe').length, h: o.querySelectorAll('h2.lmp-h').length, rows: o.querySelectorAll('a.lmp-ws').length, rowTxt: [...o.querySelectorAll('a.lmp-ws')].map(x => x.innerText), hrefs: [...o.querySelectorAll('a')].map(x => x.getAttribute('data-lmp') || '') }; });
    const hs = (body.match(/^#{2,4}\s+\S/gm) || []).length, links = (body.match(/^[-*]\s+[^:#\n]+:\s*#\//gm) || []).length;
    ok(r.imgs === 0, `${t}: geen foto`);
    ok(!/#/.test(r.txt), `${t}: geen zichtbare # (${(r.txt.match(/.{0,20}#.{0,20}/) || [''])[0].replace(/\n/g, ' ')})`);
    ok(!/\]\(|\*\*|^\s*[-*] /m.test(r.txt), `${t}: geen markdown-resten`);
    ok(r.h === hs && hs > 0, `${t}: ${hs} koppen als h2 (${r.h})`);
    ok(r.rows >= links, `${t}: ${links} linkregels als rij (${r.rows})`);
    ok(r.rowTxt.every(x => !/#|\//.test(x)), `${t}: geen route in linkrijen`);
    ok(r.hrefs.every(h => /^#\/[a-z0-9\/_-]+$/i.test(h) || /^https:\/\//.test(h)), `${t}: hrefs in-app of https`);
    if (SHOT && (k === 1 || k === 7)) await p.screenshot({ path: `${SHOT}-${k + 1}-dark.png` });
  }
  await br.close();
  if (fail.length) { console.log('FAIL (' + fail.length + '): ' + fail.slice(0, 12).join('; ')); process.exit(1); }
  console.log(`  ✓ 14 live lessen (Lesmanager-voorbeeld) ${n}/${n}`);
})().catch(e => { console.log('FAIL: ' + e.message); process.exit(1); });
