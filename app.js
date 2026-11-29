'use strict';
/* ===== Static model ===== */
const PILLARS = [
  { id: 'academy', name: 'THP Academy', sub: 'Learn · Develop', color: 'var(--academy)', module: '03' },
  { id: 'lifestyle', name: 'THP Lifestyle', sub: 'Live · Grow', color: 'var(--lifestyle)', module: '04' },
  { id: 'movement', name: 'THP Movement', sub: 'Connect · Experience', color: 'var(--movement)', module: '05' },
  { id: 'apparel', name: 'THP Apparel', sub: 'Fashion · Express', color: 'var(--apparel)', module: '06' }
];
const DATABASES = [
  { id: 'brand', name: 'Brand Database', stores: 'Brand information', cols: ['m01'] },
  { id: 'pillar', name: 'Pillar Database', stores: 'Four pillars', cols: ['m02', 'm03', 'm04', 'm05', 'm06'] },
  { id: 'project', name: 'Project Database', stores: 'Projects', cols: ['projects'] },
  { id: 'task', name: 'Task Database', stores: 'Tasks', cols: ['tasks'] },
  { id: 'content', name: 'Content Database', stores: 'Content', cols: ['m07'] },
  { id: 'knowledge', name: 'Knowledge Database', stores: 'Official information', cols: ['knowledge', 'm13'] },
  { id: 'file', name: 'Document & File Database', stores: 'Files', cols: ['files'] },
  { id: 'strategy', name: 'Strategy Database', stores: 'Goals & plans', cols: ['m12'] },
  { id: 'archive', name: 'Archive Database', stores: 'Historical information', cols: ['m14'] }
];
const MODULES = [
  { id: '00', name: 'Command Dashboard', fn: 'Central overview', db: null, desc: 'The central overview of Project THP: key numbers, pillars, databases and task status at a glance.' },
  { id: '01', name: 'Brand Center', fn: 'Brand identity', db: 'brand', desc: 'Everything that defines The Heart Pulse brand: mission, voice, logo, colours, typography and brand rules.' },
  { id: '02', name: 'Ecosystem Center', fn: 'Four pillars', db: 'pillar', desc: 'How the four THP pillars — Academy, Lifestyle, Movement and Apparel — connect into one ecosystem.' },
  { id: '03', name: 'Academy Center', fn: 'Courses & education', db: 'pillar', pillar: 'academy', desc: 'THP Academy: courses, programs, lessons and educational content. Learn · Develop.' },
  { id: '04', name: 'Lifestyle Center', fn: 'Personal development', db: 'pillar', pillar: 'lifestyle', desc: 'THP Lifestyle: personal development, habits, routines and growth. Live · Grow.' },
  { id: '05', name: 'Movement Center', fn: 'Community & experiences', db: 'pillar', pillar: 'movement', desc: 'THP Movement: community, events and shared experiences. Connect · Experience.' },
  { id: '06', name: 'Apparel Center', fn: 'Fashion & PULSE', db: 'pillar', pillar: 'apparel', desc: 'THP Apparel: the PULSE fashion line, collections, drops and products. Fashion · Express.' },
  { id: '07', name: 'Content Studio', fn: 'Content & marketing', db: 'content', desc: 'Plan and track content and marketing: posts, campaigns, videos and channels.' },
  { id: '08', name: 'Project Management', fn: 'Project development', db: 'project', desc: 'Develop and track projects per pillar, with status and progress.' },
  { id: '09', name: 'Task Manager', fn: 'Tasks & deadlines', db: 'task', desc: 'Kanban board for all THP tasks: Backlog → Planned → In Progress → Review → Completed.' },
  { id: '10', name: 'THP Knowledge Center', fn: 'Central knowledge', db: 'knowledge', desc: 'The single source of truth for official THP information, with a clear status per entry.' },
  { id: '11', name: 'File Center', fn: 'Files & documents', db: 'file', desc: 'Register of all files and documents by category (metadata and links only).' },
  { id: '12', name: 'Strategy & Planning', fn: 'Goals & roadmap', db: 'strategy', desc: 'Goals, milestones and the roadmap for Project THP.' },
  { id: '13', name: 'Quality Control', fn: 'Quality & consistency', db: 'knowledge', desc: 'Checks and checklists that keep the brand, content and products consistent.' },
  { id: '14', name: 'Settings & Archive', fn: 'Settings & history', db: 'archive', desc: 'App settings, data backup and the history archive.' }
];
const TASK_STATUSES = ['Backlog', 'Planned', 'In Progress', 'Review', 'Completed'];
const INFO_STATUSES = ['Final', 'Approved', 'Draft', 'Archived', 'Deprecated'];
const FILE_CATS = ['Designs', 'Documents', 'Information', 'Media', 'Templates', 'Archive'];
const PROJECT_STATUSES = ['Idea', 'Planned', 'Active', 'On Hold', 'Completed'];
const ITEM_STATUSES = ['Draft', 'Active', 'Done'];
const G = 'var(--accent-text)', G2 = 'var(--accent2)', W = 'var(--text)', M = 'var(--mute)';
const STATUS_COLOR = { Final: G, Approved: G2, Draft: W, Archived: M, Deprecated: M,
  Backlog: M, Planned: W, 'In Progress': G2, Review: W, Completed: G,
  Idea: M, Active: G2, 'On Hold': M, Done: G };
