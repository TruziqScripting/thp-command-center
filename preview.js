/* Read-only preview for Docs and Notes (#/view/doc/<id>, #/view/note/<id>):
   typeset content, inline attachment previews, prev/next (buttons, arrows, swipe), Edit / Share / Close.
   Also: list snippets + thumbnails and the list/grid toggle used by the Notes and Docs lists. */
'use strict';
Object.assign(ICON, { share: '<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M8.5 10.5H6.5a1.5 1.5 0 0 0-1.5 1.5v7a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-2"/>' });
const PV = { ret: null, seq: null, dir: 0, edit: null, fromList: false };
const PV_VIEW_KEY = 'thp-preview-view-v1';
const pvMode = k => { try { return (JSON.parse(localStorage.getItem(PV_VIEW_KEY)) || {})[k] === 'grid' ? 'grid' : 'list'; } catch (e) { return 'list'; } };
function pvSetMode(k, v) { let s = {}; try { s = JSON.parse(localStorage.getItem(PV_VIEW_KEY)) || {}; } catch (e) {} s[k] = v; try { localStorage.setItem(PV_VIEW_KEY, JSON.stringify(s)); } catch (e) {} }
const pvToggle = k => { const m = pvMode(k); return `<div class="pv-toggle" role="group" aria-label="View"><button type="button" data-pvmode="list" data-k="${k}" aria-pressed="${m === 'list'}" aria-label="List view">${ic('list')}</button><button type="button" data-pvmode="grid" data-k="${k}" aria-pressed="${m === 'grid'}" aria-label="Card view">${ic('apps')}</button></div>`; };

/* ---------- item helpers ---------- */
const pvItem = (type, id) => type === 'doc' ? (typeof docById === 'function' ? docById(id) : null) : (typeof noteById === 'function' ? noteById(id) : null);
const pvFiles = (type, id) => type === 'doc' ? docFiles(id) : filesOf(id);
const pvAttachments = (type, id) => pvFiles(type, id).filter(f => !f.inline);
/* plain-text snippet, markdown marks stripped */
const pvSnippet = (html, n = 180) => textOf(String(html || '').replace(/<\/(h1|h2|h3|p|li|td|th|tr|blockquote|div)>/gi, '$& ').replace(/<br\s*\/?>/gi, ' ')).replace(/(^|\s)#{1,6}\s+/g, '$1').replace(/[*_`~>|]+/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim().slice(0, n);
/* first image: inline (docs) or image attachment */
function pvThumbFile(type, item) {
  const files = pvFiles(type, item.id);
  if (type === 'doc') { const m = String(item.html || '').match(/<img data-file="([\w-]+)"/); const f = m && files.find(x => x.id === m[1]); if (f) return f; }
  return files.find(isImg) || null;
}
const pvHref = (type, id) => `#/view/${type}/${id}`;
const pvDate = t => t ? new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + (new Date(t).toDateString() === new Date().toDateString() ? ' · ' + new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) : '') : '';

/* grid card used by both lists */
function pvCard(type, item) {
  const tf = pvThumbFile(type, item), fc = pvAttachments(type, item.id).length, sn = pvSnippet(item.html, 220);
  const title = item.title || (type === 'doc' ? 'Untitled document' : 'Untitled note');
  return `<a class="pv-card" href="${pvHref(type, item.id)}">
    <span class="pc-top${tf ? ' img' : ''}">${tf ? `<img src="${fileUrl(tf)}" alt="" loading="lazy">` : `<span class="pc-paper"><b>${esc(title)}</b>${esc(sn)}</span>`}</span>
    <span class="pc-body"><span class="pc-t">${item.pinned ? `<span class="nr-pin">${ic('pin')}</span>` : ''}${esc(title)}</span>
    ${tf && sn ? `<span class="pc-s">${esc(sn)}</span>` : ''}
    <span class="pc-meta"><span>${esc(pvDate(item.updated))}</span>${fc ? `<span class="nr-fc">${ic('clip')}${fc}</span>` : ''}</span></span></a>`;
}

