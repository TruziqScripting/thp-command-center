/* THP Pulse AI Memory: fast local search over all THP data (no AI, no network). */
'use strict';
Object.assign(ICON, {
  book: '<path d="M4.5 4.5A1.5 1.5 0 0 1 6 3h12.5v15H6a1.5 1.5 0 0 0-1.5 1.5z"/><path d="M4.5 19.5A1.5 1.5 0 0 0 6 21h12.5v-3"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4.5h4.5"/><path d="M12 8v4.5l3 2"/>'
});
MOD_ICON.kb = 'book';
const KB_MOD = { id: 'kb', name: 'Pulse AI', fn: 'Memory search', db: null, desc: 'Search all your THP data at once: knowledge, notes, projects, tasks, files, modules and brand. Instant, on this device.' };
const KB_RECENT = 'thp-kb-recent';
try { localStorage.removeItem('thp-ai-v1'); localStorage.removeItem('thp-ai-chats-v1'); } catch (e) {} // old AI chat data (v22) is no longer used
Object.assign(ui, { kbq: '', kbType: 'All' });
const kbRecent = () => { try { return JSON.parse(localStorage.getItem(KB_RECENT) || '[]'); } catch (e) { return []; } };
function kbRemember(q) { q = String(q || '').trim(); if (q.length < 2) return; try { localStorage.setItem(KB_RECENT, JSON.stringify([q, ...kbRecent().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 8))); } catch (e) {} }