const pillarOpts = [['', '— None —'], ...PILLARS.map(p => [p.id, p.name])];

/* ===== Schemas ===== */
const SCHEMAS = {
  tasks: { label: 'Task', fields: [
    { k: 'title', label: 'Title', type: 'text', req: true },
    { k: 'desc', label: 'Description', type: 'textarea' },
    { k: 'status', label: 'Status', type: 'select', options: TASK_STATUSES },
    { k: 'deadline', label: 'Deadline', type: 'date' },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts }] },
  knowledge: { label: 'Knowledge entry', fields: [
    { k: 'title', label: 'Title', type: 'text', req: true },
    { k: 'body', label: 'Content', type: 'textarea' },
    { k: 'status', label: 'Status', type: 'select', options: INFO_STATUSES },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts }] },
  files: { label: 'File', fields: [
    { k: 'title', label: 'File name', type: 'text', req: true },
    { k: 'category', label: 'Category', type: 'select', options: FILE_CATS },
    { k: 'link', label: 'Link / location', type: 'text' },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts },
    { k: 'notes', label: 'Notes', type: 'textarea' }] },
  projects: { label: 'Project', fields: [
    { k: 'title', label: 'Project name', type: 'text', req: true },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts },
    { k: 'status', label: 'Status', type: 'select', options: PROJECT_STATUSES },
    { k: 'progress', label: 'Progress (%)', type: 'number', min: 0, max: 100 },
    { k: 'deadline', label: 'Deadline', type: 'date' },
    { k: 'notes', label: 'Notes', type: 'textarea' }] },
  item: { label: 'Item', fields: [
    { k: 'title', label: 'Title', type: 'text', req: true },
    { k: 'notes', label: 'Notes', type: 'textarea' },
    { k: 'status', label: 'Status', type: 'select', options: ITEM_STATUSES },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts }] }
};
const schemaFor = col => SCHEMAS[col] || SCHEMAS.item;

/* ===== Storage ===== */
const KEY = 'thp-command-center-v3';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);
function seed() {
  const t = (title, status, pillar, deadline = '') => ({ id: uid(), title, status, pillar, deadline, desc: '', created: Date.now() });
  return {
    v: 3,
    tasks: [t('Finalize THP brand guide', 'In Progress', '', ''), t('Outline first Academy course', 'Planned', 'academy'),
      t('Plan first Movement meetup', 'Backlog', 'movement'), t('Design PULSE drop #1', 'Review', 'apparel'), t('Set up Command Center', 'Completed', '')],
    knowledge: [{ id: uid(), title: 'Core System Principle', body: 'ONE COMMAND CENTER · ONE KNOWLEDGE BASE · ONE CONNECTED ECOSYSTEM', status: 'Final', pillar: '', created: Date.now() },
      { id: uid(), title: 'Tagline', body: 'Live the Moment. Embrace the Shock. Feel the Pulse.', status: 'Approved', pillar: '', created: Date.now() }],
    files: [{ id: uid(), title: 'THP logo pack', category: 'Designs', link: '', pillar: '', notes: '', created: Date.now() }],
    projects: [{ id: uid(), title: 'Launch PULSE collection', pillar: 'apparel', status: 'Active', progress: 30, deadline: '', notes: '', created: Date.now() },
      { id: uid(), title: 'THP Academy pilot', pillar: 'academy', status: 'Planned', progress: 10, deadline: '', notes: '', created: Date.now() }],
    items: {}
  };
}
let state;
try { state = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { state = seed(); }
state.items = state.items || {};
['tasks', 'knowledge', 'files', 'projects'].forEach(k => { state[k] = state[k] || []; });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { alert('Could not save: ' + e.message); } };
save();
function getCol(col) {
  if (col.startsWith('m')) { return state.items[col] = state.items[col] || []; }
  return state[col];
}
const ui = { kFilter: 'All', fFilter: 'All', q: '' };