/* ---------- route ---------- */
function pvParse(h = location.hash) { const m = h.match(/^#\/view\/(doc|note)\/([\w-]+)/); return m ? { type: m[1], id: m[2] } : null; }
function pvSequence(type, cur) {
  if (PV.seq && PV.seq.type === type && PV.seq.ids.includes(cur)) return PV.seq.ids;
  if (type === 'doc') return DOCS.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updated || 0) - (a.updated || 0)).map(d => d.id);
  return sortNotes(NOTES).map(n => n.id);
}
function viewPreview() {
  const p = pvParse(); if (!p) return '';
  const ready = p.type === 'doc' ? docsReady : notesReady;
  if (!ready) return `<div class="pv"><div class="card card-pad empty">Loading…</div></div>`;
  const it = pvItem(p.type, p.id);
  if (!it) return `<div class="pv"><div class="pv-bar"><button type="button" class="icon-btn" data-pv="close" aria-label="Close">${ic('x')}</button></div><div class="card card-pad"><b>Not found.</b> This ${p.type === 'doc' ? 'document' : 'note'} may have been deleted.</div></div>`;
  const seq = pvSequence(p.type, p.id).filter(id => pvItem(p.type, id)), i = seq.indexOf(p.id);
  const att = pvAttachments(p.type, p.id), isDoc = p.type === 'doc';
  const body = isDoc ? docHtmlForView(it.html) : sanitize(it.html);
  const tasks = (it.taskIds || []).map(id => state.tasks.find(t => t.id === id)).filter(Boolean);
  const kicker = [isDoc ? 'Document' : 'Note', isDoc ? (it.folder || 'General') : ''].filter(Boolean).map(esc).join(' · ');
  return `<div class="pv${PV.dir ? (PV.dir > 0 ? ' from-r' : ' from-l') : ''}" data-type="${p.type}" data-id="${p.id}">
    <div class="pv-bar">
      <button type="button" class="icon-btn round" data-pv="close" aria-label="Close preview">${ic('x')}</button>
      ${seq.length > 1 && i >= 0 ? `<span class="pv-pos">${i + 1} / ${seq.length}</span>` : ''}<span class="pv-sp"></span>
      <button type="button" class="icon-btn round" data-pv="prev" aria-label="Previous"${i > 0 ? '' : ' disabled'}>${ic('back')}</button>
      <button type="button" class="icon-btn round pv-next" data-pv="next" aria-label="Next"${i >= 0 && i < seq.length - 1 ? '' : ' disabled'}>${ic('back')}</button>
      <button type="button" class="icon-btn round" data-pv="share" aria-label="Share or export">${ic('share')}</button>
      <button type="button" class="btn-primary btn-sm pv-edit" data-pv="edit">${ic('edit')} Edit</button>
    </div>
    <article class="pv-paper" id="pvPaper">
      <div class="pv-kicker">${ic(isDoc ? 'doc' : 'note')}<span>${kicker}</span></div>
      <h1 class="pv-title">${it.pinned ? `<span class="nr-pin">${ic('pin')}</span>` : ''}${esc(it.title || (isDoc ? 'Untitled document' : 'Untitled note'))}</h1>
      <div class="pv-meta"><span>Updated ${esc(pvDate(it.updated))}</span>${it.status ? statusChip(it.status) : ''}${pillarChip(it.pillar)}${att.length ? `<span class="nr-fc">${ic('clip')}${att.length}</span>` : ''}</div>
      <div class="pv-body doc-body">${body || `<p class="pv-empty">No text</p>`}</div>
      ${att.length ? `<section class="pv-att"><h2 class="pv-h">${ic('clip')} Attachments <small>${att.length}</small></h2>${att.map(pvAttHtml).join('')}</section>` : ''}
      ${tasks.length ? `<section class="pv-att"><h2 class="pv-h">${ic('tasks')} Linked tasks</h2><div class="pv-tasks">${tasks.map(t => `<button type="button" class="chip" data-pv="task" data-id="${t.id}">${esc(t.title)}</button>`).join('')}</div></section>` : ''}
    </article>
  </div>`;
}
const PV_TEXT = /^(text\/|application\/(json|xml|javascript|x-sh|x-yaml))/;
const PV_TEXT_EXT = /^(txt|md|markdown|csv|tsv|json|xml|log|yml|yaml|ini|js|css|html?|svg|srt|vtt)$/;
function pvAttHtml(f) {
  const url = fileUrl(f), ext = extOf(f.name), head = `<div class="pa-head"><span class="pa-n" data-fname="${f.id}">${esc(f.name)}</span><small>${fmtSize(f.size || 0)}</small><button type="button" class="icon-btn sm" data-fren="${f.id}" aria-label="Rename ${esc(f.name)}">${ic('pen')}</button><button type="button" class="icon-btn sm" data-nact="fdown" data-id="${f.id}" aria-label="Download ${esc(f.name)}">${ic('down')}</button></div>`;
  if (isImg(f) && ext !== 'heic' && ext !== 'heif') return `<figure class="pa pa-img"><button type="button" data-nact="fopen" data-id="${f.id}" aria-label="Open ${esc(f.name)}"><img src="${url}" alt="${esc(f.name)}" loading="lazy"></button>${head}</figure>`;
  if (/^video\//.test(f.type)) return `<figure class="pa"><video controls playsinline preload="metadata" src="${url}"></video>${head}</figure>`;
  if (/^audio\//.test(f.type)) return `<figure class="pa pa-audio">${head}<audio controls preload="metadata" src="${url}"></audio></figure>`;
  if (f.type === 'application/pdf' || ext === 'pdf') return `<figure class="pa pa-pdf"><button type="button" class="pa-pdfbox" data-nact="fopen" data-id="${f.id}" data-pdf="${f.id}" aria-label="Open ${esc(f.name)}"><span class="pa-wait">${ic('doc')} PDF preview…</span></button>${head}</figure>`;
  if ((PV_TEXT.test(f.type) || PV_TEXT_EXT.test(ext)) && (f.size || 0) < 2e6) return `<figure class="pa pa-txt">${head}<pre data-txt="${f.id}">…</pre></figure>`;
  return `<figure class="pa pa-other"><span class="fc-ext">${esc(ext.slice(0, 4).toUpperCase() || 'FILE')}</span><div class="pa-om"><b data-fname="${f.id}">${esc(f.name)}</b><small>${fmtSize(f.size || 0)} · no preview for this type</small></div><div class="btn-row"><button type="button" class="btn-outline btn-sm" data-nact="fopen" data-id="${f.id}">${ic('ext')} Open</button><button type="button" class="btn-primary btn-sm" data-nact="fdown" data-id="${f.id}">${ic('down')} Download</button></div></figure>`;
}
/* PDF first page (pdf.js from the CDN, same build the preview used via the old Converter). */
async function pvPdfjs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  await new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
    s.onload = res; s.onerror = () => rej(new Error('pdf.js'));
    document.head.appendChild(s);
  });
  const w = await (await fetch('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js')).text();
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([w], { type: 'text/javascript' }));
  return window.pdfjsLib;
}
/* after render: text + PDF previews */
async function pvAfterRender() {
  const pv = document.querySelector('.pv[data-id]'); if (!pv) return;
  const id = pv.dataset.id;
  setTimeout(() => pv.classList.remove('from-r', 'from-l'), 400); PV.dir = 0;
  for (const pre of pv.querySelectorAll('pre[data-txt]')) { const f = NFILES.find(x => x.id === pre.dataset.txt); if (!f) continue; try { const t = await f.blob.text(); pre.textContent = t.length > 6000 ? t.slice(0, 6000) + '\n…' : t; } catch (e) { pre.textContent = 'Could not read this file.'; } }
  for (const box of pv.querySelectorAll('[data-pdf]')) {
    const f = NFILES.find(x => x.id === box.dataset.pdf); if (!f) continue;
    try {
      const lib = await pvPdfjs(), pdf = await lib.getDocument({ data: new Uint8Array(await f.blob.arrayBuffer()) }).promise, page = await pdf.getPage(1);
      if (!document.body.contains(box) || document.querySelector('.pv')?.dataset.id !== id) return;
      const w = Math.min(box.clientWidth || 340, 800), vp1 = page.getViewport({ scale: 1 }), scale = (w / vp1.width) * Math.min(devicePixelRatio || 1, 2), vp = page.getViewport({ scale });
      const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: x, viewport: vp }).promise;
      box.innerHTML = ''; box.appendChild(c); box.insertAdjacentHTML('beforeend', `<span class="pa-pages">Page 1 of ${pdf.numPages} · tap to open</span>`);
    } catch (e) { box.innerHTML = `<span class="pa-wait">${ic('doc')} PDF · tap to open${navigator.onLine ? '' : ' (preview needs internet the first time)'}</span>`; }
  }
}
function pvGo(step) {
  const p = pvParse(); if (!p) return;
  const seq = pvSequence(p.type, p.id).filter(id => pvItem(p.type, id)), i = seq.indexOf(p.id), j = i + step;
  if (i < 0 || j < 0 || j >= seq.length) return;
  PV.dir = step; location.replace(pvHref(p.type, seq[j]));
}
function pvClose() { const p = pvParse(); location.hash = PV.ret || (p && p.type === 'doc' ? '#/docs' : '#/notes'); }
function pvShare() {
  const p = pvParse(); if (!p) return; const it = pvItem(p.type, p.id); if (!it) return;
  const isDoc = p.type === 'doc', title = it.title || (isDoc ? 'Untitled document' : 'Untitled note'), base = safeName(title), plain = textOf(it.html);
  const opts = [];
  if (navigator.share) opts.push({ icon: 'share', label: 'Share…', hint: 'Text via the share sheet', run: () => navigator.share({ title, text: title + '\n\n' + plain }).catch(() => {}) });
  opts.push({ icon: 'copy', label: 'Copy text', run: async () => { try { await navigator.clipboard.writeText(title + '\n\n' + plain); } catch (e) {} } });
  if (isDoc) opts.push(
    { icon: 'print', label: 'PDF', hint: 'Print → Save as PDF', run: () => exportDoc(it, 'pdf') },
    { icon: 'doc', label: 'Word (.docx)', run: () => exportDoc(it, 'docx') },
    { icon: 'doc', label: 'Markdown (.md)', run: () => exportDoc(it, 'md') },
    { icon: 'doc', label: 'Web page (.html)', hint: 'Images included', run: () => exportDoc(it, 'html') });
  else opts.push(
    { icon: 'print', label: 'PDF', hint: 'Print → Save as PDF', run: () => printHtml(title, sanitize(it.html)) },
    { icon: 'doc', label: 'Markdown (.md)', run: () => saveBlob(new Blob([`# ${title}\n\n` + htmlToMd(sanitize(it.html))], { type: 'text/markdown' }), base + '.md') },
    { icon: 'doc', label: 'Text (.txt)', run: () => saveBlob(new Blob([title + '\n\n' + plain], { type: 'text/plain' }), base + '.txt') },
    { icon: 'doc', label: 'Word (.docx)', run: () => saveBlob(htmlToDocx(title, sanitize(it.html)), base + '.docx') });
  openSheetMenu(isDoc ? 'Share or export document' : 'Share or export note', opts, 'Preview');
}
/* where the editor's back/close should go (back to the preview it came from) */
const pvBackFor = (type, id, dflt) => PV.edit === type + ':' + id ? pvHref(type, id) : dflt;

