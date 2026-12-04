/* THP OS app registry. Add a future app with ONE entry here:
   { id, name, icon (ICON key), route (hash), desc, line() (live one-liner on the hub tile, optional),
     entry (global view function, for standalone apps) + match (route regex),
     category: 'core' (Apps section on Home) or 'addon' (Add-ons section),
     parent: '<app id>' (optional: a sub-tool opened from its parent app's own screen; not on Home or in the menu; back goes to the parent) }
   Apps without `entry` open a part of Command Center (e.g. Notes, Files, Pulse AI). */
'use strict';
const _n = (v, one, many) => `${v} ${v === 1 ? one : many}`;
const _open = () => (typeof taskStats === 'function' ? taskStats().open : state.tasks.filter(t => t.status !== 'Completed'));
const THP_APPS = [
  { id: 'cc', category: 'core', name: 'Command Center', icon: 'cc', route: '#/m/00', desc: 'Dashboard, 15 modules & tasks', wide: true,
    line: () => { const o = _open(), od = o.filter(isOverdue).length; return _n(o.length, 'open task', 'open tasks') + (od ? ` · ${od} overdue` : ''); } },
  { id: 'docs', category: 'core', name: 'Docs', icon: 'doc', route: '#/docs', entry: 'viewDocs', match: /^#\/docs?(\/|$)/, desc: 'Documents & THP Knowledge',
    line: () => typeof DOCS !== 'undefined' && docsReady ? _n(DOCS.length, 'document', 'documents') : 'Documents' },
  { id: 'tasks', category: 'core', name: 'Tasks', icon: 'tasks', route: '#/m/09', desc: 'Task list',
    line: () => { const o = _open(), p = o.filter(t => stOf(t) === 'In Progress').length; return `${o.length} open${p ? ` · ${p} bezig` : ''}`; } },
  { id: 'files', category: 'core', name: 'Files', icon: 'files', route: '#/m/11', desc: 'All files, edit & organise',
    line: () => _n((typeof NFILES !== 'undefined' ? NFILES.length : 0) + state.files.length, 'file', 'files') },
  { id: 'ecosystem', category: 'core', name: 'Ecosysteem', icon: 'layers', route: '#/ecosystem', entry: 'viewEco', match: /^#\/ecosystem\/?$/, desc: 'Ledenapp, feed, chat & widgets', line: () => { const u = typeof chUnread === 'function' ? chUnread() : 0; return u ? `Chat · ${u} nieuw` : 'Ledenapp · Feed · Chat'; } },
  { id: 'website', category: 'core', name: 'Website', icon: 'globe', route: '#/website', entry: 'viewWebsite', match: /^#\/website(\/|$)/, desc: 'Website manager',
    line: () => typeof WS !== 'undefined' && THP_SB && THP_SB.session ? (WS.newN ? `${WS.newN} nieuw` : 'Apply Now') : 'Apply Now' },
  { id: 'eco-members', category: 'core', parent: 'ecosystem', name: 'Ledenapp', icon: 'users', route: '#/ecosystem/members', entry: 'viewEco', match: /^#\/ecosystem\/members(\/|$)/, desc: 'THP Members' },
  { id: 'ecowidgets', category: 'core', parent: 'ecosystem', name: 'Widgets', icon: 'phone', route: '#/ecosystem/widgets', entry: 'viewEcoWidgets', match: /^#\/ecosystem\/widgets(\/|$)/, desc: 'CC-, Quote- en Ledenwidget' },
  { id: 'leden', category: 'core', parent: 'ecosystem', name: 'Leden', icon: 'users', route: '#/leden', entry: 'viewLeden', match: /^#\/leden(\/|$)/, desc: 'Leden, feed & moderatie' },
  { id: 'lessen', category: 'addon', parent: 'academy', name: 'Lesmanager', icon: 'academy', route: '#/lessen', entry: 'viewLessen', match: /^#\/lessen(\/|$)/, desc: 'Lessen beheren' },
  { id: 'courses', category: 'addon', parent: 'academy', name: 'Courses', icon: 'academy', route: '#/academy/courses', entry: 'viewCourses', match: /^#\/academy\/courses(\/|$)/, desc: 'Courses & lessen' },
  { id: 'brand', category: 'core', name: 'Brand Kit', icon: 'brand', route: '#/brand', entry: 'viewBrand', match: /^#\/brand(\/|$)/, desc: 'Merk, logo\'s & taal' },
  { id: 'cloud', category: 'core', name: 'Cloud', icon: 'cloud', route: '#/cloud', entry: 'viewCloud', match: /^#\/cloud(\/|$)/, desc: 'Privé bestanden' },
  { id: 'settings', category: 'core', name: 'Settings', icon: 'settings', route: '#/m/14', desc: 'Theme, backup & archive' },
  { id: 'notes', category: 'addon', name: 'Notes', icon: 'pen', route: '#/notes', desc: 'Notes with files',
    line: () => typeof NOTES !== 'undefined' && notesReady ? _n(NOTES.length, 'note', 'notes') : 'Notes' },
  { id: 'kb', category: 'addon', name: 'Pulse AI', icon: 'search', route: '#/kb', desc: 'Search everything' }
];
