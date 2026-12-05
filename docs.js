/* THP Docs: rich documents with folders, status, pillar tags, inline images, attachments,
   links to notes/tasks, export (.md, .html, .docx, PDF via print) and note <-> doc conversion.
   Stored in IndexedDB ('docs' store; files in the shared 'files' store with docId). */
'use strict';
Object.assign(ICON, {
  table: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10M15 9.5v10"/>',
  quote: '<path d="M5 17c0-4 1-7 5-9M14 17c0-4 1-7 5-9"/><path d="M5 17h4M14 17h4"/>',
  ol: '<path d="M10 6.5h10M10 12h10M10 17.5h10M4 5l1.5-1v5M3.8 15.2a1.2 1.2 0 0 1 2.2.6c0 .8-2.2 1.6-2.2 3h2.4"/>',
  hr: '<path d="M4 12h16"/>',
  print: '<path d="M7 8.5V3.5h10v5M7 17H4.5V10a1.5 1.5 0 0 1 1.5-1.5h12a1.5 1.5 0 0 1 1.5 1.5v7H17"/><rect x="7" y="14" width="10" height="6.5" rx="1"/>'
});
MOD_ICON.docs = 'doc';
const DOC_FOLDERS = ['THP Knowledge', 'Content Library', 'General'];
let DOCS = [], docsReady = false;
Object.assign(ui, { dq: '', dFolder: 'All', dStatus: 'All' });
const docById = id => DOCS.find(d => d.id === id);
const docFiles = id => NFILES.filter(f => f.docId === id).sort((a, b) => a.created - b.created);
const docFolders = () => [...new Set([...(typeof DF !== 'undefined' && DF.map ? DF.map.folders.map(f => f.name) : DOC_FOLDERS), ...DOCS.map(d => d.folder || 'General')])];
async function loadDocs() {
  try { DOCS = await NDB.all('docs'); } catch (e) { DOCS = []; }
  docsReady = true;
  try { await migrateKnowledge(); } catch (e) { console.warn('docs migration', e); }
  render();
}
async function createDoc(extra = {}) {
  const d = { id: uid(), title: '', html: '', folder: 'General', status: 'Draft', pillar: '', taskIds: [], noteIds: [], pinned: false, created: Date.now(), updated: Date.now(), ...extra };
  DOCS.push(d); await NDB.put('docs', d); return d;
}
async function saveDoc(d) { d.updated = Date.now(); await NDB.put('docs', d); }
async function deleteDoc(d) {
  for (const f of docFiles(d.id)) { dropUrl(f.id); await NDB.del('files', f.id); }
  NFILES = NFILES.filter(f => f.docId !== d.id); DOCS = DOCS.filter(x => x !== d); await NDB.del('docs', d.id);
}
async function addDocFiles(d, list, inline) {
  const out = [];
  for (const file of list) { const f = { id: uid(), docId: d.id, inline: !!inline, name: file.name || 'file', type: file.type || 'application/octet-stream', size: file.size, cat: guessCat(file), created: Date.now(), blob: file }; await NDB.put('files', f); NFILES.push(f); out.push(f); }
  askPersist(); return out;
}