/* ---------- events ---------- */
window.addEventListener('hashchange', e => {
  const now = pvParse(), old = String(e.oldURL || '').split('#')[1] || '', oh = '#' + old;
  if (now && !pvParse(oh) && !/^#\/(doc|note)\//.test(oh)) PV.ret = oh.length > 1 ? oh : null;
  if (now && !pvParse(oh) && !/^#\/(doc|note)\//.test(oh) && !PV.fromList) PV.seq = null;
  PV.fromList = false;
  if (!now && !/^#\/(doc|note)\//.test(location.hash)) PV.edit = null;
});
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#/view/"]');
  if (a) { // remember the list order for prev/next
    const p = pvParse(a.getAttribute('href')), scope = a.closest('.page') || document;
    const ids = [...new Set([...scope.querySelectorAll(`a[href^="#/view/${p.type}/"]`)].map(x => pvParse(x.getAttribute('href')).id))];
    PV.seq = { type: p.type, ids }; PV.fromList = true; return;
  }
  const m = e.target.closest('[data-pvmode]');
  if (m) { pvSetMode(m.dataset.k, m.dataset.pvmode); render(); return; }
  const b = e.target.closest('[data-pv]'); if (!b) return;
  const act = b.dataset.pv, p = pvParse();
  if (act === 'close') pvClose();
  else if (act === 'prev') pvGo(-1);
  else if (act === 'next') pvGo(1);
  else if (act === 'share') pvShare();
  else if (act === 'task') openForm('tasks', b.dataset.id);
  else if (act === 'edit' && p) {
    PV.edit = p.type + ':' + p.id;
    if (p.type === 'note') { noteReturn = location.hash; location.hash = '#/note/' + p.id; }
    else location.hash = '#/doc/' + p.id;
  }
});
document.addEventListener('keydown', e => {
  if (!pvParse() || e.target.closest('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]')) return;
  if (e.key === 'ArrowRight') pvGo(1); else if (e.key === 'ArrowLeft') pvGo(-1); else if (e.key === 'Escape') pvClose();
});
(() => { // horizontal swipe on the preview
  let s = null;
  document.addEventListener('touchstart', e => { if (!pvParse() || e.touches.length !== 1 || e.target.closest('video,audio,pre,table,.pv-bar')) { s = null; return; } s = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!s) return; const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y; const ok = Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - s.t < 700; s = null;
    if (ok && !(window.getSelection && String(window.getSelection()))) pvGo(dx < 0 ? 1 : -1);
  }, { passive: true });
})();
