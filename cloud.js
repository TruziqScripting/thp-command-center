/* THP OS · Cloud: private file storage in Supabase bucket admin-cloud (admin only), files under <uid>/cloud/.
   Folders, upload with progress (resumable for big files), download, preview, rename, move, delete. Storage calls go through THP_SB.storage. */
'use strict';
const CL = { items: null, path: '', err: '', busy: false, ups: [], key: '' };
const clRoot = () => THP_SB.uid() + '/cloud/';
const CL_KEEP = '.emptyFolderPlaceholder';
const clPathFromHash = () => { const m = location.hash.match(/^#\/cloud\/?(.*)$/); return m && m[1] ? m[1].split('/').map(decodeURIComponent).filter(Boolean).join('/') + '/' : ''; };
const clHref = p => '#/cloud' + (p ? '/' + p.replace(/\/$/, '').split('/').map(encodeURIComponent).join('/') : '');
const clExt = n => (String(n).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
const clKind = n => { const e = clExt(n); return /^(jpe?g|png|gif|webp|avif|heic|svg)$/.test(e) ? 'img' : /^(mp4|mov|webm|m4v)$/.test(e) ? 'video' : /^(mp3|m4a|wav|aac|ogg|flac)$/.test(e) ? 'audio' : e === 'pdf' ? 'pdf' : /^(txt|md|csv|json|js|css|html|xml|log)$/.test(e) ? 'text' : 'file'; };
const clSize = b => typeof fmtSize === 'function' ? fmtSize(b || 0) : (b || 0) + ' B';
const clErr = e => { const m = String(e && e.message || e); return /failed to fetch|netwerk/i.test(m) ? 'Geen verbinding.' : /not found/i.test(m) ? 'Niet gevonden.' : /exceeded|too large|payload/i.test(m) ? 'Bestand is te groot (max 500 MB).' : m; };
async function clLoad(force) {
  const key = CL.path; if (CL.busy || (!force && CL.items && CL.key === key)) return;
  CL.busy = true; CL.err = '';
  try { const it = await THP_SB.storage.list(clRoot() + key); CL.items = it.filter(x => x.name !== CL_KEEP); CL.key = key; }
  catch (e) { CL.err = clErr(e); CL.items = CL.items || []; CL.key = key; }
  CL.busy = false; render();
}
function clRow(x) {
  const isDir = !x.id, p = CL.path + x.name, meta = x.metadata || {}, k = clKind(x.name);
  if (isDir) return `<div class="nf-row cl-row"><a class="cl-dir" href="${clHref(p)}"><span class="nf-prev">${ic('folder')}</span><span class="nf-main"><span class="nf-n">${esc(x.name)}</span></span></a><button type="button" class="icon-btn" data-cl="renDir" data-p="${esc(p)}/" aria-label="Map ${esc(x.name)}">${ic('more')}</button></div>`;
  return `<button type="button" class="nf-row cl-row" data-cl="open" data-p="${esc(p)}"><span class="nf-prev">${k === 'file' || k === 'text' ? `<span class="fc-ext">${esc(clExt(x.name).slice(0, 4).toUpperCase() || 'FILE')}</span>` : ic(k === 'img' ? 'image' : k === 'pdf' ? 'doc' : k === 'video' ? 'files' : 'files')}</span>
    <span class="nf-main"><span class="nf-n">${esc(x.name)}</span><small class="hint">${clSize(meta.size)} · ${x.updated_at ? new Date(x.updated_at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</small></span></button>`;
}
function viewCloud() {
  const SB = window.THP_SB;
  if (!SB || !SB.session || !SB.isAdmin()) return `<div class="page-head"><h1 class="h1">Cloud</h1></div>${typeof authForm === 'function' ? authForm('Cloud') : ''}`;
  CL.path = clPathFromHash(); clLoad();
  const parts = CL.path.split('/').filter(Boolean);
  const crumbs = `<nav class="cl-crumbs"><a href="#/cloud">${ic('cloud')}</a>${parts.map((n, i) => `<span>/</span><a href="${clHref(parts.slice(0, i + 1).join('/'))}">${esc(n)}</a>`).join('')}</nav>`;
  const items = CL.key === CL.path ? CL.items : null, dirs = (items || []).filter(x => !x.id), files = (items || []).filter(x => x.id);
  return `<div class="page-head ld-top"><h1 class="h1">Cloud</h1><span class="ld-tb">
      <button type="button" class="icon-btn" data-cl="mkdir" aria-label="Nieuwe map">${ic('folder')}</button>
      <label class="icon-btn cl-up" aria-label="Uploaden">${ic('upload')}<input type="file" multiple id="clFile" hidden></label></span></div>
    ${crumbs}${CL.err ? `<p class="au-err" role="alert">${esc(CL.err)}</p>` : ''}
    ${CL.ups.length ? `<section class="card cl-ups">${CL.ups.map(u => `<div class="cl-u${u.err ? ' err' : ''}"><span class="nf-n">${esc(u.name)}</span><small>${u.err ? esc(u.err) : u.done ? '✓' : Math.floor(u.loaded / (u.size || 1) * 100) + '%'}</small><i style="width:${u.done ? 100 : Math.floor(u.loaded / (u.size || 1) * 100)}%"></i></div>`).join('')}</section>` : ''}
    <section class="card cl-list nf-list">${items ? [...dirs, ...files].map(clRow).join('') || `<div class="empty">Leeg</div>` : '<div class="empty">Laden…</div>'}</section>`;
}
/* ---------- actions ---------- */
async function clUpload(list) {
  const base = clRoot() + CL.path;
  for (const f of list) {
    const u = { name: f.name, size: f.size, loaded: 0, done: false, err: '' }; CL.ups.push(u); render();
    let last = 0;
    try { await THP_SB.storage.upload(base + f.name, f, { upsert: true, onProgress: n => { u.loaded = n; if (Date.now() - last > 250) { last = Date.now(); clPaintUps(); } } }); u.done = true; }
    catch (e) { u.err = clErr(e); }
    clPaintUps();
  }
  setTimeout(() => { CL.ups = CL.ups.filter(u => u.err); render(); }, 2500);
  clLoad(true);
}
function clPaintUps() { const el = document.querySelector('.cl-ups'); if (!el) return render(); el.innerHTML = CL.ups.map(u => `<div class="cl-u${u.err ? ' err' : ''}"><span class="nf-n">${esc(u.name)}</span><small>${u.err ? esc(u.err) : u.done ? '✓' : Math.floor(u.loaded / (u.size || 1) * 100) + '%'}</small><i style="width:${u.done ? 100 : Math.floor(u.loaded / (u.size || 1) * 100)}%"></i></div>`).join(''); }
const clModal = (eb, title, body) => { const f = document.getElementById('modalForm'); f.innerHTML = `<div class="modal-head"><div><div class="eyebrow-accent">${esc(eb)}</div><h3 class="h2">${esc(title)}</h3></div><button type="button" class="icon-btn" data-cl="x" aria-label="Sluiten">${ic('x')}</button></div>${body}`; const d = document.getElementById('modal'); if (!d.open) d.showModal(); return f; };
async function clOpen(p) {
  const name = p.split('/').pop(), k = clKind(name), full = clRoot() + p;
  const f = clModal('Cloud', name, `<div class="cl-pv"><div class="empty">Laden…</div></div>
    <div class="cl-acts"><button type="button" class="btn-primary btn-sm" data-cl="dl" data-p="${esc(p)}">${ic('down')} Download</button><button type="button" class="btn-outline btn-sm" data-cl="ren" data-p="${esc(p)}">${ic('edit')} Hernoemen</button>
    <button type="button" class="btn-outline btn-sm" data-cl="mv" data-p="${esc(p)}">${ic('folder')} Verplaatsen</button><button type="button" class="btn-outline btn-sm danger" data-cl="rm" data-p="${esc(p)}">${ic('trash')} Verwijderen</button></div>`);
  const pv = f.querySelector('.cl-pv');
  try {
    if (k === 'text') { const t = await (await THP_SB.storage.download(full)).text(); pv.innerHTML = `<pre class="cl-txt">${esc(t.slice(0, 200000))}</pre>`; return; }
    if (k === 'file') { pv.innerHTML = ''; return; }
    const url = await THP_SB.storage.signedUrl(full, 3600);
    pv.innerHTML = k === 'img' ? `<img src="${esc(url)}" alt="">` : k === 'video' ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>` : k === 'audio' ? `<audio src="${esc(url)}" controls></audio>` : `<iframe src="${esc(url)}" title="${esc(name)}"></iframe>`;
  } catch (e) { pv.innerHTML = `<p class="au-err">${esc(clErr(e))}</p>`; }
}
async function clAllFolders() { const out = new Set(['']); const walk = async pre => { for (const it of await THP_SB.storage.list(clRoot() + pre)) if (!it.id) { const p = pre + it.name + '/'; out.add(p); await walk(p); } }; await walk(''); return [...out].sort(); }
async function clMoveTree(from, to) { // from/to relative; folders end with /
  if (!from.endsWith('/')) return THP_SB.storage.move(clRoot() + from, clRoot() + to);
  for (const full of await THP_SB.storage.listAll(clRoot() + from)) await THP_SB.storage.move(full, clRoot() + to + full.slice((clRoot() + from).length));
}
document.addEventListener('change', e => { if (e.target.id === 'clFile' && e.target.files.length) { const l = [...e.target.files]; e.target.value = ''; clUpload(l); } });
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-cl]'); if (!b) return;
  e.preventDefault(); const a = b.dataset.cl, p = b.dataset.p, dlg = document.getElementById('modal');
  try {
    if (a === 'x') dlg.close();
    else if (a === 'open') clOpen(p);
    else if (a === 'dl') { const blob = await THP_SB.storage.download(clRoot() + p), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = p.split('/').pop(); document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
    else if (a === 'mkdir') {
      const f = clModal('Cloud', 'Nieuwe map', `<div class="fields"><input name="n" required maxlength="80" aria-label="Naam" placeholder="Naam"></div><div class="form-acts"><span class="spacer"></span><button class="btn-primary">${ic('check')} Maken</button></div>`);
      f.dataset.clf = 'mkdir'; setTimeout(() => f.n.focus(), 50);
    } else if (a === 'ren') {
      const name = p.split('/').pop(), f = clModal('Hernoemen', name, `<div class="fields"><input name="n" required maxlength="200" value="${esc(name)}" aria-label="Naam"></div><div class="form-acts"><span class="spacer"></span><button class="btn-primary">${ic('check')} Opslaan</button></div>`);
      f.dataset.clf = 'ren'; f.dataset.p = p; setTimeout(() => { const i = f.n, d = name.lastIndexOf('.'); i.focus(); i.setSelectionRange(0, d > 0 ? d : name.length); }, 50);
    } else if (a === 'mv') {
      const name = p.split('/').pop(), f = clModal('Verplaatsen', name, '<div class="empty">Laden…</div>'), dirs = await clAllFolders(), cur = p.slice(0, -name.length);
      f.innerHTML = f.innerHTML.replace('<div class="empty">Laden…</div>', `<div class="fields"><select name="to" aria-label="Map">${dirs.map(d => `<option value="${esc(d)}"${d === cur ? ' selected' : ''}>/${esc(d)}</option>`).join('')}</select></div><div class="form-acts"><span class="spacer"></span><button class="btn-primary">${ic('folder')} Verplaatsen</button></div>`);
      f.dataset.clf = 'mv'; f.dataset.p = p;
    } else if (a === 'rm') {
      if (!await THP.ui.confirm({ title: `“${p.split('/').pop()}” verwijderen?`, confirm: 'Verwijderen', danger: true })) return;
      await THP_SB.storage.remove([clRoot() + p]); dlg.close(); clLoad(true);
    } else if (a === 'rmdir') {
      if (!await THP.ui.confirm({ title: `Map “${p.replace(/\/$/, '').split('/').pop()}” verwijderen?`, message: 'Met alle inhoud.', confirm: 'Verwijderen', danger: true })) return;
      await THP_SB.storage.remove(await THP_SB.storage.listAll(clRoot() + p)); dlg.close(); clLoad(true);
    } else if (a === 'renDir') {
      const name = p.replace(/\/$/, '').split('/').pop(), f = clModal('Map', name, `<div class="fields"><input name="n" required maxlength="80" value="${esc(name)}" aria-label="Naam"></div><div class="form-acts"><button type="button" class="btn-outline danger btn-sm" data-cl="rmdir" data-p="${esc(p)}">${ic('trash')} Verwijderen</button><span class="spacer"></span><button class="btn-primary">${ic('check')} Opslaan</button></div>`);
      f.dataset.clf = 'renDir'; f.dataset.p = p;
    }
  } catch (er) { CL.err = clErr(er); if (dlg.open) dlg.close(); render(); }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('#modalForm'); if (!f || !f.dataset.clf) return;
  e.preventDefault(); const a = f.dataset.clf, p = f.dataset.p || '', dlg = document.getElementById('modal'); delete f.dataset.clf;
  const clean = s => String(s || '').trim().replace(/[\\/]+/g, '-').replace(/^\.+/, '');
  try {
    if (a === 'mkdir') { const n = clean(f.n.value); if (n) await THP_SB.storage.upload(clRoot() + CL.path + n + '/' + CL_KEEP, new Blob([''], { type: 'text/plain' })); }
    else if (a === 'ren') { const n = clean(f.n.value), dir = p.slice(0, p.length - p.split('/').pop().length); if (n && dir + n !== p) await clMoveTree(p, dir + n); }
    else if (a === 'renDir') { const n = clean(f.n.value), parts = p.replace(/\/$/, '').split('/'); parts.pop(); const to = (parts.length ? parts.join('/') + '/' : '') + n + '/'; if (n && to !== p) await clMoveTree(p, to); }
    else if (a === 'mv') { const name = p.split('/').pop(), to = f.to.value + name; if (to !== p) await clMoveTree(p, to); }
  } catch (er) { CL.err = clErr(er); }
  dlg.close(); clLoad(true);
});
window.THP_CLOUD = { root: clRoot, upload: clUpload, refresh: () => clLoad(true) };