/* ---------- Local retrieval (BM25) ---------- */
const STOP = new Set('a an and are as at be but by for from has have how i in is it its of on or our that the their this to was we what when where which who why with you your de het een en van in op te dat die is zijn voor met aan als ook wat wie hoe waar welke er niet maar om bij naar je jij mijn ik we wij zij hij ze dit deze dan of tot uit door over'.split(' '));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const toks = s => norm(s).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w));
function corpus() {
  const docs = [];
  const add = (type, id, title, text, meta, col) => { const t = String(text || '').trim(); if (title || t) docs.push({ type, id, title: title || 'Untitled', text: t, meta, col }); };
  state.knowledge.forEach(k => add('knowledge', k.id, k.title, k.body, k.status));
  if (typeof DOCS !== 'undefined') DOCS.forEach(d => add('doc', d.id, d.title || 'Untitled document', textOf(d.html), [d.folder, d.status].filter(Boolean).join(' · ')));
  if (typeof NOTES !== 'undefined') NOTES.forEach(n => add('note', n.id, n.title || 'Untitled note', textOf(n.html), n.status));
  state.projects.forEach(p => add('project', p.id, p.title, [p.notes, `Status: ${p.status}`, `Progress: ${p.progress}%`, p.pillar && ('Pillar: ' + (pillarById(p.pillar) || {}).name), p.deadline && ('Deadline: ' + p.deadline)].filter(Boolean).join('. '), p.status));
  state.tasks.forEach(t => add('task', t.id, t.title, [t.desc, `Status: ${t.status}`, t.deadline && ('Deadline: ' + t.deadline), t.pillar && ('Pillar: ' + (pillarById(t.pillar) || {}).name)].filter(Boolean).join('. '), t.status));
  state.files.forEach(f => add('file', f.id, f.title, [f.category, f.notes, f.link].filter(Boolean).join('. '), f.category));
  Object.entries(state.items || {}).forEach(([col, list]) => { const m = MODULES.find(x => 'm' + x.id === col); (list || []).forEach(it => add('item', it.id, it.title, [m && m.name, it.notes, it.status && ('Status: ' + it.status)].filter(Boolean).join('. '), m ? m.name : col, col)); });
  /* THP Academy add-on: own entries (stored in state.academy) + challenges (ACADEMY.chAll, once the Academy code is loaded) */
  { const ac = window.ACADEMY ? ACADEMY.data() : state.academy, SKIP = /^(id|created|updated|links|momentId|x|y|intensity|level|v)$/, flat = o => Object.entries(o || {}).filter(([k]) => !SKIP.test(k)).map(([, v]) => v).flatMap(v => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(x => typeof x === 'string' ? [x] : x && typeof x === 'object' ? flat(x) : []) : v && typeof v === 'object' ? flat(v) : []);
    if (ac) {
      [['maps', 'map', 'Pulse Mapping'], ['moments', 'timeline', 'Moment Timeline'], ['triggers', 'triggers', 'Trigger Journal'], ['shocks', 'shock', 'Shock Breakdown'], ['stories', 'story', 'Story Reflection']].forEach(([k, r, n]) => (ac[k] || []).forEach(x =>
        add('academy', '#/academy/' + r + (r === 'map' || r === 'story' || r === 'shock' ? '/' + x.id : ''), x.title || x.situation || n, flat(x).join('. '), 'THP Tools · ' + n)));
      Object.entries(ac.daily || {}).forEach(([d, x]) => add('academy', '#/academy/daily/' + d, 'Daily Reflection ' + d, flat(x).join('. '), 'THP Tools · Daily Reflection'));
    }
    if (window.ACADEMY && typeof ACADEMY.chAll === 'function') ACADEMY.chAll().forEach(c => add('academy', '#/academy/challenges', c.title, [c.text, c.vraag, c.cat].filter(Boolean).join('. '), 'THP Tools · Challenge'));
  }
  /* Brand Kit (kb_docs): the rows cached on this device after an admin sign-in; no network here */
  { let rows = typeof BK !== 'undefined' && BK.rows; if (!rows && window.THP_SB && THP_SB.session) try { rows = JSON.parse(localStorage.getItem('thp-kb-cache-v1')); } catch (e) {}
    (rows || []).forEach(r => add('kbdoc', '#/brand/' + r.slug, r.title, [r.body, r.data && JSON.stringify(r.data).replace(/[{}"\[\]]/g, ' ')].filter(Boolean).join('. '), 'Brand Kit · ' + r.category)); }
  PILLARS.forEach(p => add('pillar', p.id, p.name, `${p.sub}. Module ${p.module}.`, 'Pillar'));
  MODULES.forEach(m => add('module', m.id, `${m.id} · ${m.name}`, `${m.fn}. ${m.desc}`, 'Module'));
  add('brand', 'principle', 'THP brand basics', 'THP – The Heart Pulse. Tagline: Live the Moment. Embrace the Shock. Feel the Pulse. Core principle: ONE COMMAND CENTER · ONE KNOWLEDGE BASE · ONE CONNECTED ECOSYSTEM. Philosophy: Moment, Shock, Pulse. Three pillars: THP Academy (education), THP Lifestyle (mindset and lifestyle), THP Movement (community and experiences). THP Apparel is fashion and merchandise, with the PULSE collection.', 'Brand');
  return docs;
}
function retrieve(query, k = 40) {
  const docs = corpus(), q = [...new Set(toks(query))]; if (!q.length) return [];
  const W = { kbdoc: 1.2, doc: 1.3, knowledge: 1.25, note: 1.2, brand: 1.1, project: 1.05, item: 1, task: 1, file: .9, pillar: .9, module: .7 };
  const tf = docs.map(d => { const words = [...toks(d.title), ...toks(d.title), ...toks(d.text)], m = new Map(); words.forEach(w => m.set(w, (m.get(w) || 0) + 1)); return { m, len: words.length }; });
  const avg = tf.reduce((s, x) => s + x.len, 0) / (tf.length || 1), N = docs.length, k1 = 1.4, b = 0.75;
  const df = w => tf.reduce((s, x) => s + (x.m.has(w) || [...x.m.keys()].some(k => k.length > 3 && w.length > 3 && (k.startsWith(w) || w.startsWith(k))) ? 1 : 0), 0);
  const idf = Object.fromEntries(q.map(w => { const n = df(w); return [w, Math.log(1 + (N - n + .5) / (n + .5))]; }));
  return docs.map((d, i) => {
    let s = 0; const { m, len } = tf[i];
    q.forEach(w => { let f = m.get(w) || 0; if (!f && w.length > 3) for (const [k, v] of m) if (k.length > 3 && (k.startsWith(w) || w.startsWith(k))) f += v * .7; if (f) s += idf[w] * (f * (k1 + 1)) / (f + k1 * (1 - b + b * len / avg)); });
    return { d, s: s * (W[d.type] || 1) };
  }).filter(x => x.s > 0.05).sort((a, b) => b.s - a.s).slice(0, k).map(({ d, s }) => ({ ...d, score: +s.toFixed(2), snippet: snippetOf(d, q) }));
}
function snippetOf(d, q) {
  const t = d.text.replace(/\s+/g, ' '); if (t.length <= 420) return t;
  const n = norm(t); let pos = -1; for (const w of q) { pos = n.indexOf(w); if (pos >= 0) break; }
  const st = Math.max(0, (pos < 0 ? 0 : pos) - 140); return (st ? '…' : '') + t.slice(st, st + 420) + '…';
}

const TYPE_LABEL = { kbdoc: 'Brand Kit', academy: 'THP Tools', doc: 'Doc', knowledge: 'Knowledge', note: 'Note', project: 'Project', task: 'Task', file: 'File', item: 'Item', pillar: 'Pillar', module: 'Module', brand: 'Brand' };
const TYPE_ICON = { kbdoc: 'brand', academy: 'academy', doc: 'doc', knowledge: 'knowledge', note: 'note', project: 'projects', task: 'tasks', file: 'files', item: 'layers', pillar: 'eco', module: 'grid', brand: 'brand' };
function openSource(s) {
  if (!s) return;
  if ((s.type === 'doc' || s.type === 'note') && typeof pvHref === 'function') { const ids = kbLast.filter(x => x.type === s.type).map(x => x.id); PV.seq = { type: s.type, ids }; PV.fromList = true; location.hash = pvHref(s.type, s.id); return; }
  if (s.type === 'doc') { location.hash = '#/doc/' + s.id; return; }
  if (s.type === 'note') { if (typeof goNote === 'function') goNote(s.id); return; }
  if (s.type === 'module') { location.hash = '#/m/' + s.id; return; }
  if (s.type === 'academy' || s.type === 'kbdoc') { location.hash = s.id; return; }
  if (s.type === 'pillar') { const p = pillarById(s.id); location.hash = '#/m/' + (p ? p.module : '02'); return; }
  if (s.type === 'brand') { location.hash = '#/m/01'; return; }
  const col = { knowledge: 'knowledge', project: 'projects', task: 'tasks', file: 'files' }[s.type] || s.col;
  if (col && getCol(col).some(r => r.id === s.id)) openForm(col, s.id);
}
function hl(text, q) {
  let h = esc(text); const ws = [...new Set(q)].filter(w => w.length > 1).sort((a, b) => b.length - a.length);
  if (!ws.length) return h;
  const re = new RegExp('(^|[^\\p{L}\\p{N}])(' + ws.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'giu');
  // match on accent-folded text, map back to original positions (lengths are equal after NFD-strip for most Latin text)
  const folded = norm(text); if (folded.length !== text.length) return h.replace(re, '$1<mark>$2</mark>');
  const marks = []; let m; while ((m = re.exec(folded))) { const st = m.index + m[1].length; let en = st + m[2].length; while (en < folded.length && /[a-z0-9]/.test(folded[en])) en++; marks.push([st, en]); }
  if (!marks.length) return h; let out = '', last = 0;
  marks.forEach(([s, e]) => { out += esc(text.slice(last, s)) + '<mark>' + esc(text.slice(s, e)) + '</mark>'; last = e; });
  return out + esc(text.slice(last));
}
let kbLast = [];
function viewKb() {
  const q = ui.kbq.trim(), qt = toks(q), all = q ? retrieve(q) : [];
  const counts = all.reduce((o, r) => (o[r.type] = (o[r.type] || 0) + 1, o), {});
  const list = all.filter(r => ui.kbType === 'All' || r.type === ui.kbType);
  kbLast = list;
  const types = ['All', ...Object.keys(TYPE_LABEL).filter(t => counts[t])];
  const head = `<div class="pulse-hero${q ? ' compact' : ''}"><div class="ph-top"><span class="logo top-mark ph-mark" aria-hidden="true"></span><span class="ph-eyebrow">Memory</span></div>
    <h1 class="ph-title">Pulse <span>AI</span></h1>
    ${pulseLine()}</div>`;
  const box = `<label class="pulse-search">${ic('search')}<input id="kbSearch" type="search" placeholder="Search" value="${esc(ui.kbq)}" autocomplete="off" enterkeyhint="search" aria-label="Search Pulse AI Memory"><span class="ps-dot" aria-hidden="true"></span></label>`;
  let body;
  if (!q) {
    const rec = kbRecent(), docs = corpus(), by = docs.reduce((o, d) => (o[d.type] = (o[d.type] || 0) + 1, o), {});
    body = (rec.length ? `<section class="card card-pad">${cardHead('Recent searches', 'history', `<button type="button" class="btn-ghost btn-sm" data-kbact="clearrecent">Clear</button>`)}<div class="kb-recent">${rec.map(r => `<button type="button" class="chip" data-kbact="recent">${esc(r)}</button>`).join('')}</div></section>` : '');
  } else {
    body = `<div class="chips" role="tablist">${types.map(t => `<button type="button" class="chip" role="tab" aria-selected="${ui.kbType === t}" data-kbact="type" data-v="${t}">${t === 'All' ? 'All' : TYPE_LABEL[t]} <small>${t === 'All' ? all.length : counts[t]}</small></button>`).join('')}</div>
      <div class="hint kb-count">${list.length} result${list.length === 1 ? '' : 's'} for “${esc(q)}”</div>
      <section class="card kb-results">${list.map((r, i) => `<button type="button" class="kb-row" data-kbact="open" data-i="${i}"><span class="kb-ic">${ic(TYPE_ICON[r.type])}</span><span class="kb-main">
        <span class="kb-t">${hl(r.title, qt)}</span>${r.snippet ? `<span class="kb-s">${hl(r.snippet, qt)}</span>` : ''}
        <span class="kb-meta">${badge(TYPE_LABEL[r.type])}${r.meta && r.meta !== TYPE_LABEL[r.type] ? `<span>${esc(r.meta)}</span>` : ''}</span></span><span class="ri-chev">${ic('chev')}</span></button>`).join('') || `<div class="empty">No results</div>`}</section>`;
  }
  return head + box + body;
}
const pulseLine = () => `<svg class="pulse-line" viewBox="0 0 320 40" preserveAspectRatio="none" aria-hidden="true"><path class="pl-base" d="M0 20h110l8-14 10 28 9-22 7 8h176"/><path class="pl-run" d="M0 20h110l8-14 10 28 9-22 7 8h176"/></svg>`;
document.addEventListener('input', e => {
  if (e.target.id !== 'kbSearch') return;
  ui.kbq = e.target.value; ui.kbType = 'All'; const pos = e.target.selectionStart; render();
  const el = $('#kbSearch'); if (el) { el.focus(); el.setSelectionRange(pos, pos); }
});
document.addEventListener('keydown', e => { if (e.target.id === 'kbSearch' && e.key === 'Enter') { e.preventDefault(); kbRemember(ui.kbq); e.target.blur(); } });
document.addEventListener('submit', e => {
  if (!e.target.matches('[data-kbform]')) return; e.preventDefault();
  const q = new FormData(e.target).get('q') || ''; ui.kbq = String(q); ui.kbType = 'All'; kbRemember(q); location.hash = '#/kb';
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-kbact]'); if (!b) return;
  const a = b.dataset.kbact;
  if (a === 'type') { ui.kbType = b.dataset.v; render(); }
  else if (a === 'open') { kbRemember(ui.kbq); openSource(kbLast[+b.dataset.i]); }
  else if (a === 'recent') { ui.kbq = b.textContent; ui.kbType = 'All'; render(); }
  else if (a === 'clearrecent') { try { localStorage.removeItem(KB_RECENT); } catch (err) {} render(); }
});
