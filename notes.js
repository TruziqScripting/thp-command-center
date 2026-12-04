/* THP Notes: rich notes with file attachments, stored in IndexedDB on this device.
   Loaded after app.js and uses its globals (state, ui, $, esc, ic, ICON, badge, render, …). */
'use strict';
Object.assign(ICON, {
  note: '<path d="M6 3.5h8.5L19 8v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1-1.5z"/><path d="M14 3.5V8h5M8.5 12.5h7M8.5 16h5"/>',
  clip: '<path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.2-8.2a3.3 3.3 0 0 1 4.7 4.7l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/>',
  pin: '<path d="M9 3.5h6l-1 5.5 3.5 3.5v1.5h-11V12.5L10 9z"/><path d="M12 14v6.5"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-8.5 8.5"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  more: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  list: '<path d="M9.5 6.5h11M9.5 12h11M9.5 17.5h11"/><circle cx="4.5" cy="6.5" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="17.5" r="1"/>',
  checklist: '<rect x="3" y="4.5" width="5" height="5" rx="1.2"/><path d="M4.2 16.4l1.3 1.3 2.4-2.6M11.5 7h9M11.5 16.5h9"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chain: '<path d="M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7L11.6 6.7"/><path d="M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1.5-1.5"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>'
});
MOD_ICON.notes = 'note';
const NOTES_MOD = { id: 'notes', name: 'Notes', fn: 'Notes & files', db: null, desc: 'Write notes with photos, PDFs and other files. Everything is stored on this device only.' };
Object.assign(ui, { nq: '', nStatus: 'All', nTag: 'All' });

