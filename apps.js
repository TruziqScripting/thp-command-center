/* THP OS app registry. Add a future app with ONE entry here:
   { id, name, icon (ICON key), route (hash), desc, line() (live one-liner on the hub tile, optional),
     entry (global view function, for standalone apps) + match (route regex) }
   Apps without `entry` open a part of Command Center (e.g. Notes, Files, Pulse AI). */
'use strict';
const _n = (v, one, many) => `${v} ${v === 1 ? one : many}`;
const _open = () => state.tasks.filter(t => t.status !== 'Completed');
const THP_APPS = [
  { id: 'cc', name: 'Command Center', icon: 'cc', route: '#/m/00', desc: 'Dashboard, 15 modules & tasks', wide: true,
    line: () => { const o = _open(), od = o.filter(isOverdue).length; return _n(o.length, 'open task', 'open tasks') + (od ? ` · ${od} overdue` : ''); } },
  { id: 'docs', name: 'Docs', icon: 'doc', route: '#/docs', entry: 'viewDocs', match: /^#\/docs?(\/|$)/, desc: 'Documents & THP Knowledge',
    line: () => typeof DOCS !== 'undefined' && docsReady ? _n(DOCS.length, 'document', 'documents') : 'Documents' },
  { id: 'notes', name: 'Notes', icon: 'pen', route: '#/notes', desc: 'Notes with files',
    line: () => typeof NOTES !== 'undefined' && notesReady ? _n(NOTES.length, 'note', 'notes') : 'Notes' },
  { id: 'tasks', name: 'Tasks', icon: 'tasks', route: '#/m/09', desc: 'Task list',
    line: () => { const o = _open(), p = o.filter(t => t.status === 'In Progress').length; return `${o.length} open${p ? ` · ${p} in progress` : ''}`; } },
  { id: 'files', name: 'Files', icon: 'files', route: '#/m/11', desc: 'All files, edit & organise',
    line: () => _n((typeof NFILES !== 'undefined' ? NFILES.length : 0) + state.files.length, 'file', 'files') },
  { id: 'convert', name: 'Converter', icon: 'convert', route: '#/convert', entry: 'viewConvert', match: /^#\/convert(\/|$)/, desc: 'Images, PDF, MP3/MP4, docs', line: () => 'Images · PDF · audio · video' },
  { id: 'dl', name: 'Downloader', icon: 'dl', route: '#/dl', entry: 'viewDownloader', match: /^#\/dl(\/|$)/, desc: 'Links: info, thumbnails & files', line: () => 'Paste a link' },
  { id: 'kb', name: 'Pulse AI', icon: 'search', route: '#/kb', desc: 'Search everything', line: () => 'Search all THP data' },
  { id: 'widget', name: 'Widget', icon: 'phone', route: '#/widget', desc: 'iPhone home-screen widget',
    line: () => { try { return JSON.parse(localStorage.getItem('thp-widget-v1') || '{}').on ? 'Sync on' : 'Set up'; } catch (e) { return 'Set up'; } } },
  { id: 'settings', name: 'Settings', icon: 'settings', route: '#/m/14', desc: 'Theme, backup & archive', line: () => 'Theme · backup · archive' }
];
