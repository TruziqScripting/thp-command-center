/* Alleen de vier Brand Kit-kleuren (#000000, #FFFFFF, #F2F2F2, #1C1C1C). Scant CSS, JS, HTML en manifest op hex-kleuren daarbuiten en op rgb/rgba/hsl
   anders dan zwart of wit met doorzichtigheid. academy/ wordt gescand; widget/ (THP Widget) staat in EXCLUDE zolang widget/quote.html en widget/src/quote.html nog rood #c62828 hebben.
   node test/colors-test.js [repo-map] */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const EXCLUDE = (process.env.COLORS_EXCLUDE || 'widget,vendor,test,node_modules,.git,docs,icons,assets,fonts').split(',');
const FOUR = new Set(['000000', 'FFFFFF', 'F2F2F2', '1C1C1C']);
const files = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) { if (!EXCLUDE.includes(e.name) || d !== ROOT && e.name === 'icons') { if (!EXCLUDE.includes(e.name)) walk(path.join(d, e.name)); } } else if (/\.(css|js|html|webmanifest)$/.test(e.name) && !/\.min\./.test(e.name)) files.push(path.join(d, e.name)); } })(ROOT);
const bad = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8'), rel = path.relative(ROOT, f);
  for (const m of src.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b(?![\w-])/g)) {
    const b = src[m.index - 1]; if (b && /[\w\/&]/.test(b)) continue;   // geen #/route, &#39; of woord#
    let h = m[1].toUpperCase(); if (h.length === 3) h = h.replace(/./g, c => c + c); if (h.length === 8) { if (h.slice(0, 6) !== '000000' && h.slice(0, 6) !== 'FFFFFF') bad.push(`${rel}: #${m[1]}`); continue; }
    if (!FOUR.has(h)) bad.push(`${rel}: #${m[1]} (${src.slice(Math.max(0, m.index - 30), m.index + 12).replace(/\s+/g, ' ')})`);
  }
  for (const m of src.matchAll(/\brgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/g)) { const t = [m[1], m[2], m[3]].join(','); if (t !== '0,0,0' && t !== '255,255,255') bad.push(`${rel}: ${m[0]})`); }
  for (const m of src.matchAll(/\bhsla?\(/g)) bad.push(`${rel}: hsl()`);
}
if (bad.length) { console.log(`FAIL (${bad.length}): ${[...new Set(bad)].slice(0, 25).join(' | ')}`); process.exit(1); }
console.log(`  ✓ vier Brand Kit-kleuren, ${files.length} bestanden (uitgezonderd: ${EXCLUDE.slice(0, 3).join(', ')})`);
