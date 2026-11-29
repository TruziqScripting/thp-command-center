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
const pillarOpts = [['', '–'], ...PILLARS.map(p => [p.id, p.name.replace('THP ', '')])];
const SHORT = { Planned: 'Plan', 'In Progress': 'Doing', Completed: 'Done' };
const short = s => SHORT[s] || s;
const taskOpts = TASK_STATUSES.map(s => [s, short(s)]);

/* ===== Schemas ===== */
const SCHEMAS = {
  tasks: { label: 'Task', fields: [
    { k: 'title', label: 'Title', type: 'text', req: true },
    { k: 'desc', label: 'Notes', type: 'textarea' },
    { k: 'status', label: 'Status', type: 'select', options: taskOpts },
    { k: 'deadline', label: 'Due', type: 'date' },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts }] },
  knowledge: { label: 'Knowledge entry', fields: [
    { k: 'title', label: 'Title', type: 'text', req: true },
    { k: 'body', label: 'Text', type: 'textarea' },
    { k: 'status', label: 'Status', type: 'select', options: INFO_STATUSES },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts }] },
  files: { label: 'File', fields: [
    { k: 'title', label: 'Name', type: 'text', req: true },
    { k: 'category', label: 'Category', type: 'select', options: FILE_CATS },
    { k: 'link', label: 'Link', type: 'text' },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts },
    { k: 'notes', label: 'Notes', type: 'textarea' }] },
  projects: { label: 'Project', fields: [
    { k: 'title', label: 'Name', type: 'text', req: true },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts },
    { k: 'status', label: 'Status', type: 'select', options: PROJECT_STATUSES },
    { k: 'progress', label: '%', type: 'number', min: 0, max: 100 },
    { k: 'deadline', label: 'Due', type: 'date' },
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
const ui = { kFilter: 'All', fFilter: 'All', q: '', tTab: 'Backlog' };

/* ===== Helpers ===== */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pillarById = id => PILLARS.find(p => p.id === id);
const dbById = id => DATABASES.find(d => d.id === id);
const chip = (txt, color) => `<span class="chip c" style="--c:${color}">${esc(txt)}</span>`;
const statusChip = s => s ? chip(s, STATUS_COLOR[s] || M) : '';
const pillarChip = id => { const p = pillarById(id); return p ? chip(p.name.replace('THP ', ''), p.color) : ''; };
const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtShort = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
const isOverdue = t => t.deadline && t.status !== 'Completed' && t.deadline < today();
const dbCount = db => db.cols.reduce((n, c) => n + getCol(c).length, 0);

/* ===== Icons (24px line icons, currentColor) ===== */
const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  brand: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  eco: '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/>',
  academy: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.2V16c3.5 2.5 8.5 2.5 12 0v-4.8M22 9v6"/>',
  lifestyle: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  movement: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2.2.7 3.5 2.8 3.5 5.7"/>',
  apparel: '<path d="M8.5 3 12 5.5 15.5 3l5.5 3.2-2.2 4.6H16V21H8V10.8H5.2L3 6.2z"/>',
  content: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z"/>',
  projects: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A2.5 2.5 0 0 1 11 3h2a2.5 2.5 0 0 1 2.5 2.5V7M3 13h18"/>',
  tasks: '<rect x="3" y="3" width="18" height="18" rx="4.5"/><path d="M8 12.2l2.8 2.8L16 9.5"/>',
  knowledge: '<path d="M3.5 5A1.5 1.5 0 0 1 5 3.5h4.5A2.5 2.5 0 0 1 12 6v14a2 2 0 0 0-2-2H3.5z"/><path d="M20.5 5A1.5 1.5 0 0 0 19 3.5h-4.5A2.5 2.5 0 0 0 12 6v14a2 2 0 0 1 2-2h6.5z"/>',
  files: '<path d="M14 3H6.5A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3v6h6"/>',
  strategy: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  quality: '<path d="M12 3l8 3v6c0 4.8-3.4 8-8 9-4.6-1-8-4.2-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  settings: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="M14.5 6 8.5 12l6 6"/>',
  right: '<path d="M9.5 6l6 6-6 6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  link: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
  down: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  up: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2.3 5.7M4 4v7h7"/>'
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ''}</svg>`;
const MOD_UI = { '00': ['Home', 'home'], '01': ['Brand', 'brand'], '02': ['Ecosystem', 'eco'], '03': ['Academy', 'academy'], '04': ['Lifestyle', 'lifestyle'],
  '05': ['Movement', 'movement'], '06': ['Apparel', 'apparel'], '07': ['Content', 'content'], '08': ['Projects', 'projects'], '09': ['Tasks', 'tasks'],
  '10': ['Knowledge', 'knowledge'], '11': ['Files', 'files'], '12': ['Strategy', 'strategy'], '13': ['Quality', 'quality'], '14': ['Settings', 'settings'] };
const shortName = m => MOD_UI[m.id][0];

/* ===== Safety net: never leave a blank screen ===== */
function showFatal(err) {
  const el = document.getElementById('app'); if (!el) return;
  el.innerHTML = `<div class="boot"><b>⚠</b><p>${esc(err && err.message || err)}</p><button class="btn primary" data-act="hard-reload">${ic('refresh')}</button></div>`;
}
async function hardReload() {
  try { if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) {}
  try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) {}
  location.reload();
}

/* ===== Navigation ===== */
let navDepth = 0;
function buildDrawer() {
  $('#drawerNav').innerHTML = MODULES.map(m => `<a class="dn" href="#/m/${m.id}" data-mod="${m.id}">${ic(MOD_UI[m.id][1])}<span>${m.id} ${esc(shortName(m))}</span></a>`).join('');
}
const openDrawer = o => { $('#drawer').classList.toggle('open', o); $('#scrim').classList.toggle('show', o); $('#drawer').setAttribute('aria-hidden', String(!o)); };
$('#moreTab').onclick = e => { e.preventDefault(); openDrawer(true); };
$('#closeDrawer').onclick = $('#scrim').onclick = () => openDrawer(false);
$('#backBtn').onclick = () => { if (navDepth > 0) history.back(); else location.hash = '#/m/00'; };

function currentModule() {
  const m = location.hash.match(/#\/m\/(\d\d)/);
  return MODULES.find(x => x.id === (m && m[1])) || MODULES[0];
}
function setFab(col, presets = {}) {
  const f = $('#fab');
  if (!col) { f.hidden = true; return; }
  f.hidden = false; f.dataset.col = col;
  f.dataset.presetStatus = presets.status || ''; f.dataset.presetPillar = presets.pillar || '';
}
function render() {
  const mod = currentModule(), home = mod.id === '00';
  document.querySelectorAll('#drawerNav a').forEach(a => a.classList.toggle('active', a.dataset.mod === mod.id));
  document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === mod.id || (a.id === 'moreTab' && !['00', '08', '09'].includes(mod.id))));
  document.body.classList.toggle('is-home', home);
  $('#barTitle').textContent = home ? '' : shortName(mod);
  setFab(null);
  const views = { '00': viewDashboard, '02': viewEcosystem, '08': viewProjects, '09': viewTasks, '10': viewKnowledge, '11': viewFiles, '14': viewSettings };
  try { $('#app').innerHTML = `<div class="page">${(views[mod.id] || viewGeneric)(mod)}</div>`; }
  catch (err) { showFatal(err); return; }
  document.title = `${mod.name} · THP Command Center`;
}

/* ===== Building blocks ===== */
const empty = '<div class="empty">–</div>';
const segs = (act, cur, opts, count) => `<div class="seg" role="tablist">${opts.map(o => `<button role="tab" aria-selected="${cur === o}" data-act="${act}" data-v="${esc(o)}" class="${cur === o ? 'on' : ''}">${esc(short(o))}${count ? `<small>${count(o)}</small>` : ''}</button>`).join('')}</div>`;
const card = (col, id, title, meta = '', extra = '') => `<div class="item" data-act="edit" data-col="${col}" data-id="${id}" role="button" tabindex="0"><span class="t">${esc(title)}</span>${meta ? `<span class="m">${meta}</span>` : ''}${extra}</div>`;
const group = (label, inner) => `${label ? `<div class="glabel">${esc(label)}</div>` : ''}<div class="group">${inner}</div>`;

/* ===== Views ===== */
function viewDashboard() {
  const overdue = state.tasks.filter(isOverdue).length;
  return `<h1 class="sr-only">THP – The Heart Pulse</h1>
  <div class="stat-btns">${TASK_STATUSES.map(s => `<button class="sbtn" data-act="goto-status" data-v="${esc(s)}"><b>${state.tasks.filter(t => t.status === s).length}</b><span>${short(s)}</span></button>`).join('')}</div>
  <div class="actions"><button class="btn primary" data-act="add" data-col="tasks">${ic('plus')}Task</button><button class="btn outline" data-act="add" data-col="projects">${ic('plus')}Project</button></div>
  ${overdue ? `<div class="overdue-pill" data-act="goto-status" data-v="Backlog">⚠ ${overdue}</div>` : ''}
  <div class="tiles">${MODULES.map(m => `<a class="tile" href="#/m/${m.id}" data-mod="${m.id}">${ic(MOD_UI[m.id][1])}<span><small>${m.id}</small> ${esc(shortName(m))}</span></a>`).join('')}</div>`;
}
function viewEcosystem(mod) {
  setFab('m02');
  return `<div class="tiles t2">${PILLARS.map(p => `<a class="tile" href="#/m/${p.module}">${ic(MOD_UI[p.module][1])}<span>${esc(p.name.replace('THP ', ''))}</span></a>`).join('')}</div>` +
    group('Databases', DATABASES.map(d => `<div class="item static"><span class="t">${esc(d.name.replace(' Database', ''))}</span><span class="m">${dbCount(d)}</span></div>`).join('')) +
    group('Items', getCol('m02').map(it => card('m02', it.id, it.title)).join('') || empty);
}
function viewTasks(mod) {
  const cur = TASK_STATUSES.includes(ui.tTab) ? ui.tTab : 'Backlog';
  const i = TASK_STATUSES.indexOf(cur);
  setFab('tasks', { status: cur });
  const list = state.tasks.filter(t => t.status === cur);
  return segs('ttab', cur, TASK_STATUSES, s => state.tasks.filter(t => t.status === s).length) +
    `<div class="group">${list.map(t => card('tasks', t.id, t.title, t.deadline ? `<span class="${isOverdue(t) ? 'od' : ''}">${fmtShort(t.deadline)}</span>` : '',
      `<span class="mvs">${i > 0 ? `<button class="mv" data-act="move" data-col="tasks" data-id="${t.id}" data-dir="-1" aria-label="Move to ${short(TASK_STATUSES[i - 1])}">${ic('left')}</button>` : ''}${i < TASK_STATUSES.length - 1 ? `<button class="mv" data-act="move" data-col="tasks" data-id="${t.id}" data-dir="1" aria-label="Move to ${short(TASK_STATUSES[i + 1])}">${ic('right')}</button>` : ''}</span>`)).join('') || empty}</div>`;
}
function viewKnowledge(mod) {
  setFab('knowledge');
  const list = state.knowledge.filter(k => ui.kFilter === 'All' || k.status === ui.kFilter)
    .filter(k => !ui.q || (k.title + ' ' + (k.body || '')).toLowerCase().includes(ui.q.toLowerCase()));
  return segs('kfilter', ui.kFilter, ['All', ...INFO_STATUSES]) +
    `<input class="search" id="kSearch" type="search" placeholder="⌕" aria-label="Search" value="${esc(ui.q)}">` +
    `<div class="group">${list.map(k => card('knowledge', k.id, k.title, ui.kFilter === 'All' ? `<span class="chip">${esc(k.status)}</span>` : '')).join('') || empty}</div>`;
}
function viewFiles(mod) {
  setFab('files');
  const list = state.files.filter(f => ui.fFilter === 'All' || f.category === ui.fFilter);
  return segs('ffilter', ui.fFilter, ['All', ...FILE_CATS]) +
    `<div class="group">${list.map(f => card('files', f.id, f.title, '',
      f.link && /^https?:\/\//.test(f.link) ? `<a class="mv" data-act="link" href="${esc(f.link)}" target="_blank" rel="noopener" aria-label="Open link">${ic('link')}</a>` : '')).join('') || empty}</div>`;
}
function viewProjects(mod) {
  setFab('projects');
  return `<div class="group">${state.projects.map(p => { const pr = Math.max(0, Math.min(100, +p.progress || 0));
    return card('projects', p.id, p.title, `<span class="pbar"><i style="width:${pr}%"></i></span>${pr}%`); }).join('') || empty}</div>`;
}
function viewGeneric(mod) {
  const col = 'm' + mod.id;
  setFab(col, { pillar: mod.pillar });
  return `<div class="hero-ic">${ic(MOD_UI[mod.id][1])}</div><div class="group">${getCol(col).map(it => card(col, it.id, it.title)).join('') || empty}</div>`;
}
function viewSettings(mod) {
  return themeSection() +
    `<div class="glabel">Backup</div><div class="btn-grid">
      <button class="btn primary" data-act="export">${ic('down')}Export</button>
      <label class="btn outline">${ic('up')}Import<input type="file" id="importFile" accept="application/json,.json" hidden></label>
      <button class="btn outline" data-act="hard-reload">${ic('refresh')}Refresh</button>
      <button class="btn outline danger" data-act="reset">${ic('trash')}Reset</button></div>` +
    `<div class="glabel row-l"><span>Archive</span><button class="btn sm outline" data-act="add" data-col="m14" aria-label="Add">${ic('plus')}</button></div>` +
    `<div class="group">${getCol('m14').map(it => card('m14', it.id, it.title)).join('') || empty}</div>`;
}

/* ===== Custom colors ===== */
const COLOR_FIELDS = [['accent', 'Accent'], ['bg', 'Background'], ['surface', 'Surface'], ['text', 'Text']];
const sameTheme = (a, b) => COLOR_FIELDS.every(([k]) => a[k] === b[k]);
function contrastNote(t) {
  return Math.min(THPTheme.contrast(t.text, t.bg), THPTheme.contrast(t.text, t.surface)) < 4.5 ? '⚠ Low contrast' : '';
}
function themeSection() {
  const t = THPTheme.load();
  return `<div class="glabel row-l"><span>Colors</span><button class="btn sm outline" data-act="theme-reset" aria-label="Reset colors">${ic('reset')}</button></div>
    <div class="presets" id="themeCard">${THPTheme.PRESETS.map(p => `<button class="preset ${sameTheme(p, t) ? 'on' : ''}" data-act="preset" data-v="${p.id}" aria-label="${esc(p.name)}">
      <span class="pv" style="background:${p.bg};border-color:${p.surface}"><i style="background:${p.accent}"></i><em style="background:${p.text}"></em></span><span>${esc(p.name)}</span></button>`).join('')}</div>
    <div class="group">${COLOR_FIELDS.map(([k, l]) => `<label class="item"><span class="t">${l}</span><input type="color" data-color="${k}" value="${t[k]}" aria-label="${l} color"></label>`).join('')}</div>
    <div id="contrastNote">${contrastNote(t) ? `<div class="note">${contrastNote(t)}</div>` : ''}</div>`;
}
function setTheme(t, rerender) {
  t = THPTheme.apply(t); THPTheme.save(t);
  if (rerender) { const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  document.querySelectorAll('[data-act=preset]').forEach(b => b.classList.toggle('on', sameTheme(THPTheme.PRESETS.find(p => p.id === b.dataset.v), t)));
  const n = document.getElementById('contrastNote'); if (n) { const msg = contrastNote(t); n.innerHTML = msg ? `<div class="note">${msg}</div>` : ''; }
}

/* ===== Bottom sheet form ===== */
const SHEET_TITLE = { tasks: 'Task', knowledge: 'Entry', files: 'File', projects: 'Project' };
function closeSheet() { const d = $('#modal'); if (d.open) d.close(); }
function openForm(col, id, presets = {}) {
  const sc = schemaFor(col), list = getCol(col);
  const rec = id ? list.find(r => r.id === id) : null;
  const val = k => rec ? rec[k] : (presets[k] ?? (k === 'progress' ? 0 : ''));
  const field = f => {
    const v = val(f.k) ?? '';
    if (f.type === 'textarea') return `<label>${f.label}<textarea name="${f.k}" rows="2">${esc(v)}</textarea></label>`;
    if (f.type === 'select') return `<label>${f.label}<select name="${f.k}">${f.options.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${ov === v ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select></label>`;
    return `<label>${f.label}<input name="${f.k}" type="${f.type}" value="${esc(v)}" ${f.req ? 'required' : ''} ${f.min != null ? `min="${f.min}" max="${f.max}" inputmode="numeric"` : ''}></label>`;
  };
  const form = $('#modalForm');
  form.innerHTML = `<div class="grab"></div><div class="sheet-head"><b>${SHEET_TITLE[col] || 'Item'}</b><button type="button" class="icon-btn" id="cancelBtn" aria-label="Close">${ic('close')}</button></div>
    <div class="fields">${sc.fields.map(field).join('')}</div>
    <div class="form-acts"><button type="submit" class="btn primary block">Save</button>${rec ? `<button type="button" class="btn outline danger block" id="delBtn">${ic('trash')}Delete</button>` : ''}</div>`;
  form.onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!String(data.title || '').trim()) { form.querySelector('[name=title]').focus(); return; }
    if ('progress' in data) data.progress = Math.max(0, Math.min(100, parseInt(data.progress, 10) || 0));
    if (rec) Object.assign(rec, data, { updated: Date.now() });
    else list.unshift({ id: uid(), created: Date.now(), ...data });
    save(); closeSheet(); render();
  };
  $('#cancelBtn').onclick = closeSheet;
  if (rec) $('#delBtn').onclick = () => { list.splice(list.indexOf(rec), 1); save(); closeSheet(); render(); };
  $('#modal').showModal();
  if (!rec) setTimeout(() => { const i = form.querySelector('input[name=title]'); if (i) i.focus(); }, 60);
}
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeSheet(); });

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
  } else if (act === 'goto-status') { ui.tTab = b.dataset.v; location.hash = '#/m/09'; }
  else if (act === 'kfilter') { ui.kFilter = b.dataset.v; render(); }
  else if (act === 'ffilter') { ui.fFilter = b.dataset.v; render(); }
  else if (act === 'ttab') { ui.tTab = b.dataset.v; render(); }
  else if (act === 'link') { /* let the link open */ }
  else if (act === 'preset') { const p = THPTheme.PRESETS.find(x => x.id === b.dataset.v); if (p) setTheme(p, true); }
  else if (act === 'hard-reload') { hardReload(); }
  else if (act === 'theme-reset') { setTheme(THPTheme.DEFAULT, true); }
  else if (act === 'export') {
    const blob = new Blob([JSON.stringify({ ...state, theme: THPTheme.load() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `thp-backup-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } else if (act === 'reset') {
    if (confirm('Reset?')) { state = seed(); save(); render(); }
  }
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.item[data-act]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('change', e => {
  if (e.target.id !== 'importFile' || !e.target.files[0]) return;
  e.target.files[0].text().then(txt => {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.tasks)) throw new Error('Not a THP backup file');
    if (!confirm('Replace?')) return;
    const { theme, ...rest } = d; state = { ...seed(), ...rest, items: d.items || {} }; save(); if (theme) { THPTheme.save(THPTheme.apply(theme)); } render();
  }).catch(err => alert('⚠ ' + err.message));
});
document.addEventListener('input', e => {
  if (e.target.dataset && e.target.dataset.color) { setTheme({ ...THPTheme.load(), [e.target.dataset.color]: e.target.value }, false); return; }
  if (e.target.id === 'kSearch') {
    ui.q = e.target.value; const pos = e.target.selectionStart; render();
    const el = $('#kSearch'); el.focus(); el.setSelectionRange(pos, pos);
  }
});
window.addEventListener('hashchange', () => { navDepth = currentModule().id === '00' ? 0 : navDepth + 1; closeSheet(); openDrawer(false); render(); window.scrollTo(0, 0); });

buildDrawer();
if (!location.hash) history.replaceState(null, '', '#/m/00');
render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}));
