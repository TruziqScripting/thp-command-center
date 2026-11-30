/* THP OS app registry. Add a future app with ONE entry here:
   { id, name, icon (ICON key), route (hash), entry (global view function, for standalone apps), match (route regex), desc }
   Apps without `entry` open a part of Command Center (e.g. Notes, Files, Pulse AI). */
'use strict';
const THP_APPS = [
  { id: 'cc', name: 'Command Center', label: 'Command', icon: 'cc', route: '#/m/00', desc: 'Dashboard, 15 modules & tasks' },
  { id: 'docs', name: 'Docs', icon: 'doc', route: '#/docs', entry: 'viewDocs', match: /^#\/docs?(\/|$)/, desc: 'Documents, folders & THP Knowledge' },
  { id: 'notes', name: 'Notes', icon: 'pen', route: '#/notes', desc: 'Notes with files' },
  { id: 'tasks', name: 'Tasks', icon: 'tasks', route: '#/m/09', desc: 'Task list' },
  { id: 'files', name: 'Files', icon: 'files', route: '#/m/11', desc: 'All files: notes, docs & converted' },
  { id: 'convert', name: 'Converter', icon: 'convert', route: '#/convert', entry: 'viewConvert', match: /^#\/convert(\/|$)/, desc: 'Convert & make files: images, PDF, MP3/MP4, docs' },
  { id: 'dl', name: 'Downloader', icon: 'dl', route: '#/dl', entry: 'viewDownloader', match: /^#\/dl(\/|$)/, desc: 'Social media links: info, thumbnails & direct media' },
  { id: 'kb', name: 'Pulse AI', icon: 'search', route: '#/kb', desc: 'Search everything' },
  { id: 'widget', name: 'Widget', icon: 'phone', route: '#/widget', desc: 'iPhone home-screen widget' },
  { id: 'settings', name: 'Settings', icon: 'settings', route: '#/m/14', desc: 'Colours, backup & archive' }
];
const THP_DOCK = ['cc', 'docs', 'notes', 'kb'];
