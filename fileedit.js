/* File Center: edit (rename, category, tags, description, replace) and delete (single + bulk, with link cleanup). */
'use strict';
const FE = { sel: false, picked: new Set() };
const feOwner = f => { const n = f.noteId && noteById(f.noteId), d = f.docId && typeof docById === 'function' ? docById(f.docId) : null; return n ? { type: 'note', label: n.title || 'Untitled note', item: n } : d ? { type: 'doc', label: d.title || 'Untitled document', item: d } : null; };
function feRow(f) {
  const o = feOwner(f), tags = f.tags || [], on = FE.picked.has(f.id);
  return `<div class="nf-row${on ? ' picked' : ''}" data-fid="${f.id}">
    ${FE.sel ? `<label class="fe-check"><input type="checkbox" data-fe="pick" data-id="${f.id}" ${on ? 'checked' : ''} aria-label="Select ${esc(f.name)}"></label>` : ''}
    <button type="button" class="nf-prev" data-nact="fopen" data-id="${f.id}" aria-label="Open ${esc(f.name)}">${isImg(f) ? `<img src="${fileUrl(f)}" alt="" loading="lazy">` : `<span class="fc-ext">${esc(extOf(f.name).slice(0, 4).toUpperCase() || 'FILE')}</span>`}</button>
    <div class="nf-main"><div class="nf-n"${FE.sel ? '' : ` data-fren="${f.id}" role="button" tabindex="0"`} data-fname="${f.id}">${esc(f.name)}</div>
      <div class="hint">${fmtSize(f.size || 0)} · ${esc(f.cat || 'Documents')}${o ? ` · <a class="link" href="${typeof pvHref === 'function' ? pvHref(o.type, o.item.id) : '#/' + o.type + '/' + o.item.id}">${ic(o.type === 'doc' ? 'doc' : 'note')}${esc(o.label)}</a>` : ` · ${esc(f.src || 'Library')}`}</div>
      ${f.desc || tags.length ? `<div class="fe-extra">${tags.map(t => `<span class="fe-tag">#${esc(t)}</span>`).join('')}${f.desc ? `<span class="fe-desc">${esc(f.desc)}</span>` : ''}</div>` : ''}</div>
    ${FE.sel ? '' : `<div class="fe-acts"><button type="button" class="icon-btn sm" data-fren="${f.id}" aria-label="Rename ${esc(f.name)}">${ic('pen')}</button><button type="button" class="icon-btn sm" data-nact="fdown" data-id="${f.id}" aria-label="Download ${esc(f.name)}">${ic('down')}</button><button type="button" class="icon-btn sm" data-fe="edit" data-id="${f.id}" aria-label="Edit ${esc(f.name)}">${ic('settings')}</button><button type="button" class="icon-btn sm" data-fe="del" data-id="${f.id}" aria-label="Delete ${esc(f.name)}">${ic('trash')}</button></div>`}
  </div>`;
}
function feSection(cat) {
  if (!notesReady) return '';
  const list = NFILES.filter(f => cat === 'All' || (f.cat || 'Documents') === cat).sort((a, b) => b.created - a.created);
  [...FE.picked].forEach(id => { if (!NFILES.some(f => f.id === id)) FE.picked.delete(id); });
  const n = FE.picked.size;
  const acts = `${list.length ? `<button type="button" class="btn-ghost btn-sm" data-fe="${FE.sel ? 'selcancel' : 'select'}">${FE.sel ? 'Cancel' : `${ic('check')} Select`}</button>` : ''}<label class="btn-outline btn-sm">${ic('plus')} Add files<input type="file" id="libFile" multiple hidden></label>`;
  return `<section class="card card-pad note-files">${cardHead('Files', 'clip', acts)}
    ${FE.sel ? `<div class="fe-bulk"><label class="fe-all"><input type="checkbox" data-fe="all" ${n && n === list.length ? 'checked' : ''}> <span><b>${n}</b> selected</span></label><span class="ns-sp"></span>
      <select class="nsel sm" data-fe="move" aria-label="Move selected to category" ${n ? '' : 'disabled'}><option value="">Move to…</option>${FILE_CATS.map(c => `<option>${c}</option>`).join('')}</select>
      <button type="button" class="btn-outline btn-sm danger" data-fe="bulkdel" ${n ? '' : 'disabled'}>${ic('trash')} Delete</button></div>` : ''}
    ${list.length ? `<div class="nf-list">${list.map(feRow).join('')}</div>` : `<div class="empty">No files</div>`}</section>`;
}
/* simple confirm dialog in the app style */
function feConfirm(title, body, okLabel) {
  return new Promise(res => {
    const form = $('#modalForm'), dlg = $('#modal');
    form.innerHTML = `<div class="modal-head"><div><div class="eyebrow-accent">File Center</div><h3 class="h2">${esc(title)}</h3></div></div><div class="fe-confirm">${body}</div>
      <div class="form-acts"><span class="spacer"></span><button type="button" class="btn-ghost" id="feNo">Cancel</button><button type="button" class="btn-primary fe-danger" id="feYes">${ic('trash')} ${esc(okLabel)}</button></div>`;
    let done = false; const fin = v => { if (done) return; done = true; dlg.removeEventListener('close', onClose); if (dlg.open) dlg.close(); res(v); };
    const onClose = () => fin(false);
    form.onsubmit = e => e.preventDefault();
    $('#feNo').onclick = () => fin(false); $('#feYes').onclick = () => fin(true);
    dlg.addEventListener('close', onClose); dlg.showModal(); setTimeout(() => $('#feNo')?.focus(), 30);
  });
}
/* delete files and cleanly remove their links from notes/docs */
async function feDelete(ids) {
  const touchedDocs = new Set(), touchedNotes = new Set();
  for (const id of ids) {
    const f = NFILES.find(x => x.id === id); if (!f) continue;
    if (f.docId && typeof docById === 'function') { const d = docById(f.docId); if (d) { d.html = String(d.html || '').replace(new RegExp(`<img[^>]*data-file="${id}"[^>]*>`, 'g'), ''); touchedDocs.add(d); } }
    if (f.noteId) { const n = noteById(f.noteId); if (n) touchedNotes.add(n); }
    await removeFile(f); FE.picked.delete(id);
  }
  for (const d of touchedDocs) await saveDoc(d);
  for (const n of touchedNotes) await saveNote(n);
}
const feWarn = files => {
  const linked = files.map(f => [f, feOwner(f)]).filter(([, o]) => o);
  return linked.length ? `<p class="fe-warn">${ic('info')}<span>${linked.length === 1 && files.length === 1 ? `This file is attached to the ${linked[0][1].type === 'doc' ? 'document' : 'note'} <b>“${esc(linked[0][1].label)}”</b>. It will be removed from it${linked[0][0].inline ? ' (the image disappears from the text)' : ''}; the ${linked[0][1].type === 'doc' ? 'document' : 'note'} itself stays.` : `${linked.length} of these files ${linked.length === 1 ? 'is' : 'are'} attached to notes or documents (${[...new Set(linked.map(([, o]) => '“' + esc(o.label) + '”'))].slice(0, 4).join(', ')}). They will be removed from them; the notes and documents stay.`}</span></p>` : '';
};
function feEdit(f) {
  const o = feOwner(f), form = $('#modalForm'), dlg = $('#modal');
  form.innerHTML = `<div class="modal-head"><div><div class="eyebrow-accent">Edit file</div><h3 class="h2">${esc(f.name)}</h3></div><button type="button" class="icon-btn" id="xBtn" aria-label="Close">${ic('x')}</button></div>
    <div class="fe-head"><span class="nf-prev">${isImg(f) ? `<img src="${fileUrl(f)}" alt="">` : `<span class="fc-ext">${esc(extOf(f.name).slice(0, 4).toUpperCase() || 'FILE')}</span>`}</span><span class="hint">${fmtSize(f.size || 0)} · ${esc(f.type || 'file')}${o ? `<br>Attached to ${o.type === 'doc' ? 'document' : 'note'} “${esc(o.label)}”` : `<br>${esc(f.src || 'Library')}`}</span></div>
    <div class="fields">
      <label>File name<input name="name" value="${esc(f.name)}" required autocomplete="off"></label>
      <label>Category<select name="cat">${FILE_CATS.map(c => `<option ${c === (f.cat || 'Documents') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label>Tags<input name="tags" value="${esc((f.tags || []).join(', '))}" placeholder="e.g. lookbook, 2026" autocomplete="off"></label>
      <label>Description<textarea name="desc" rows="3">${esc(f.desc || '')}</textarea></label>
      <label>Replace file<input type="file" name="rep" id="feRep"></label>
    </div>
    <div class="form-acts"><button type="button" class="btn-outline danger" id="feDel">${ic('trash')} Delete</button><span class="spacer"></span><button type="button" class="btn-ghost" id="cancelBtn">Cancel</button><button type="submit" class="btn-primary">Save</button></div>`;
  const nameIn = form.querySelector('[name=name]');
  form.querySelector('#feRep').onchange = e => { const r = e.target.files[0]; if (r && extOf(r.name) && extOf(r.name) !== extOf(nameIn.value)) nameIn.value = nameIn.value.replace(/\.[a-z0-9]+$/i, '') + '.' + extOf(r.name); };
  form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(form), name = String(fd.get('name') || '').trim().replace(/[\\/:*?"<>|]+/g, '-');
    if (!name) { nameIn.focus(); return; }
    f.name = name; f.cat = fd.get('cat') || f.cat; f.desc = String(fd.get('desc') || '').trim();
    f.tags = [...new Set(String(fd.get('tags') || '').split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean))];
    const r = form.querySelector('#feRep').files[0];
    if (r) { dropUrl(f.id); f.blob = r; f.type = r.type || f.type; f.size = r.size; f.replaced = Date.now(); }
    f.updated = Date.now(); await NDB.put('files', f); dlg.close(); render();
  };
  $('#cancelBtn').onclick = $('#xBtn').onclick = () => dlg.close();
  $('#feDel').onclick = async () => { dlg.close(); await feAskDelete([f.id]); };
  dlg.showModal();
}
async function feAskDelete(ids) {
  const files = ids.map(id => NFILES.find(f => f.id === id)).filter(Boolean); if (!files.length) return;
  const ok = await feConfirm(files.length === 1 ? 'Delete file?' : `Delete ${files.length} files?`,
    `<p>${files.length === 1 ? `<b>${esc(files[0].name)}</b> (${fmtSize(files[0].size || 0)})` : files.slice(0, 5).map(f => esc(f.name)).join(', ') + (files.length > 5 ? ` and ${files.length - 5} more` : '')} will be removed from this device. This cannot be undone.</p>${feWarn(files)}`,
    files.length === 1 ? 'Delete' : `Delete ${files.length}`);
  if (!ok) return;
  await feDelete(files.map(f => f.id)); if (!FE.picked.size) FE.sel = false; render();
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fe]'); if (!b || b.tagName === 'SELECT' || b.type === 'checkbox') return;
  const a = b.dataset.fe, f = b.dataset.id && NFILES.find(x => x.id === b.dataset.id);
  if (a === 'edit' && f) feEdit(f);
  else if (a === 'del' && f) feAskDelete([f.id]);
  else if (a === 'select') { FE.sel = true; FE.picked.clear(); render(); }
  else if (a === 'selcancel') { FE.sel = false; FE.picked.clear(); render(); }
  else if (a === 'bulkdel') feAskDelete([...FE.picked]);
});
document.addEventListener('change', async e => {
  const t = e.target; if (!t.dataset || !t.dataset.fe) return;
  if (t.dataset.fe === 'pick') { t.checked ? FE.picked.add(t.dataset.id) : FE.picked.delete(t.dataset.id); render(); }
  else if (t.dataset.fe === 'all') { const cat = ui.fFilter || 'All'; FE.picked = new Set(t.checked ? NFILES.filter(f => cat === 'All' || (f.cat || 'Documents') === cat).map(f => f.id) : []); render(); }
  else if (t.dataset.fe === 'move' && t.value) { for (const id of FE.picked) { const f = NFILES.find(x => x.id === id); if (f) { f.cat = t.value; await NDB.put('files', f); } } FE.sel = false; FE.picked.clear(); render(); }
});
window.addEventListener('hashchange', () => { if (!/^#\/m\/11/.test(location.hash)) { FE.sel = false; FE.picked.clear(); } });

/* ---------- v32 Rename: one stored file, renamed everywhere it is linked ---------- */
const fnSplit = n => { const m = String(n || '').match(/^(.*?)(?:\.([a-z0-9]{1,5}))?$/i); return [m[1] || String(n || ''), (m[2] || '').toLowerCase()]; };
const fnClean = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 120);
const fnJoin = (base, ext) => { base = fnClean(base); ext = String(ext || '').replace(/^\.+/, '').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 5); return base ? base + (ext ? '.' + ext : '') : ''; };
function fnPaint(f) {
  document.querySelectorAll(`[data-fname="${f.id}"]`).forEach(el => { el.textContent = f.name; });
  const ext = (extOf(f.name).slice(0, 4).toUpperCase() || 'FILE');
  document.querySelectorAll(`[data-fext="${f.id}"]`).forEach(el => { el.textContent = ext; });
}
async function fileRename(f, name) {
  name = fnClean(name); if (!f || !name || name === f.name) return false;
  f.name = name; f.updated = Date.now(); await NDB.put('files', f);
  const live = NFILES.find(x => x.id === f.id); if (live && live !== f) live.name = name;
  fnPaint(f); return true;
}
function feRenameSheet(f) {
  const form = $('#modalForm'), dlg = $('#modal'), [b, e] = fnSplit(f.name);
  form.innerHTML = `<div class="modal-head"><h3 class="h2">Rename</h3><button type="button" class="icon-btn" id="xBtn" aria-label="Close">${ic('x')}</button></div>
    <div class="fren-row"><input name="base" class="fren-base" value="${esc(b)}" required autocomplete="off" aria-label="File name"><span class="fren-dot">.</span><input name="ext" class="fren-ext" value="${esc(e)}" autocomplete="off" aria-label="Extension"></div>
    <div class="form-acts"><span class="spacer"></span><button type="button" class="btn-ghost" id="cancelBtn">Cancel</button><button type="submit" class="btn-primary">${ic('check')} Save</button></div>`;
  const close = () => { if (dlg.open) dlg.close(); };
  form.querySelector('#xBtn').onclick = close; form.querySelector('#cancelBtn').onclick = close;
  form.onsubmit = async ev => { ev.preventDefault(); const fd = new FormData(form), n = fnJoin(fd.get('base'), fd.get('ext')); if (!n) { form.querySelector('.fren-base').focus(); return; } await fileRename(f, n); close(); if (/^#\/m\/11/.test(location.hash) || /^#\/view\//.test(location.hash)) render(); };
  dlg.showModal(); setTimeout(() => { const i = form.querySelector('.fren-base'); i.focus(); i.select(); }, 30);
}
/* inline rename (File Center): tap the name or ✎ */
function feInline(row, f) {
  const box = row.querySelector('.nf-n'); if (!box || box.querySelector('input')) return;
  const [b, e] = fnSplit(f.name);
  box.innerHTML = `<span class="fren-row inline"><input class="fren-base" value="${esc(b)}" aria-label="File name" enterkeyhint="done"><span class="fren-dot">.</span><input class="fren-ext" value="${esc(e)}" aria-label="Extension" enterkeyhint="done"></span>`;
  const wrap = box.firstChild, ib = wrap.querySelector('.fren-base'); row.classList.add('renaming');
  let done = false;
  const fin = async ok => { if (done) return; done = true; const n = fnJoin(ib.value, wrap.querySelector('.fren-ext').value); if (ok && n) await fileRename(f, n); box.textContent = f.name; row.classList.remove('renaming'); };
  wrap.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); fin(true); } else if (ev.key === 'Escape') { ev.preventDefault(); fin(false); } });
  wrap.addEventListener('focusout', ev => { if (!wrap.contains(ev.relatedTarget)) setTimeout(() => fin(true), 0); });
  ib.focus(); ib.select();
}
document.addEventListener('click', e => {
  if (e.target.closest('.fren-row')) return;
  const b = e.target.closest('[data-fren]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const f = NFILES.find(x => x.id === b.dataset.fren); if (!f) return;
  const row = b.closest('.nf-row[data-fid]');
  if (row && row.querySelector('.nf-n')) feInline(row, f); else feRenameSheet(f);
}, true);
