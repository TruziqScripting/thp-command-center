/* THP OS app registry. Add a future app with ONE entry here:
   { id, name, icon (ICON key), route (hash), desc, line() (live one-liner on the hub tile, optional),
     entry (global view function, for standalone apps) + match (route regex),
     category: 'core' (Apps section on Home) or 'addon' (Add-ons section),
     parent: '<app id>' (optional: a sub-tool opened from its parent app's own screen; not on Home or in the menu; back goes to the parent) }
   Apps without `entry` open a part of Command Center (e.g. Notes, Files, Pulse AI). */
'use strict';
const _n = (v, one, many) => `${v} ${v === 1 ? one : many}`;
const _open = () => state.tasks.filter(t => t.status !== 'Completed');
const THP_APPS = [
  { id: 'cc', category: 'core', name: 'Command Center', icon: 'cc', route: '#/m/00', desc: 'Dashboard, 15 modules & tasks', wide: true,
    line: () => { const o = _open(), od = o.filter(isOverdue).length; return _n(o.length, 'open task', 'open tasks') + (od ? ` · ${od} overdue` : ''); } },
  { id: 'docs', category: 'core', name: 'Docs', icon: 'doc', route: '#/docs', entry: 'viewDocs', match: /^#\/docs?(\/|$)/, desc: 'Documents & THP Knowledge',
    line: () => typeof DOCS !== 'undefined' && docsReady ? _n(DOCS.length, 'document', 'documents') : 'Documents' },
  { id: 'tasks', category: 'core', name: 'Tasks', icon: 'tasks', route: '#/m/09', desc: 'Task list',
    line: () => { const o = _open(), p = o.filter(t => t.status === 'In Progress').length; return `${o.length} open${p ? ` · ${p} in progress` : ''}`; } },
  { id: 'files', category: 'core', name: 'Files', icon: 'files', route: '#/m/11', desc: 'All files, edit & organise',
    line: () => _n((typeof NFILES !== 'undefined' ? NFILES.length : 0) + state.files.length, 'file', 'files') },
  { id: 'ecosystem', category: 'core', name: 'Ecosystem', icon: 'layers', route: '#/ecosystem', entry: 'viewEco', match: /^#\/ecosystem\/?$/, desc: 'Ledenapp & widgets', line: () => 'Ledenapp · Widgets' },
  { id: 'eco-members', category: 'core', parent: 'ecosystem', name: 'Ledenapp', icon: 'users', route: '#/ecosystem/members', entry: 'viewEco', match: /^#\/ecosystem\/members(\/|$)/, desc: 'THP Members' },
  { id: 'widget', category: 'core', parent: 'ecosystem', name: 'Widgets', icon: 'phone', route: '#/ecosystem/widgets', desc: 'iPhone widgets',
    line: () => { try { return JSON.parse(localStorage.getItem('thp-widget-v1') || '{}').on ? 'Sync on' : ''; } catch (e) { return ''; } } },
  { id: 'leden', category: 'core', parent: 'ecosystem', name: 'Leden', icon: 'users', route: '#/leden', entry: 'viewLeden', match: /^#\/leden(\/|$)/, desc: 'Leden, feed & moderatie' },
  { id: 'courses', category: 'addon', parent: 'academy', name: 'Courses', icon: 'academy', route: '#/academy/courses', entry: 'viewCourses', match: /^#\/academy\/courses(\/|$)/, desc: 'Courses & lessen' },
  { id: 'brand', category: 'core', name: 'Brand Kit', icon: 'brand', route: '#/brand', entry: 'viewBrand', match: /^#\/brand(\/|$)/, desc: 'Master Overview V3' },
  { id: 'cloud', category: 'core', name: 'Cloud', icon: 'cloud', route: '#/cloud', entry: 'viewCloud', match: /^#\/cloud(\/|$)/, desc: 'Privé bestanden' },
  { id: 'settings', category: 'core', name: 'Settings', icon: 'settings', route: '#/m/14', desc: 'Theme, backup & archive' },
  { id: 'notes', category: 'addon', name: 'Notes', icon: 'pen', route: '#/notes', desc: 'Notes with files',
    line: () => typeof NOTES !== 'undefined' && notesReady ? _n(NOTES.length, 'note', 'notes') : 'Notes' },
  { id: 'kb', category: 'addon', name: 'Pulse AI', icon: 'search', route: '#/kb', desc: 'Search everything' },
  { id: 'convert', category: 'addon', name: 'Converter', icon: 'convert', route: '#/convert', entry: 'viewConvert', match: /^#\/convert(\/|$)/, desc: 'Images, PDF, MP3/MP4, docs' },
  { id: 'dl', category: 'addon', name: 'Downloader', icon: 'dl', route: '#/dl', entry: 'viewDownloader', match: /^#\/dl(\/|$)/, desc: 'Links: info, thumbnails & files' }
];