/* ===== Helpers ===== */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pillarById = id => PILLARS.find(p => p.id === id);
const dbById = id => DATABASES.find(d => d.id === id);
const chip = (txt, color) => `<span class="chip c" style="--c:${color}">${esc(txt)}</span>`;
const statusChip = s => s ? chip(s, STATUS_COLOR[s] || M) : '';
const pillarChip = id => { const p = pillarById(id); return p ? chip(p.name.replace('THP ', ''), p.color) : ''; };
const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const isOverdue = t => t.deadline && t.status !== 'Completed' && t.deadline < today();
const dbCount = db => db.cols.reduce((n, c) => n + getCol(c).length, 0);

/* ===== Safety net: never leave a blank screen ===== */
function showFatal(err) {
  const el = document.getElementById('app'); if (!el) return;
  el.innerHTML = `<div class="card"><b>Something went wrong.</b><p class="desc">${esc(err && err.message || err)}</p><button class="btn sm" data-act="hard-reload">↻ Refresh app</button></div>`;
}
async function hardReload() {
  try { if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) {}
  try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) {}
  location.reload();
}

/* ===== Navigation ===== */
function buildDrawer() {
  $('#drawerNav').innerHTML = MODULES.map(m => `<a href="#/m/${m.id}" data-mod="${m.id}"><b>${m.id}</b><span>${esc(m.name)}</span></a>`).join('');
}
const openDrawer = o => { $('#drawer').classList.toggle('open', o); $('#scrim').classList.toggle('show', o); $('#drawer').setAttribute('aria-hidden', String(!o)); };
$('#menuBtn').onclick = () => openDrawer(true);
$('#moreTab').onclick = e => { e.preventDefault(); openDrawer(true); };
$('#closeDrawer').onclick = $('#scrim').onclick = () => openDrawer(false);

function currentModule() {
  const m = location.hash.match(/#\/m\/(\d\d)/);
  return MODULES.find(x => x.id === (m && m[1])) || MODULES[0];
}
function render() {
  const mod = currentModule();
  document.querySelectorAll('#drawerNav a').forEach(a => a.classList.toggle('active', a.dataset.mod === mod.id));
  const tabs = ['00', '09', '08', '10'];
  document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === mod.id || (a.id === 'moreTab' && !tabs.includes(mod.id))));
  const views = { '00': viewDashboard, '02': viewEcosystem, '08': viewProjects, '09': viewTasks, '10': viewKnowledge, '11': viewFiles, '14': viewSettings };
  try { $('#app').innerHTML = (views[mod.id] || viewGeneric)(mod); }
  catch (err) { showFatal(err); return; }
  document.title = `${mod.name} · THP Command Center`;
}
function header(mod, actions = '') {
  const db = mod.db ? dbById(mod.db) : null;
  return `<div class="ph"><div class="ph-t"><span class="num">${mod.id}</span><h1>${esc(mod.name)}</h1></div>${actions}</div>
  <p class="desc">${esc(mod.desc)}${db ? ` <span class="chip c" style="--c:var(--accent-text)">${esc(db.name)}</span>` : ''}</p>`;
}
const addBtn = (col, label = '+ Add', extra = '') => `<button class="btn sm" data-act="add" data-col="${col}" ${extra}>${label}</button>`;
const editBtn = (col, id) => `<button class="ib" data-act="edit" data-col="${col}" data-id="${id}" aria-label="Edit">✎</button>`;

