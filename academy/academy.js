/* THP Tools (onder THP Academy): 01 Pulse Mapping · 02 Challenges · 03 Moment Timeline · 04 Pulse Trigger Journal · 05 Shock Breakdown Template · 06 Story Reflection Page · 07 Daily Reflection.
   Self-contained: gebruikt alleen window.ACADEMY_HOST (opslag, render, modal, iconen/escape) en ACADEMY_DATA. Exporteert window.ACADEMY. */
(() => {
'use strict';
const H = window.ACADEMY_HOST, { esc, uid } = H, ic = (n, c) => H.ic(n, c), badge = (t, k) => H.badge(t, k), render = () => H.render();
H.icons({
  acmap: '<circle cx="12" cy="12" r="2.6"/><circle cx="5" cy="6" r="1.8"/><circle cx="19" cy="6" r="1.8"/><circle cx="5" cy="18" r="1.8"/><circle cx="19" cy="18" r="1.8"/><path d="M6.4 7.2 10 10.3M17.6 7.2 14 10.3M6.4 16.8 10 13.7M17.6 16.8 14 13.7"/>',
  acchal: '<path d="M5 20.5V4M5 4.5h11.5l-2 3.5 2 3.5H5"/>',
  actime: '<path d="M12 3v18"/><circle cx="12" cy="6.5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="17.5" r="1.8"/><path d="M14.5 6.5H19M5 12h4.5M14.5 17.5H19"/>',
  actrig: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>',
  acshock: '<path d="M12 2.5 8.5 10h5L10 21.5"/><path d="M4 6.5l2.5 2M20 6.5l-2.5 2M3.5 14h3M17.5 14h3"/>',
  acstory: '<path d="M4 5.5c2.7-1.3 5.3-1.3 8 0v14c-2.7-1.3-5.3-1.3-8 0zM12 5.5c2.7-1.3 5.3-1.3 8 0v14c-2.7-1.3-5.3-1.3-8 0z"/>',
  acday: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5"/>',
  acstar: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  acshuffle: '<path d="M4 7h3.5c4.5 0 5.5 10 10 10H20M4 17h3.5c1.6 0 2.7-1.3 3.6-3M20 7h-2.5c-1.6 0-2.7 1.3-3.6 3M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/>',
  aclink: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
});

/* ---------- Inhoud ---------- */
const X = ACADEMY_DATA;
const DAILY = X.d.map(([t, titel, tekst, ...vragen]) => ({ thema: X.t[t], titel, tekst, vragen }));
const CHALL = X.c.map(([k, level, title, text, vraag], i) => ({ id: 'c' + String(i + 1).padStart(2, '0'), cat: X.k[k], level, title, text, vraag }));

/* ---------- Data & opslag (via H.store) ---------- */
const LISTS = { maps: 'map', moments: 'moment', triggers: 'trigger', shocks: 'shock', stories: 'story' };
const norm = a => { for (const k in LISTS) a[k] = a[k] || []; a.v = 1; a.daily = a.daily || {}; const c = a.chall = a.chall || {}; c.status = c.status || {}; c.custom = c.custom || []; c.hidden = c.hidden || []; return a; };
const D = () => { const raw = H.store.load(), a = norm(raw || {}); if (!raw) H.store.save(a); return a; };
const S = () => H.store.save(D());
/* Rij-formaat voor database-adapters: { tool, entry_id, data } (tabel academy_entries / member_academy_entries) */
function toRows(a) {
  a = norm(a); const rows = [], c = a.chall, ch = {};
  for (const k in LISTS) a[k].forEach(x => rows.push({ tool: LISTS[k], entry_id: x.id, data: x }));
  Object.entries(a.daily).forEach(([d, x]) => rows.push({ tool: 'daily', entry_id: d, data: x }));
  const get = id => ch[id] = ch[id] || {};
  Object.entries(c.status).forEach(([id, x]) => { get(id).st = x; }); c.custom.forEach(x => { get(x.id).def = x; }); c.hidden.forEach(id => { get(id).hidden = true; });
  Object.entries(ch).forEach(([id, data]) => rows.push({ tool: 'challenge', entry_id: id, data }));
  return rows;
}
function fromRows(rows) {
  const a = norm({}), inv = Object.fromEntries(Object.entries(LISTS).map(([k, v]) => [v, k]));
  rows.filter(r => !r.deleted).forEach(({ tool, entry_id: id, data: x }) => {
    if (inv[tool]) a[inv[tool]].push(x); else if (tool === 'daily') a.daily[id] = x;
    else if (tool === 'challenge') { if (x.st) a.chall.status[id] = x.st; if (x.def) a.chall.custom.push(x.def); if (x.hidden) a.chall.hidden.push(id); }
  });
  return a;
}

/* ---------- Helpers ---------- */
const AC = { connect: false, from: null, chTab: 'Alle', chCat: 'Alle', tlType: 'Alle', trQ: '', trEmo: '' };
const pad = n => String(n).padStart(2, '0');
const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fdate = (iso, o = { day: 'numeric', month: 'long', year: 'numeric' }) => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('nl-NL', o) : '';
const SHORT = { day: 'numeric', month: 'short', year: 'numeric' };
const shift = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return today(d); };
const seg = i => location.hash.split('?')[0].split('/')[i] || '';
const snip = (s, n = 120) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
/* Dialogen via de host (ACADEMY_HOST.ui, THPM.ui of THP.ui: confirm/alert/prompt/toast, Promise); anders een eigen sheet. Nooit native. */
const ui = () => H.ui || (window.THPM && THPM.ui) || (window.THP && THP.ui) || thpUiFallback();
const ask = (title, message) => ui().confirm({ title, message, confirm: 'Verwijderen', cancel: 'Annuleren', danger: true });
const stName = s => label(s.title, ...Object.values(s.steps || {}), fdate(s.date));
const label = (...a) => a.map(x => snip(x, 40)).find(Boolean) || 'dit item';   // naam zonder titel: eerste woorden of de datum
const filled = v => String(v || '').trim() !== '';
const tally = (arr, key) => { const m = {}; arr.forEach(x => [].concat(x[key]).forEach(v => { v = String(v || '').trim(); if (v) m[v] = (m[v] || 0) + 1; })); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
const rm = (arr, x) => { const i = arr.indexOf(x); if (i >= 0) arr.splice(i, 1); };
const pct = (n, of) => of ? Math.round(n / of * 100) : 0;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const head = (icon, nr, title, sub = '') => `<div class="page-head app-head"><div class="eyebrow">${ic(icon)} THP Tools · ${nr}${sub && ' · ' + esc(sub)}</div><h1 class="h1">${esc(title)}</h1></div>`;
const empty = t => `<div class="empty">${esc(t)}</div>`;
const btn = (ac, label, { cls = 'btn-outline btn-sm', icon, attrs = '' } = {}) => `<button type="button" class="${cls}" data-ac="${ac}" ${attrs}>${icon ? ic(icon) + ' ' : ''}${label}</button>`;
const bar = (...b) => `<div class="ac-bar">${b.join('')}</div>`;
const meter = (p, cls = '', id = '') => `<div class="ac-meter ${cls}"><i${id && ` id="${id}"`} style="width:${p}%"></i></div>`;
const stat = (l, n, h = '') => `<div class="card stat"><div class="eyebrow">${l}</div><div class="stat-n">${n}</div>${h && `<div class="hint">${h}</div>`}</div>`;
const quote = t => t ? `<blockquote class="ac-q">${esc(t)}</blockquote>` : '';
const tabs = (act, cur, opts, n) => `<div class="tabs" role="tablist">${opts.map(s => `<button class="tab" role="tab" aria-selected="${cur === s}" data-ac="${act}" data-v="${esc(s)}">${esc(s)} <small>${n(s)}</small></button>`).join('')}</div>`;
const chips = (act, cur, opts) => `<div class="ac-chiprow">${opts.map(([v, l = v, n]) => `<button type="button" class="chip" aria-selected="${cur === v}" data-ac="${act}" data-v="${esc(v)}">${esc(l)}${n ? ` <small>${n}</small>` : ''}</button>`).join('')}</div>`;
const notFound = (icon, nr, title, what, back) => `${head(icon, nr, title)}${empty(what + ' niet gevonden.')}<div class="btn-row"><a class="btn-outline" href="${back}">Terug</a></div>`;

/* Formulier in de host-modal */
function form({ eb, title, fields, rec = {}, save, del, delLabel = 'Verwijderen', extra = '' }) {
  const dlg = H.modal(), f = dlg.querySelector('form'); f.classList.add('ac-form'); dlg.addEventListener('close', () => f.classList.remove('ac-form'), { once: true });
  const fld = x => {
    const v = rec[x.k] ?? x.def ?? '', lab = esc(x.label) + (x.hint ? ` <small class="ac-fh">${esc(x.hint)}</small>` : ''), ph = `placeholder="${esc(x.ph || '')}"`;
    switch (x.type) {
      case 'textarea': return `<label>${lab}<textarea name="${x.k}" ${ph}>${esc(v)}</textarea></label>`;
      case 'select': return `<label>${lab}<select name="${x.k}">${x.options.map(o => { const [ov, ol] = [].concat(o, o); return `<option value="${esc(ov)}"${String(ov) === String(v) ? ' selected' : ''}>${esc(ol)}</option>`; }).join('')}</select></label>`;
      case 'range': return `<label>${lab} <output class="ac-out">${esc(v)}</output><input name="${x.k}" type="range" min="${x.min}" max="${x.max}" value="${esc(v)}" data-ac-range></label>`;
      case 'chips': return `<fieldset class="ac-chipset"><legend>${lab}</legend><div class="ac-chips">${x.options.map(o => `<label class="ac-ck"><input type="checkbox" name="${x.k}" value="${esc(o)}"${[].concat(v).includes(o) ? ' checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div></fieldset>`;
      default: return `<label>${lab}<input name="${x.k}" type="${x.type || 'text'}" value="${esc(v)}" ${ph}${x.req ? ' required' : ''}${x.list ? ` list="dl-${x.k}"` : ''} autocomplete="off">${x.list ? `<datalist id="dl-${x.k}">${x.list.map(o => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}</label>`;
    }
  };
  f.innerHTML = `<div class="modal-head"><div><div class="eyebrow-accent">${esc(eb)}</div><h3 class="h2">${esc(title)}</h3></div><button type="button" class="icon-btn" id="acCancel" aria-label="Sluiten">${ic('x')}</button></div>
    ${extra}<div class="fields">${fields.map(fld).join('')}</div>
    <div class="form-acts">${del ? `<button type="button" class="btn-outline danger" id="acDel">${ic('trash')} ${delLabel}</button>` : ''}<span class="spacer"></span><button type="submit" class="btn-primary">Opslaan</button></div>`;
  const done = r => { if (r === false) return; S(); dlg.close(); render(); };
  f.onsubmit = e => {
    e.preventDefault(); const fd = new FormData(f), d = {};
    fields.forEach(x => { d[x.k] = x.type === 'chips' ? fd.getAll(x.k) : x.type === 'range' ? +fd.get(x.k) : String(fd.get(x.k) ?? '').trim(); });
    if (!fields.some(x => x.req && !d[x.k])) done(save(d));
  };
  f.querySelector('#acCancel').onclick = () => dlg.close();
  if (del) f.querySelector('#acDel').onclick = async () => { dlg.close(); const r = await del(); if (r === false) dlg.showModal(); else done(r); };
  dlg.showModal();
}
/* Standaard nieuw/bewerk/verwijder op een lijst */
const crud = (list, rec, { title, fields, def, name = r => r.title, onAdd, onDel, extra }) => form({ eb: rec ? 'Bewerken' : 'Nieuw', title, fields, extra, rec: rec || def,
  save: d => { if (rec) Object.assign(rec, d, { updated: Date.now() }); else { const r = { id: uid(), created: Date.now(), ...d }; list.push(r); onAdd && onAdd(r); } },
  del: rec && (async () => { if (!(await ask(`${title} verwijderen?`, `“${label(name(rec), rec.text, rec.desc, fdate(rec.date))}” wordt verwijderd. Dit kun je niet ongedaan maken.`))) return false; rm(list, rec); onDel && onDel(rec); }) });
/* Autosave voor tekstvelden (Story, Daily) met "Opgeslagen"-flits */
const autosave = (sel, flashId, fn) => { let t; document.addEventListener('input', e => {
  const el = e.target.closest && e.target.closest(sel); if (!el || fn(el) === false) return;
  S(); const f = document.getElementById(flashId); if (f) { f.classList.add('on'); clearTimeout(t); t = setTimeout(() => f.classList.remove('on'), 1200); }
}); };

/* ===================== 01 · PULSE MAPPING ===================== */
const PM = [['gedachte', 'Gedachte', 'Wat denk je?', -1, -1], ['gevoel', 'Gevoel', 'Wat voel je?', 1, -1], ['ervaring', 'Ervaring', 'Wat heb je meegemaakt?', -1, 1], ['patroon', 'Patroon', 'Wat komt steeds terug?', 1, 1]]
  .map(([id, name, q, zx, zy]) => ({ id, name, q, zx, zy }));
const W = 1000, HH = 680, CX = 500, CY = 340;
const pmT = id => PM.find(t => t.id === id) || PM[0];
const pmMap = () => D().maps.find(m => m.id === seg(3));
const rad = n => 18 + (+n.intensity || 3) * 5;
function shape(n) {
  const r = rad(n), { x, y } = n;
  return n.type === 'ervaring' ? `<rect class="pm-s" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" rx="${Math.min(8, r * .3)}"/>`
    : n.type === 'patroon' ? `<path class="pm-s" d="M${x} ${y - r * 1.2}L${x + r * 1.2} ${y}L${x} ${y + r * 1.2}L${x - r * 1.2} ${y}Z"/>` : `<circle class="pm-s" cx="${x}" cy="${y}" r="${r}"/>`;
}
function pmSvg(m) {
  const by = Object.fromEntries(m.nodes.map(n => [n.id, n])), lab = s => esc(snip(s, 18)), ln = (a, b, at) => `<line ${at} x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
  return `<svg class="pm-svg${AC.connect ? ' connecting' : ''}" id="pmSvg" viewBox="0 0 ${W} ${HH}" role="img" aria-label="${esc(m.title)}">
    <g class="pm-zones">${PM.map(t => `<text x="${t.zx < 0 ? 24 : W - 24}" y="${t.zy < 0 ? 40 : HH - 20}" text-anchor="${t.zx < 0 ? 'start' : 'end'}">${t.name.toUpperCase()}</text>`).join('')}</g>
    <g class="pm-spokes">${m.nodes.map(n => ln({ x: CX, y: CY }, n, `data-l1="${n.id}"`)).join('')}</g>
    <g class="pm-links">${m.links.filter(l => by[l[0]] && by[l[1]]).map(l => ln(by[l[0]], by[l[1]], `data-la="${l[0]}" data-lb="${l[1]}"`)).join('')}</g>
    <g class="pm-center"><circle cx="${CX}" cy="${CY}" r="78"/><text x="${CX}" y="${CY + 9}" text-anchor="middle">${lab(m.title)}</text></g>
    ${m.nodes.map(n => `<g class="pm-n pm-${n.type}${AC.from === n.id ? ' sel' : ''}" data-pmnode="${n.id}" tabindex="0" role="button" aria-label="${esc(pmT(n.type).name)}: ${esc(n.text)}">${shape(n)}<text x="${n.x}" y="${n.y + rad(n) + 30}" text-anchor="middle">${lab(n.text)}</text></g>`).join('')}</svg>`;
}
function vMap() {
  if (seg(3)) {
    const m = pmMap(); if (!m) return notFound('acmap', '01', 'Pulse Mapping', 'Map', '#/academy/map');
    const cnt = t => m.nodes.filter(n => n.type === t).length, avg = m.nodes.length ? (m.nodes.reduce((s, n) => s + (+n.intensity || 0), 0) / m.nodes.length).toFixed(1) : '–';
    const other = (l, id) => m.nodes.find(n => n.id === (l[0] === id ? l[1] : l[0]));
    return `${head('acmap', '01', m.title, fdate(m.date))}${m.note ? `<p class="ac-lead">${esc(m.note)}</p>` : ''}
      ${bar(...PM.map(t => btn('pm-add', t.name, { icon: 'plus', attrs: `data-t="${t.id}"` })), btn('pm-connect', AC.connect ? (AC.from ? 'Kies tweede punt' : 'Kies eerste punt') : 'Verbinden', { cls: 'btn-sm ' + (AC.connect ? 'btn-primary' : 'btn-outline'), icon: 'aclink', attrs: `aria-pressed="${AC.connect}"` }),
        '<span class="spacer"></span>', btn('pm-edit', 'Map', { cls: 'btn-ghost btn-sm', icon: 'edit' }))}
      <section class="card pm-wrap">${pmSvg(m)}</section>
      <div class="pm-legend">${PM.map(t => `<span class="pm-lg pm-${t.id}"><svg viewBox="0 0 20 20" aria-hidden="true">${shape({ type: t.id, x: 10, y: 10, intensity: -2.6 })}</svg>${t.name} <small>${cnt(t.id)}</small></span>`).join('')}<span class="pm-lg"><small>Gem. intensiteit ${avg}</small></span></div>
      ${cnt('patroon') ? `<section class="card card-pad"><div class="ns-h">${ic('acmap')} Patronen</div>${m.nodes.filter(n => n.type === 'patroon').map(p => { const l = m.links.filter(x => x.includes(p.id)).map(x => other(x, p.id)).filter(Boolean);
        return `<div class="row-item"><div class="ri-main"><div class="ri-t">${esc(p.text)}</div><div class="hint">${l.length ? 'Verbonden met: ' + l.map(n => esc(`${pmT(n.type).name.toLowerCase()} “${snip(n.text, 30)}”`)).join(', ') : 'Nog niet verbonden'}</div></div></div>`; }).join('')}</section>` : ''}
      <section class="card card-pad"><div class="ns-h">${ic('list')} Alle punten <small>${m.nodes.length}</small></div>
        ${m.nodes.length ? PM.map(t => m.nodes.filter(n => n.type === t.id).map(n => `<div class="row-item"><div class="ri-main"><div class="ri-t">${esc(n.text)}</div><div class="hint">${t.name} · intensiteit ${esc(n.intensity)}${n.note ? ' · ' + esc(snip(n.note, 60)) : ''}</div></div>${btn('pm-node', 'Bewerk', { icon: 'edit', attrs: `data-id="${n.id}"` })}</div>`).join('')).join('') : empty('Nog geen punten.')}</section>`;
  }
  const maps = D().maps.slice().sort((x, y) => (y.date || '').localeCompare(x.date || '') || y.created - x.created);
  return `${head('acmap', '01', 'Pulse Mapping')}${bar(btn('pm-new', 'Nieuwe map', { cls: 'btn-primary', icon: 'plus' }))}
    ${maps.length ? `<div class="ac-grid">${maps.map(m => `<a class="card card-pad ac-card" href="#/academy/map/${m.id}"><div class="eyebrow">${esc(fdate(m.date))}</div><b class="ac-ct">${esc(m.title)}</b>
      <div class="ac-meta">${PM.map(t => `<span class="badge">${m.nodes.filter(n => n.type === t.id).length} ${t.name.toLowerCase()}</span>`).join('')}</div></a>`).join('')}</div>` : empty('Nog geen maps.')}`;
}
const pmEditMap = m => crud(D().maps, m, { title: 'Pulse map', def: { date: today() },
  fields: [{ k: 'title', label: 'Onderwerp', req: true }, { k: 'date', label: 'Datum', type: 'date' }, { k: 'note', label: 'Toelichting', type: 'textarea' }],
  onAdd: r => { Object.assign(r, { nodes: [], links: [] }); setTimeout(() => { location.hash = '#/academy/map/' + r.id; }); }, onDel: () => setTimeout(() => { location.hash = '#/academy/map'; }) });
function pmPlace(m, type) {
  const t = pmT(type), k = m.nodes.filter(n => n.type === type).length, a = Math.atan2(t.zy, t.zx) + (k % 5 - 2) * .28, r = 250 + Math.floor(k / 5) * 60 + k % 2 * 25;
  return { x: Math.round(Math.max(70, Math.min(W - 70, CX + Math.cos(a) * r * 1.4))), y: Math.round(Math.max(60, Math.min(HH - 70, CY + Math.sin(a) * r * .95))) };
}
const pmEditNode = (m, n, type) => crud(m.nodes, n, { title: pmT(n ? n.type : type).name, def: { intensity: 3, type }, name: r => r.text,
  fields: [{ k: 'text', label: pmT(n ? n.type : type).q, req: true }, { k: 'type', label: 'Soort', type: 'select', options: PM.map(x => [x.id, x.name]) },
    { k: 'intensity', label: 'Intensiteit (1–5)', type: 'range', min: 1, max: 5, def: 3 }, { k: 'note', label: 'Notitie', type: 'textarea' }],
  onAdd: r => { m.nodes.pop(); Object.assign(r, pmPlace(m, r.type)); m.nodes.push(r); }, onDel: r => { m.links = m.links.filter(l => !l.includes(r.id)); } });
function pmTap(m, n) {
  if (!AC.connect) return pmEditNode(m, n);
  if (AC.from && AC.from !== n.id) { const i = m.links.findIndex(l => l.includes(AC.from) && l.includes(n.id)); i >= 0 ? m.links.splice(i, 1) : m.links.push([AC.from, n.id]); S(); }
  AC.from = AC.from ? null : n.id; render();
}
(() => { /* slepen + tikken */
  let g = null;
  const pt = e => { const p = g.svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(g.svg.getScreenCTM().inverse()); };
  const node = el => { const e = el.closest && el.closest('[data-pmnode]'), m = e && pmMap(); return m && { el: e, m, n: m.nodes.find(x => x.id === e.dataset.pmnode) }; };
  document.addEventListener('pointerdown', e => { const h = node(e.target); if (!h || !h.n) return; g = { ...h, svg: h.el.ownerSVGElement, sx: e.clientX, sy: e.clientY, x0: h.n.x, y0: h.n.y }; const p = pt(e); g.ox = p.x - h.n.x; g.oy = p.y - h.n.y; });
  document.addEventListener('pointermove', e => {
    if (!g || (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 6)) return;
    g.moved = true; e.preventDefault(); const p = pt(e), n = g.n;
    n.x = Math.round(Math.max(30, Math.min(W - 30, p.x - g.ox))); n.y = Math.round(Math.max(30, Math.min(HH - 50, p.y - g.oy)));
    g.el.setAttribute('transform', `translate(${n.x - g.x0} ${n.y - g.y0})`);
    for (const [a, k] of [['l1', 2], ['la', 1], ['lb', 2]]) g.svg.querySelectorAll(`[data-${a}="${n.id}"]`).forEach(l => { l.setAttribute('x' + k, n.x); l.setAttribute('y' + k, n.y); });
  });
  document.addEventListener('pointerup', () => { if (!g) return; const d = g; g = null; if (d.moved) { S(); render(); } else pmTap(d.m, d.n); });
  document.addEventListener('pointercancel', () => { if (g) { Object.assign(g.n, { x: g.x0, y: g.y0 }); g = null; render(); } });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const h = node(e.target); if (h && h.n) { e.preventDefault(); pmTap(h.m, h.n); } });
})();

/* ===================== 02 · CHALLENGES ===================== */
const CH_ST = ['Nieuw', 'Bezig', 'Voltooid', 'Overgeslagen'], LEVEL = ['', 'Licht', 'Gemiddeld', 'Pittig'], LEVEL_OPTS = [['1', 'Licht'], ['2', 'Gemiddeld'], ['3', 'Pittig']];
const chAll = () => { const c = D().chall; return [...CHALL.filter(x => !c.hidden.includes(x.id)), ...c.custom.map(x => ({ ...x, custom: true }))]; };
const chSt = id => D().chall.status[id] || { s: 'Nieuw' };
const chCats = () => [...new Set(chAll().map(c => c.cat))];
const chDots = l => `<span class="ch-lv" aria-label="Niveau ${LEVEL[l] || l}">${[1, 2, 3].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}</span>`;
const chDate = iso => esc(fdate(iso, { day: 'numeric', month: 'short' }));
function chSet(id, s, note) {
  const st = D().chall.status, cur = st[id] || {}, n = { ...cur, s };
  if (s === 'Bezig' && !cur.started) n.started = today(); if (s === 'Voltooid') n.done = today();
  if (note !== undefined) { if (note) n.note = note; else delete n.note; }
  if (s === 'Nieuw' && !n.note) delete st[id]; else st[id] = n;
}
function vChallenges() {
  const all = chAll(), s = c => chSt(c.id).s, nOf = st => all.filter(c => s(c) === st).length, ord = { Bezig: 0, Nieuw: 1, Voltooid: 2, Overgeslagen: 3 };
  const list = all.filter(c => (AC.chTab === 'Alle' || s(c) === AC.chTab) && (AC.chCat === 'Alle' || c.cat === AC.chCat)).sort((a, b) => ord[s(a)] - ord[s(b)] || a.level - b.level), hid = D().chall.hidden.length;
  return `${head('acchal', '02', 'Challenges')}
    <section class="card card-pad ch-prog"><div class="ch-pn"><b>${nOf('Voltooid')}</b><span>/ ${all.length} voltooid</span><span class="spacer"></span><span class="hint">${nOf('Bezig')} bezig</span></div>${meter(pct(nOf('Voltooid'), all.length))}
      <div class="btn-row wrap">${btn('ch-random', 'Verras me', { cls: 'btn-primary', icon: 'acshuffle' })}${btn('ch-new', 'Eigen challenge', { cls: 'btn-outline', icon: 'plus' })}</div></section>
    ${tabs('ch-tab', AC.chTab, ['Alle', ...CH_ST], x => x === 'Alle' ? all.length : nOf(x))}${chips('ch-cat', AC.chCat, ['Alle', ...chCats()].map(c => [c]))}
    <div class="ac-list">${list.length ? list.map(c => { const st = chSt(c.id), a = `data-id="${c.id}"`; return `<article class="card card-pad ch-item ch-${st.s.toLowerCase()}">
      <div class="ch-top"><span class="badge">${esc(c.cat)}</span>${chDots(c.level)}<span class="spacer"></span>${badge(st.s, { Bezig: 'white', Voltooid: 'accent' }[st.s] || 'grey')}</div>
      <b class="ac-ct">${esc(c.title)}</b><p class="ac-tx">${esc(c.text)}</p>${quote(st.note)}
      <div class="btn-row wrap">${st.s === 'Nieuw' || st.s === 'Overgeslagen' ? btn('ch-set', 'Start', { cls: 'btn-primary btn-sm', attrs: a + ' data-s="Bezig"' }) : ''}${st.s === 'Bezig' ? btn('ch-done', 'Voltooid', { cls: 'btn-primary btn-sm', attrs: a }) : ''}
        ${btn('ch-open', 'Details', { icon: 'edit', attrs: a })}${st.s === 'Voltooid' && st.done ? `<span class="hint">Voltooid ${chDate(st.done)}</span>` : st.started ? `<span class="hint">Gestart ${chDate(st.started)}</span>` : ''}</div></article>`; }).join('') : empty('Geen challenges in deze selectie.')}</div>
    ${hid ? `<div class="btn-row">${btn('ch-unhide', `${hid} verborgen terugzetten`, { cls: 'btn-ghost btn-sm', icon: 'reset' })}</div>` : ''}`;
}
const CH_DEF = [{ k: 'title', label: 'Titel', req: true }, { k: 'text', label: 'Opdracht', type: 'textarea', req: true }, { k: 'cat', label: 'Categorie', list: [] }, { k: 'level', label: 'Niveau', type: 'select', options: LEVEL_OPTS }];
const chDefFields = () => CH_DEF.map(f => f.list ? { ...f, list: chCats() } : f);
const chNote = c => ({ k: 'note', label: 'Reflectie', hint: c.vraag || 'Wat heb je geleerd?', type: 'textarea' });
function chOpen(c) {
  const st = chSt(c.id), ch = D().chall;
  form({ eb: `${c.cat} · ${LEVEL[c.level] || ''}`, title: c.title, rec: { ...c, level: String(c.level), s: st.s, note: st.note || '' }, extra: c.custom ? '' : `<p class="ac-tx">${esc(c.text)}</p>`,
    fields: [...(c.custom ? chDefFields() : []), { k: 's', label: 'Status', type: 'select', options: CH_ST }, chNote(c)],
    save: d => { if (c.custom) Object.assign(ch.custom.find(y => y.id === c.id), { title: d.title, text: d.text, cat: d.cat || 'Eigen', level: +d.level || 1 }); chSet(c.id, d.s, d.note); },
    delLabel: c.custom ? 'Verwijderen' : 'Verbergen',
    del: async () => { if (!c.custom) return void ch.hidden.push(c.id); if (!(await ask('Challenge verwijderen?', `“${label(c.title, c.text)}” wordt verwijderd. Dit kun je niet ongedaan maken.`))) return false; ch.custom = ch.custom.filter(x => x.id !== c.id); delete ch.status[c.id]; } });
}
const chNew = () => form({ eb: 'Nieuw', title: 'Eigen challenge', rec: { level: '1', cat: AC.chCat !== 'Alle' ? AC.chCat : '' }, fields: [...chDefFields(), { k: 'vraag', label: 'Reflectievraag' }],
  save: d => { D().chall.custom.push({ id: 'u' + uid(), title: d.title, text: d.text, cat: d.cat || 'Eigen', level: +d.level || 1, vraag: d.vraag }); } });
const chDone = c => form({ eb: 'Voltooid 🎉', title: c.title, rec: { note: chSt(c.id).note || '' }, fields: [chNote(c)], save: d => chSet(c.id, 'Voltooid', d.note) });

/* ===================== 03 · MOMENT TIMELINE ===================== */
const TL = ['Moment', 'Shock', 'Verandering', 'Mijlpaal', 'Inzicht'];
const tlSorted = () => D().moments.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.created - b.created);
function tlCurve(ms) {
  if (ms.length < 2) return '';
  const w = 600, h = 90, xs = i => 10 + i * (w - 20) / (ms.length - 1), ys = v => h / 2 - (+v || 0) * 7, pts = ms.map((m, i) => [xs(i), ys(m.impact)]), ax = m => esc(fdate(m.date, { month: 'short', year: 'numeric' }));
  return `<section class="card card-pad"><div class="ns-h">${ic('cc')} Impact door de tijd</div><svg class="tl-curve" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${w}" y1="${h / 2}" y2="${h / 2}" class="tl-zero"/>
    <polyline points="${pts.join(' ')}"/>${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5"/>`).join('')}</svg><div class="tl-axis"><span>${ax(ms[0])}</span><span>${ax(ms[ms.length - 1])}</span></div></section>`;
}
function vTimeline() {
  const all = tlSorted(), years = [];
  all.filter(m => AC.tlType === 'Alle' || m.type === AC.tlType).reverse().forEach(m => { const y = (m.date || '').slice(0, 4) || '—'; let g = years.find(x => x.y === y); if (!g) years.push(g = { y, items: [] }); g.items.push(m); });
  const imp = v => { v = +v || 0; return `<span class="tl-imp ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${v > 0 ? '+' : ''}${v}</span>`; };
  return `${head('actime', '03', 'Moment Timeline')}${bar(btn('tl-new', 'Moment toevoegen', { cls: 'btn-primary', icon: 'plus' }))}${tlCurve(all)}
    ${tabs('tl-tab', AC.tlType, ['Alle', ...TL], x => x === 'Alle' ? all.length : all.filter(m => m.type === x).length)}
    ${years.length ? years.map(g => `<div class="tl-year">${esc(g.y)}</div><ol class="tl">${g.items.map(m => `<li class="tl-i tl-${esc((m.type || '').toLowerCase())}"><span class="tl-dot"></span>
      <div class="card card-pad tl-c"><div class="ch-top"><span class="eyebrow">${esc(fdate(m.date))}</span><span class="spacer"></span>${badge(m.type || 'Moment', { Shock: 'accent', Mijlpaal: 'white' }[m.type] || 'grey')}${imp(m.impact)}</div>
      <b class="ac-ct">${esc(m.title)}</b>${m.desc ? `<p class="ac-tx">${esc(m.desc)}</p>` : ''}${quote(m.lesson)}
      <div class="btn-row wrap">${btn('tl-edit', 'Bewerk', { icon: 'edit', attrs: `data-id="${m.id}"` })}${btn('tl-story', 'Reflecteer', { cls: 'btn-ghost btn-sm', icon: 'acstory', attrs: `data-id="${m.id}"` })}${m.type === 'Shock' ? btn('tl-shock', 'Ontleed', { cls: 'btn-ghost btn-sm', icon: 'acshock', attrs: `data-id="${m.id}"` }) : ''}</div></div></li>`).join('')}</ol>`).join('') : empty('Nog geen momenten.')}`;
}
const tlEdit = m => crud(D().moments, m, { title: 'Moment', def: { date: today(), type: 'Moment', impact: 0 },
  fields: [{ k: 'title', label: 'Wat gebeurde er?', req: true }, { k: 'date', label: 'Datum', type: 'date' }, { k: 'type', label: 'Soort', type: 'select', options: TL },
    { k: 'impact', label: 'Impact (−5 zwaar · +5 krachtig)', type: 'range', min: -5, max: 5, def: 0 }, { k: 'desc', label: 'Beschrijving', type: 'textarea' }, { k: 'lesson', label: 'Wat veranderde of leerde je?', type: 'textarea' }],
  onDel: r => [...D().stories, ...D().shocks].forEach(s => { if (s.momentId === r.id) s.momentId = ''; }) });

/* ===================== 04 · PULSE TRIGGER JOURNAL ===================== */
const EMOS = ['Boosheid', 'Frustratie', 'Angst', 'Onrust', 'Verdriet', 'Teleurstelling', 'Schaamte', 'Schuld', 'Jaloezie', 'Eenzaamheid', 'Overweldiging', 'Machteloosheid', 'Opluchting', 'Trots'];
const PATS = ['Angst voor afwijzing', 'Niet gezien worden', 'Controleverlies', 'Perfectionisme', 'Onrecht', 'Kritiek', 'Tijdsdruk', 'Grens overschreden', 'Niet goed genoeg voelen', 'Verlatingsangst'];
const TR_F = [['thought', 'Gedachte', 'Eerste gedachte', 'textarea'], ['reaction', 'Reactie', 'Reactie · wat deed je?', 'textarea'], ['body', 'Lichaam', 'Wat voelde je in je lichaam?'],
  ['pattern', 'Patroon', 'Onderliggend patroon'], ['need', 'Behoefte', 'Wat had je nodig?'], ['alt', 'Volgende keer', 'Hoe wil je de volgende keer reageren?', 'textarea']];
function trList() {
  const q = AC.trQ.toLowerCase(), all = D().triggers;
  const list = all.filter(t => (!AC.trEmo || (t.emotions || []).includes(AC.trEmo)) && (!q || ['situation', ...TR_F.map(f => f[0])].some(k => String(t[k] || '').toLowerCase().includes(q)))).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  return list.length ? list.map(t => `<article class="card card-pad tr-item"><div class="ch-top"><span class="eyebrow">${esc(fdate(t.date, { weekday: 'short', day: 'numeric', month: 'short' }))}${t.time ? ' · ' + esc(t.time) : ''}</span><span class="spacer"></span><span class="tr-int"><i style="width:${(+t.intensity || 0) * 10}%"></i></span><b class="tr-n">${esc(t.intensity)}</b></div>
    <b class="ac-ct">${esc(t.situation)}</b><dl class="tr-dl">${TR_F.map(([k, l]) => t[k] ? `<dt>${l}</dt><dd>${esc(t[k])}</dd>` : '').join('')}</dl>
    <div class="ac-meta">${(t.emotions || []).map(e => `<span class="badge">${esc(e)}</span>`).join('')}<span class="spacer"></span>${btn('tr-edit', 'Bewerk', { icon: 'edit', attrs: `data-id="${t.id}"` })}</div></article>`).join('') : empty(all.length ? 'Geen resultaten.' : 'Nog geen triggers.');
}
function vTriggers() {
  const all = D().triggers, wk = shift(today(), -6), top = k => tally(all, k).slice(0, 3).map(([v, n]) => `<span class="badge">${esc(v)} · ${n}</span>`).join('') || '–';
  return `${head('actrig', '04', 'Pulse Trigger Journal')}${bar(btn('tr-new', 'Trigger vastleggen', { cls: 'btn-primary', icon: 'plus' }))}
    <div class="stats ac-stats">${stat('Totaal', all.length, `${all.filter(t => t.date >= wk).length} afgelopen 7 dagen`)}${stat('Gem. intensiteit', all.length ? (all.reduce((s, t) => s + (+t.intensity || 0), 0) / all.length).toFixed(1) : '–')}</div>
    ${all.length ? `<section class="card card-pad"><div class="ns-h">${ic('acmap')} Inzichten</div><div class="tr-ins"><div><small>Meest gevoeld</small>${top('emotions')}</div><div><small>Terugkerende patronen</small>${top('pattern')}</div></div></section>` : ''}
    <label class="field ac-search">${ic('search')}<input id="acTrQ" type="search" placeholder="Zoeken" value="${esc(AC.trQ)}" aria-label="Zoeken" autocomplete="off"></label>
    ${chips('tr-emo', AC.trEmo, [['', 'Alle'], ...tally(all, 'emotions').map(([k, n]) => [k, k, n])])}<div class="ac-list" id="acTrList">${trList()}</div>`;
}
const trEdit = t => crud(D().triggers, t, { title: 'Trigger', def: { date: today(), time: new Date().toTimeString().slice(0, 5), intensity: 5, emotions: [] }, name: r => r.situation,
  fields: [{ k: 'situation', label: 'Trigger · wat gebeurde er?', req: true }, { k: 'date', label: 'Datum', type: 'date' }, { k: 'time', label: 'Tijd', type: 'time' },
    { k: 'emotions', label: 'Emoties', type: 'chips', options: EMOS }, { k: 'intensity', label: 'Intensiteit (0–10)', type: 'range', min: 0, max: 10, def: 5 },
    ...TR_F.map(([k, , label, type]) => ({ k, label, type, ...(k === 'pattern' ? { list: [...new Set([...tally(D().triggers, 'pattern').map(x => x[0]), ...PATS])] } : {}) }))] });

/* ===================== 05 · SHOCK BREAKDOWN TEMPLATE ===================== */
/* Sjabloon uit THP Tools › The Pulse Within week 3 ("De shock begrijpen"): een shockmoment ontleden en betekenis geven. */
const SB_F = [['moment', 'Het shockmoment', 'Wat was het shockmoment?'], ['fysiek', 'Je lichaam', 'Wat voelde je fysiek?'], ['mentaal', 'Je hoofd', 'Wat gebeurde er mentaal?'],
  ['sindsdien', 'Wat veranderde', 'Wat is er sindsdien veranderd?'], ['zin', 'Wat je nu zegt', 'Wat zou je nu tegen jezelf zeggen in dat moment?']];
const sbN = x => SB_F.filter(([k]) => filled((x.steps || {})[k])).length, sbP = x => pct(sbN(x), SB_F.length);
const sbOf = () => D().shocks.find(x => x.id === seg(3));
const sbName = x => label(x.title, ...Object.values(x.steps || {}), fdate(x.date));
const sbBadge = x => badge(x.status || 'Concept', x.status === 'Afgerond' ? 'accent' : 'grey');
function vShock() {
  if (seg(3)) {
    const x = sbOf(); if (!x) return notFound('acshock', '05', 'Shock Breakdown Template', 'Shock Breakdown', '#/academy/shock');
    const mo = D().moments.find(m => m.id === x.momentId);
    return `<div class="page-head app-head"><div class="eyebrow">${ic('acshock')} THP Tools · 05</div><textarea class="st-title" id="sbTitle" data-sb="title" rows="1" placeholder="Titel" aria-label="Titel">${esc(x.title)}</textarea></div>
      <div class="st-meta"><label class="st-ml">Datum <input type="date" data-sb="date" value="${esc(x.date)}"></label>
        <label class="st-ml">Moment <select data-sb="momentId"><option value="">— Geen —</option>${tlSorted().reverse().map(m => `<option value="${m.id}"${m.id === x.momentId ? ' selected' : ''}>${esc(fdate(m.date, SHORT))} · ${esc(m.type)} · ${esc(snip(m.title, 36))}</option>`).join('')}</select></label></div>
      <section class="card card-pad st-prog"><div class="ch-pn"><b id="sbN">${sbN(x)}</b><span>/ ${SB_F.length} vragen</span><span class="spacer"></span>${sbBadge(x)}<span class="hint st-saved" id="sbSaved">Opgeslagen</span></div>${meter(sbP(x), '', 'sbBar')}
        ${mo ? `<p class="hint st-mo">${ic('actime')} ${esc(mo.type)} · ${esc(mo.title)}</p>` : ''}</section>
      <ol class="st-steps sb-steps">${SB_F.map(([k, t, q], i) => `<li class="card card-pad st-step sb-step"><div class="st-h"><span class="st-i">${i + 1}</span><div><b>${t}</b><p class="hint">${q}</p></div></div><textarea data-sb="step" data-k="${k}" rows="${k === 'zin' ? 3 : 4}" aria-label="${q}">${esc((x.steps || {})[k] || '')}</textarea></li>`).join('')}</ol>
      <div class="btn-row wrap">${btn('sb-status', x.status === 'Afgerond' ? 'Terug naar concept' : 'Afronden', { cls: 'btn-primary', attrs: `data-id="${x.id}"` })}<a class="btn-outline" href="#/academy/shock">Alle breakdowns</a><span class="spacer"></span>${btn('sb-del', 'Verwijderen', { cls: 'btn-outline danger', icon: 'trash', attrs: `data-id="${x.id}"` })}</div>`;
  }
  const list = D().shocks.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.created - a.created), zin = list.filter(x => filled((x.steps || {}).zin));
  return `${head('acshock', '05', 'Shock Breakdown Template')}${bar(btn('sb-new', 'Nieuwe breakdown', { cls: 'btn-primary', icon: 'plus' }))}
    ${list.length ? `<div class="ac-grid">${list.map(x => `<a class="card card-pad ac-card" href="#/academy/shock/${x.id}"><div class="ch-top"><span class="eyebrow">${esc(fdate(x.date))}</span><span class="spacer"></span>${sbBadge(x)}</div>
      <b class="ac-ct">${esc(sbName(x))}</b><p class="ac-tx">${esc(snip((x.steps || {}).moment, 110))}</p>${meter(sbP(x), 'sm')}<small class="hint">${sbN(x)}/${SB_F.length} vragen</small></a>`).join('')}</div>` : empty('Nog geen shockmomenten ontleed.')}
    ${zin.length ? `<section class="card card-pad"><div class="ns-h">${ic('acshock')} Wat ik mezelf nu zeg <small>${zin.length}</small></div>${zin.map(x => `<a class="st-lesson" href="#/academy/shock/${x.id}">${quote(x.steps.zin)}<small class="hint">${esc(sbName(x))} · ${esc(fdate(x.date, SHORT))}</small></a>`).join('')}</section>` : ''}`;
}
function sbNew(m) {
  const x = { id: uid(), created: Date.now(), title: m ? m.title : '', date: m ? m.date : today(), momentId: m ? m.id : '', status: 'Concept', steps: m && m.desc ? { moment: m.desc } : {} };
  D().shocks.push(x); S(); location.hash = '#/academy/shock/' + x.id;
}
autosave('[data-sb]', 'sbSaved', el => {
  const x = sbOf(); if (!x) return false; const f = el.dataset.sb;
  if (f === 'step') { (x.steps = x.steps || {})[el.dataset.k] = el.value; const nn = document.getElementById('sbN'); if (nn) nn.textContent = sbN(x); document.getElementById('sbBar').style.width = sbP(x) + '%'; } else x[f] = el.value;
  x.updated = Date.now();
});

/* ===================== 06 · STORY REFLECTION PAGE ===================== */
const STEPS = [['ervaring', 'De ervaring', 'Wat gebeurde er? Beschrijf het zo feitelijk mogelijk.'], ['gevoel', 'Het gevoel', 'Wat voelde je toen, en wat voel je er nu bij?'],
  ['impact', 'De impact', 'Wat deed het met je, met je keuzes of met je relaties?'], ['betekenis', 'De betekenis', 'Wat zegt deze ervaring over wat jij belangrijk vindt?'],
  ['inzicht', 'Het inzicht', 'Wat begrijp je nu dat je eerst niet zag?'], ['les', 'De les', 'Vat je les samen in één zin.'], ['actie', 'De volgende stap', 'Wat ga je concreet anders doen?']];
const stN = s => STEPS.filter(([k]) => filled((s.steps || {})[k])).length, stP = s => pct(stN(s), STEPS.length);
const stOf = () => D().stories.find(s => s.id === seg(3));
const stBadge = s => badge(s.status || 'Concept', s.status === 'Afgerond' ? 'accent' : 'grey');
function vStory() {
  if (seg(3)) {
    const s = stOf(); if (!s) return notFound('acstory', '06', 'Story Reflection Page', 'Reflectie', '#/academy/story');
    const mo = D().moments.find(m => m.id === s.momentId);
    return `<div class="page-head app-head"><div class="eyebrow">${ic('acstory')} THP Tools · 06</div><textarea class="st-title" id="stTitle" data-st="title" rows="1" placeholder="Titel" aria-label="Titel">${esc(s.title)}</textarea></div>
      <div class="st-meta"><label class="st-ml">Datum <input type="date" data-st="date" value="${esc(s.date)}"></label>
        <label class="st-ml">Moment <select data-st="momentId"><option value="">— Geen —</option>${tlSorted().reverse().map(m => `<option value="${m.id}"${m.id === s.momentId ? ' selected' : ''}>${esc(fdate(m.date, SHORT))} · ${esc(snip(m.title, 40))}</option>`).join('')}</select></label></div>
      <section class="card card-pad st-prog"><div class="ch-pn"><b id="stN">${stN(s)}</b><span>/ ${STEPS.length} stappen</span><span class="spacer"></span>${stBadge(s)}<span class="hint st-saved" id="stSaved">Opgeslagen</span></div>${meter(stP(s), '', 'stBar')}
        ${mo ? `<p class="hint st-mo">${ic('actime')} ${esc(mo.type)} · ${esc(mo.title)}</p>` : ''}</section>
      <ol class="st-steps">${STEPS.map(([k, t, q], i) => `<li class="card card-pad st-step"><div class="st-h"><span class="st-i">${i + 1}</span><div><b>${t}</b><p class="hint">${q}</p></div></div><textarea data-st="step" data-k="${k}" rows="${k === 'les' ? 2 : 4}" aria-label="${t}">${esc((s.steps || {})[k] || '')}</textarea></li>`).join('')}</ol>
      <div class="btn-row wrap">${btn('st-status', s.status === 'Afgerond' ? 'Terug naar concept' : 'Afronden', { cls: 'btn-primary', attrs: `data-id="${s.id}"` })}<a class="btn-outline" href="#/academy/story">Alle reflecties</a><span class="spacer"></span>${btn('st-del', 'Verwijderen', { cls: 'btn-outline danger', icon: 'trash', attrs: `data-id="${s.id}"` })}</div>`;
  }
  const list = D().stories.slice().sort((x, y) => (y.date || '').localeCompare(x.date || '') || y.created - x.created), les = list.filter(s => filled((s.steps || {}).les));
  return `${head('acstory', '06', 'Story Reflection Page')}${bar(btn('st-new', 'Nieuwe reflectie', { cls: 'btn-primary', icon: 'plus' }))}
    ${list.length ? `<div class="ac-grid">${list.map(s => `<a class="card card-pad ac-card" href="#/academy/story/${s.id}"><div class="ch-top"><span class="eyebrow">${esc(fdate(s.date))}</span><span class="spacer"></span>${stBadge(s)}</div>
      <b class="ac-ct">${esc(stName(s))}</b><p class="ac-tx">${esc(snip((s.steps || {}).ervaring, 110))}</p>${meter(stP(s), 'sm')}<small class="hint">${stN(s)}/${STEPS.length} stappen</small></a>`).join('')}</div>` : empty('Nog geen reflecties.')}
    ${les.length ? `<section class="card card-pad"><div class="ns-h">${ic('acstar')} Mijn lessen <small>${les.length}</small></div>${les.map(s => `<a class="st-lesson" href="#/academy/story/${s.id}">${quote(s.steps.les)}<small class="hint">${esc(stName(s))} · ${esc(fdate(s.date, SHORT))}</small></a>`).join('')}</section>` : ''}`;
}
function stNew(m) {
  const s = { id: uid(), created: Date.now(), title: m ? m.title : '', date: m ? m.date : today(), momentId: m ? m.id : '', status: 'Concept', steps: m ? { ervaring: m.desc || '', les: m.lesson || '' } : {} };
  D().stories.push(s); S(); location.hash = '#/academy/story/' + s.id;
}
autosave('[data-st]', 'stSaved', el => {
  const s = stOf(); if (!s) return false; const f = el.dataset.st;
  if (f === 'step') { (s.steps = s.steps || {})[el.dataset.k] = el.value; const nn = document.getElementById('stN'); if (nn) nn.textContent = stN(s); document.getElementById('stBar').style.width = stP(s) + '%'; } else s[f] = el.value;
  if (f === 'title') { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }
  s.updated = Date.now(); if (el.tagName === 'SELECT') setTimeout(render);
});

/* ===================== 06 · DAILY REFLECTION ===================== */
const dayNr = iso => { const [y, m, d] = iso.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5); };
const dlyIndex = iso => (dayNr(iso) % DAILY.length + DAILY.length) % DAILY.length;
const answered = e => !!e && (e.a || []).some(filled);
const kept = e => answered(e) || !!(e && e.fav);
const dlyEntry = k => { const d = D().daily; return d[k] = d[k] || { i: dlyIndex(k), a: [] }; };
const dlyTidy = k => { const d = D().daily; if (!kept(d[k])) delete d[k]; };
function vDaily() {
  const t0 = today(), iso = /^\d{4}-\d\d-\d\d$/.test(seg(3)) && seg(3) < t0 ? seg(3) : t0, tx = DAILY[dlyIndex(iso)], e = D().daily[iso] || {}, isT = iso === t0, dd = D().daily;
  const arch = Object.keys(dd).filter(k => kept(dd[k])).sort().reverse();
  let streak = 0; for (let d = answered(dd[t0]) ? t0 : shift(t0, -1); answered(dd[d]); d = shift(d, -1)) streak++;
  const nav = (n, l, i) => `<a class="btn-outline btn-sm sq" href="#/academy/daily/${shift(iso, n)}" aria-label="${l}">${ic(i)}</a>`;
  return `${head('acday', '07', 'Daily Reflection')}
    <div class="dly-nav">${nav(-1, 'Vorige dag', 'left')}<b class="dly-date">${isT ? 'Vandaag · ' : ''}${esc(fdate(iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase()))}</b>${isT ? '<span class="btn-sm sq"></span>' : nav(1, 'Volgende dag', 'chev')}</div>
    ${isT ? '' : `<div class="btn-row dly-back"><a class="btn-ghost btn-sm" href="#/academy/daily">Naar vandaag</a></div>`}
    <article class="card card-pad dly-card"><div class="ch-top"><span class="eyebrow-accent">${esc(tx.thema)}</span><span class="spacer"></span><span class="hint">${dlyIndex(iso) + 1}/${DAILY.length}</span>
      ${btn('dly-fav', ic('acstar'), { cls: 'icon-btn dly-fav' + (e.fav ? ' on' : ''), attrs: `data-d="${iso}" aria-pressed="${!!e.fav}" aria-label="Favoriet"` })}</div><h2 class="dly-t">${esc(tx.titel)}</h2><p class="dly-tx">${esc(tx.tekst)}</p></article>
    <ol class="dly-qs">${tx.vragen.map((q, i) => `<li class="card card-pad"><label><b>${esc(q)}</b><textarea data-dly="${iso}" data-i="${i}" rows="3" placeholder="Jouw antwoord">${esc((e.a || [])[i] || '')}</textarea></label></li>`).join('')}</ol>
    <p class="hint dly-saved" id="dlySaved">Opgeslagen</p>
    <div class="stats ac-stats">${stat('Reeks', streak, plural(streak, 'dag', 'dagen') + ' op rij')}${stat('Gereflecteerd', arch.filter(k => answered(dd[k])).length, 'dagen totaal')}</div>
    <section class="card card-pad"><div class="ns-h">${ic('history')} Archief <small>${arch.length}</small></div>
      ${arch.length ? arch.slice(0, 60).map(k => { const t = DAILY[dlyIndex(k)], first = (dd[k].a || []).find(filled); return `<a class="row-item dly-arch" href="#/academy/daily/${k}"><div class="ri-main"><div class="ri-t">${dd[k].fav ? ic('acstar', 'dly-st') : ''}${esc(t.titel)}</div><div class="hint">${esc(fdate(k, SHORT))} · ${esc(t.thema)}${first ? ' · ' + esc(snip(first, 60)) : ''}</div></div>${ic('chev')}</a>`; }).join('') : empty('Nog geen reflecties.')}</section>`;
}
autosave('[data-dly]', 'dlySaved', el => { const k = el.dataset.dly, en = dlyEntry(k); en.a[+el.dataset.i] = el.value; en.ts = Date.now(); dlyTidy(k); });

/* ===================== Hub + klikken ===================== */
/* Kaarten v2: elke tool-regel geeft [tekst, procent|null]; een balkje alleen waar een verhouding zinvol is. */
const pctOf = (a, b) => b ? Math.round(a / b * 100) : 0;
const doneOf = (list, word, empty) => { const d = list.filter(x => x.status === 'Afgerond').length; return list.length ? [`${d}/${list.length} ${word}`, pctOf(d, list.length)] : [empty, null]; };
const dlyStreak = () => { const dd = D().daily, t0 = today(); let n = 0; for (let d = answered(dd[t0]) ? t0 : shift(t0, -1); answered(dd[d]); d = shift(d, -1)) n++; return n; };
const TOOLS = [
  ['map', '01', 'Pulse Mapping', 'acmap', vMap, () => [plural(D().maps.length, 'map', 'maps'), null]],
  ['challenges', '02', 'Challenges', 'acchal', vChallenges, () => { const a = chAll(), d = a.filter(c => chSt(c.id).s === 'Voltooid').length, p = pctOf(d, a.length); return [`${d}/${a.length} voltooid · ${p}%`, p]; }],
  ['timeline', '03', 'Moment Timeline', 'actime', vTimeline, () => [plural(D().moments.length, 'moment', 'momenten'), null]],
  ['triggers', '04', 'Pulse Trigger Journal', 'actrig', vTriggers, () => { const t = D().triggers, wk = shift(today(), -6), w = t.filter(x => x.date >= wk).length; return [plural(t.length, 'trigger', 'triggers') + (w ? ` · ${w} deze week` : ''), null]; }],
  ['shock', '05', 'Shock Breakdown Template', 'acshock', vShock, () => doneOf(D().shocks, 'afgerond', '0 breakdowns')],
  ['story', '06', 'Story Reflection Page', 'acstory', vStory, () => doneOf(D().stories, 'afgerond', '0 reflecties')],
  ['daily', '07', 'Daily Reflection', 'acday', vDaily, () => { const n = dlyStreak(); return [(answered(D().daily[today()]) ? 'Vandaag ✓' : 'Vandaag open') + (n ? ` · ${n} d reeks` : ''), null]; }]
].map(([k, nr, name, icon, view, line]) => ({ k, nr, name, icon, view, line }));
/* Eén kaart: host-klassen .thp-tile/.hub-tile + .ac-card (academy.css). icon = svg-html; nr = '01'…'07' (subtiel); p = 0–100 of null (geen balkje). */
const card = ({ href, icon, name, sub = '', nr = '', p = null, attrs = '' }) => `<a class="thp-tile hub-tile ac-card" href="${href}"${attrs}>`
  + `<span class="thp-tile__icon">${icon}</span>${nr ? `<span class="ac-nr" aria-hidden="true">${nr}</span>` : ''}<span class="thp-tile__label">${esc(name)}</span>`
  + `<span class="thp-tile__sub" data-line>${esc(sub)}</span><span class="ac-prog${p == null ? ' is-off' : ''}" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, +p || 0))}%"></i></span></a>`;
const toolCards = () => `<div class="thp-grid hub-grid ac-hub">${TOOLS.map(t => { let l = ['', null]; try { l = t.line(); } catch (e) {}
  return card({ href: `#/academy/${t.k}`, icon: ic(t.icon), name: t.name, sub: l[0], nr: t.nr, p: l[1], attrs: ` data-app="ac-${t.k}"` }); }).join('')}</div>`;
const vHub = () => `<div class="page-head app-head"><h1 class="h1">THP Academy</h1></div><div class="hub-sec"><span>Courses</span></div><div class="thp-grid ac-courses">${(() => { let n = null; try { n = JSON.parse(localStorage.getItem('thp-courses-cache-v1')).n; } catch (e) {} let k = null; try { k = JSON.parse(localStorage.getItem('thp-lessen-cache-v1')).n; } catch (e) {} return `<a class="thp-tile thp-tile--wide" href="#/academy/courses" data-app="courses"><span class="thp-tile__icon">${ic('academy')}</span><span class="thp-tile__label">Courses</span>${n == null ? '' : `<span class="thp-tile__sub">${n + (n === 1 ? ' course' : ' courses')}</span>`}</a><a class="thp-tile thp-tile--wide" href="#/lessen" data-app="lessen"><span class="thp-tile__icon">${ic('edit')}</span><span class="thp-tile__label">Lesmanager</span>${k == null ? '' : `<span class="thp-tile__sub">${k + (k === 1 ? ' les' : ' lessen')}</span>`}</a>`; })()}</div><div class="hub-sec"><span>THP Tools</span></div>${toolCards()}`;

const FILTER = { 'ch-tab': 'chTab', 'ch-cat': 'chCat', 'tl-tab': 'tlType', 'tr-emo': 'trEmo' };
const byId = (list, id) => list.find(x => x.id === id);
const ACT = {
  'pm-new': () => pmEditMap(null), 'pm-edit': () => pmEditMap(pmMap()), 'pm-add': b => { const m = pmMap(); m && pmEditNode(m, null, b.dataset.t); },
  'pm-node': (b, id) => { const m = pmMap(), n = m && byId(m.nodes, id); n && pmEditNode(m, n); }, 'pm-connect': () => { AC.connect = !AC.connect; AC.from = null; render(); },
  'ch-set': (b, id) => { chSet(id, b.dataset.s); S(); render(); }, 'ch-done': (b, id) => chDone(byId(chAll(), id)), 'ch-open': (b, id) => chOpen(byId(chAll(), id)), 'ch-new': chNew,
  'ch-unhide': () => { D().chall.hidden = []; S(); render(); },
  'ch-random': () => { const p = chAll().filter(c => chSt(c.id).s === 'Nieuw' && (AC.chCat === 'Alle' || c.cat === AC.chCat)); p.length ? chOpen(p[Math.floor(Math.random() * p.length)]) : ui().alert({ title: 'Challenges', message: 'Geen nieuwe challenges in deze selectie.' }); },
  'tl-new': () => tlEdit(null), 'tl-edit': (b, id) => tlEdit(byId(D().moments, id)),
  'tl-story': (b, id) => { const m = byId(D().moments, id), ex = D().stories.find(s => s.momentId === id); if (ex) location.hash = '#/academy/story/' + ex.id; else if (m) stNew(m); },
  'tl-shock': (b, id) => { const m = byId(D().moments, id), ex = D().shocks.find(x => x.momentId === id); if (ex) location.hash = '#/academy/shock/' + ex.id; else if (m) sbNew(m); },
  'sb-new': () => sbNew(null),
  'sb-status': (b, id) => { const x = byId(D().shocks, id); x.status = x.status === 'Afgerond' ? 'Concept' : 'Afgerond'; x.updated = Date.now(); S(); render(); },
  'sb-del': async (b, id) => { const x = byId(D().shocks, id); if (x && await ask('Shock Breakdown verwijderen?', `“${sbName(x)}” wordt verwijderd. Dit kun je niet ongedaan maken.`)) { rm(D().shocks, x); S(); location.hash = '#/academy/shock'; } },
  'tr-new': () => trEdit(null), 'tr-edit': (b, id) => trEdit(byId(D().triggers, id)), 'st-new': () => stNew(null),
  'st-status': (b, id) => { const s = byId(D().stories, id); s.status = s.status === 'Afgerond' ? 'Concept' : 'Afgerond'; s.updated = Date.now(); S(); render(); },
  'st-del': async (b, id) => { const s = byId(D().stories, id); if (s && await ask('Reflectie verwijderen?', `“${stName(s)}” wordt verwijderd. Dit kun je niet ongedaan maken.`)) { rm(D().stories, s); S(); location.hash = '#/academy/story'; } },
  'dly-fav': b => { const k = b.dataset.d, en = dlyEntry(k); en.fav = !en.fav; dlyTidy(k); S(); render(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ac]'); if (!b) return; const a = b.dataset.ac;
  if (FILTER[a]) { AC[FILTER[a]] = b.dataset.v; render(); } else if (ACT[a]) ACT[a](b, b.dataset.id);
});
document.addEventListener('input', e => { if (e.target.id === 'acTrQ') { AC.trQ = e.target.value; document.getElementById('acTrList').innerHTML = trList(); } });

/* Fallback zolang THP.ui / THPM.ui er niet is: kleine themed sheet (Promise), focus-trap, Esc/achtergrond = annuleren, safe-area. Gedeeld via window.THP_UI_FB. */
function thpUiFallback() {
  if (window.THP_UI_FB) return window.THP_UI_FB;
  const css = '.thp-dlg{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.45);opacity:0;transition:opacity .15s}.thp-dlg.open{opacity:1}'
    + '.thp-dlg>div{width:100%;max-width:480px;background:var(--bg,#FFF);color:var(--text,#000);border-radius:20px 20px 0 0;padding:20px 16px calc(16px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 30px rgba(0,0,0,.2);transform:translateY(24px);transition:transform .2s;font:15px/1.45 var(--body,system-ui,sans-serif)}.thp-dlg.open>div{transform:none}'
    + '.thp-dlg h3{margin:0 0 6px;font:600 18px/1.25 var(--display,inherit)}.thp-dlg p{margin:0 0 16px;color:var(--sec,rgba(0,0,0,.7));white-space:pre-wrap}.thp-dlg p:empty{display:none}'
    + '.thp-dlg input{display:block;width:100%;box-sizing:border-box;min-height:48px;margin:0 0 16px;padding:0 14px;border-radius:12px;border:1px solid var(--line,#F2F2F2);background:var(--bg,#FFF);color:inherit;font:inherit;font-size:16px}'
    + '.thp-dlg footer{display:flex;gap:8px}.thp-dlg button{flex:1;min-height:48px;border-radius:12px;border:1px solid var(--line,#F2F2F2);background:var(--panel,#F2F2F2);color:inherit;font:inherit;font-weight:700;cursor:pointer;touch-action:manipulation}'
    + '.thp-dlg .ok{background:var(--text,#000);border-color:transparent;color:var(--bg,#FFF)}.thp-dlg .ok.danger{font-weight:800}.thp-dlg button:active{transform:scale(.98)}'
    + '.thp-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483001;padding:10px 16px;border-radius:99px;background:var(--text,#000);color:var(--bg,#FFF);font-weight:700;pointer-events:none}'
    + '@media (min-width:600px){.thp-dlg{align-items:center}.thp-dlg>div{border-radius:20px}}@media (prefers-reduced-motion:reduce){.thp-dlg,.thp-dlg>div{transition:none}}';
  const style = () => { if (!document.getElementById('thp-dlg-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'thp-dlg-css', textContent: css })); };
  const open = ({ title = '', message = '', confirm = 'OK', cancel = 'Annuleren', danger = false, input = null }) => new Promise(res => {
    style();
    const prev = document.activeElement, w = document.createElement('div'), no = input != null ? null : false;
    w.className = 'thp-dlg';
    w.innerHTML = `<div role="alertdialog" aria-modal="true" aria-labelledby="thpDlgT" aria-describedby="thpDlgM"><h3 id="thpDlgT"></h3><p id="thpDlgM"></p>${input != null ? '<input>' : ''}<footer>${cancel ? '<button type="button" class="no"></button>' : ''}<button type="button" class="ok${danger ? ' danger' : ''}"></button></footer></div>`;
    w.querySelector('h3').textContent = title; w.querySelector('p').textContent = message; w.querySelector('.ok').textContent = confirm;
    if (cancel) w.querySelector('.no').textContent = cancel;
    const inp = w.querySelector('input'); if (inp) inp.value = input;
    (document.querySelector('dialog[open]') || document.body).append(w);   // binnen een open <dialog> blijft hij boven de top layer
    const done = v => { document.removeEventListener('keydown', key, true); w.classList.remove('open'); setTimeout(() => w.remove(), 160); if (prev && prev.focus) prev.focus(); res(v); };
    const ok = () => done(inp ? inp.value : true);
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(no); }
      else if (e.key === 'Enter' && e.target === inp) { e.preventDefault(); ok(); }
      else if (e.key === 'Tab') { const f = [...w.querySelectorAll('input,button')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    };
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('.no')) done(no); else if (e.target.closest('.ok')) ok(); });
    document.addEventListener('keydown', key, true);
    requestAnimationFrame(() => w.classList.add('open'));
    (inp || (danger && w.querySelector('.no')) || w.querySelector('.ok')).focus();
  });
  const opt = o => typeof o === 'string' ? { message: o } : o || {};
  return (window.THP_UI_FB = {
    confirm: o => open(opt(o)),
    alert: o => open({ confirm: 'OK', ...opt(o), cancel: '' }).then(() => undefined),
    prompt: o => open({ ...opt(o), input: opt(o).value || '' }),
    toast: m => { style(); const t = Object.assign(document.createElement('div'), { className: 'thp-toast', textContent: m }); t.setAttribute('role', 'status'); document.body.append(t); setTimeout(() => t.remove(), 2400); }
  });
}
window.ACADEMY = {
  view: () => { const t = TOOLS.find(x => x.k === seg(2)); setTimeout(() => { ['stTitle', 'sbTitle'].forEach(i => { const el = document.getElementById(i); if (el) el.style.height = el.scrollHeight + 'px'; }); }); return t ? t.view() : vHub(); },
  data: D, norm, toRows, fromRows, card, chAll, chSt, dlyIndex, shift, today, tools: TOOLS, daily: DAILY, challenges: CHALL
};
})();
/* range value label (no inline handlers: CSP) */
document.addEventListener('input', e => { const r = e.target.closest && e.target.closest('[data-ac-range]'); if (r && r.previousElementSibling) r.previousElementSibling.value = r.value; });
