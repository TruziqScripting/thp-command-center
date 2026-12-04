'use strict';
/* ===== Static model ===== */
/* Drie leerpijlers (kb_docs V3). THP Apparel is mode en merchandise (PULSE-collectie): geen pijler, alleen een link naar de showcase op de website. */
const APPAREL_URL = 'https://truziqscripting.github.io/thp-website/apparel.html';
const PILLARS = [
  { id: 'academy', name: 'THP Academy', sub: 'Education', color: 'var(--academy)', module: '03' },
  { id: 'lifestyle', name: 'THP Lifestyle', sub: 'Mindset and lifestyle', color: 'var(--lifestyle)', module: '04' },
  { id: 'movement', name: 'THP Movement', sub: 'Community and experiences', color: 'var(--movement)', module: '05' }
];
const LEGACY_PILLARS = [{ id: 'apparel', name: 'THP Apparel', sub: '', color: 'var(--mute)', module: '06' }];   // bestaande taken en notities met pijler Apparel blijven leesbaar
const DATABASES = [
  { id: 'brand', name: 'Brand Database', stores: 'Brand information', cols: ['m01'] },
  { id: 'pillar', name: 'Pillar Database', stores: 'Pillars', cols: ['m02', 'm03', 'm04', 'm05', 'm06'] },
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
  { id: '02', name: 'Ecosystem Center', fn: 'Pillars and Apparel', db: 'pillar', desc: 'One connected ecosystem: three pillars (Academy, Lifestyle and Movement) and Apparel as fashion and merchandise.' },
  { id: '03', name: 'Academy Center', fn: 'Courses & education', db: 'pillar', pillar: 'academy', desc: 'THP Academy: education, self-discovery, personal development and practical learning.' },
  { id: '04', name: 'Lifestyle Center', fn: 'Mindset & lifestyle', db: 'pillar', pillar: 'lifestyle', desc: 'THP Lifestyle: mindset, habits, conscious living and personal identity.' },
  { id: '05', name: 'Movement Center', fn: 'Community & experiences', db: 'pillar', pillar: 'movement', desc: 'THP Movement: community, events and shared experiences.' },
  { id: '06', name: 'Apparel', fn: 'Fashion & merchandise', db: 'pillar', ext: APPAREL_URL, desc: 'THP Apparel: clothing collections, merchandise and the PULSE collection. Shown on the website.' },
  { id: '07', name: 'Content Studio', fn: 'Content & marketing', db: 'content', desc: 'Plan and track content and marketing: posts, campaigns, videos and channels.' },
  { id: '08', name: 'Project Management', fn: 'Project development', db: 'project', desc: 'Develop and track projects per pillar, with status and progress.' },
  { id: '09', name: 'Task Manager', fn: 'Tasks & deadlines', db: 'task', desc: 'Task list for all THP tasks: Backlog → Planned → In Progress → Review → Completed.' },
  { id: '10', name: 'THP Knowledge Center', fn: 'Central knowledge', db: 'knowledge', desc: 'The single source of truth for official THP information, with a clear status per entry.' },
  { id: '11', name: 'File Center', fn: 'Files & documents', db: 'file', desc: 'Register of all files and documents by category (metadata and links only).' },
  { id: '12', name: 'Strategy & Planning', fn: 'Goals & roadmap', db: 'strategy', desc: 'Goals, milestones and the roadmap for Project THP.' },
  { id: '14', name: 'Settings & Archive', fn: 'Settings & history', db: 'archive', desc: 'App settings, data backup and the history archive.' }
];
const TASK_GROUPS = ['Nu', 'Beslissingen Omar', 'Roadmap'], WAIT = 'Wacht op Omar';
/* één bron voor alle tellers: status (ook afwijkende waarden van de database) en 'wacht op Omar' (veld waiting, status, tags/labels of groep) */
const stOf = t => TASK_STATUSES.includes(t.status) ? t.status : /klaar|done|afgerond|gedaan/i.test(t.status || '') ? 'Completed' : /bezig|progress/i.test(t.status || '') ? 'In Progress' : /review/i.test(t.status || '') ? 'Review' : /backlog/i.test(t.status || '') ? 'Backlog' : 'Planned';
const stView = t => isWait(t) ? WAIT : stOf(t), TASK_VIEW = () => [WAIT, ...TASK_STATUSES];
const isWait = t => stOf(t) !== 'Completed' && (t.waiting === true || /wacht/i.test(t.status || '') || t.group === 'Beslissingen Omar' || [].concat(t.tags || [], t.labels || [], t.tag || [], t.label || []).some(x => /wacht[-_ ]?op[-_ ]?omar/i.test(String(x))));
function taskStats() { const td = today(), open = state.tasks.filter(t => stOf(t) !== 'Completed');
  return { open, td, overdue: open.filter(isOverdue).length, today: open.filter(t => t.deadline === td).length, prog: open.filter(t => stOf(t) === 'In Progress').length, wait: open.filter(isWait).length }; }
const TASK_STATUSES = ['Backlog', 'Planned', 'In Progress', 'Review', 'Completed'];
const INFO_STATUSES = ['Final', 'Approved', 'Draft', 'Archived', 'Deprecated'];
const FILE_CATS = ['Designs', 'Documents', 'Information', 'Media', 'Templates', 'Archive'];
const PROJECT_STATUSES = ['Idea', 'Planned', 'Active', 'On Hold', 'Completed'];
const ITEM_STATUSES = ['Draft', 'Active', 'Done'];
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
    { k: 'link', label: 'Link', type: 'text' },
    { k: 'pillar', label: 'Pillar', type: 'select', options: pillarOpts }] }
};
const schemaFor = col => SCHEMAS[col] || SCHEMAS.item;