/* ===== Views ===== */
function viewDashboard() {
  const counts = TASK_STATUSES.map(s => state.tasks.filter(t => t.status === s).length);
  const overdue = state.tasks.filter(isOverdue).length;
  return `<section class="dash-head"><span class="logo logo-mark" aria-hidden="true"></span><div class="dh-txt"><h1 class="sr-only">THP – The Heart Pulse</h1>
    <span class="logo logo-wordmark" aria-hidden="true"></span><div class="tag">Live the Moment. Embrace the Shock. Feel the Pulse.</div></div></section>
  <div class="stats">${[[15, 'Modules'], [9, 'Databases'], [4, 'Pillars'], [1, 'Ecosystem']].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('')}</div>
  <div class="sec"><span>Pillars</span></div>
  <div class="pills">${PILLARS.map(p => `<a class="chip c pill" style="--c:${p.color}" href="#/m/${p.module}">${esc(p.name.replace('THP ', ''))} <small>${esc(p.sub)}</small></a>`).join('')}</div>
  <div class="sec"><span>Tasks</span><a href="#/m/09">Board ›</a></div>
  <a class="srow" href="#/m/09">${TASK_STATUSES.map((s, i) => `<div><b style="color:${STATUS_COLOR[s]}">${counts[i]}</b><span>${s}</span></div>`).join('')}</a>
  ${overdue ? `<p class="warn">⚠ ${overdue} overdue task${overdue > 1 ? 's' : ''}</p>` : ''}
  <div class="sec"><span>Modules</span></div>
  <div class="rows">${MODULES.slice(1).map(m => `<a class="r" href="#/m/${m.id}"><span class="num">${m.id}</span><span class="r-t">${esc(m.name)}</span><span class="r-m">${esc(m.fn)}</span><span class="chev">›</span></a>`).join('')}</div>
  <details class="rows dbs"><summary>Central databases <span class="r-m">${DATABASES.length}</span></summary>
    ${DATABASES.map(d => `<div class="r"><span class="r-t">${esc(d.name)}</span><span class="r-m">${esc(d.stores)}</span><span class="cnt">${dbCount(d)}</span></div>`).join('')}</details>
  <p class="principle">One command center · One knowledge base · One connected ecosystem</p>`;
}
function pillarRows() {
  return `<div class="rows">${PILLARS.map(p => {
    const n = state.tasks.filter(t => t.pillar === p.id).length + state.projects.filter(t => t.pillar === p.id).length;
    return `<a class="r" href="#/m/${p.module}"><span class="dot" style="background:${p.color}"></span><span class="r-t">${esc(p.name)}</span><span class="r-m">${esc(p.sub)}</span><span class="cnt">${n}</span><span class="chev">›</span></a>`;
  }).join('')}</div>`;
}
function viewEcosystem(mod) {
  return header(mod) + `<div class="sec"><span>The four pillars</span></div>${pillarRows()}` + itemList('m02', mod);
}
function viewTasks(mod) {
  const cols = TASK_STATUSES.map((s, i) => {
    const tasks = state.tasks.filter(t => t.status === s);
    return `<div class="col" data-drop="${esc(s)}"><div class="col-head"><span style="color:${STATUS_COLOR[s]}">${s}</span><span class="cnt">${tasks.length}</span>
      <button class="ib" data-act="add" data-col="tasks" data-preset-status="${esc(s)}" aria-label="Add to ${esc(s)}">+</button></div>
      ${tasks.map(t => `<div class="tcard" draggable="true" data-drag="${t.id}">
        <div class="tc-top"><span class="tc-t">${esc(t.title)}</span>${editBtn('tasks', t.id)}</div>
        <div class="tc-b">${pillarChip(t.pillar)}${t.deadline ? `<span class="chip ${isOverdue(t) ? 'overdue' : ''}">${fmtDate(t.deadline)}</span>` : ''}<span class="sp"></span>
        ${i > 0 ? `<button class="ib" data-act="move" data-col="tasks" data-id="${t.id}" data-dir="-1" aria-label="Move left">‹</button>` : ''}
        ${i < TASK_STATUSES.length - 1 ? `<button class="ib" data-act="move" data-col="tasks" data-id="${t.id}" data-dir="1" aria-label="Move right">›</button>` : ''}</div></div>`).join('') || '<div class="empty">—</div>'}</div>`;
  }).join('');
  return header(mod, addBtn('tasks', '+ Task')) + `<div class="kanban">${cols}</div>`;
}
function viewKnowledge(mod) {
  const list = state.knowledge.filter(k => ui.kFilter === 'All' || k.status === ui.kFilter)
    .filter(k => !ui.q || (k.title + ' ' + (k.body || '')).toLowerCase().includes(ui.q.toLowerCase()));
  return header(mod, addBtn('knowledge', '+ Entry')) +
    `<input class="search" id="kSearch" placeholder="Search knowledge…" value="${esc(ui.q)}">` +
    `<div class="filters">${['All', ...INFO_STATUSES].map(s => `<button data-act="kfilter" data-v="${s}" class="${ui.kFilter === s ? 'on' : ''}">${s} ${s === 'All' ? state.knowledge.length : state.knowledge.filter(k => k.status === s).length}</button>`).join('')}</div>` +
    `<div class="rows">${list.map(k => `<div class="r"><div class="r-main"><span class="r-t">${esc(k.title)}</span>${k.body ? `<span class="r-sub">${esc(k.body)}</span>` : ''}</div>${pillarChip(k.pillar)}${statusChip(k.status)}${editBtn('knowledge', k.id)}</div>`).join('') || '<div class="empty">No entries for this filter</div>'}</div>`;
}
function viewFiles(mod) {
  const list = state.files.filter(f => ui.fFilter === 'All' || f.category === ui.fFilter);
  return header(mod, addBtn('files', '+ File')) +
    `<div class="filters">${['All', ...FILE_CATS].map(s => `<button data-act="ffilter" data-v="${s}" class="${ui.fFilter === s ? 'on' : ''}">${s} ${s === 'All' ? state.files.length : state.files.filter(f => f.category === s).length}</button>`).join('')}</div>` +
    `<div class="rows">${list.map(f => `<div class="r"><div class="r-main"><span class="r-t">${esc(f.title)}</span><span class="r-sub">${esc(f.category)}${f.notes ? ' · ' + esc(f.notes) : ''}</span></div>${pillarChip(f.pillar)}
      ${f.link && /^https?:\/\//.test(f.link) ? `<a class="ib" href="${esc(f.link)}" target="_blank" rel="noopener" aria-label="Open link">↗</a>` : ''}${editBtn('files', f.id)}</div>`).join('') || '<div class="empty">No files in this category</div>'}</div>`;
}
function viewProjects(mod) {
  return header(mod, addBtn('projects', '+ Project')) +
    `<div class="rows">${state.projects.map(p => { const pr = Math.max(0, Math.min(100, +p.progress || 0)); return `<div class="r"><div class="r-main"><span class="r-t">${esc(p.title)}</span>
      <span class="r-sub"><span class="bar"><i style="width:${pr}%"></i></span> ${pr}%${p.deadline ? ' · ' + fmtDate(p.deadline) : ''}</span></div>${pillarChip(p.pillar)}${statusChip(p.status)}${editBtn('projects', p.id)}</div>`; }).join('') || '<div class="empty">No projects yet</div>'}</div>`;
}
function itemList(col, mod, title) {
  const items = getCol(col);
  return `<div class="sec"><span>${esc(title || 'Items')} · ${items.length}</span>${addBtn(col, '+ Add', `data-preset-pillar="${mod.pillar || ''}"`)}</div>
  <div class="rows">${items.map(it => `<div class="r"><div class="r-main"><span class="r-t">${esc(it.title)}</span>${it.notes ? `<span class="r-sub">${esc(it.notes)}</span>` : ''}</div>${pillarChip(it.pillar)}${statusChip(it.status)}${editBtn(col, it.id)}</div>`).join('') || '<div class="empty">Nothing here yet.</div>'}</div>`;
}
function viewGeneric(mod) {
  let extra = '';
  if (mod.pillar) { const p = pillarById(mod.pillar); extra = `<p class="desc"><span class="chip c" style="--c:${p.color}">${esc(p.name)} · ${esc(p.sub)}</span></p>`; }
  return header(mod) + extra + itemList('m' + mod.id, mod);
}
function viewSettings(mod) {
  const total = DATABASES.reduce((n, d) => n + dbCount(d), 0);
  return header(mod) + themeSection() + `<div class="sec"><span>Data & backup</span></div><div class="card">
    <p class="desc">${total} records, stored on this device only.</p>
    <div class="btns"><button class="btn sm" data-act="export">⬇ Export</button>
    <label class="btn sm ghost">⬆ Import<input type="file" id="importFile" accept="application/json,.json" hidden></label>
    <button class="btn sm danger" data-act="reset">Reset data</button><button class="btn sm ghost" data-act="hard-reload">↻ Refresh app</button></div></div>
    <details class="rows dbs"><summary>System workflows</summary>
    <div class="r"><span class="r-t">Tasks</span><span class="r-m">${TASK_STATUSES.join(' → ')}</span></div>
    <div class="r"><span class="r-t">Information</span><span class="r-m">${INFO_STATUSES.join(' → ')}</span></div>
    <div class="r"><span class="r-t">Files</span><span class="r-m">${FILE_CATS.join(' · ')}</span></div></details>` + itemList('m14', mod, 'Archive');
}

/* ===== Custom colors ===== */
const COLOR_FIELDS = [['accent', 'Accent'], ['bg', 'Background'], ['surface', 'Surface / cards'], ['text', 'Text']];
const sameTheme = (a, b) => COLOR_FIELDS.every(([k]) => a[k] === b[k]);
function contrastNote(t) {
  const c = THPTheme.contrast(t.text, t.bg), s = THPTheme.contrast(t.text, t.surface);
  return Math.min(c, s) < 4.5 ? `⚠ Low contrast between text and background (${Math.min(c, s).toFixed(1)}:1). Aim for at least 4.5:1 for easy reading.` : '';
}
function themeSection() {
  const t = THPTheme.load();
  return `<div class="sec"><span>Custom colors</span><button type="button" class="btn sm ghost" data-act="theme-reset">↺ Default</button></div><div class="card" id="themeCard">
    <div class="theme-presets">${THPTheme.PRESETS.map(p => `<button type="button" class="preset ${sameTheme(p, t) ? 'on' : ''}" data-act="preset" data-v="${p.id}">
      <span class="sw"><i style="background:${p.bg}"></i><i style="background:${p.surface}"></i><i style="background:${p.text}"></i><i style="background:${p.accent}"></i></span>${esc(p.name)}</button>`).join('')}</div>
    <div class="color-grid">${COLOR_FIELDS.map(([k, l]) => `<label class="color-field"><input type="color" data-color="${k}" value="${t[k]}" aria-label="${l} color"><span>${l}<small data-hex="${k}">${t[k].toUpperCase()}</small></span></label>`).join('')}</div>
    <div class="preview" aria-label="Live preview"><div class="kicker">Live preview</div>
      <div style="font-weight:900;font-size:20px;margin:4px 0">Feel the Pulse</div>
      <div class="sub" style="margin-bottom:8px">Secondary text looks like this.</div>
      <div class="meta" style="margin-bottom:10px">${chip('Final', 'var(--accent-text)')}${chip('Draft', 'var(--text)')}<span class="chip">Neutral</span></div>
      <div class="bar"><i style="width:65%"></i></div>
      <div class="row" style="justify-content:flex-start;margin-top:12px"><button type="button" class="btn">Primary</button><button type="button" class="btn ghost">Secondary</button></div></div>
    <div id="contrastNote">${contrastNote(t) ? `<div class="contrast-warn">${contrastNote(t)}</div>` : ''}</div>
  </div>`;
}
function setTheme(t, rerender) {
  t = THPTheme.apply(t); THPTheme.save(t);
  if (rerender) { const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  COLOR_FIELDS.forEach(([k]) => { const h = document.querySelector(`[data-hex="${k}"]`); if (h) h.textContent = t[k].toUpperCase(); });
  document.querySelectorAll('[data-act=preset]').forEach(b => b.classList.toggle('on', sameTheme(THPTheme.PRESETS.find(p => p.id === b.dataset.v), t)));
  const n = document.getElementById('contrastNote'); if (n) { const msg = contrastNote(t); n.innerHTML = msg ? `<div class="contrast-warn">${msg}</div>` : ''; }
}

/* ===== Modal form ===== */
function openForm(col, id, presets = {}) {
  const sc = schemaFor(col), list = getCol(col);
  const rec = id ? list.find(r => r.id === id) : null;
  const val = k => rec ? rec[k] : (presets[k] ?? (k === 'progress' ? 0 : ''));
  const field = f => {
    const v = val(f.k) ?? '';
    if (f.type === 'textarea') return `<label>${f.label}<textarea name="${f.k}">${esc(v)}</textarea></label>`;
    if (f.type === 'select') return `<label>${f.label}<select name="${f.k}">${f.options.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${ov === v ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select></label>`;
    return `<label>${f.label}<input name="${f.k}" type="${f.type}" value="${esc(v)}" ${f.req ? 'required' : ''} ${f.min != null ? `min="${f.min}" max="${f.max}"` : ''}></label>`;
  };
  const form = $('#modalForm');
  form.innerHTML = `<h3>${rec ? 'Edit' : 'New'} ${sc.label.toLowerCase()}</h3>${sc.fields.map(field).join('')}
    <div class="form-acts">${rec ? '<button type="button" class="btn danger" id="delBtn">Delete</button>' : ''}<span class="spacer"></span>
    <button type="button" class="btn ghost" id="cancelBtn">Cancel</button><button type="submit" class="btn">Save</button></div>`;
  form.onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!String(data.title || '').trim()) return;
    if ('progress' in data) data.progress = Math.max(0, Math.min(100, parseInt(data.progress, 10) || 0));
    if (rec) Object.assign(rec, data, { updated: Date.now() });
    else list.unshift({ id: uid(), created: Date.now(), ...data });
    save(); $('#modal').close(); render();
  };
  $('#cancelBtn').onclick = () => $('#modal').close();
  if (rec) $('#delBtn').onclick = () => {
    if (!confirm(`Delete “${rec.title}”?`)) return;
    list.splice(list.indexOf(rec), 1); save(); $('#modal').close(); render();
  };
  $('#modal').showModal();
  setTimeout(() => { const i = form.querySelector('input[name=title]'); if (i && !rec) i.focus(); }, 50);
}