/* ---------- Sanitizing (docs allow tables, images, more headings) ---------- */
function docSanitize(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html'), root = doc.body.firstChild;
  const OK = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, H1: 1, H2: 1, H3: 1, P: 1, DIV: 1, BR: 1, UL: 1, OL: 1, LI: 1, A: 1, BLOCKQUOTE: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TD: 1, TH: 1, IMG: 1, HR: 1, CODE: 1, PRE: 1, FIGURE: 1, FIGCAPTION: 1 };
  (function walk(el) {
    [...el.childNodes].forEach(n => {
      if (n.nodeType === 3) return;
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|svg|math|LINK|META)$/i.test(n.nodeName)) { n.remove(); return; }
      walk(n);
      if (!OK[n.nodeName]) { n.replaceWith(...n.childNodes); return; }
      const keep = {};
      if (n.nodeName === 'A') { const h = n.getAttribute('href') || ''; if (/^(https?:|mailto:|tel:|#\/)/i.test(h)) keep.href = h; }
      if (n.nodeName === 'IMG') { const fid = n.getAttribute('data-file'), src = n.getAttribute('src') || ''; if (fid) keep['data-file'] = fid; else if (/^https:/i.test(src)) keep.src = src; else { n.remove(); return; } const alt = n.getAttribute('alt'); if (alt) keep.alt = alt; }
      if ((n.nodeName === 'TD' || n.nodeName === 'TH') && n.getAttribute('colspan')) keep.colspan = String(parseInt(n.getAttribute('colspan')) || 1);
      [...n.attributes].forEach(a => n.removeAttribute(a.name));
      Object.entries(keep).forEach(([k, v]) => n.setAttribute(k, v));
      if (n.nodeName === 'A' && !/^#\//.test(keep.href || '')) { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener'); }
    });
  })(root);
  return root.innerHTML;
}
/* Show inline images: data-file -> blob URL */
function docHtmlForView(html) {
  return docSanitize(html).replace(/<img data-file="([\w-]+)"([^>]*)>/g, (m, id, rest) => { const f = NFILES.find(x => x.id === id); return f ? `<img data-file="${id}" src="${fileUrl(f)}"${rest}>` : ''; });
}

/* ---------- List ---------- */
const docSnippet = d => typeof pvSnippet === 'function' ? pvSnippet(d.html, 180) : textOf(d.html).slice(0, 150);
function docRow(d) {
  const fc = docFiles(d.id).filter(f => !f.inline).length, sn = docSnippet(d);
  const tf = typeof pvThumbFile === 'function' ? pvThumbFile('doc', d) : null;
  return `<a class="doc-row" href="${typeof pvHref === 'function' ? pvHref('doc', d.id) : '#/doc/' + d.id}"><span class="dr-ic${tf ? ' img' : ''}">${tf ? `<img src="${fileUrl(tf)}" alt="" loading="lazy">` : ic(d.seedKey ? 'cc' : 'doc')}</span><span class="dr-main">
    <span class="dr-t">${d.pinned ? `<span class="nr-pin">${ic('pin')}</span>` : ''}${esc(d.title || 'Untitled document')}</span>
    ${sn ? `<span class="dr-s">${esc(sn)}</span>` : ''}
    <span class="dr-meta"><span>${fmtShort(d.updated)}</span>${statusChip(d.status)}${pillarChip(d.pillar)}${fc ? `<span class="nr-fc">${ic('clip')}${fc}</span>` : ''}</span></span><span class="ri-chev">${ic('chev')}</span></a>`;
}
function viewDocs() {
  const m = location.hash.match(/^#\/doc\/([\w-]+)/);
  if (m) return viewDocEditor(m[1]);
  return dfView();
}

/* ---------- Folders: one structure for CC docs, the knowledge base (kb_docs) and Notion sources ----------
   Folder per item comes from docs-folders.json (kb slug / seedKey / old folder name); nothing is written to the
   database and no doc is renamed. Notion sources come from the admin-only kb_docs row named in notionSlug. */
const DF_CACHE = 'thp-docs-kb-v1';
const DF = { map: null, kb: null, notion: null, busy: false, loaded: false };
if (!ICON.book) ICON.book = '<path d="M4.5 4.5A1.5 1.5 0 0 1 6 3h12.5v15H6a1.5 1.5 0 0 0-1.5 1.5z"/><path d="M4.5 19.5A1.5 1.5 0 0 0 6 21h12.5v-3"/>';
if (!ICON.chain) ICON.chain = '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>';
const dfTitle = (slug, t) => String((DF.map && DF.map.titles && DF.map.titles[slug]) || t || '').replace(/\s*\(?\b[Vv]\d+(\.\d+)?\b\)?/g, '').replace(/\s*(→|->)\s*/g, ' naar ').replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s{2,}/g, ' ').trim();
async function dfLoadMap() {
  if (DF.loading || DF.loaded) return; DF.loading = true;
  try { const r = await fetch('docs-folders.json', { cache: 'no-cache' }); if (r.ok) DF.map = await r.json(); } catch (e) {}
  if (!DF.map) DF.map = { folders: [{ id: 'overig', name: 'Overig' }], kb: {}, kbCategory: {}, cc: {}, ccFolder: {}, titles: {}, modules: {} };
  try { const c = JSON.parse(localStorage.getItem(DF_CACHE) || 'null'); if (c) { DF.kb = c.kb || null; DF.notion = c.notion || null; } } catch (e) {}
  if (!DF.kb) { try { const b = JSON.parse(localStorage.getItem('thp-kb-cache-v1') || 'null'); if (Array.isArray(b)) DF.kb = b.map(r => ({ slug: r.slug, category: r.category, title: r.title, visibility: r.visibility, updated_at: r.updated_at, body: r.body })); } catch (e) {} }
  DF.loaded = true; render();
}
const dfAdmin = () => !!(window.THP_SB && THP_SB.session && THP_SB.isAdmin && THP_SB.isAdmin());
async function dfLoadKb() {
  if (DF.busy || DF.fresh || !dfAdmin() || !navigator.onLine || !DF.map) return;
  DF.busy = true;
  try {
    const rows = await THP_SB.rest('kb_docs?select=slug,category,title,body,data,visibility,updated_at&order=category.asc,sort.asc,title.asc');
    const ns = DF.map.notionSlug || 'notion-sources-v1', nrow = rows.find(r => r.slug === ns);
    DF.kb = rows.filter(r => !/^notion-/.test(r.slug)).map(r => ({ slug: r.slug, category: r.category, title: r.title, visibility: r.visibility, updated_at: r.updated_at, body: r.body }));
    DF.notion = nrow && nrow.data && Array.isArray(nrow.data.items) ? nrow.data.items.filter(x => x && x.title && /^https:\/\/(app\.|www\.)?notion\.(so|com)\//.test(x.url || '')).map(x => ({ title: String(x.title), url: String(x.url), folder: String(x.folder || '') })) : (DF.notion || []);
    try { localStorage.setItem(DF_CACHE, JSON.stringify({ kb: DF.kb, notion: DF.notion })); } catch (e) {}
  } catch (e) {}
  DF.fresh = true; DF.busy = false; render();
}
const dfFolders = () => (DF.map && DF.map.folders) || [];
const dfFolderById = id => dfFolders().find(f => f.id === id);
function dfDocFolder(d) {
  const M = DF.map || {};
  if (d.seedKey && M.cc && M.cc[d.seedKey]) return M.cc[d.seedKey];
  const raw = String(d.folder || 'General').trim(), low = raw.toLowerCase();
  const byName = dfFolders().find(f => f.id === low || f.name.toLowerCase() === low);
  if (byName) return byName.id;
  if (M.ccFolder && M.ccFolder[low]) return M.ccFolder[low];
  return 'x:' + raw;
}
const dfKbFolder = r => { const M = DF.map || {}; return (M.kb && M.kb[r.slug]) || (M.kbCategory && M.kbCategory[r.category]) || 'overig'; };
/* the same seed doc can exist twice (migrated on two devices before the first sync): show the newest copy only */
function dfDocs() {
  const best = {}, out = [];
  DOCS.forEach(d => { if (!d.seedKey) { out.push(d); return; } const b = best[d.seedKey]; if (!b || (d.updated || 0) > (b.updated || 0)) best[d.seedKey] = d; });
  return out.concat(Object.values(best));
}
function dfItems() {
  const items = [];
  dfDocs().forEach(d => items.push({ kind: 'doc', folder: dfDocFolder(d), title: d.title || 'Naamloos document', doc: d, text: d.title + ' ' + textOf(d.html), order: d.order ?? 50, updated: d.updated || 0 }));
  (DF.kb || []).forEach(r => items.push({ kind: 'kb', folder: dfKbFolder(r), title: dfTitle(r.slug, r.title), slug: r.slug, admin: r.visibility === 'admin', text: dfTitle(r.slug, r.title) + ' ' + (r.body || ''), order: 60, updated: Date.parse(r.updated_at || '') || 0 }));
  (DF.notion || []).forEach(n => items.push({ kind: 'notion', folder: dfFolderById(n.folder) ? n.folder : 'overig', title: dfTitle('', n.title), url: n.url, text: n.title, order: 70, updated: 0 }));
  return items;
}
function dfFolderList(items) {
  const known = dfFolders().map(f => ({ ...f, n: items.filter(i => i.folder === f.id).length })).filter(f => f.n || !f.hideEmpty);
  const extra = [...new Set(items.map(i => i.folder).filter(id => id.startsWith('x:')))].sort().map(id => ({ id, name: id.slice(2), icon: 'folder', n: items.filter(i => i.folder === id).length }));
  return known.concat(extra);
}
const dfSort = (a, b) => (b.doc && b.doc.pinned ? 1 : 0) - (a.doc && a.doc.pinned ? 1 : 0) || a.order - b.order || a.title.localeCompare(b.title, 'nl');
const DF_ST = { Final: 'Definitief', Approved: 'Goedgekeurd', Draft: 'Concept', Archived: 'Gearchiveerd', Deprecated: 'Vervallen' };
const dfDocHref = d => typeof pvHref === 'function' ? pvHref('doc', d.id) : '#/doc/' + d.id;
const dfDocRow = d => `<a class="set-row doc-row df-doc" href="${dfDocHref(d)}"><span class="set-ic">${ic(d.pinned ? 'pin' : 'doc')}</span><span class="set-l">${esc(dfTitle('', d.title) || 'Naamloos document')}</span><span class="set-v">${d.status ? badge(DF_ST[d.status] || d.status, KIND[d.status] || 'grey') : ''}</span><span class="set-ch">${ic('chev')}</span></a>`;
function dfRow(i) {
  if (i.kind === 'doc') return dfDocRow(i.doc);
  const href = i.kind === 'kb' ? '#/brand/' + encodeURIComponent(i.slug) : i.url;
  return `<a class="set-row df-row" data-kind="${i.kind}" href="${esc(href)}"${i.kind === 'notion' ? ' target="_blank" rel="noopener"' : ''}><span class="set-ic">${ic(i.kind === 'kb' ? 'book' : 'chain')}</span><span class="set-l">${esc(i.title)}</span><span class="set-v">${i.admin ? '<span class="df-tag">Admin</span>' : ''}</span><span class="set-ch">${ic('chev')}</span></a>`;
}
function dfSection(label, list) {
  if (!list.length) return '';
  const docs = list.filter(i => i.kind === 'doc'), rest = list.filter(i => i.kind !== 'doc');
  const grid = docs.length && typeof pvMode === 'function' && pvMode('docs') === 'grid';
  return `<div class="hub-sec"><span>${esc(label)}</span><small>${list.length}</small></div>` +
    (grid ? `<section class="card doc-group as-grid"><div class="pv-grid">${docs.map(i => pvCard('doc', i.doc)).join('')}</div></section>` + (rest.length ? `<section class="set-list df-list">${rest.map(dfRow).join('')}</section>` : '')
      : `<section class="set-list df-list">${docs.concat(rest).map(dfRow).join('')}</section>`);
}
function dfView() {
  if (!DF.loaded) { dfLoadMap(); }
  else dfLoadKb();
  const fm = location.hash.match(/^#\/docs\/f\/([^/?#]+)/), fid = fm ? decodeURIComponent(fm[1]) : '';
  if (!docsReady || !DF.loaded) return `<div class="page-head app-head"><h1 class="h1">Docs</h1></div><div class="card card-pad empty">Laden…</div>`;
  const items = dfItems(), folders = dfFolderList(items), q = ui.dq.trim().toLowerCase();
  const search = `<div class="notes-filters df-filters"><label class="field">${ic('search')}<input id="dSearch" type="search" placeholder="Zoek in alle mappen" value="${esc(ui.dq)}" autocomplete="off" aria-label="Zoek in alle mappen"></label></div>`;
  const tog = typeof pvToggle === 'function' ? pvToggle('docs') : '';
  const newBtn = f => tog + `<button type="button" class="icon-btn" data-dact="new"${f ? ` data-folder="${esc(f)}"` : ''} aria-label="Nieuw document">${ic('plus')}</button>`;
  if (fid) {
    const f = folders.find(x => x.id === fid) || dfFolderById(fid) || { id: fid, name: fid.replace(/^x:/, '') };
    const list = items.filter(i => i.folder === f.id && (!q || i.text.toLowerCase().includes(q))).sort(dfSort);
    const fname = f.id.startsWith('x:') ? f.name : (dfFolderById(f.id) || f).name;
    return `<div class="page-head ld-top df-head"><h1 class="h1">${esc(fname)}</h1><span class="ld-tb">${newBtn(fname)}</span></div>${search}
      ${list.length ? dfSection('Documenten', list.filter(i => i.kind === 'doc')) + dfSection('Kennisbank', list.filter(i => i.kind === 'kb')) + dfSection('Notion', list.filter(i => i.kind === 'notion')) : `<div class="card card-pad empty">${q ? 'Geen resultaten' : 'Leeg'}</div>`}`;
  }
  const head = `<div class="page-head ld-top df-head"><h1 class="h1">Docs</h1><span class="ld-tb">${newBtn('')}</span></div>`;
  if (q) {
    const hits = items.filter(i => i.text.toLowerCase().includes(q));
    const by = folders.map(f => dfSection(f.name, hits.filter(i => i.folder === f.id).sort(dfSort))).join('');
    return head + search + (by || `<div class="card card-pad empty">Geen resultaten</div>`);
  }
  const fl = `<section class="set-list df-folders">${folders.map(f => `<a class="set-row df-folder${f.n ? '' : ' off'}" href="#/docs/f/${encodeURIComponent(f.id)}" data-folder="${esc(f.id)}"><span class="set-ic">${ic(ICON[f.icon] ? f.icon : 'folder')}</span><span class="set-l">${esc(f.name)}</span><span class="set-v">${f.n}</span><span class="set-ch">${ic('chev')}</span></a>`).join('')}</section>`;
  const recent = dfDocs().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updated || 0) - (a.updated || 0)).slice(0, 3);
  const grid = typeof pvMode === 'function' && pvMode('docs') === 'grid';
  const rec = recent.length ? `<div class="hub-sec"><span>Recent</span></div>${grid ? `<section class="card doc-group as-grid"><div class="pv-grid">${recent.map(d => pvCard('doc', d)).join('')}</div></section>` : `<section class="set-list doc-group df-list">${recent.map(dfDocRow).join('')}</section>`}` : '';
  return head + search + rec + `<div class="hub-sec"><span>Mappen</span><small>${items.length}</small></div>` + fl;
}
function dfBack() {
  if (!/^#\/docs\/f\//.test(location.hash)) return;
  const page = document.querySelector('#app > .page'); if (!page) return;
  let a = page.querySelector(':scope > .app-back');
  if (!a) { page.insertAdjacentHTML('afterbegin', `<a class="app-back" href="#/docs">${ic('back')}<span>Docs</span></a>`); return; }
  a.setAttribute('href', '#/docs'); const s = a.querySelector('span'); if (s) s.textContent = 'Docs';
}
/* Docs link in the header of the matching module (#/m/01, #/brand, #/website, …) */
function dfModuleLink(mod) {
  if (!DF.map || !DF.map.modules || !mod) return;
  const fid = DF.map.modules[mod.id]; if (!fid) return;
  const h = location.hash || '';
  const ap = typeof appById === 'function' ? appById(mod.id) : null;
  if (!(/^#\/m\/\d\d$/.test(h) || (ap && ap.route === h))) return;
  const head = document.querySelector('#app .page-head'); if (!head || head.querySelector('.df-mod')) return;
  const n = dfItems().filter(i => i.folder === fid).length, f = dfFolderById(fid);
  head.insertAdjacentHTML('beforeend', `<a class="df-mod" href="#/docs/f/${encodeURIComponent(fid)}" aria-label="Docs ${esc(f ? f.name : fid)}">${ic('doc')}<span>Docs</span><small>${n}</small></a>`);
}
if (typeof osAfterRender === 'function') { const _ar = osAfterRender; osAfterRender = function (mod) { _ar(mod); try { dfBack(); if (DF.loaded) dfModuleLink(mod); else dfLoadMap(); } catch (e) {} }; } // eslint-disable-line no-global-assign
(() => {
  const st = document.createElement('style');
  st.textContent = `.df-head{align-items:center}.df-filters{margin:0 0 4px}.df-list .set-l{font-weight:600}.df-k{font-size:12px;color:var(--mute)}.df-tag{font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;border:1px solid var(--line);border-radius:6px;padding:1px 6px;color:var(--text)}
  .df-folder .set-v{font-variant-numeric:tabular-nums;color:var(--text);font-weight:600}.df-folder.off .set-v{color:var(--mute);font-weight:500}.df-folder.off{opacity:.6}
  .df-list .chip,.df-list .status{flex:none}.df-head .ld-tb{display:flex;align-items:center;gap:8px}
  .page-head .df-mod{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;margin-top:8px;border:1px solid var(--line);border-radius:999px;color:var(--text);text-decoration:none;font-size:13px;font-weight:600}
  .page-head .df-mod .ic{width:16px;height:16px}.page-head .df-mod small{color:var(--mute);font-weight:600}`;
  document.head.appendChild(st);
})();
/* ---------- Editor ---------- */
let curDoc = null, docTimer = null;
function viewDocEditor(id) {
  const d = docById(id);
  if (!docsReady) return `<div class="card card-pad empty">Loading…</div>`;
  if (!d) return `<div class="card card-pad"><b>Document not found.</b><p><a class="btn-outline btn-sm" href="#/docs">${ic('back')} All docs</a></p></div>`;
  curDoc = d;
  const files = docFiles(d.id).filter(f => !f.inline);
  const tb = (f, label, inner) => `<button type="button" data-dfmt="${f}" aria-label="${label}">${inner}</button>`;
  const linkedTasks = (d.taskIds || []).map(i => state.tasks.find(t => t.id === i)).filter(Boolean), linkedNotes = (d.noteIds || []).map(noteById).filter(Boolean);
  return `<div class="doc-ed" data-doc="${d.id}">
    <div class="de-bar"><a class="btn-ghost de-back" href="${typeof pvBackFor === 'function' ? pvBackFor('doc', d.id, '#/docs') : '#/docs'}">${ic('back')} ${typeof pvBackFor === 'function' && pvBackFor('doc', d.id, '') ? 'Preview' : 'Docs'}</a><span class="ns-saved" id="dSaved">Saved</span>
      <button type="button" class="icon-btn${d.pinned ? ' on' : ''}" data-dact="pin" aria-pressed="${!!d.pinned}" aria-label="Pin document">${ic('pin')}</button>
      <button type="button" class="icon-btn" data-dact="export" aria-label="Export">${ic('down')}</button>
      <button type="button" class="icon-btn" data-dact="more" aria-label="More">${ic('more')}</button></div>
    <div class="de-paper">
      <div class="de-crumb">${(() => { const fid = DF.map ? dfDocFolder(d) : ''; const f = fid && (dfFolderById(fid) || { name: fid.replace(/^x:/, '') }); return f ? `<a href="#/docs/f/${encodeURIComponent(fid)}">${ic('folder')} ${esc(f.name)}</a>` : `${ic('folder')} ${esc(d.folder || 'General')}`; })()}</div>
      <textarea id="dTitle" class="de-title" rows="1" placeholder="Document title" aria-label="Document title">${esc(d.title)}</textarea>
      <div class="ns-stamps hint">${statusChip(d.status)} Updated <span id="dUpdated">${fmtStamp(d.updated)}</span></div>
      <div class="ns-tool de-tool" role="toolbar" aria-label="Formatting">
        <select id="dBlock" aria-label="Text style"><option value="p">Text</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="blockquote">Quote</option></select>
        ${tb('bold', 'Bold', '<b>B</b>')}${tb('italic', 'Italic', '<i>I</i>')}${tb('underline', 'Underline', '<u>U</u>')}
        ${tb('ul', 'Bullet list', ic('list'))}${tb('ol', 'Numbered list', ic('ol'))}${tb('link', 'Link', ic('chain'))}${tb('table', 'Insert table', ic('table'))}
        <label class="de-img" aria-label="Insert image">${ic('image')}<input type="file" id="dImg" accept="image/*" hidden></label>${tb('hr', 'Divider', ic('hr'))}
      </div>
      <div id="dBody" class="ns-body doc-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Document text" data-ph="Start your document…">${docHtmlForView(d.html)}</div>
    </div>
    <section class="card card-pad de-sec"><div class="ns-h">${ic('layers')} Details</div><div class="ns-grid">
      <label class="ns-field"><span>Folder</span><input id="dFolder" list="dFolderList" value="${esc(d.folder || 'General')}" autocomplete="off"><datalist id="dFolderList">${docFolders().map(f => `<option value="${esc(f)}">`).join('')}</datalist></label>
      ${sel('dStatusSel', INFO_STATUSES.map(s => [s, s]), d.status, 'Status')}
      ${sel('dPillar', pillarOpts, d.pillar, 'Pillar')}
    </div></section>
    <section class="card card-pad de-sec"><div class="ns-h">${ic('clip')} Attachments <small>${files.length || ''}</small><span class="ns-sp"></span><label class="btn-outline btn-sm">${ic('plus')} Add<input type="file" id="dFile" multiple hidden></label></div>
      ${files.length ? `<div class="fchips">${files.map(fileChip).join('')}</div>` : '<div class="empty sm">No attachments</div>'}</section>
    <section class="card card-pad de-sec"><div class="ns-h">${ic('tasks')} Linked tasks & notes</div>
      ${linkedTasks.length || linkedNotes.length ? `<div class="ltasks">${linkedTasks.map(t => `<div class="ltask"><button type="button" class="lt-main" data-dact="topen" data-id="${t.id}">${ic('tasks')}<span class="lt-t">${esc(t.title)}</span>${statusChip(t.status)}</button><button type="button" class="icon-btn sm" data-dact="tunlink" data-id="${t.id}" aria-label="Unlink">${ic('x')}</button></div>`).join('')}
        ${linkedNotes.map(n => `<div class="ltask"><a class="lt-main" href="#/note/${n.id}">${ic('note')}<span class="lt-t">${esc(n.title || 'Untitled note')}</span></a><button type="button" class="icon-btn sm" data-dact="nunlink" data-id="${n.id}" aria-label="Unlink">${ic('x')}</button></div>`).join('')}</div>` : ''}
      <div class="lt-add"><select id="dLinkTask" aria-label="Link a task"><option value="">Link a task…</option>${state.tasks.filter(t => !(d.taskIds || []).includes(t.id)).map(t => `<option value="${t.id}">${esc(t.title)}</option>`).join('')}</select>
      <select id="dLinkNote" aria-label="Link a note"><option value="">Link a note…</option>${NOTES.filter(n => !(d.noteIds || []).includes(n.id)).map(n => `<option value="${n.id}">${esc(n.title || 'Untitled note')}</option>`).join('')}</select></div></section>
  </div>`;
}
function docSchedule() { const d = curDoc, t = document.getElementById('dTitle'), b = document.getElementById('dBody'); if (d && t && b && document.querySelector('.doc-ed')?.dataset.doc === d.id) { d.title = t.value.trim(); d.html = b.innerHTML; d.dirty = true; } const s = document.getElementById('dSaved'); if (s) { s.textContent = 'Saving…'; s.classList.add('busy'); } clearTimeout(docTimer); docTimer = setTimeout(docFlush, 450); }
async function docFlush() {
  clearTimeout(docTimer); docTimer = null; const d = curDoc || DOCS.find(x => x.dirty); if (!d || !d.dirty) return;
  d.html = docSanitize(d.html); delete d.dirty; await saveDoc(d);
  const s = document.getElementById('dSaved'); if (s) { s.textContent = 'Saved'; s.classList.remove('busy'); }
  const u = document.getElementById('dUpdated'); if (u) u.textContent = fmtStamp(d.updated);
}
async function docFmt(cmd) {
  const b = document.getElementById('dBody'); if (!b) return; if (document.activeElement !== b) b.focus();
  if (['bold', 'italic', 'underline'].includes(cmd)) document.execCommand(cmd);
  else if (cmd === 'ul') document.execCommand('insertUnorderedList');
  else if (cmd === 'ol') document.execCommand('insertOrderedList');
  else if (cmd === 'hr') document.execCommand('insertHTML', false, '<hr><p><br></p>');
  else if (cmd === 'table') {
    const back = THP.ui.keepSel(); const cs = await THP.ui.prompt({ title: 'Columns', value: '3', type: 'number', confirm: 'Next', cancel: 'Cancel' }); if (cs == null) return back();
    const rs = await THP.ui.prompt({ title: 'Rows (without header)', value: '2', type: 'number', confirm: 'Insert', cancel: 'Cancel' }); back(); if (rs == null) return;
    const c = Math.max(1, Math.min(8, parseInt(cs) || 3)), r = Math.max(1, Math.min(30, parseInt(rs) || 2));
    document.execCommand('insertHTML', false, `<table><thead><tr>${'<th>Header</th>'.repeat(c)}</tr></thead><tbody>${`<tr>${'<td><br></td>'.repeat(c)}</tr>`.repeat(r)}</tbody></table><p><br></p>`);
  } else if (cmd === 'link') {
    const selText = String(window.getSelection() || ''); const back = THP.ui.keepSel(); let url = await THP.ui.prompt({ title: 'Link', value: 'https://', placeholder: 'https://…', type: 'url', confirm: 'Add', cancel: 'Cancel' }); back(); if (!url || url === 'https://') return;
    if (!/^(https?:|mailto:|tel:|#\/)/i.test(url)) url = 'https://' + url;
    if (selText) document.execCommand('createLink', false, url); else document.execCommand('insertHTML', false, `<a href="${esc(url)}">${esc(url)}</a>&nbsp;`);
  }
  docSchedule();
}

/* ---------- Export ---------- */
function htmlToMd(html) {
  const root = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstChild;
  const inline = n => [...n.childNodes].map(c => {
    if (c.nodeType === 3) return c.textContent.replace(/\s+/g, ' ');
    const t = c.nodeName, i = inline(c);
    if (t === 'B' || t === 'STRONG') return i.trim() ? `**${i.trim()}**` : '';
    if (t === 'I' || t === 'EM') return i.trim() ? `*${i.trim()}*` : '';
    if (t === 'U') return i; if (t === 'CODE') return '`' + c.textContent + '`';
    if (t === 'A') return `[${i || c.getAttribute('href')}](${c.getAttribute('href') || ''})`;
    if (t === 'BR') return '  \n';
    if (t === 'IMG') { const f = NFILES.find(x => x.id === c.getAttribute('data-file')); return `![${c.getAttribute('alt') || (f && f.name) || 'image'}](${f ? 'attachments/' + safeName(f.name) : c.getAttribute('src') || ''})`; }
    return i;
  }).join('');
  const block = (n, depth = 0) => [...n.childNodes].map(c => {
    if (c.nodeType === 3) return c.textContent.trim() ? c.textContent.trim() + '\n\n' : '';
    const t = c.nodeName;
    if (/^H[1-3]$/.test(t)) return '#'.repeat(+t[1]) + ' ' + inline(c).trim() + '\n\n';
    if (t === 'P' || t === 'DIV' || t === 'FIGURE') { const s = c.querySelector('table,ul,ol,h1,h2,h3') ? block(c, depth) : inline(c).trim(); return s ? s + (s.endsWith('\n\n') ? '' : '\n\n') : ''; }
    if (t === 'BLOCKQUOTE') return inline(c).trim().split('\n').map(l => '> ' + l).join('\n') + '\n\n';
    if (t === 'HR') return '---\n\n';
    if (t === 'PRE') return '```\n' + c.textContent + '\n```\n\n';
    if (t === 'UL' || t === 'OL') return [...c.children].map((li, k) => '  '.repeat(depth) + (t === 'OL' ? (k + 1) + '. ' : '- ') + inline({ childNodes: [...li.childNodes].filter(x => !/^(UL|OL)$/.test(x.nodeName)) }).trim() + '\n' + [...li.children].filter(x => /^(UL|OL)$/.test(x.nodeName)).map(x => block({ childNodes: [x] }, depth + 1)).join('')).join('') + (depth ? '' : '\n');
    if (t === 'TABLE') { const rows = [...c.querySelectorAll('tr')].map(r => [...r.children].map(x => inline(x).trim().replace(/\|/g, '\\|'))); if (!rows.length) return ''; const w = Math.max(...rows.map(r => r.length)); const line = r => '| ' + Array.from({ length: w }, (_, k) => r[k] || '').join(' | ') + ' |'; return [line(rows[0]), '| ' + Array(w).fill('---').join(' | ') + ' |', ...rows.slice(1).map(line)].join('\n') + '\n\n'; }
    if (t === 'IMG' || t === 'A' || t === 'B' || t === 'STRONG' || t === 'I' || t === 'EM') return inline({ childNodes: [c] }) + '\n\n';
    return block(c, depth);
  }).join('');
  return block(root).replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
function mdToHtml(md) {
  const escH = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const inl = s => escH(s).replace(/!\[([^\]]*)\]\((https:[^)\s]+)\)/g, '<img src="$2" alt="$1">').replace(/\[([^\]]+)\]\(((?:https?:|mailto:|#\/)[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const lines = String(md).replace(/\r/g, '').split('\n'), out = []; let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) { const lv = Math.min(3, m[1].length); out.push(`<h${lv}>${inl(m[2])}</h${lv}>`); i++; continue; }
    if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre><code>${escH(buf.join('\n'))}</code></pre>`); continue; }
    if (/^(-{3,}|\*{3,})$/.test(l.trim())) { out.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(l)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${inl(buf.join(' '))}</blockquote>`); continue; }
    if (/^\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const cells = s => s.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim()); const hd = cells(l); i += 2; const rows = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push(`<table><thead><tr>${hd.map(c => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      const ordered = /^\s*\d/.test(l), buf = [];
      while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, ''));
      out.push(`<${ordered ? 'ol' : 'ul'}>${buf.map(x => `<li>${inl(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`); continue;
    }
    const buf = []; while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*([-*+]|\d+[.)])\s|\|)/.test(lines[i])) buf.push(lines[i++]);
    if (!buf.length) { buf.push(lines[i++]); }
    out.push(`<p>${buf.map(inl).join('<br>')}</p>`);
  }
  return out.join('\n');
}
const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const DOC_CSS = `body{font:16px/1.6 -apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#000;max-width:760px;margin:40px auto;padding:0 20px}h1,h2,h3{line-height:1.2;letter-spacing:-.01em}h1{font-size:2em}table{border-collapse:collapse;width:100%;margin:1em 0}th,td{border:1px solid rgba(0,0,0,.2);padding:6px 8px;text-align:left;vertical-align:top}th{background:#f2f2f2}img{max-width:100%;height:auto;border-radius:6px}blockquote{margin:1em 0;padding:.2em 1em;border-left:3px solid #000;color:rgba(0,0,0,.8)}.meta{color:rgba(0,0,0,.6);font-size:13px;margin-bottom:24px}hr{border:0;border-top:1px solid rgba(0,0,0,.14);margin:2em 0}`;
async function docStandaloneHtml(d) {
  let html = docSanitize(d.html);
  for (const m of [...html.matchAll(/<img data-file="([\w-]+)"/g)]) { const f = NFILES.find(x => x.id === m[1]); if (f) html = html.replace(m[0], `<img src="${await blobToDataUrl(f.blob)}" data-file="${m[1]}"`); }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.title || 'Document')}</title><style>${DOC_CSS}</style></head><body><h1>${esc(d.title || 'Untitled document')}</h1><div class="meta">${esc(d.folder || 'General')}, ${esc(d.status)}${d.pillar ? ', ' + esc((pillarById(d.pillar) || {}).name || '') : ''}, ${new Date(d.updated).toLocaleDateString('en-GB')}</div>${html}</body></html>`;
}
/* Minimal .docx (WordprocessingML) writer: headings, paragraphs, bold/italic/underline, links as text, lists, tables, quotes. Images are listed by name. */
function htmlToDocx(title, html) {
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const root = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstChild;
  const runs = (n, f = {}) => [...n.childNodes].map(c => {
    if (c.nodeType === 3) { const t = c.textContent.replace(/\s+/g, ' '); return t ? `<w:r><w:rPr>${f.b ? '<w:b/>' : ''}${f.i ? '<w:i/>' : ''}${f.u ? '<w:u w:val="single"/>' : ''}${f.a ? '<w:color w:val="0563C1"/><w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>` : ''; }
    const t = c.nodeName;
    if (t === 'BR') return '<w:r><w:br/></w:r>';
    if (t === 'IMG') { const fl = NFILES.find(z => z.id === c.getAttribute('data-file')); return `<w:r><w:rPr><w:i/><w:color w:val="666666"/></w:rPr><w:t xml:space="preserve">[Image: ${x(c.getAttribute('alt') || (fl && fl.name) || 'image')}]</w:t></w:r>`; }
    return runs(c, { ...f, b: f.b || t === 'B' || t === 'STRONG' || t === 'TH', i: f.i || t === 'I' || t === 'EM', u: f.u || t === 'U', a: f.a || t === 'A' });
  }).join('');
  const p = (inner, style, extra = '') => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${extra}</w:pPr>${inner}</w:p>`;
  const blocks = (n, depth = 0) => [...n.childNodes].map(c => {
    if (c.nodeType === 3) return c.textContent.trim() ? p(runs({ childNodes: [c] })) : '';
    const t = c.nodeName;
    if (/^H[1-3]$/.test(t)) return p(runs(c), 'Heading' + t[1]);
    if (t === 'P' || t === 'DIV' || t === 'FIGURE') return c.querySelector('table,ul,ol,h1,h2,h3') ? blocks(c, depth) : p(runs(c));
    if (t === 'BLOCKQUOTE') return p(runs(c), 'Quote');
    if (t === 'HR') return p('', '', '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CCCCCC"/></w:pBdr>');
    if (t === 'UL' || t === 'OL') return [...c.children].map((li, k) => p(`<w:r><w:t xml:space="preserve">${t === 'OL' ? (k + 1) + '. ' : '• '}</w:t></w:r>` + runs({ childNodes: [...li.childNodes].filter(z => !/^(UL|OL)$/.test(z.nodeName)) }), '', `<w:ind w:left="${360 + depth * 360}" w:hanging="280"/>`) + [...li.children].filter(z => /^(UL|OL)$/.test(z.nodeName)).map(z => blocks({ childNodes: [z] }, depth + 1)).join('')).join('');
    if (t === 'TABLE') { const rows = [...c.querySelectorAll('tr')]; const w = Math.max(1, ...rows.map(r => r.children.length)); const cw = Math.floor(9000 / w);
      return `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => `<w:${s} w:val="single" w:sz="4" w:color="BBBBBB"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${'<w:gridCol w:w="' + cw + '"/>'.repeat(w)}</w:tblGrid>${rows.map(r => `<w:tr>${[...r.children].map(cell => `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/>${cell.nodeName === 'TH' ? '<w:shd w:val="clear" w:fill="F2F2F2"/>' : ''}</w:tcPr>${p(runs(cell, { b: cell.nodeName === 'TH' }))}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>${p('')}`; }
    if (t === 'IMG' || t === 'A' || /^(B|STRONG|I|EM|U|SPAN)$/.test(t)) return p(runs({ childNodes: [c] }));
    return blocks(c, depth);
  }).join('');
  const body = p(`<w:r><w:t xml:space="preserve">${x(title || 'Untitled document')}</w:t></w:r>`, 'Title') + blocks(root);
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1200" w:right="1200" w:bottom="1200" w:left="1200" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const st = (id, name, sz, extra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="240" w:after="120"/>${extra}</w:pPr><w:rPr><w:b/><w:sz w:val="${sz}"/></w:rPr></w:style>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${st('Title', 'Title', 52)}${st('Heading1', 'heading 1', 36, '<w:outlineLvl w:val="0"/>')}${st('Heading2', 'heading 2', 30, '<w:outlineLvl w:val="1"/>')}${st('Heading3', 'heading 3', 26, '<w:outlineLvl w:val="2"/>')}<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="567"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="000000"/></w:pBdr></w:pPr><w:rPr><w:i/></w:rPr></w:style></w:styles>`;
  const enc = new TextEncoder(), E = (name, s) => ({ name, data: enc.encode(s) });
  return new Blob([zipBlob([
    E('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'),
    E('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    E('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'),
    E('word/document.xml', doc), E('word/styles.xml', styles)
  ])], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
/* .docx -> html (paragraph styles, bold/italic, lists as paragraphs, tables) */
async function docxToHtml(buf) {
  if (buf instanceof Blob) buf = await buf.arrayBuffer();
  const z = await unzip(buf); const xml = z['word/document.xml']; if (!xml) throw new Error('Not a .docx file');
  const d = new DOMParser().parseFromString(new TextDecoder().decode(xml), 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', q = (el, n) => [...el.getElementsByTagNameNS(W, n)];
  const runHtml = r => { let t = q(r, 't').map(x => x.textContent).join('') + (q(r, 'br').length ? '<br>' : ''); t = t.replace(/&(?!\w+;)/g, '&amp;').replace(/</g, '&lt;'); const pr = q(r, 'rPr')[0]; if (pr) { if (q(pr, 'b').length) t = `<strong>${t}</strong>`; if (q(pr, 'i').length) t = `<em>${t}</em>`; if (q(pr, 'u').length) t = `<u>${t}</u>`; } return t; };
  const para = p => { const st = (q(p, 'pStyle')[0] || { getAttribute: () => '' }).getAttributeNS ? (q(p, 'pStyle')[0]?.getAttributeNS(W, 'val') || '') : ''; const inner = q(p, 'r').filter(r => r.parentNode === p || r.parentNode.localName === 'hyperlink').map(runHtml).join(''); const m = st.match(/^(?:Heading|heading)\s?(\d)/) || (st === 'Title' ? [0, '1'] : null); if (m) return `<h${Math.min(3, +m[1])}>${inner}</h${Math.min(3, +m[1])}>`; if (q(p, 'numPr').length) return `<li>${inner}</li>`; return inner.trim() ? `<p>${inner}</p>` : ''; };
  const body = q(d, 'body')[0]; let out = '';
  for (const el of [...body.children]) {
    if (el.localName === 'p') out += para(el);
    else if (el.localName === 'tbl') out += `<table><tbody>${q(el, 'tr').map(tr => `<tr>${q(tr, 'tc').map(tc => `<td>${q(tc, 'p').map(para).join('').replace(/<\/?p>/g, ' ').trim()}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  return out.replace(/(<li>[\s\S]*?<\/li>)+/g, m => `<ul>${m}</ul>`);
}
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
async function exportDoc(d, kind) {
  if (docTimer) await docFlush();
  const base = safeName(d.title || 'document');
  if (kind === 'md') saveBlob(new Blob([`# ${d.title || 'Untitled document'}\n\n` + htmlToMd(docSanitize(d.html))], { type: 'text/markdown' }), base + '.md');
  else if (kind === 'html') saveBlob(new Blob([await docStandaloneHtml(d)], { type: 'text/html' }), base + '.html');
  else if (kind === 'docx') saveBlob(htmlToDocx(d.title, docSanitize(d.html)), base + '.docx');
  else if (kind === 'pdf') printHtml(d.title, docHtmlForView(d.html));
}
/* Print-to-PDF: render the document into a print-only layer of this page, then open the print dialog (Save as PDF). */
function printHtml(title, html) {
  let p = document.getElementById('printLayer'); if (!p) { p = document.createElement('div'); p.id = 'printLayer'; document.body.appendChild(p); }
  p.innerHTML = `<h1>${esc(title || 'Untitled document')}</h1>${html}`;
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(() => { try { window.print(); } catch (e) {} setTimeout(done, 1500); }, 60);
}
function openSheetMenu(title, opts, eyebrow = 'Docs') {
  const form = $('#modalForm');
  form.innerHTML = `<div class="modal-head"><div><div class="eyebrow-accent">${esc(eyebrow)}</div><h3 class="h2">${esc(title)}</h3></div><button type="button" class="icon-btn" id="xBtn" aria-label="Close">${ic('x')}</button></div>
    <div class="status-pick">${opts.map((o, i) => `<button type="button" class="sp-opt${o.danger ? ' danger' : ''}" data-i="${i}"><span class="tg-ic">${ic(o.icon)}</span><span>${esc(o.label)}</span>${false && o.hint ? `<span class="sp-cur">${esc(o.hint)}</span>` : ''}</button>`).join('')}</div>`;
  form.onsubmit = e => e.preventDefault(); $('#xBtn').onclick = () => $('#modal').close();
  form.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { $('#modal').close(); opts[+b.dataset.i].run(); }; });
  $('#modal').showModal();
}

/* ---------- Note <-> doc ---------- */
async function noteToDoc(n) {
  const d = await createDoc({ title: n.title || 'Untitled document', html: docSanitize(n.html), status: n.status || 'Draft', pillar: n.pillar || '', taskIds: [...(n.taskIds || [])], folder: 'General' });
  for (const f of filesOf(n.id)) { delete f.noteId; f.docId = d.id; await NDB.put('files', f); }
  await saveDoc(d); NOTES = NOTES.filter(x => x !== n); await NDB.del('notes', n.id);
  return d;
}
async function docToNote(d) {
  const html = sanitize(docSanitize(d.html).replace(/<img[^>]*>/g, '').replace(/<\/?(table|thead|tbody|tr)>/g, '').replace(/<t[hd][^>]*>/g, '').replace(/<\/t[hd]>/g, ', ').replace(/<h1>/g, '<h2>').replace(/<\/h1>/g, '</h2>'));
  const n = await createNote({ title: d.title, html, status: d.status, pillar: d.pillar || '', taskIds: [...(d.taskIds || [])] });
  for (const f of docFiles(d.id)) { delete f.docId; delete f.inline; f.noteId = n.id; await NDB.put('files', f); }
  await saveNote(n); DOCS = DOCS.filter(x => x !== d); await NDB.del('docs', d.id);
  return n;
}

/* ---------- One-time migration: THP knowledge -> documents ---------- */
const MIG_KEY = 'thp-docs-mig';
function knowledgeDocs() {
  const li = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const tbl = (h, rows) => `<table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const items = col => (state.items[col] || []).filter(it => it.title);
  const itemsHtml = (col, label) => { const l = items(col); return l.length ? `<h2>${label} (from the app)</h2>${li(l.map(it => `<strong>${esc(it.title)}</strong>${it.status ? ' — ' + esc(it.status) : ''}${it.notes ? ': ' + esc(it.notes) : ''}`))}` : ''; };
  const know = state.knowledge.filter(k => k.title);
  const tagline = (know.find(k => /tagline/i.test(k.title)) || {}).body || 'Live the Moment. Embrace the Shock. Feel the Pulse.';
  const principle = (know.find(k => /principle/i.test(k.title)) || {}).body || 'ONE COMMAND CENTER, ONE KNOWLEDGE BASE, ONE CONNECTED ECOSYSTEM';
  return [
    { seedKey: 'brand-guide', order: 1, title: 'THP Brand Guide', status: 'Approved', pillar: '', html:
      `<p><strong>PROJECT THP — THE HEART PULSE</strong>, Lifestyle Movement, Brand Overview (2026)</p><blockquote>${esc(tagline)}</blockquote>
      <h1>Identity</h1>${tbl(['Item', 'Definition'], [['Name', 'PROJECT THP — THE HEART PULSE'], ['Category', 'Lifestyle Movement'], ['Tagline', esc(tagline)], ['Style', 'Modern, Premium, Meaningful']])}
      <h1>Visual identity</h1><h2>Colours</h2>${li(['<strong>Black &amp; White</strong> only (no accent colour)', 'Neutral greys: #F2F2F2, #1C1C1C'])}
      <h2>Logo</h2><p>The THP mark (heartbeat-inspired monogram) and the THE HEART PULSE wordmark. In the app: mark + wordmark in the top bar; app icon = white mark on black.</p>
      <h2>Typography</h2><p>Bold editorial typography — large, confident headings (Clash Display); quiet, clean body text (Urbanist).</p>
      <h2>Graphics &amp; layout</h2>${li(['Geometric &amp; symbolic: lines, frames, pulse lines', 'Minimalist layout — space is part of the message', 'Feeling: Modern, Premium, Meaningful'])}
      <h1>Brand language</h1><h2>Who we speak to</h2><p>People who want more from life: personal growth, new experiences, conscious living, meeting new people, pushing boundaries, a meaningful community.</p>
      <h2>Tone of voice</h2>${li(['Modern', 'Authentic', 'Bold', 'Minimalist', 'Thought-provoking', 'Emotional', 'Premium', 'Human-centered'])}
      <h2>Principle</h2><p><strong>Less decoration. More meaning.</strong> Short, direct sentences. Invite experience rather than describe it.</p>
      <h1>Creative direction</h1>${li(['Pure black &amp; white, no accent colour', 'Bold editorial typography', 'Geometric &amp; symbolic graphics', 'Premium minimalist streetwear; limited seasonal collections', 'PULSE is the direction for the former THP x INVCTS motorcycle-culture line'])}
      ${itemsHtml('m01', 'Brand Center items')}` },
    { seedKey: 'vision', order: 2, title: 'Vision, Mission & Philosophy', status: 'Draft', pillar: '', html:
      `<blockquote>Life is not something you simply observe. It is something you experience.</blockquote>
      <h1>Philosophy</h1><p><strong>Living by the Pulse Within.</strong> Foundation: Experience, Awareness &amp; Growth.</p>
      <p><strong>Strategic principle:</strong> The philosophy is the foundation. The brand is the identity. The three pillars and Apparel are the expression. The people are the movement. The experience is the connection. The Pulse is what brings everything together.</p>
      <h1>The Pulse</h1>${tbl(['Word', 'Meaning'], [['Moment (Live the Moment)', 'Be present. Become aware of yourself, your surroundings and the experiences that shape your life.'], ['Shock (Embrace the Shock)', 'Accept challenges, uncertainty and discomfort as opportunities for learning and transformation.'], ['Pulse (Feel the Pulse)', 'Stay connected to yourself, your values, your environment and the people around you.']])}<p>These three principles are the philosophical foundation of the whole ecosystem.</p>
      <h1>Vision</h1><p>To establish an international movement that connects people through personal development, lifestyle, education, experiences and shared identity.</p>
      <h1>Mission</h1><p>To create education, tools, experiences and a community that encourage personal development and meaningful living. THP Apparel is fashion and merchandise, with the PULSE collection.</p>
      <h1>Core values</h1>${li(['<strong>Truth</strong>: honesty towards yourself and others', '<strong>Awareness</strong>: understanding yourself and your environment', '<strong>Courage</strong>: the courage to take action', '<strong>Discipline</strong>: staying committed to development', '<strong>Growth</strong>: continuously improving', '<strong>Connection</strong>: building meaningful relationships', '<strong>Freedom</strong>: taking ownership of your choices', '<strong>Experience</strong>: learning through life itself'])}
      <h1>Growth stages</h1><ol><li>Foundation</li><li>Infrastructure</li><li>Education</li><li>Content</li><li>Community</li><li>Apparel (fashion and products)</li><li>Expansion</li></ol>` },
    { seedKey: 'ecosystem', order: 3, title: 'Ecosystem & the Three Pillars', status: 'Approved', pillar: '', html:
      `<p>Master brand <strong>PROJECT THP — THE HEART PULSE</strong> with three pillars (Academy, Lifestyle and Movement), connected into <strong>one ecosystem</strong>. THP Apparel is fashion and merchandise, shown on the website.</p>
      ${tbl(['Pillar', 'Focus', 'Module'], PILLARS.map(p => [`<strong>${esc(p.name)}</strong>`, esc(p.sub), esc(p.module + ', ' + (MODULES.find(m => m.id === p.module) || {}).name)]))}
      <h1>THP Academy</h1><p>Education, awareness and personal development.</p><h2>Education pillars</h2>${li(['Self-awareness', 'Personal development', 'Reflection', 'Mindset', 'Experience-based learning', 'Practical application'])}
      <h2>THP Tools</h2>${li(['Pulse Mapping', 'Pulse Trigger Journal', 'Moment Timeline', 'Shock Breakdown Template', 'Story Reflection Page', 'Challenges'])}
      <h1>THP Lifestyle</h1><p>Mindset, habits, health &amp; wellbeing, personal growth.</p>
      <h1>THP Movement</h1><p>Community, connection and experiences.</p>${li(['Community activities', 'Group challenges', 'Events &amp; gatherings', 'Social and outdoor experiences', 'Personal connections', 'Community projects'])}
      <h2>Community guidelines <em>(draft)</em></h2>${li(['<strong>Respect</strong> — every person, every story.', '<strong>Authenticity</strong> — show up as you are.', '<strong>Responsibility</strong> — own your words and actions.', '<strong>Connection</strong> — support each other’s growth.', '<strong>Contribution</strong> — give back to the movement.'])}
      <h1>THP Apparel</h1><p>Fashion and merchandise: clothing collections, T-shirts and hoodies, accessories, limited editions and brand merchandise. The <strong>PULSE</strong> collection is the motorcycle and motorsport identity within THP Apparel. Apparel is not a learning pillar and is shown on the website.</p>
      ${['m02', 'm03', 'm04', 'm05', 'm06'].map(c => itemsHtml(c, (MODULES.find(m => 'm' + m.id === c) || {}).name + ' items')).join('')}` },
    { seedKey: 'structure', order: 4, title: 'Command Center Structure — 14 Modules & 9 Databases', status: 'Final', pillar: '', html:
      `<p><strong>14 main modules, 9 central databases, 3 pillars, Apparel, 1 connected ecosystem.</strong></p>
      <h1>Modules</h1>${tbl(['#', 'Module', 'Function', 'Database'], MODULES.map(m => [m.id, `<strong>${esc(m.name)}</strong>`, esc(m.fn) + ' — ' + esc(m.desc), m.db ? esc((dbById(m.db) || {}).name || '') : '—']))}
      <h1>Databases</h1>${tbl(['Database', 'Stores'], DATABASES.map(d => [`<strong>${esc(d.name)}</strong>`, esc(d.stores)]))}
      <h1>THP OS</h1><p>Command Center is one app inside <strong>THP OS</strong>, next to Docs, Notes, Files, Pulse AI, Widget and Settings.</p>` },
    { seedKey: 'workflows', order: 5, title: 'Workflows & Statuses', status: 'Final', pillar: '', html:
      `<h1>Tasks</h1><p>${TASK_STATUSES.join(', ')}</p>${li(['<strong>Backlog</strong> — captured, not planned yet', '<strong>Planned</strong> — scheduled', '<strong>In Progress</strong> — being worked on', '<strong>Review</strong> — waiting for check / approval', '<strong>Completed</strong> — done'])}
      <h1>Information &amp; documents</h1>${tbl(['Status', 'Meaning'], [['Final', 'Official, locked information'], ['Approved', 'Approved by the Founder, may still be refined'], ['Draft', 'Work in progress'], ['Archived', 'Kept for history'], ['Deprecated', 'No longer valid — do not use']])}
      <h1>Projects</h1><p>${PROJECT_STATUSES.join(', ')}</p><h1>Module items</h1><p>${ITEM_STATUSES.join(', ')}</p>
      <h1>Decision making</h1><ol><li>All strategic decisions fall under the Founder.</li><li>Proposals are logged with context and a vision check against the values.</li><li>The Founder approves, rejects or defers.</li><li>Execution can be delegated; final responsibility stays with the Founder.</li></ol>` },
    { seedKey: 'files', order: 6, title: 'File System & Storage', status: 'Final', pillar: '', html:
      `<h1>File categories</h1>${tbl(['Category', 'Use for'], [['Designs', 'Logos, artwork, mockups (svg, psd, ai, fig…)'], ['Documents', 'PDFs, Word, briefs'], ['Information', 'Data and text: csv, json, md, txt'], ['Media', 'Photos, video, audio'], ['Templates', 'Reusable templates'], ['Archive', 'Zips and old versions']])}
      <h1>Where things live</h1>${li(['<strong>Docs</strong> — official, structured documents (this app)', '<strong>Notes</strong> — quick notes with attachments', '<strong>Files</strong> — every file from notes and docs', '<strong>File records</strong> — links to files stored elsewhere (File Center)'])}
      <p>Everything is stored <strong>on this device</strong> (IndexedDB). Make a backup in Settings, Export all data (ZIP).</p>` },
    { seedKey: 'principles', order: 7, title: 'Principles & Organization', status: 'Approved', pillar: '', html:
      `<h1>Core system principle</h1><blockquote><strong>${esc(principle)}</strong></blockquote><h1>Tagline</h1><p><strong>${esc(tagline)}</strong></p>
      <h1>Leadership</h1><p><strong>Omar — Founder, CEO, Creative Director.</strong> Owns the vision and philosophy, takes all strategic decisions, leads creative direction across Academy, Lifestyle, Movement and Apparel and holds final responsibility.</p>${li(['One Founder', 'One central leadership', 'One vision and philosophy', 'No separate Executive Director position'])}
      <h2>Responsibilities</h2>${li(['<strong>Founder:</strong> vision, philosophy, strategy, creative direction, final approval', '<strong>Execution:</strong> may be delegated per domain, task or project', '<strong>Final responsibility:</strong> always stays with the Founder'])}
      ${know.filter(k => !/tagline|principle/i.test(k.title)).length ? `<h1>Knowledge entries</h1>${know.filter(k => !/tagline|principle/i.test(k.title)).map(k => `<h2>${esc(k.title)}</h2><p>${esc(k.body || '').replace(/\n/g, '<br>')}</p><p><em>Status: ${esc(k.status)}</em></p>`).join('')}` : ''}
      ${itemsHtml('m12', 'Strategy items')}` }
  ];
}
async function migrateKnowledge(force) {
  if (!force && localStorage.getItem(MIG_KEY)) return 0;
  let made = 0;
  for (const k of knowledgeDocs()) {
    if (DOCS.some(d => d.seedKey === k.seedKey)) continue;
    const d = await createDoc({ ...k, folder: 'THP Knowledge', html: docSanitize(k.html.replace(/\n\s+/g, '')) });
    if (k.seedKey === 'brand-guide') { const t = state.tasks.find(t => /brand guide/i.test(t.title)); if (t) { d.taskIds = [t.id]; await saveDoc(d); } }
    made++;
  }
  for (const d of DOCS) if (d.seedKey && made && !(window.thpSeedGet().doc || {})[d.id] && Date.now() - d.created < 60000) window.thpSeedMark('doc', d.id, window.thpSeedHash(d));
  // mark knowledge entries as moved (originals are kept, never deleted)
  state.knowledge.forEach(k => { k.movedToDocs = true; }); save();
  localStorage.setItem(MIG_KEY, '1');
  return made;
}

/* ---------- Events ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-dact],[data-dfmt],[data-nact="todoc"]'); if (!b) return;
  if (b.dataset.dfmt) { e.preventDefault(); docFmt(b.dataset.dfmt); return; }
  if (b.dataset.nact === 'todoc') {
    if (!curNote) return; if (!await THP.ui.confirm({ title: 'Convert to document?', message: 'Files move along; the note is replaced by the doc.', confirm: 'Convert', cancel: 'Cancel' })) return;
    if (saveTimer) await flushSave(); const n = curNote; const s = document.getElementById('noteSheet'); curNote = null; if (s) { s.hidden = true; s.classList.remove('in'); } document.body.classList.remove('sheet-open');
    const d = await noteToDoc(n); location.hash = '#/doc/' + d.id; return;
  }
  const a = b.dataset.dact, d = curDoc;
  if (a === 'new') { const nd = await createDoc({ folder: b.dataset.folder || 'General' }); location.hash = '#/doc/' + nd.id; setTimeout(() => document.getElementById('dTitle')?.focus(), 80); }
  else if (a === 'folder') { ui.dFolder = b.dataset.v; render(); }
  else if (!d) return;
  else if (a === 'pin') { d.pinned = !d.pinned; await saveDoc(d); b.classList.toggle('on', d.pinned); b.setAttribute('aria-pressed', String(d.pinned)); }
  else if (a === 'export') openSheetMenu('Export document', [
    { icon: 'print', label: 'PDF', hint: 'Print, Save as PDF', run: () => exportDoc(d, 'pdf') },
    { icon: 'doc', label: 'Word (.docx)', run: () => exportDoc(d, 'docx') },
    { icon: 'doc', label: 'Markdown (.md)', run: () => exportDoc(d, 'md') },
    { icon: 'doc', label: 'Web page (.html)', hint: 'Images included', run: () => exportDoc(d, 'html') }]);
  else if (a === 'more') openSheetMenu('Document', [
    { icon: 'note', label: 'Convert to note', run: async () => { if (!await THP.ui.confirm({ title: 'Convert to note?', message: 'Tables and inline images become plain text/attachments.', confirm: 'Convert', cancel: 'Cancel' })) return; if (docTimer) await docFlush(); const n = await docToNote(d); curDoc = null; location.hash = '#/note/' + n.id; } },
    { icon: 'copy', label: 'Duplicate', run: async () => { if (docTimer) await docFlush(); const c = await createDoc({ title: d.title + ' (copy)', html: d.html.replace(/<img data-file="[^"]+"[^>]*>/g, ''), folder: d.folder, status: 'Draft', pillar: d.pillar }); location.hash = '#/doc/' + c.id; } },
    { icon: 'trash', label: 'Delete document', danger: true, run: async () => { if (!await THP.ui.confirm({ title: 'Delete this document and its files?', confirm: 'Delete', cancel: 'Cancel', danger: true })) return; clearTimeout(docTimer); docTimer = null; await deleteDoc(d); curDoc = null; location.hash = '#/docs'; } }]);
  else if (a === 'topen') openForm('tasks', b.dataset.id);
  else if (a === 'tunlink') { d.taskIds = (d.taskIds || []).filter(x => x !== b.dataset.id); await saveDoc(d); render(); }
  else if (a === 'nunlink') { d.noteIds = (d.noteIds || []).filter(x => x !== b.dataset.id); await saveDoc(d); render(); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'dTitle') { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; docSchedule(); }
  else if (t.id === 'dBody' || (t.closest && t.closest('#dBody'))) docSchedule();
  else if (t.id === 'dSearch') { ui.dq = t.value; const pos = t.selectionStart; render(); const el = $('#dSearch'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }
});
document.addEventListener('change', async e => {
  const t = e.target, d = curDoc;
  if (t.id === 'dStatus') { ui.dStatus = t.value; render(); return; }
  if (!d) return;
  if (t.id === 'dBlock') { const b = document.getElementById('dBody'); b.focus(); document.execCommand('formatBlock', false, '<' + t.value + '>'); t.value = 'p'; docSchedule(); }
  else if (t.id === 'dImg' && t.files.length) {
    const [f] = await addDocFiles(d, [...t.files], true); t.value = '';
    const b = document.getElementById('dBody'); b.focus(); document.execCommand('insertHTML', false, `<img data-file="${f.id}" src="${fileUrl(f)}" alt="${esc(f.name)}"><p><br></p>`); docSchedule();
  }
  else if (t.id === 'dFile' && t.files.length) { if (docTimer) await docFlush(); await addDocFiles(d, [...t.files], false); t.value = ''; await saveDoc(d); render(); }
  else if (t.id === 'dFolder') { d.folder = t.value.trim() || 'General'; await saveDoc(d); }
  else if (t.id === 'dStatusSel') { d.status = t.value; await saveDoc(d); }
  else if (t.id === 'dPillar') { d.pillar = t.value; await saveDoc(d); }
  else if (t.id === 'dLinkTask' && t.value) { if (docTimer) await docFlush(); d.taskIds = [...(d.taskIds || []), t.value]; await saveDoc(d); render(); }
  else if (t.id === 'dLinkNote' && t.value) { if (docTimer) await docFlush(); d.noteIds = [...(d.noteIds || []), t.value]; await saveDoc(d); render(); }
});
window.addEventListener('hashchange', async () => { const m = location.hash.match(/^#\/doc\/([\w-]+)/); if (docTimer && (!m || !curDoc || m[1] !== curDoc.id)) await docFlush(); if (!m) curDoc = null; });
window.addEventListener('pagehide', () => { if (docTimer) docFlush(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && docTimer) docFlush(); });
loadDocs();