/* ---------- IndexedDB ---------- */
const NDB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    if (this._p) return this._p;
    return (this._p = new Promise((res, rej) => {
      const r = indexedDB.open('thp-notes', 2); // v2 adds the 'docs' store (THP OS Docs)
      r.onupgradeneeded = () => { const d = r.result; ['notes', 'files', 'docs'].forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); }); };
      r.onsuccess = () => { this.db = r.result; this.db.onversionchange = () => { this.db.close(); location.reload(); }; res(this.db); };
      r.onerror = () => { this._p = null; rej(r.error); };
    }));
  },
  async tx(store, mode, fn) {
    const d = await this.open();
    return new Promise((res, rej) => { const t = d.transaction(store, mode), s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  },
  all(store) { return this.tx(store, 'readonly', s => s.getAll()); },
  put(store, v) { return this.tx(store, 'readwrite', s => s.put(v)); },
  del(store, id) { return this.tx(store, 'readwrite', s => s.delete(id)); },
  clear(store) { return this.tx(store, 'readwrite', s => s.clear()); }
};
let NOTES = [], NFILES = [], notesReady = false, notesError = '';
const fileUrls = new Map();
const fileUrl = f => { if (!fileUrls.has(f.id)) fileUrls.set(f.id, URL.createObjectURL(f.blob)); return fileUrls.get(f.id); };
const dropUrl = id => { if (fileUrls.has(id)) { URL.revokeObjectURL(fileUrls.get(id)); fileUrls.delete(id); } };
async function loadNotes() {
  try { [NOTES, NFILES] = await Promise.all([NDB.all('notes'), NDB.all('files')]); }
  catch (e) { notesError = 'Notes storage is not available in this browser (' + (e && e.message || e) + ').'; }
  notesReady = true; render();
}
const noteById = id => NOTES.find(n => n.id === id);
const filesOf = id => NFILES.filter(f => f.noteId === id).sort((a, b) => a.created - b.created);
const notesForTask = tid => NOTES.filter(n => (n.taskIds || []).includes(tid));
const isImg = f => /^image\//.test(f.type);
const fmtSize = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
const fmtStamp = t => t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const fmtShort = t => { if (!t) return ''; const d = new Date(t), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' }); };
const extOf = n => (String(n).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
function guessCat(f) {
  const e = extOf(f.name), t = f.type || '';
  if (/template/i.test(f.name) || ['dotx', 'potx', 'xltx', 'ait'].includes(e)) return 'Templates';
  if (/^(image|video|audio)\//.test(t) && !['svg', 'psd'].includes(e)) return 'Media';
  if (['svg', 'psd', 'ai', 'fig', 'sketch', 'xd', 'indd', 'eps', 'afdesign'].includes(e)) return 'Designs';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(e)) return 'Archive';
  if (['csv', 'json', 'xml', 'md', 'txt'].includes(e)) return 'Information';
  return 'Documents';
}
const textOf = html => { const d = document.createElement('div'); d.innerHTML = html || ''; d.querySelectorAll('li,p,h2,h3,div,br').forEach(el => el.append(' ')); return d.textContent.replace(/\s+/g, ' ').trim(); };

/* Keep only simple formatting tags; strip scripts, styles and attributes. */
function sanitize(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html'), root = doc.body.firstChild;
  const OK = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, H2: 1, H3: 1, P: 1, DIV: 1, BR: 1, UL: 1, OL: 1, LI: 1, A: 1, BLOCKQUOTE: 1 };
  (function walk(el) {
    [...el.childNodes].forEach(n => {
      if (n.nodeType === 3) return;
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|svg|math)$/i.test(n.nodeName)) { n.remove(); return; }
      walk(n);
      if (!OK[n.nodeName]) { n.replaceWith(...n.childNodes); return; }
      const keep = {};
      if (n.nodeName === 'A') { const h = n.getAttribute('href') || ''; if (/^(https?:|mailto:|tel:)/i.test(h)) keep.href = h; }
      if (n.nodeName === 'UL' && n.classList.contains('checklist')) keep.class = 'checklist';
      if (n.nodeName === 'LI' && n.classList.contains('checked')) keep.class = 'checked';
      [...n.attributes].forEach(a => n.removeAttribute(a.name));
      Object.entries(keep).forEach(([k, v]) => n.setAttribute(k, v));
      if (n.nodeName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener'); }
    });
  })(root);
  return root.innerHTML;
}

/* ---------- Notes list ---------- */
const tagOptions = () => [['All', 'All tags'], ...PILLARS.map(p => ['p:' + p.id, p.name]), ...state.projects.map(p => ['j:' + p.id, 'Project · ' + p.title]), ...MODULES.filter(m => m.id !== '00').map(m => ['m:' + m.id, m.id + ' · ' + m.name])];
const noteMatchesTag = (n, t) => t === 'All' || (t[0] === 'p' && n.pillar === t.slice(2)) || (t[0] === 'j' && n.project === t.slice(2)) || (t[0] === 'm' && n.module === t.slice(2));
const sortNotes = list => list.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updated || 0) - (a.updated || 0));
function noteThumb(n) {
  const img = filesOf(n.id).find(isImg);
  return img ? `<span class="nr-thumb"><img src="${fileUrl(img)}" alt="" loading="lazy"></span>` : `<span class="nr-thumb nr-ic">${ic('note')}</span>`;
}
function noteRow(n) {
  const fc = filesOf(n.id).length, snip = typeof pvSnippet === 'function' ? pvSnippet(n.html, 180) : textOf(n.html).slice(0, 140);
  return `<a class="note-row" href="${typeof pvHref === 'function' ? pvHref('note', n.id) : '#/note/' + n.id}">${noteThumb(n)}<span class="nr-main">
    <span class="nr-t">${n.pinned ? `<span class="nr-pin">${ic('pin')}</span>` : ''}${esc(n.title || 'Untitled note')}</span>
    ${snip ? `<span class="nr-s">${esc(snip)}</span>` : ''}
    <span class="nr-meta"><span>${fmtShort(n.updated)}</span>${n.status && n.status !== 'Draft' ? statusChip(n.status) : ''}${pillarChip(n.pillar)}${fc ? `<span class="nr-fc">${ic('clip')}${fc}</span>` : ''}</span></span></a>`;
}
function viewNotes() {
  const head = `<div class="page-head"><div class="eyebrow">${ic('note')} Notes</div><h1 class="h1">Notes</h1></div>`;
  if (!notesReady) return head + `<div class="card card-pad empty">Loading notes…</div>`;
  if (notesError) return head + `<div class="card card-pad">${esc(notesError)}</div>`;
  const q = ui.nq.trim().toLowerCase();
  const list = sortNotes(NOTES.filter(n => (ui.nStatus === 'All' || (n.status || 'Draft') === ui.nStatus) && noteMatchesTag(n, ui.nTag) && (!q || (n.title + ' ' + textOf(n.html)).toLowerCase().includes(q))));
  const cnt = s => s === 'All' ? NOTES.length : NOTES.filter(n => (n.status || 'Draft') === s).length;
  return head + toolbar(`${NOTES.length} notes · ${NFILES.length} files · <span id="storageUsed"></span>`, `<button class="btn-primary" data-nact="new">${ic('plus')} New note</button>`) +
    `<div class="notes-filters"><label class="field">${ic('search')}<input id="nSearch" type="search" placeholder="Search notes" value="${esc(ui.nq)}" autocomplete="off" aria-label="Search notes"></label>
    <select id="nTag" class="nsel" aria-label="Filter by tag">${tagOptions().map(([v, l]) => `<option value="${esc(v)}" ${ui.nTag === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${typeof pvToggle === 'function' ? pvToggle('notes') : ''}</div>
    <div class="chips" role="tablist">${['All', ...INFO_STATUSES].map(s => `<button type="button" class="chip" role="tab" aria-selected="${ui.nStatus === s}" data-nact="nstatus" data-v="${esc(s)}">${esc(s)} <small>${cnt(s)}</small></button>`).join('')}</div>
    ${typeof pvMode === 'function' && pvMode('notes') === 'grid' && list.length ? `<div class="pv-grid notes-grid">${list.map(n => pvCard('note', n)).join('')}</div>` : ''}<section class="card note-list"${typeof pvMode === 'function' && pvMode('notes') === 'grid' && list.length ? ' hidden' : ''}>${list.map(noteRow).join('') || `<div class="empty">${NOTES.length ? 'No results' : 'No notes'}</div>`}</section>`;
}
function recentNotesCard() {
  const list = sortNotes(NOTES).slice(0, 3);
  return `<section class="card card-pad recent-notes">${cardHead('Recente notities', 'note', `<a class="btn-outline btn-sm" href="#/notes">Alle ${ic('chev')}</a>`)}
    ${!notesReady ? '<div class="empty">Laden…</div>' : list.length ? `<div class="note-list flat">${list.map(noteRow).join('')}</div>` : `<div class="empty">Geen notities</div>`}
</section>`;
}
async function updateStorage() {
  const el = document.getElementById('storageUsed'), el2 = document.getElementById('storageUsed2');
  if (!(el || el2) || !navigator.storage || !navigator.storage.estimate) return;
  try { const e = await navigator.storage.estimate(); const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    const txt = `${fmtSize(e.usage || 0)} used${persisted ? ' · persistent' : ''}`; if (el) el.textContent = txt; if (el2) el2.textContent = txt; } catch (e) {}
}
const askPersist = () => { try { navigator.storage && navigator.storage.persist && navigator.storage.persist().then(updateStorage); } catch (e) {} };

/* ---------- Note CRUD ---------- */
async function createNote(extra = {}) {
  const n = { id: uid(), title: '', html: '', status: 'Draft', pillar: '', project: '', module: '', pinned: false, taskIds: [], created: Date.now(), updated: Date.now(), ...extra };
  NOTES.push(n); await NDB.put('notes', n); return n;
}
async function saveNote(n) { n.updated = Date.now(); await NDB.put('notes', n); }
async function deleteNote(n) {
  for (const f of filesOf(n.id)) { dropUrl(f.id); await NDB.del('files', f.id); }
  NFILES = NFILES.filter(f => f.noteId !== n.id); NOTES = NOTES.filter(x => x !== n); await NDB.del('notes', n.id);
}
async function addFiles(n, fileList) {
  const added = [];
  for (const file of fileList) {
    const f = { id: uid(), noteId: n.id, name: file.name || 'file', type: file.type || 'application/octet-stream', size: file.size, cat: guessCat(file), created: Date.now(), blob: file };
    await NDB.put('files', f); NFILES.push(f); added.push(f);
  }
  await saveNote(n); askPersist(); return added;
}
async function removeFile(f) { dropUrl(f.id); NFILES = NFILES.filter(x => x !== f); await NDB.del('files', f.id); }
function openFile(f, forceTab) {
  if (isImg(f) && !forceTab) return showLightbox(f);
  const a = document.createElement('a'); a.href = fileUrl(f); a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
}
function downloadFile(f) { const a = document.createElement('a'); a.href = fileUrl(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }

/* ---------- Editor sheet ---------- */
let curNote = null, saveTimer = null, noteReturn = '#/notes';
function sheetEl() {
  let s = document.getElementById('noteSheet'); if (s) return s;
  s = document.createElement('div'); s.id = 'noteSheet'; s.className = 'note-sheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', 'Note editor'); s.hidden = true;
  document.body.appendChild(s); return s;
}
const sel = (id, opts, v, label) => `<label class="ns-field"><span>${label}</span><select id="${id}">${(v && !opts.some(o => o[0] === v) && typeof pillarById === 'function' && pillarById(v) ? [...opts, [v, pillarById(v).name]] : opts).map(([ov, ol]) => `<option value="${esc(ov)}" ${ov === (v || '') ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select></label>`;
function openNoteSheet(id) {
  const n = noteById(id);
  if (!n) { if (notesReady) location.replace('#/notes'); return; }
  const s = sheetEl();
  if (curNote === n && !s.hidden) return;
  curNote = n;
  s.innerHTML = `<div class="ns-bar">
      <button type="button" class="btn-ghost ns-back" data-nact="close">${ic('back')} Notes</button>
      <span class="ns-saved" id="nsSaved">Saved</span>
      <button type="button" class="icon-btn ns-pin${n.pinned ? ' on' : ''}" data-nact="pin" aria-pressed="${!!n.pinned}" aria-label="Pin note">${ic('pin')}</button>
      <button type="button" class="icon-btn" data-nact="todoc" aria-label="Convert to document">${ic('doc')}</button>
      <button type="button" class="icon-btn" data-nact="delnote" aria-label="Delete note">${ic('trash')}</button>
    </div>
    <div class="ns-scroll">
      <input id="nsTitle" class="ns-title" placeholder="Title" value="${esc(n.title)}" autocomplete="off" aria-label="Note title">
      <div class="ns-stamps hint">Created ${fmtStamp(n.created)} · <span id="nsUpdated">Updated ${fmtStamp(n.updated)}</span></div>
      <div class="ns-tool" role="toolbar" aria-label="Formatting">
        <button type="button" data-fmt="bold" aria-label="Bold"><b>B</b></button>
        <button type="button" data-fmt="italic" aria-label="Italic"><i>I</i></button>
        <button type="button" data-fmt="h2" aria-label="Heading">H</button>
        <button type="button" data-fmt="ul" aria-label="Bullet list">${ic('list')}</button>
        <button type="button" data-fmt="check" aria-label="Checklist">${ic('checklist')}</button>
        <button type="button" data-fmt="link" aria-label="Link">${ic('chain')}</button>
        <span class="ns-sp"></span>
        <label class="ns-attach" aria-label="Attach files">${ic('clip')}<span>Attach</span><input type="file" id="nsFile" multiple hidden></label>
      </div>
      <div id="nsBody" class="ns-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Note text" data-ph="Start writing…">${sanitize(n.html)}</div>
      <section class="ns-sec"><div class="ns-h">${ic('clip')} Attachments <small id="nsFileCount"></small></div><div id="nsFiles"></div></section>
      <section class="ns-sec"><div class="ns-h">${ic('tasks')} Linked tasks</div><div id="nsTasks"></div></section>
      <section class="ns-sec"><div class="ns-h">${ic('layers')} Details</div><div class="ns-grid">
        ${sel('nsStatus', INFO_STATUSES.map(s => [s, s]), n.status || 'Draft', 'Status')}
        ${sel('nsPillar', pillarOpts, n.pillar, 'Pillar')}
        ${sel('nsProject', [['', '— None —'], ...state.projects.map(p => [p.id, p.title])], n.project, 'Project')}
        ${sel('nsModule', [['', '— None —'], ...MODULES.filter(m => m.id !== '00').map(m => [m.id, m.id + ' · ' + m.name])], n.module, 'Module')}
      </div></section>
    </div>`;
  renderSheetFiles(); renderSheetTasks();
  s.hidden = false; document.body.classList.add('sheet-open');
  requestAnimationFrame(() => s.classList.add('in'));
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
  if (!n.title && !n.html) setTimeout(() => { const t = document.getElementById('nsTitle'); t && t.focus(); }, 60);
}
function renderSheetFiles() {
  const n = curNote; if (!n) return; const box = document.getElementById('nsFiles'); if (!box) return;
  const fs = filesOf(n.id), imgs = fs.filter(isImg), others = fs.filter(f => !isImg(f));
  document.getElementById('nsFileCount').textContent = fs.length ? fs.length : '';
  box.innerHTML = (imgs.length ? `<div class="thumbs">${imgs.map(f => `<div class="thumb"><button type="button" class="th-img" data-nact="fopen" data-id="${f.id}" aria-label="Open ${esc(f.name)}"><img src="${fileUrl(f)}" alt="${esc(f.name)}"></button>
      <button type="button" class="th-ren" data-fren="${f.id}" aria-label="Rename ${esc(f.name)}">${ic('pen')}</button><button type="button" class="th-x" data-nact="fdel" data-id="${f.id}" aria-label="Delete ${esc(f.name)}">${ic('x')}</button></div>`).join('')}</div>` : '') +
    (others.length ? `<div class="fchips">${others.map(fileChip).join('')}</div>` : '') +
    (fs.length ? '' : `<div class="empty sm">No files</div>`);
}
function fileChip(f) {
  return `<div class="fchip"><button type="button" class="fc-main" data-nact="fopen" data-id="${f.id}"><span class="fc-ext" data-fext="${f.id}">${esc(extOf(f.name).slice(0, 4).toUpperCase() || 'FILE')}</span>
    <span class="fc-txt"><span class="fc-n" data-fname="${f.id}">${esc(f.name)}</span><span class="fc-m">${fmtSize(f.size)} · ${esc(f.type.split('/').pop() || 'file')}</span></span></button>
    <button type="button" class="icon-btn sm" data-fren="${f.id}" aria-label="Rename ${esc(f.name)}">${ic('pen')}</button>
    <button type="button" class="icon-btn sm" data-nact="fdown" data-id="${f.id}" aria-label="Download ${esc(f.name)}">${ic('down')}</button>
    <button type="button" class="icon-btn sm" data-nact="fdel" data-id="${f.id}" aria-label="Delete ${esc(f.name)}">${ic('trash')}</button></div>`;
}
function renderSheetTasks() {
  const n = curNote; if (!n) return; const box = document.getElementById('nsTasks'); if (!box) return;
  n.taskIds = (n.taskIds || []).filter(id => state.tasks.some(t => t.id === id));
  const linked = n.taskIds.map(id => state.tasks.find(t => t.id === id)), free = state.tasks.filter(t => !n.taskIds.includes(t.id));
  box.innerHTML = (linked.length ? `<div class="ltasks">${linked.map(t => `<div class="ltask"><button type="button" class="lt-main" data-nact="topen" data-id="${t.id}"><span class="lt-t${t.status === 'Completed' ? ' done' : ''}">${esc(t.title)}</span>${statusChip(t.status)}</button>
      <button type="button" class="icon-btn sm" data-nact="tunlink" data-id="${t.id}" aria-label="Unlink ${esc(t.title)}">${ic('x')}</button></div>`).join('')}</div>` : '<div class="empty sm">No linked tasks</div>') +
    `<div class="lt-add"><select id="nsLinkTask" aria-label="Link a task"><option value="">Link a task…</option>${free.map(t => `<option value="${t.id}">${esc(t.title)} · ${esc(t.status)}</option>`).join('')}</select>
     <button type="button" class="btn-outline btn-sm" data-nact="tnew">${ic('plus')} New task</button></div>`;
}
function scheduleSave() {
  const n = curNote; if (!n) return; const s = document.getElementById('nsSaved'); if (s) { s.textContent = 'Saving…'; s.classList.add('busy'); }
  clearTimeout(saveTimer); saveTimer = setTimeout(flushSave, 450);
}
async function flushSave() {
  clearTimeout(saveTimer); saveTimer = null; const n = curNote; if (!n) return;
  const t = document.getElementById('nsTitle'), b = document.getElementById('nsBody');
  if (t) n.title = t.value.trim(); if (b) n.html = sanitize(b.innerHTML);
  await saveNote(n);
  const s = document.getElementById('nsSaved'); if (s) { s.textContent = 'Saved'; s.classList.remove('busy'); }
  const u = document.getElementById('nsUpdated'); if (u) u.textContent = 'Updated ' + fmtStamp(n.updated);
}
async function closeNoteSheet(nav = true) {
  const s = document.getElementById('noteSheet'); if (!s || s.hidden) return;
  if (saveTimer) await flushSave();
  const n = curNote;
  let gone = false;
  if (n && !n.title && !textOf(n.html) && !filesOf(n.id).length && !(n.taskIds || []).length) { await deleteNote(n); gone = true; } // drop empty notes
  if (gone && /^#\/view\//.test(noteReturn)) noteReturn = '#/notes';
  curNote = null; s.classList.remove('in'); s.hidden = true; document.body.classList.remove('sheet-open');
  if (nav && /^#\/note\//.test(location.hash)) location.hash = noteReturn; else render();
}
function showLightbox(f) {
  let lb = document.getElementById('lightbox');
  if (!lb) { lb = document.createElement('div'); lb.id = 'lightbox'; lb.className = 'lightbox'; document.body.appendChild(lb); }
  lb.innerHTML = `<div class="lb-bar"><span class="lb-n">${esc(f.name)}</span><button type="button" class="icon-btn" data-nact="fdown" data-id="${f.id}" aria-label="Download">${ic('down')}</button><button type="button" class="icon-btn" data-nact="lbclose" aria-label="Close">${ic('x')}</button></div><img src="${fileUrl(f)}" alt="${esc(f.name)}">`;
  lb.hidden = false;
}
function goNote(id) { noteReturn = /^#\/note\//.test(location.hash) ? noteReturn : (location.hash || '#/notes'); location.hash = '#/note/' + id; }
function routeNotes() {
  const m = location.hash.match(/^#\/note\/([\w-]+)/);
  if (m) { if (notesReady) openNoteSheet(m[1]); }
  else if (curNote) closeNoteSheet(false);
  updateStorage();
}

/* ---------- Formatting ---------- */
async function fmt(cmd) {
  const b = document.getElementById('nsBody'); if (!b) return;
  if (document.activeElement !== b) b.focus();
  if (cmd === 'bold' || cmd === 'italic') document.execCommand(cmd);
  else if (cmd === 'h2') { const cur = String(document.queryCommandValue('formatBlock') || '').toLowerCase(); document.execCommand('formatBlock', false, cur === 'h2' ? '<p>' : '<h2>'); }
  else if (cmd === 'ul' || cmd === 'check') {
    const ul0 = closestInEditor('UL');
    if (cmd === 'check' && ul0) { ul0.classList.toggle('checklist'); }
    else if (cmd === 'ul' && ul0 && ul0.classList.contains('checklist')) { ul0.classList.remove('checklist'); }
    else { document.execCommand('insertUnorderedList'); const ul = closestInEditor('UL'); if (ul) ul.classList.toggle('checklist', cmd === 'check'); }
  } else if (cmd === 'link') {
    const selText = String(window.getSelection() || '');
    const back = THP.ui.keepSel(); let url = await THP.ui.prompt({ title: 'Link', value: 'https://', placeholder: 'https://…', type: 'url', confirm: 'Add', cancel: 'Cancel' }); back(); if (!url || url === 'https://') return;
    if (!/^(https?:|mailto:|tel:)/i.test(url)) url = 'https://' + url;
    if (selText) document.execCommand('createLink', false, url);
    else document.execCommand('insertHTML', false, `<a href="${esc(url)}">${esc(url)}</a>&nbsp;`);
  }
  scheduleSave();
}
function closestInEditor(tag) {
  const b = document.getElementById('nsBody'), s = window.getSelection(); if (!s || !s.anchorNode) return null;
  let n = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode;
  while (n && n !== b) { if (n.nodeName === tag) return n; n = n.parentNode; }
  return null;
}

/* ---------- Task sheet integration ---------- */
function taskNotesBlock(t) {
  const linked = notesForTask(t.id), free = sortNotes(NOTES.filter(n => !(n.taskIds || []).includes(t.id)));
  return `<div class="task-notes" id="taskNotes" data-task="${t.id}"><div class="tn-h">${ic('note')} Notes & files</div>
    ${linked.length ? `<div class="tn-list">${linked.map(n => { const fc = filesOf(n.id).length; return `<button type="button" class="tn-note" data-nact="open-note" data-id="${n.id}">${ic('note')}<span>${esc(n.title || 'Untitled note')}</span>${fc ? `<small>${ic('clip')}${fc}</small>` : ''}</button>`; }).join('')}</div>` : '<div class="hint">No notes linked yet.</div>'}
    <div class="tn-acts"><select id="tnLink" aria-label="Link a note"><option value="">Link a note…</option>${free.map(n => `<option value="${n.id}">${esc(n.title || 'Untitled note')}</option>`).join('')}</select>
    <button type="button" class="btn-outline btn-sm" data-nact="tn-new">${ic('plus')} New note</button>
    <label class="btn-outline btn-sm">${ic('clip')} Add file<input type="file" id="tnFile" multiple hidden></label></div></div>`;
}
const refreshTaskNotes = t => { const el = document.getElementById('taskNotes'); if (el) el.outerHTML = taskNotesBlock(t); };
const taskOfBlock = () => { const el = document.getElementById('taskNotes'); return el && state.tasks.find(t => t.id === el.dataset.task); };

/* ---------- File Center integration ---------- */
const noteFileCount = cat => cat === 'All' ? NFILES.length : NFILES.filter(f => (f.cat || 'Documents') === cat).length;
function noteFilesSection(cat) {
  if (typeof feSection === 'function') return feSection(cat);
  if (!notesReady) return '';
  const list = NFILES.filter(f => cat === 'All' || (f.cat || 'Documents') === cat).sort((a, b) => b.created - a.created);
  return `<section class="card card-pad note-files">${cardHead('Files', 'clip', `<label class="btn-outline btn-sm">${ic('plus')} Add files<input type="file" id="libFile" multiple hidden></label>`)}
    ${list.length ? `<div class="nf-list">${list.map(f => { const n = noteById(f.noteId), dd = f.docId && typeof docById === 'function' ? docById(f.docId) : null; return `<div class="nf-row">
      <button type="button" class="nf-prev" data-nact="fopen" data-id="${f.id}" aria-label="Open ${esc(f.name)}">${isImg(f) ? `<img src="${fileUrl(f)}" alt="" loading="lazy">` : `<span class="fc-ext">${esc(extOf(f.name).slice(0, 4).toUpperCase() || 'FILE')}</span>`}</button>
      <div class="nf-main"><div class="nf-n">${esc(f.name)}</div><div class="hint">${fmtSize(f.size)}${n ? ` · <a class="link" href="#/note/${n.id}">${esc(n.title || 'Untitled note')}</a>` : dd ? ` · <a class="link" href="#/doc/${dd.id}">${esc(dd.title || 'Untitled document')}</a>` : ` · ${esc(f.src || 'Library')}`}</div></div>
      <button type="button" class="icon-btn sm" data-nact="fdown" data-id="${f.id}" aria-label="Download ${esc(f.name)}">${ic('down')}</button>
      <select class="nsel sm" data-fcat="${f.id}" aria-label="Category">${FILE_CATS.map(c => `<option ${c === (f.cat || 'Documents') ? 'selected' : ''}>${c}</option>`).join('')}</select></div>`; }).join('')}</div>` : `<div class="empty">No note attachments${cat === 'All' ? '' : ' in ' + esc(cat)}</div>`}</section>`;
}

/* ---------- ZIP (store + deflate read) for backup ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipBlob(entries) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
  for (const e of entries) {
    const name = enc.encode(e.name), data = e.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(h.buffer, name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(c.buffer, name); off += 30 + name.length + data.length;
  }
  const csize = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}
async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf), dec = new TextDecoder(), out = {};
  let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a ZIP file');
  let p = v.getUint32(e + 16, true); const count = v.getUint16(e + 10, true);
  for (let i = 0; i < count; i++) {
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), loff = v.getUint32(p + 42, true);
    const name = dec.decode(u.subarray(p + 46, p + 46 + nlen));
    const ds = loff + 30 + v.getUint16(loff + 26, true) + v.getUint16(loff + 28, true);
    let data = u.slice(ds, ds + csize);
    if (method === 8) { if (!window.DecompressionStream) throw new Error('This browser cannot read compressed ZIPs'); data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
    else if (method !== 0) throw new Error('Unsupported ZIP compression');
    if (!name.endsWith('/')) out[name] = data;
    p += 46 + nlen + xlen + clen;
  }
  return out;
}
const safeName = s => String(s).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 120) || 'file';
async function exportAllZip() {
  if (saveTimer) await flushSave();
  const enc = new TextEncoder(), entries = [];
  const files = [];
  for (const f of NFILES) { const path = `files/${f.id}/${safeName(f.name)}`; entries.push({ name: path, data: new Uint8Array(await f.blob.arrayBuffer()) }); const { blob, ...meta } = f; files.push({ ...meta, path }); }
  const data = { app: 'THP Command Center', format: 'thp-backup', version: 27, exported: new Date().toISOString(), state, theme: THPTheme.load(), notes: NOTES, docs: typeof DOCS !== 'undefined' ? DOCS : [], os: localStorage.getItem('thp-os-v1'), files };
  entries.unshift({ name: 'data.json', data: enc.encode(JSON.stringify(data, null, 2)) });
  const blob = zipBlob(entries), name = `thp-backup-${today()}.zip`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return { name, size: blob.size, files: files.length, notes: NOTES.length };
}
async function replaceNotes(notes, files) {
  await NDB.clear('notes'); await NDB.clear('files'); fileUrls.forEach(u => URL.revokeObjectURL(u)); fileUrls.clear();
  for (const n of notes) await NDB.put('notes', n); for (const f of files) await NDB.put('files', f);
  NOTES = notes; NFILES = files;
}
async function importZip(file) {
  const z = await unzip(await file.arrayBuffer());
  if (!z['data.json']) throw new Error('data.json missing in ZIP');
  const d = JSON.parse(new TextDecoder().decode(z['data.json']));
  if (!d.state || !Array.isArray(d.state.tasks)) throw new Error('Not a THP backup');
  if (!await THP.ui.confirm({ title: 'Replace all current data?', message: `${(d.notes || []).length} notes, ${(d.files || []).length} files in this backup.`, confirm: 'Replace', cancel: 'Cancel', danger: true })) return false;
  const files = (d.files || []).filter(f => z[f.path]).map(({ path, ...f }) => ({ ...f, blob: new Blob([z[path]], { type: f.type }) }));
  await replaceNotes(d.notes || [], files);
  if (Array.isArray(d.docs) && typeof DOCS !== 'undefined') { await NDB.clear('docs'); for (const x of d.docs) await NDB.put('docs', x); DOCS = d.docs; localStorage.setItem('thp-docs-mig', '1'); }
  state = { ...seed(), ...d.state, items: d.state.items || {} }; save(); if (d.theme) THPTheme.save(THPTheme.apply(d.theme));
  return true;
}
/* Called by the JSON import in app.js: keep files of notes that still exist. */
async function importNotesFromJson(notes) {
  const keep = NFILES.filter(f => !f.noteId || notes.some(n => n.id === f.noteId));
  await replaceNotes(notes, keep);
}

/* ---------- New: task or note chooser ---------- */
function openNewChooser() {
  const form = $('#modalForm');
  form.className = 'composer cmp-choose';
  form.innerHTML = `<div class="modal-head cmp-head"><h3 class="h2">New</h3><button type="button" class="icon-btn" id="xBtn" aria-label="Close">${ic('x')}</button></div>
    <div class="thp-grid cmp-tiles"><button type="button" class="thp-tile" id="newTaskBtn"><span class="thp-tile__icon">${ic('tasks')}</span><span class="thp-tile__label">New task</span></button>
    <button type="button" class="thp-tile" id="newNoteBtn"><span class="thp-tile__icon">${ic('note')}</span><span class="thp-tile__label">New note</span></button></div>`;
  form.onsubmit = e => e.preventDefault();
  $('#xBtn').onclick = () => $('#modal').close();
  $('#newTaskBtn').onclick = () => { $('#modal').close(); openForm('tasks', null, {}); };
  $('#newNoteBtn').onclick = async () => { $('#modal').close(); const n = await createNote(); goNote(n.id); };
  $('#modal').showModal();
}

/* ---------- Events ---------- */
document.addEventListener('click', async e => {
  const fb = e.target.closest('[data-fmt]'); if (fb) { e.preventDefault(); fmt(fb.dataset.fmt); return; }
  const li = e.target.closest('#nsBody ul.checklist > li');
  if (li && e.clientX - li.getBoundingClientRect().left < 26) { li.classList.toggle('checked'); scheduleSave(); return; }
  const link = e.target.closest('#nsBody a[href]');
  if (link && (e.metaKey || e.ctrlKey || link.dataset.wasBlur === '1')) { e.preventDefault(); window.open(link.href, '_blank', 'noopener'); return; }
  const b = e.target.closest('[data-nact]'); if (!b) return;
  const a = b.dataset.nact, id = b.dataset.id, f = id && NFILES.find(x => x.id === id);
  if (a === 'new') { const n = await createNote(); goNote(n.id); }
  else if (a === 'newmenu') { e.preventDefault(); openNewChooser(); }
  else if (a === 'close') closeNoteSheet(true);
  else if (a === 'nstatus') { ui.nStatus = b.dataset.v; render(); }
  else if (a === 'pin' && curNote) { curNote.pinned = !curNote.pinned; b.classList.toggle('on', curNote.pinned); b.setAttribute('aria-pressed', String(curNote.pinned)); await saveNote(curNote); }
  else if (a === 'delnote' && curNote) { if (!await THP.ui.confirm({ title: `Delete this note${filesOf(curNote.id).length ? ' and its files' : ''}?`, confirm: 'Delete', cancel: 'Cancel', danger: true })) return; const n = curNote; clearTimeout(saveTimer); saveTimer = null; await deleteNote(n); curNote = null; const s = sheetEl(); s.hidden = true; document.body.classList.remove('sheet-open'); location.hash = /^#\/(note|view)\//.test(noteReturn) ? '#/notes' : noteReturn; render(); }
  else if (a === 'fopen' && f) openFile(f);
  else if (a === 'fdown' && f) downloadFile(f);
  else if (a === 'fdel' && f) { if (!await THP.ui.confirm({ title: `Delete “${f.name}”?`, confirm: 'Delete', cancel: 'Cancel', danger: true })) return; await removeFile(f); if (curNote) { await saveNote(curNote); renderSheetFiles(); } render(); }
  else if (a === 'lbclose') { const lb = document.getElementById('lightbox'); if (lb) lb.hidden = true; }
  else if (a === 'topen') { openForm('tasks', id); }
  else if (a === 'tunlink' && curNote) { curNote.taskIds = curNote.taskIds.filter(x => x !== id); await saveNote(curNote); renderSheetTasks(); }
  else if (a === 'tnew' && curNote) {
    const n = curNote, title = (n.title || 'Task from note').slice(0, 120), t = { id: uid(), title, status: 'Backlog', pillar: n.pillar || '', deadline: '', desc: '', created: Date.now() };
    state.tasks.unshift(t); save(); n.taskIds = [...(n.taskIds || []), t.id]; await saveNote(n); renderSheetTasks(); openForm('tasks', t.id);
  }
  else if (a === 'open-note') { $('#modal').close(); goNote(id); }
  else if (a === 'tn-new') { const t = taskOfBlock(); if (!t) return; const n = await createNote({ title: t.title, pillar: t.pillar || '', taskIds: [t.id] }); $('#modal').close(); goNote(n.id); }
});
document.addEventListener('focusin', e => {
  const b = e.target; if (b.id !== 'nsBody' || b.innerHTML.trim()) return;
  b.innerHTML = '<p><br></p>'; const r = document.createRange(); r.setStart(b.firstChild, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
});
document.addEventListener('pointerdown', e => { const l = e.target.closest('#nsBody a[href]'); if (l) l.dataset.wasBlur = document.activeElement !== document.getElementById('nsBody') ? '1' : '0'; });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'nsTitle' || t.id === 'nsBody' || (t.closest && t.closest('#nsBody'))) { scheduleSave(); return; }
  if (t.id === 'nSearch') { ui.nq = t.value; const pos = t.selectionStart; render(); const el = $('#nSearch'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'nsFile' && curNote && t.files.length) { await addFiles(curNote, [...t.files]); t.value = ''; renderSheetFiles(); }
  else if (['nsStatus', 'nsPillar', 'nsProject', 'nsModule'].includes(t.id) && curNote) { curNote[{ nsStatus: 'status', nsPillar: 'pillar', nsProject: 'project', nsModule: 'module' }[t.id]] = t.value; await saveNote(curNote); }
  else if (t.id === 'nsLinkTask' && curNote && t.value) { curNote.taskIds = [...(curNote.taskIds || []), t.value]; await saveNote(curNote); renderSheetTasks(); }
  else if (t.id === 'nTag') { ui.nTag = t.value; render(); }
  else if (t.id === 'libFile' && t.files.length) { for (const file of t.files) { const f = { id: uid(), name: file.name || 'file', type: file.type || 'application/octet-stream', size: file.size, cat: guessCat(file), src: 'Uploaded', created: Date.now(), blob: file }; await NDB.put('files', f); NFILES.push(f); } t.value = ''; askPersist(); render(); }
  else if (t.dataset && t.dataset.fcat) { const f = NFILES.find(x => x.id === t.dataset.fcat); if (f) { f.cat = t.value; await NDB.put('files', f); render(); } }
  else if (t.id === 'tnLink' && t.value) { const task = taskOfBlock(), n = noteById(t.value); if (task && n) { n.taskIds = [...(n.taskIds || []), task.id]; await saveNote(n); refreshTaskNotes(task); } }
  else if (t.id === 'tnFile' && t.files.length) {
    const task = taskOfBlock(); if (!task) return;
    let n = notesForTask(task.id)[0]; if (!n) n = await createNote({ title: task.title + ' – files', pillar: task.pillar || '', taskIds: [task.id] });
    await addFiles(n, [...t.files]); t.value = ''; refreshTaskNotes(task);
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const lb = document.getElementById('lightbox'); if (lb && !lb.hidden) { lb.hidden = true; return; }
  if (curNote && !$('#modal').open) closeNoteSheet(true);
});
window.addEventListener('pagehide', () => { if (saveTimer) flushSave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) flushSave(); });
loadNotes();