/* ===== Events ===== */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) { if (e.target.closest('#drawerNav a')) openDrawer(false); return; }
  const { act, col, id } = b.dataset;
  if (act === 'add') openForm(col, null, { status: b.dataset.presetStatus || undefined, pillar: b.dataset.presetPillar || undefined });
  else if (act === 'edit') openForm(col, id);
  else if (act === 'move') {
    const t = state.tasks.find(x => x.id === id); if (!t) return;
    const i = TASK_STATUSES.indexOf(t.status) + (+b.dataset.dir);
    t.status = TASK_STATUSES[Math.max(0, Math.min(TASK_STATUSES.length - 1, i))]; save(); render();
  } else if (act === 'kfilter') { ui.kFilter = b.dataset.v; render(); }
  else if (act === 'ffilter') { ui.fFilter = b.dataset.v; render(); }
  else if (act === 'preset') { const p = THPTheme.PRESETS.find(x => x.id === b.dataset.v); if (p) setTheme(p, true); }
  else if (act === 'hard-reload') { hardReload(); }
  else if (act === 'theme-reset') { setTheme(THPTheme.DEFAULT, true); }
  else if (act === 'export') {
    const blob = new Blob([JSON.stringify({ ...state, theme: THPTheme.load() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `thp-backup-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } else if (act === 'reset') {
    if (confirm('Reset all data to the starter content? This cannot be undone.')) { state = seed(); save(); render(); }
  }
});
document.addEventListener('change', e => {
  if (e.target.id !== 'importFile' || !e.target.files[0]) return;
  e.target.files[0].text().then(txt => {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.tasks)) throw new Error('Not a THP backup file');
    if (!confirm('Replace all current data with this backup?')) return;
    const { theme, ...rest } = d; state = { ...seed(), ...rest, items: d.items || {} }; save(); if (theme) { THPTheme.save(THPTheme.apply(theme)); } render(); alert('Backup imported.');
  }).catch(err => alert('Import failed: ' + err.message));
});
document.addEventListener('input', e => {
  if (e.target.dataset && e.target.dataset.color) { setTheme({ ...THPTheme.load(), [e.target.dataset.color]: e.target.value }, false); return; }
  if (e.target.id === 'kSearch') {
    ui.q = e.target.value; const pos = e.target.selectionStart; render();
    const el = $('#kSearch'); el.focus(); el.setSelectionRange(pos, pos);
  }
});
// Drag & drop for the kanban (desktop)
document.addEventListener('dragstart', e => { const c = e.target.closest('[data-drag]'); if (c) e.dataTransfer.setData('text/plain', c.dataset.drag); });
document.addEventListener('dragover', e => { const c = e.target.closest('[data-drop]'); if (c) { e.preventDefault(); c.classList.add('drop'); } });
document.addEventListener('dragleave', e => { const c = e.target.closest('[data-drop]'); if (c) c.classList.remove('drop'); });
document.addEventListener('drop', e => {
  const c = e.target.closest('[data-drop]'); if (!c) return; e.preventDefault();
  const t = state.tasks.find(x => x.id === e.dataTransfer.getData('text/plain'));
  if (t) { t.status = c.dataset.drop; save(); render(); }
});
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

buildDrawer();
if (!location.hash) history.replaceState(null, '', '#/m/00');
render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}));