/* ===== Storage ===== */
const KEY = 'thp-command-center-v3';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);
/* v49: startersinhoud (demo-taken/-docs) wordt geregistreerd, zodat sync die nooit als echte data naar de cloud duwt wanneer de cloud al rijen heeft (verse browser). Alleen ids; hash '' = ongewijzigd zolang er geen updated-veld is. */
const SEED_KEY = 'thp-seed-v1';
window.thpSeedMark = (kind, id, hash) => { try { const m = JSON.parse(localStorage.getItem(SEED_KEY)) || {}; (m[kind] = m[kind] || {})[id] = hash || ''; localStorage.setItem(SEED_KEY, JSON.stringify(m)); } catch (e) {} };
window.thpSeedHash = o => { const s = JSON.stringify(o, (k, v) => (k === '_u' || k === '_h' || k === 'blob') ? undefined : v); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
window.thpSeedGet = () => { try { return JSON.parse(localStorage.getItem(SEED_KEY)) || {}; } catch (e) { return {}; } };
function seed() {
  const t = (title, status, pillar, deadline = '') => ({ id: uid(), title, status, pillar, deadline, desc: '', created: Date.now() });
  const tasks = [t('Finalize THP brand guide', 'In Progress', '', ''), t('Outline first Academy course', 'Planned', 'academy'),
      t('Plan first Movement meetup', 'Backlog', 'movement'), t('Design PULSE drop #1', 'Review', 'apparel'), t('Set up Command Center', 'Completed', '')];
  tasks.forEach(x => window.thpSeedMark('task', x.id, ''));
  return {
    v: 3,
    tasks,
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
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { THP.ui.toast('Opslaan mislukt: ' + e.message, { type: 'err' }); } };
save();
function getCol(col) {
  if (col.startsWith('m')) { return state.items[col] = state.items[col] || []; }
  return state[col];
}
const ui = { kFilter: 'All', fFilter: 'All', q: '', tFilter: 'All', tClosed: new Set() };

/* ===== Helpers ===== */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pillarById = id => PILLARS.find(p => p.id === id) || LEGACY_PILLARS.find(p => p.id === id);
const dbById = id => DATABASES.find(d => d.id === id);
const badge = (txt, kind = 'grey') => `<span class="badge badge-${kind}">${esc(txt)}</span>`;
const KIND = { Final: 'accent', Completed: 'accent', Done: 'accent', Approved: 'white', 'In Progress': 'white', Active: 'white', Review: 'white' };
const chip = (txt) => badge(txt, 'grey');
const statusChip = s => s ? badge(s, KIND[s] || 'grey') : '';
const pillarChip = id => { const p = pillarById(id); return p ? `<span class="tag">${esc(p.name.replace('THP ', ''))}</span>` : ''; };
const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const isOverdue = t => t.deadline && t.status !== 'Completed' && t.deadline < today();
const dbCount = db => db.cols.reduce((n, c) => n + getCol(c).length, 0);

/* ===== Icons (24px line icons, currentColor) ===== */
const ICON = {
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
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
  db: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.5"/><path d="M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5"/>',
  layers: '<path d="M12 3 2.5 8 12 13l9.5-5z"/><path d="M2.5 12.5 12 17.5l9.5-5M2.5 16.5 12 21.5l9.5-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chev: '<path d="M9.5 6l6 6-6 6"/>',
  left: '<path d="M14.5 6 8.5 12l6 6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  down: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  up: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2.3 5.7M4 4v7h7"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-1.3-1-1.7-1-2.7 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
  bolt: '<path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12z"/>',
  link: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>'
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ''}</svg>`;
const MOD_ICON = { '00': 'home', '01': 'brand', '02': 'eco', '03': 'academy', '04': 'lifestyle', '05': 'movement', '06': 'apparel', '07': 'content', '08': 'projects', '09': 'tasks', '10': 'knowledge', '11': 'files', '12': 'strategy', '14': 'settings' };
const NAV_GROUPS = [
  ['Overview', 'grid', ['00', '01', '02', '06']],
  ['Pillars', 'layers', ['03', '04', '05']],
  ['Work', 'tasks', ['07', '08', '09']],
  ['Knowledge', 'knowledge', ['10', '11']],
  ['Planning', 'strategy', ['12']],
  ['System', 'settings', ['14']]
];

/* ===== Safety net: never leave a blank screen ===== */
function showFatal(err) {
  const el = document.getElementById('app'); if (!el) return;
  el.innerHTML = `<div class="card card-pad"><b>Something went wrong.</b><p class="hint">${esc(err && err.message || err)}</p><button class="btn-primary" data-act="hard-reload">${ic('refresh')} Refresh app</button></div>`;
}
async function hardReload() {
  try { if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) {}
  try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) {}
  location.reload();
}

/* ===== Navigation ===== */
function buildDrawer() {
  $('#drawerNav').innerHTML = (typeof THP_APPS !== 'undefined' ? `<div class="nav-group"><div class="nav-label">${ic('apps')} THP OS</div><a href="#/home" data-mod="home">${ic('apps')}<span>Home</span></a>${THP_APPS.filter(a => a.entry && !a.parent).map(a => `<a href="${a.route}" data-mod="${a.id}">${ic(a.icon)}<span>${esc(a.name)}</span></a>`).join('')}</div><div class="nav-group"><div class="nav-label">${ic('layers')} Ecosysteem</div>${THP_APPS.filter(a => a.parent === 'ecosystem').map(a => `<a href="${a.route}" data-mod="${a.id}">${ic(a.icon)}<span>${esc(a.name)}</span></a>`).join('')}</div>` : '') + NAV_GROUPS.map(([label, icon, ids]) => `<div class="nav-group"><div class="nav-label">${ic(icon)} ${label}</div>
    ${label === 'Knowledge' ? `<a href="#/notes" data-mod="notes">${ic('note')}<span>Notes</span><small>${ic('clip')}</small></a><a href="#/kb" data-mod="kb">${ic('search')}<span>Pulse AI</span><small>${ic('book')}</small></a>` : ''}
    ${ids.map(id => { const m = MODULES.find(x => x.id === id); return `<a href="${m.ext || '#/m/' + m.id}"${m.ext ? ' target="_blank" rel="noopener"' : ''} data-mod="${m.id}">${ic(MOD_ICON[m.id])}<span>${esc(m.name)}</span></a>`; }).join('')}</div>`).join('') + `<div class="nav-group"><a href="#/werkwijze" data-mod="werkwijze">${ic('info')}<span>Werkwijze</span></a></div>`;
}
/* v49: vanaf 1024px is het menu een vaste zijbalk (CSS) en moet klikbaar blijven; alleen het uitschuifmenu op kleinere schermen is inert/aria-hidden als het dicht is (v47 zette inert altijd: zijbalk niet klikbaar). */
const wideMenu = window.matchMedia('(min-width:1024px)');
const openDrawer = o => { const d = $('#drawer'), vis = o || wideMenu.matches; d.classList.toggle('open', o); $('#scrim').classList.toggle('show', o && !wideMenu.matches); d.setAttribute('aria-hidden', String(!vis)); d.inert = !vis; };
(wideMenu.addEventListener ? wideMenu.addEventListener('change', () => openDrawer(false)) : wideMenu.addListener(() => openDrawer(false)));
openDrawer(false);
$('#menuBtn').onclick = () => openDrawer(true);
const moreTab = $('#moreTab'); if (moreTab) moreTab.onclick = e => { e.preventDefault(); openDrawer(true); };
$('#closeDrawer').onclick = $('#scrim').onclick = () => openDrawer(false);

function currentModule() {
  if (typeof osModule === 'function') { const m = osModule(location.hash); if (m) return m; }
  if (/^#\/notes?(\/|$)/.test(location.hash) && typeof NOTES_MOD !== 'undefined') return NOTES_MOD;
  if (/^#\/(kb|ai)(\/|$)/.test(location.hash) && typeof KB_MOD !== 'undefined') return KB_MOD;
  const m = location.hash.match(/#\/m\/(\d\d)/);
  return MODULES.find(x => x.id === (m && m[1])) || MODULES[0];
}
let appStarted = false;
function render() {
  if (!appStarted) return; // scripts still loading (e.g. IndexedDB answered early); initApp renders once everything is there
  const mod = currentModule();
  document.querySelectorAll('#drawerNav a').forEach(a => a.classList.toggle('active', a.dataset.mod === (mod.id === 'widget' ? '14' : mod.id)));
  document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === mod.id || (a.dataset.tab === 'notes' && mod.id === 'notes') || (a.dataset.tab === '00' && /^\d\d$/.test(mod.id) && mod.id !== '09')));
  const oc = $('#openCount'); if (oc) oc.textContent = state.tasks.filter(t => t.status !== 'Completed').length;
  const views = { '00': viewDashboard, '02': viewEcosystem, '08': viewProjects, '09': viewTasks, '10': viewKnowledge, '11': viewFiles, '14': viewSettings, notes: viewNotes, kb: typeof viewKb === 'function' ? viewKb : null, widget: viewWidget };
  try { $('#app').innerHTML = `<div class="page${mod.id === 'kb' ? ' page-kb' : ''}${mod.id === 'home' ? ' page-home' : ''}${mod.solo ? ' page-solo page-' + mod.id : ''}">${(views[mod.id] || mod.view || viewGeneric)(mod)}${mod.id === 'home' ? '' : '<p class="foot">Live the Moment. Embrace the Shock. Feel the Pulse.</p>'}</div>`; }
  catch (err) { showFatal(err); return; }
  document.title = `${mod.id === 'kb' ? 'Pulse AI · Memory' : mod.name} · ${mod.solo || mod.id === 'home' ? 'THP OS' : 'THP Command Center'}`;
  if (typeof osAfterRender === 'function') osAfterRender(mod);
  const dTitle = document.getElementById('dTitle'); if (dTitle) { dTitle.style.height = 'auto'; dTitle.style.height = dTitle.scrollHeight + 'px'; }
  if (mod.reader && typeof pvAfterRender === 'function') pvAfterRender();
  if (typeof routeNotes === 'function') routeNotes();
}
function header(mod, extra = '') {
  const db = mod.db ? dbById(mod.db) : null;
  return `<div class="page-head"><h1 class="h1">${esc(mod.name)}</h1></div>${extra}`;   /* v48: geen modulenummer (zoals v47: geen 01–14) */
}
const cardHead = (title, icon, right = '') => `<div class="card-head"><h2 class="h2">${icon ? ic(icon) : ''}${esc(title)}</h2>${right}</div>`;
const toolbar = (left, right) => `<div class="toolbar"><span class="hint">${left}</span>${right}</div>`;

/* ===== Views ===== */
/* Dashboard: één statusrij, Nu (dash.js), modules in een sluitend raster (geen nummers; badge = aantal gekoppelde taken/projecten rechtsboven op het icoon). */
const MOD_NL = { '01': 'Merk', '02': 'Ecosysteem', '03': 'Academy', '04': 'Lifestyle', '05': 'Movement', '06': 'Apparel', '07': 'Contentstudio', '08': 'Projecten', '09': 'Taken', '10': 'Kennis', '11': 'Bestanden', '12': 'Strategie & planning', '14': 'Instellingen & archief' };
function todayCard() {
  const S = taskStats(), open = S.open, td = S.td, overdue = S.overdue, dueToday = S.today, inProg = S.prog;
  const d = new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
  const stat = (n, l, href, extra = '', hot = false) => `<a class="ts${hot ? ' hot' : ''}" href="${href}"${extra}><b>${n}</b><span>${l}</span></a>`;
  const next = open.filter(t => t.deadline).sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 2);
  const dueTxt = t => t.deadline < td ? 'Te laat · ' + fmtDate(t.deadline).replace(/ \d{4}$/, '') : t.deadline === td ? 'Vandaag' : fmtDate(t.deadline).replace(/ \d{4}$/, '');
  return `<section class="card today-card"><div class="tc-top"><span class="tc-date">${esc(d.charAt(0).toUpperCase() + d.slice(1))}</span></div>
    <div class="tc-stats">${stat(open.length, 'Open', '#/m/09', ' data-tf="All"')}${overdue ? stat(overdue, 'Te laat', '#/m/09', ' data-tf="All"', true) : stat(dueToday, 'Vandaag', '#/m/09', ' data-tf="All"')}${stat(inProg, 'Bezig', '#/m/09', ' data-tf="In Progress"')}${stat(S.wait, WAIT, '#/m/09', ' data-tf="' + WAIT + '"', S.wait > 0)}</div>
    ${next.length ? `<div class="tc-next">${next.map(t => `<button type="button" class="tc-task" data-act="edit" data-col="tasks" data-id="${t.id}"><span class="tg-ic">${taskCircle(t.status)}</span><span class="tc-t">${esc(t.title)}</span><span class="tc-due${t.deadline <= td ? ' hot' : ''}">${dueTxt(t)}</span></button>`).join('')}</div>` : ''}
    <div class="tc-actions"><button class="btn-primary" data-act="add" data-col="tasks">${ic('plus')} Nieuwe taak</button><button class="btn-outline" data-nact="new">${ic('note')} Nieuwe notitie</button><a class="icon-btn tc-search" href="#/kb" aria-label="Zoeken met Pulse AI">${ic('search')}</a></div></section>`;
}
document.addEventListener('click', e => { const a = e.target.closest('a[data-tf]'); if (a) { ui.tFilter = a.dataset.tf; ui.tGrp = a.dataset.tgrp || ''; } }, true);
/* raster zonder gaten: 12 kolommen; tegel = 6 (telefoon) / 4 (≥600px) / 3 (≥900px); de laatste rij rekt uit */
const fillGrid = n => ` data-r2="${n % 2}" data-r3="${n % 3}" data-r4="${n % 4}"`;
function viewDashboard() {
  const records = DATABASES.reduce((n, d) => n + dbCount(d), 0);
  const pn = id => { const p = PILLARS.find(x => x.module === id); return p ? state.tasks.filter(t => t.pillar === p.id && stOf(t) !== 'Completed').length + state.projects.filter(t => t.pillar === p.id && t.status !== 'Completed').length : 0; };
  const mods = MODULES.filter(m => m.id !== '00');
  return `<div class="page-head dash-head"><h1 class="h1">Dashboard</h1></div>
  ${todayCard()}
  ${typeof dashNu === 'function' ? dashNu() : ''}
  <section class="card card-pad dash-sec">${cardHead('Modules', 'grid', `<span class="dn-n">${mods.length}</span>`)}
    <div class="dash-grid"${fillGrid(mods.length)}>${mods.map(m => { const n = pn(m.id); return `<a class="dash-tile" href="${m.ext || '#/m/' + m.id}"${m.ext ? ' target="_blank" rel="noopener"' : ''}><span class="dash-ic">${ic(MOD_ICON[m.id])}${n ? `<i class="dash-badge" aria-label="${n} open">${n > 99 ? '99+' : n}</i>` : ''}</span><span class="dash-l">${esc(MOD_NL[m.id] || m.name.replace(/ Center$/, ''))}</span></a>`; }).join('')}</div></section>
  ${recentNotesCard()}
  <details class="card dash-sys"><summary>${ic('db')}<span><b>Systeem</b><small>${mods.length} modules · ${DATABASES.length} databases · ${records} records · ${PILLARS.length} pijlers</small></span>${ic('chev')}</summary>
    <div class="rows">${DATABASES.map(d => `<div class="row-item"><span class="ri-ic">${ic('db')}</span><div class="ri-main"><div class="ri-t">${esc(d.name)}</div></div>${badge(String(dbCount(d)), dbCount(d) ? 'accent' : 'grey')}</div>`).join('')}</div></details>`;
}
function pillarCards() {
  return `<div class="pillars">${PILLARS.map(p => {
    const n = state.tasks.filter(t => t.pillar === p.id).length + state.projects.filter(t => t.pillar === p.id).length;
    return `<a class="card alert-card pillar" href="#/m/${p.module}" style="--edge:${p.color}"><div class="alert-row"><div class="icon-box">${ic(MOD_ICON[p.module])}</div><div class="alert-body">
      <div class="eyebrow-edge">${esc(p.sub)}</div><h3 class="h2">${esc(p.name)}</h3><div class="hint">${n} linked tasks & projects</div></div><span class="ri-chev">${ic('chev')}</span></div></a>`;
  }).join('')}</div>`;
}
function viewEcosystem(mod) {
  return header(mod) + `<div class="sec-title"><h2 class="h2">The three pillars</h2></div>${pillarCards()}` + itemList('m02', mod);
}
const TASK_CIRCLE = { Backlog: '<circle cx="12" cy="12" r="8.5"/>', Planned: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="3.2 2.6"/>',
  'In Progress': '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
  Review: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.6" fill="currentColor" stroke="none"/>',
  Completed: '<circle cx="12" cy="12" r="9.5" fill="currentColor" stroke="none"/><path d="M7.8 12.3l2.9 2.9 5.6-5.8" stroke="var(--on-accent)" stroke-width="2"/>' };
const taskCircle = s => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TASK_CIRCLE[s] || TASK_CIRCLE.Backlog}</svg>`;
const taskNoteChip = t => { if (typeof notesForTask !== 'function') return ''; const ns = notesForTask(t.id); if (!ns.length) return ''; const fc = ns.reduce((s, n) => s + filesOf(n.id).length, 0);
  return `<button type="button" class="badge badge-btn-plain" data-nact="open-note" data-id="${ns[0].id}" aria-label="Open linked note">${ic('note')}${ns.length}${fc ? ` ${ic('clip')}${fc}` : ''}</button>`; };
const taskNotion = t => { const u = t.notion || t.notion_url || ''; return /^https:\/\/(app\.|www\.)?notion\.(so|com)\//.test(u) ? `<a class="badge badge-btn-plain" href="${esc(u)}" target="_blank" rel="noopener">Notion</a>` : ''; };
function taskRow(t) {
  const done = t.status === 'Completed', od = isOverdue(t);
  const meta = [`<button type="button" class="badge badge-btn ${done ? 'badge-accent' : (KIND[t.status] === 'white' ? 'badge-white' : '')}" data-act="tstatus" data-id="${t.id}" aria-label="Change status: ${esc(t.status)}">${esc(isWait(t) ? WAIT : t.status)}</button>`,
    t.priority ? badge(t.priority) : '', t.owner ? badge(t.owner, 'grey') : '',
    pillarChip(t.pillar), t.deadline ? badge((od ? 'Overdue · ' : 'Due ') + fmtDate(t.deadline), od ? 'white' : 'grey') : '', taskNoteChip(t), taskNotion(t)].join('');
  return `<div class="task-row${done ? ' done' : ''}" data-status="${esc(t.status)}">
    <button type="button" class="tcheck" data-act="tcheck" data-id="${t.id}" aria-label="${done ? 'Mark as not completed' : 'Mark as completed'}" aria-pressed="${done}">${taskCircle(t.status)}</button>
    <button type="button" class="task-main" data-act="edit" data-col="tasks" data-id="${t.id}"><span class="task-t">${esc(t.title)}</span>${t.desc ? `<span class="task-d">${esc(t.desc)}</span>` : ''}</button>
    <div class="task-meta">${meta}</div>
  </div>`;
}
function viewTasks(mod) {
  const f = ui.tFilter || 'All';
  const inGrp = g => g === WAIT ? isWait : t => !g || t.group === g;
  const TG = TASK_GROUPS.filter(g => state.tasks.some(inGrp(g))), tg = TG.includes(ui.tGrp) ? ui.tGrp : '', inG = inGrp(tg);
  const gchips = TG.length ? `<div class="chips tgrp" role="tablist">${['', ...TG].map(g => `<button type="button" class="chip" role="tab" aria-selected="${tg === g}" data-act="tgrp" data-v="${esc(g)}">${esc(g || 'Alle')} <small>${state.tasks.filter(t => inGrp(g)(t) && stOf(t) !== 'Completed').length}</small></button>`).join('')}</div>` : '';
  const count = s => s === 'All' ? state.tasks.filter(inG).length : state.tasks.filter(t => stView(t) === s && inG(t)).length;
  const chips = `<div class="chips" role="tablist">${['All', ...TASK_VIEW()].filter(x => x !== WAIT || state.tasks.some(isWait)).map(s => `<button type="button" class="chip" role="tab" aria-selected="${f === s}" data-act="tfilter" data-v="${esc(s)}">${esc(s)} <small>${count(s)}</small></button>`).join('')}</div>`;
  const groups = (f === 'All' ? TASK_VIEW().filter(x => x !== WAIT || state.tasks.some(t => isWait(t) && inG(t))) : [f]).map(s => {
    const list = state.tasks.filter(t => stView(t) === s && inG(t)), closed = ui.tClosed.has(s);
    return `<section class="card task-group${closed ? ' closed' : ''}">
      <div class="tg-head"><button type="button" class="tg-toggle" data-act="tgroup" data-v="${esc(s)}" aria-expanded="${!closed}"><span class="tg-ic">${taskCircle(s === WAIT ? 'Review' : s)}</span><span class="tg-t">${esc(s)}</span>${badge(String(list.length), list.length ? 'accent' : 'grey')}<span class="tg-chev">${ic('chev')}</span></button>
      ${s === WAIT ? '' : `<button type="button" class="icon-btn tg-add" data-act="add" data-col="tasks" data-preset-status="${esc(s)}" aria-label="Add task to ${esc(s)}">${ic('plus')}</button>`}</div>
      ${closed ? '' : `<div class="task-list">${list.map(taskRow).join('') || `<div class="empty">No ${s.toLowerCase()} tasks</div>`}</div>`}
    </section>`;
  }).join('');
  const open = taskStats().open.length;
  return header(mod, toolbar(`${open} open, ${state.tasks.length} totaal`, `<button class="btn-primary" data-act="add" data-col="tasks"${f !== 'All' ? ` data-preset-status="${esc(f)}"` : ''}>${ic('plus')} Nieuwe taak</button>`)) + gchips + chips + `<div class="task-groups">${groups}</div>`;
}
function openStatusPicker(id) {
  const t = state.tasks.find(x => x.id === id); if (!t) return;
  const form = $('#modalForm');
  form.innerHTML = `<div class="modal-head"><div><div class="eyebrow-accent">Change status</div><h3 class="h2">${esc(t.title)}</h3></div><button type="button" class="icon-btn" id="xBtn" aria-label="Close"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <div class="status-pick">${TASK_STATUSES.map(s => `<button type="button" class="sp-opt${s === t.status ? ' on' : ''}" data-set-status="${esc(s)}"><span class="tg-ic">${taskCircle(s)}</span><span>${s}</span>${s === t.status ? `<span class="sp-cur">Current</span>` : ''}</button>`).join('')}</div>`;
  form.onsubmit = e => e.preventDefault();
  $('#xBtn').onclick = () => $('#modal').close();
  form.querySelectorAll('[data-set-status]').forEach(b => b.onclick = () => { setTaskStatus(t, b.dataset.setStatus); $('#modal').close(); });
  $('#modal').showModal();
}
function setTaskStatus(t, s) { if (s === t.status) return; if (s === 'Completed') t.prevStatus = t.status; t.status = s; t.updated = Date.now(); save(); render(); }
const tabsHtml = (act, cur, opts, count) => `<div class="tabs" role="tablist">${opts.map(s => `<button class="tab" role="tab" aria-selected="${cur === s}" data-act="${act}" data-v="${esc(s)}">${esc(s)} <small>${count(s)}</small></button>`).join('')}</div>`;
const listRow = (col, r, meta) => `<div class="row-item"><div class="ri-main"><div class="ri-t">${esc(r.title)}</div>${meta}</div><button class="btn-outline btn-sm" data-act="edit" data-col="${col}" data-id="${r.id}">${ic('edit')} Edit</button></div>`;
function viewKnowledge(mod) {
  const list = state.knowledge.filter(k => ui.kFilter === 'All' || k.status === ui.kFilter)
    .filter(k => !ui.q || (k.title + ' ' + (k.body || '')).toLowerCase().includes(ui.q.toLowerCase()));
  return header(mod, toolbar(`${state.knowledge.length} entries`, `<span class="btn-row"><a class="btn-outline btn-sm" href="#/docs">${ic('doc')} Docs</a><button class="btn-primary" data-act="add" data-col="knowledge">${ic('plus')} New entry</button></span>`)) +
    `<label class="field">${ic('search')}<input id="kSearch" placeholder="Search knowledge…" value="${esc(ui.q)}"></label>` +
    tabsHtml('kfilter', ui.kFilter, ['All', ...INFO_STATUSES], s => s === 'All' ? state.knowledge.length : state.knowledge.filter(k => k.status === s).length) +
    `<section class="card"><div class="rows pad">${list.map(k => listRow('knowledge', k, `${k.body ? `<div class="hint pre">${esc(k.body)}</div>` : ''}<div class="badges">${statusChip(k.status)}${pillarChip(k.pillar)}</div>`)).join('') || '<div class="empty">No entries</div>'}</div></section>`;
}
function viewFiles(mod) {
  const list = state.files.filter(f => ui.fFilter === 'All' || f.category === ui.fFilter);
  return header(mod, toolbar(`${state.files.length} file records`, `<button class="btn-primary" data-act="add" data-col="files">${ic('plus')} New file</button>`)) +
    tabsHtml('ffilter', ui.fFilter, ['All', ...FILE_CATS], s => (s === 'All' ? state.files.length : state.files.filter(f => f.category === s).length) + noteFileCount(s)) + noteFilesSection(ui.fFilter) +
    `<section class="card"><div class="rows pad">${list.map(f => listRow('files', f, `<div class="badges">${badge(f.category)}${pillarChip(f.pillar)}${f.link ? (/^https?:\/\//.test(f.link) ? `<a class="link" href="${esc(f.link)}" target="_blank" rel="noopener">Open ${ic('link')}</a>` : `<span class="hint">${esc(f.link)}</span>`) : ''}</div>${f.notes ? `<div class="hint">${esc(f.notes)}</div>` : ''}`)).join('') || '<div class="empty">No files</div>'}</div></section>`;
}
function viewProjects(mod) {
  return header(mod, toolbar(`${state.projects.length} projects`, `<button class="btn-primary" data-act="add" data-col="projects">${ic('plus')} New project</button>`)) +
    `<div class="proj-grid">${state.projects.map(p => { const pr = Math.max(0, Math.min(100, +p.progress || 0)); return `<section class="card card-pad proj">
      <div class="card-head"><h3 class="h2">${esc(p.title)}</h3><button class="btn-outline btn-sm" data-act="edit" data-col="projects" data-id="${p.id}">${ic('edit')} Edit</button></div>
      <div class="badges">${statusChip(p.status)}${pillarChip(p.pillar)}${p.deadline ? badge(fmtDate(p.deadline)) : ''}</div>
      <div class="prog"><span class="hint">Progress</span><b>${pr}%</b></div><div class="track"><i style="width:${pr}%"></i></div>
      ${p.notes ? `<div class="hint">${esc(p.notes)}</div>` : ''}</section>`; }).join('') || '<div class="card card-pad empty">No projects</div>'}</div>`;
}
const itemLink = l => !l ? '' : /^#\//.test(l) ? `<a class="link" href="${esc(l)}">Openen</a>` : /^https:\/\//.test(l) ? `<a class="link" href="${esc(l)}" target="_blank" rel="noopener">Openen</a>` : '';
function itemList(col, mod) {
  const items = getCol(col);
  return `<section class="card card-pad">${cardHead(`${mod.name} items`, MOD_ICON[mod.id], `<button class="btn-primary btn-sm" data-act="add" data-col="${col}" data-preset-pillar="${mod.pillar || ''}">${ic('plus')} Add</button>`)}
  <div class="rows">${items.map(it => listRow(col, it, `${it.notes ? `<div class="hint pre">${esc(it.notes)}</div>` : ''}<div class="badges">${statusChip(it.status)}${pillarChip(it.pillar)}${itemLink(it.link)}</div>`)).join('') || '<div class="empty">No items</div>'}</div></section>`;
}
function viewGeneric(mod) {
  if (mod.ext) return header(mod) + `<a class="btn-primary btn-sm" href="${mod.ext}" target="_blank" rel="noopener">${ic('link')} Website</a>` + (getCol('m' + mod.id).length ? itemList('m' + mod.id, mod) : '');   // bestaande items blijven bereikbaar
  return header(mod) + itemList('m' + mod.id, mod);
}
function viewSettings(mod) {
  if (typeof viewSettingsList === 'function') return viewSettingsList(mod);
  const total = DATABASES.reduce((n, d) => n + dbCount(d), 0);
  return header(mod) + (typeof acctCard === 'function' ? acctCard() : '') + themeSection() + (typeof widgetSettingsCard === 'function' ? widgetSettingsCard() : '') + `<section class="card card-pad">${cardHead('Data & backup', 'db')}
    <div class="hint">${total} records · ${NOTES.length} notes · ${NFILES.length} files · <span id="storageUsed2"></span></div>
    <div class="btn-row wrap"><button class="btn-primary" data-act="export-all">${ic('down')} Export all data (ZIP)</button>
    <button class="btn-outline" data-act="export">${ic('down')} Export JSON (no files)</button>
    <label class="btn-outline">${ic('up')} Import<input type="file" id="importFile" accept=".zip,.json,application/zip,application/json" hidden></label>
    <button class="btn-outline" data-act="hard-reload">${ic('refresh')} Refresh app</button>
    <button class="btn-outline danger" data-act="reset">${ic('trash')} Reset all data</button></div></section>
    <a class="card card-pad set-link" href="#/werkwijze">${ic('info')}<b>Werkwijze</b>${ic('chev')}</a>` + itemList('m14', { ...mod, name: 'Archive' });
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
  return `<section class="card card-pad" id="themeCard">${cardHead('Thema', 'palette')}
    <div class="theme-presets">${THPTheme.PRESETS.map(p => `<button type="button" class="preset ${sameTheme(p, t) ? 'on' : ''}" data-act="preset" data-v="${p.id}">
      <span class="sw"><i style="background:${p.bg}"></i><i style="background:${p.surface}"></i><i style="background:${p.text}"></i><i style="background:${p.accent}"></i></span><span>${esc(p.name)}</span></button>`).join('')}</div>
    <div class="preview card-soft" aria-label="Live preview"><div class="eyebrow-accent">Live preview</div>
      <div class="h2">Feel the Pulse</div><div class="hint">Secondary text</div>
      <div class="badges">${badge('Final', 'accent')}${badge('Approved', 'white')}${badge('Draft')}<span class="tag">Academy</span></div>
      <div class="track"><i style="width:65%"></i></div>
      <div class="btn-row"><button type="button" class="btn-primary">Primary</button><button type="button" class="btn-outline">Secondary</button></div></div>
    <div id="contrastNote">${contrastNote(t) ? `<div class="contrast-warn">${contrastNote(t)}</div>` : ''}</div>
  </section>`;
}
function setTheme(t, rerender) {
  t = THPTheme.apply(t); THPTheme.save(t);
  if (rerender) { const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  COLOR_FIELDS.forEach(([k]) => { const h = document.querySelector(`[data-hex="${k}"]`); if (h) h.textContent = t[k].toUpperCase(); });
  document.querySelectorAll('[data-act=preset]').forEach(b => b.classList.toggle('on', sameTheme(THPTheme.PRESETS.find(p => p.id === b.dataset.v), t)));
  const n = document.getElementById('contrastNote'); if (n) { const msg = contrastNote(t); n.innerHTML = msg ? `<div class="contrast-warn">${msg}</div>` : ''; }
}
function toggleLightDark() {
  const t = THPTheme.load(), dark = THPTheme.contrast(t.bg, '#000000') < THPTheme.contrast(t.bg, '#ffffff');
  setTheme(THPTheme.PRESETS.find(p => p.id === (dark ? 'default' : 'dark')), true);
}

/* ===== Modal form ===== */
function openForm(col, id, presets = {}) {
  const sc = schemaFor(col), list = getCol(col);
  const rec = id ? list.find(r => r.id === id) : null;
  const val = k => rec ? rec[k] : (presets[k] ?? (k === 'progress' ? 0 : ''));
  const field = f => {
    const v = val(f.k) ?? '';
    if (f.k === 'title') return `<label class="f-title"><span class="sr-only">${f.label}</span><input name="title" type="text" value="${esc(v)}" placeholder="${esc(f.label)}" autocomplete="off" enterkeyhint="done" required></label>`;
    if (f.type === 'textarea') return `<label class="f-textarea">${f.label}<textarea name="${f.k}" rows="3">${esc(v)}</textarea></label>`;
    if (f.type === 'select') return `<label class="f-select">${f.label}<select name="${f.k}">${(f.k === 'pillar' && v && !f.options.some(o => (Array.isArray(o) ? o[0] : o) === v) && pillarById(v) ? [...f.options, [v, pillarById(v).name]] : f.options).map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${ov === v ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select></label>`;
 return `<label class="f-${f.type}">${f.label}<input name="${f.k}" type="${f.type}" value="${esc(v)}" ${f.req ? 'required' : ''} ${f.min != null ? `min="${f.min}" max="${f.max}"` : ''}></label>`;
  };
  const form = $('#modalForm');
  form.innerHTML = `<div class="modal-head cmp-head"><h3 class="h2">${rec ? esc(sc.label) : 'New ' + esc(sc.label.toLowerCase())}</h3><button type="button" class="icon-btn" id="xBtn" aria-label="Close"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <div class="fields">${sc.fields.map(field).join('')}</div>
    ${col === 'tasks' && rec ? taskNotesBlock(rec) : ''}
    <div class="form-acts">${rec ? `<button type="button" class="btn-outline danger" id="delBtn">${ic('trash')} Delete</button>` : ''}${col === 'tasks' && rec ? `<button type="button" class="icon-btn" data-ios="share-task" data-id="${esc(rec.id)}" aria-label="Delen">${ic('share')}</button>${rec.deadline ? `<button type="button" class="icon-btn" data-ios="ics-task" data-id="${esc(rec.id)}" aria-label="Naar agenda">${ic('calendar')}</button>` : ''}` : ''}<span class="spacer"></span>
    <button type="button" class="btn-ghost" id="cancelBtn">Cancel</button><button type="submit" class="btn-primary cmp-save">${rec ? 'Save' : 'Add ' + esc(sc.label.toLowerCase())}</button></div>`;
  form.className = 'composer cmp-' + col;
  form.onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!String(data.title || '').trim()) return;
    if ('progress' in data) data.progress = Math.max(0, Math.min(100, parseInt(data.progress, 10) || 0));
    if (rec) Object.assign(rec, data, { updated: Date.now() });
    else list.unshift({ id: uid(), created: Date.now(), ...data });
    save(); $('#modal').close(); render();
  };
  $('#cancelBtn').onclick = $('#xBtn').onclick = () => $('#modal').close();
  if (rec) $('#delBtn').onclick = async () => {
    if (!await THP.ui.confirm({ title: `Delete “${rec.title}”?`, confirm: 'Delete', cancel: 'Cancel', danger: true })) return;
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
  } else if (act === 'tcheck') {
    const t = state.tasks.find(x => x.id === id); if (!t) return;
    setTaskStatus(t, t.status === 'Completed' ? (t.prevStatus && t.prevStatus !== 'Completed' ? t.prevStatus : 'Backlog') : 'Completed');
  } else if (act === 'tstatus') { openStatusPicker(id); }
  else if (act === 'tfilter') { ui.tFilter = b.dataset.v; render(); }
  else if (act === 'tgrp') { ui.tGrp = b.dataset.v; render(); }
  else if (act === 'tgroup') { const s = b.dataset.v; ui.tClosed.has(s) ? ui.tClosed.delete(s) : ui.tClosed.add(s); render(); }
  else if (act === 'kfilter') { ui.kFilter = b.dataset.v; render(); }
  else if (act === 'ffilter') { ui.fFilter = b.dataset.v; render(); }
  else if (act === 'preset') { const p = THPTheme.PRESETS.find(x => x.id === b.dataset.v); if (p) setTheme(p, true); }
  else if (act === 'hard-reload') { hardReload(); }
  else if (act === 'theme-toggle') { toggleLightDark(); }
  else if (act === 'theme-reset') { setTheme(THPTheme.DEFAULT, true); }
  else if (act === 'export') {
    const blob = new Blob([JSON.stringify({ ...state, theme: THPTheme.load(), notes: NOTES }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `thp-backup-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } else if (act === 'export-all') {
    b.disabled = true; exportAllZip().catch(err => THP.ui.alert({ title: 'Export failed', message: err.message })).finally(() => { b.disabled = false; });
  } else if (act === 'reset') {
    THP.ui.confirm({ title: 'Reset all data?', message: 'Back to the starter content. This cannot be undone.', confirm: 'Reset', cancel: 'Cancel', danger: true }).then(ok => { if (ok) { state = seed(); save(); render(); } });
  }
});
document.addEventListener('change', e => {
  if (e.target.id !== 'importFile' || !e.target.files[0]) return;
  const file = e.target.files[0]; e.target.value = '';
  if (/\.zip$/i.test(file.name) || /zip/.test(file.type)) {
    importZip(file).then(ok => { if (ok) { render(); THP.ui.toast('Backup imported', { type: 'ok' }); } }).catch(err => THP.ui.alert({ title: 'Import failed', message: err.message }));
    return;
  }
  file.text().then(async txt => {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.tasks)) throw new Error('Not a THP backup file');
    if (!await THP.ui.confirm({ title: 'Replace all current data?', message: 'With the data in this backup.', confirm: 'Replace', cancel: 'Cancel', danger: true })) return;
    const { theme, notes, ...rest } = d; state = { ...seed(), ...rest, items: d.items || {} }; save(); if (Array.isArray(notes)) await importNotesFromJson(notes); if (theme) { THPTheme.save(THPTheme.apply(theme)); } render(); THP.ui.toast('Backup imported', { type: 'ok' });
  }).catch(err => THP.ui.alert({ title: 'Import failed', message: err.message }));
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
window.addEventListener('hashchange', () => { openDrawer(false); render(); window.scrollTo(0, 0); });
{ const sc = () => document.documentElement.classList.toggle('is-scrolled', window.scrollY > 2); window.addEventListener('scroll', sc, { passive: true }); window.addEventListener('hashchange', () => setTimeout(sc, 0)); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') $('#modal').close(); });

function initApp() {
  appStarted = true;
  buildDrawer();
  if (!location.hash || location.hash === '#/' || location.hash === '#') history.replaceState(null, '', '#/home');
  render();
}
// Wait until notes.js (loaded after this file) is ready, then start.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initApp); else initApp();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}));
