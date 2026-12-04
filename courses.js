/* THP Academy · Courses editor (admin) on courses / course_lessons; lesson files in private bucket course-media.
   Files are only ever opened through short-lived signed URLs (createSignedUrl on file_path), never public URLs.
   Members only see a lesson file when a published lesson they may see references it (storage RLS). */
'use strict';
Object.assign(ICON, { play: '<path d="M8 5.5v13l10.5-6.5z"/>' }, ICON);
const CO = { list: null, lessons: {}, err: '', busy: 0, edit: null, pend: null, msg: '', scripts: {}, sv: {}, sedit: null, smsg: '' };
const CO_CACHE = 'thp-courses-cache-v1', CO_B = 'course-media';
const CO_PILLARS = ['', 'Academy', 'Lifestyle', 'Movement'], CO_ROLES = ['lid', 'leader', 'admin'], CO_MEM = ['free', 'paid'];
const coOk = () => !!(window.THP_SB && THP_SB.session && THP_SB.isAdmin());
const coStore = () => THP_SB.bucket(CO_B);
const coSlug = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const coSafe = n => String(n || 'bestand').normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-80);
const coUuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));
const coKind = p => { const e = (String(p).split('.').pop() || '').toLowerCase(); return /^(png|jpe?g|gif|webp|avif|svg)$/.test(e) ? 'img' : /^(mp4|webm|mov|m4v)$/.test(e) ? 'video' : /^(mp3|m4a|wav|aac|ogg)$/.test(e) ? 'audio' : e === 'pdf' ? 'pdf' : 'file'; };
function coCacheW() { try { localStorage.setItem(CO_CACHE, JSON.stringify({ n: (CO.list || []).length, t: Date.now() })); } catch (e) {} }
async function coLoad(force) {
  if (CO.busy || (CO.list && !force) || !coOk()) return;
  CO.busy = 1;
  try {
    CO.list = await THP_SB.rest('courses?select=id,slug,title,description,cover_url,pillar,min_role,min_membership,published,sort,updated_at&order=sort.asc,title.asc');
    const ls = await THP_SB.rest('course_lessons?select=id,course_id,module,title,body,video_url,file_path,duration_min,sort,published,updated_at&order=sort.asc,title.asc');
    CO.lessons = {}; ls.forEach(l => (CO.lessons[l.course_id] = CO.lessons[l.course_id] || []).push(l)); CO.err = ''; coCacheW();
  } catch (e) { CO.err = e.message; CO.list = CO.list || []; }
  CO.busy = 0; render();
}
const coLess = cid => CO.lessons[cid] || [];
const coBadges = c => `${c.published ? badge('Gepubliceerd', 'white') : badge('Concept')}${c.min_membership === 'paid' ? badge('paid') : ''}${c.min_role && c.min_role !== 'lid' ? badge(c.min_role) : ''}`;
const coSel = (name, opts, v) => `<select name="${name}">${(v && !opts.includes(v) ? [...opts, v] : opts).map(o => `<option value="${esc(o)}"${o === (v || '') ? ' selected' : ''}>${esc(o || '—')}</option>`).join('')}</select>`;
const coHead = (t, tools = '') => `<div class="page-head ld-top"><h1 class="h1">${esc(t)}</h1><span class="ld-tb">${tools}</span></div>`;
function coListView() {
  const L = CO.list || [];
  return coHead('Courses', `<button type="button" class="icon-btn" data-co="refresh" aria-label="Vernieuwen">${ic('refresh')}</button><a class="icon-btn" href="#/academy/courses/new" aria-label="Nieuwe course">${ic('plus')}</a>`) +
    (CO.err ? `<p class="au-err" role="alert">${esc(CO.err)}</p>` : '') +
    (!L.length ? `<div class="card card-pad"><div class="empty">${CO.list ? 'Nog geen courses' : 'Laden…'}</div></div>` :
      `<section class="set-list co-list">${L.map(c => { const n = coLess(c.id).length; return `<a class="set-row co-row" href="#/academy/courses/${esc(c.id)}"><span class="set-l"><b>${esc(c.title)}</b><small>${n} ${n === 1 ? 'les' : 'lessen'}${c.pillar ? ' · ' + esc(c.pillar) : ''}</small></span><span class="set-v">${coBadges(c)}</span><span class="set-ch">${ic('chev')}</span></a>`; }).join('')}</section>`);
}
function coCourseForm(c) {
  const n = !c.id;
  return coHead(n ? 'Nieuwe course' : c.title) + `<form class="card card-pad bk-edit co-form" data-coform="course" data-id="${esc(c.id || '')}">
    <label class="au-f"><span>Titel</span><input name="title" value="${esc(c.title || '')}" required maxlength="160"></label>
    <label class="au-f"><span>Slug</span><input name="slug" value="${esc(c.slug || '')}" pattern="[a-z0-9-]+" maxlength="60" placeholder="auto"></label>
    <label class="au-f"><span>Beschrijving</span><textarea name="description" rows="4">${esc(c.description || '')}</textarea></label>
    <label class="au-f"><span>Cover-URL</span><input name="cover_url" type="url" value="${esc(c.cover_url || '')}" placeholder="https://"></label>
    <div class="co-3"><label class="au-f"><span>Pijler</span>${coSel('pillar', CO_PILLARS, c.pillar)}</label><label class="au-f"><span>Rol</span>${coSel('min_role', CO_ROLES, c.min_role || 'lid')}</label><label class="au-f"><span>Lidmaatschap</span>${coSel('min_membership', CO_MEM, c.min_membership || 'free')}</label></div>
    <label class="au-f"><span>Volgorde</span><input name="sort" type="number" value="${esc(c.sort ?? ((CO.list || []).length + 1) * 10)}"></label>
    <label class="set-row co-sw"><span class="set-l">Gepubliceerd</span><span class="switch"><input type="checkbox" name="published"${c.published ? ' checked' : ''} aria-label="Gepubliceerd"><i></i></span></label>
    <p class="ld-msg err">${esc(CO.msg)}</p>
    <div class="form-acts">${n ? '' : `<button type="button" class="btn-outline danger" data-co="del-course" data-id="${esc(c.id)}">${ic('trash')}</button>`}<span class="spacer"></span><a class="btn-outline" href="#/academy/courses${n ? '' : '/' + esc(c.id)}">Annuleren</a><button class="btn-primary">${ic('check')} Opslaan</button></div></form>`;
}
function coCourseView(c) {
  const ls = coLess(c.id), mods = [];
  ls.forEach(l => { const k = l.module || ''; let g = mods.find(m => m[0] === k); if (!g) mods.push(g = [k, []]); g[1].push(l); });
  return coHead(c.title, `<a class="icon-btn" href="#/academy/courses/${esc(c.id)}/edit" aria-label="Course bewerken">${ic('edit')}</a><a class="icon-btn" href="#/academy/courses/${esc(c.id)}/new" aria-label="Nieuwe les">${ic('plus')}</a>`) +
    `<div class="bk-meta">${coBadges(c)}${c.pillar ? `<span class="hint">${esc(c.pillar)}</span>` : ''}<span class="hint">${esc(c.slug || '')}</span></div>` +
    (c.description ? `<section class="card card-pad co-desc">${esc(c.description)}</section>` : '') +
    (!ls.length ? `<div class="card card-pad"><div class="empty">Nog geen lessen</div></div>` : mods.map(([m, list]) => `<div class="hub-sec"><span>${esc(m || 'Lessen')}</span><small>${list.length}</small></div>
      <section class="set-list co-list">${list.map(l => { const i = ls.indexOf(l); return `<div class="set-row co-les"><a class="set-l" href="#/academy/courses/${esc(c.id)}/${esc(l.id)}"><b>${esc(l.title)}</b><small>${[l.duration_min ? l.duration_min + ' min' : '', l.file_path ? coKind(l.file_path) : '', l.video_url ? 'video' : ''].filter(Boolean).join(' · ') || '—'}</small></a>
        <span class="set-v">${l.published ? '' : badge('Concept')}<button type="button" class="icon-btn sm" data-co="up" data-id="${esc(l.id)}" aria-label="Omhoog"${i ? '' : ' disabled'}>${ic('up')}</button><button type="button" class="icon-btn sm" data-co="down" data-id="${esc(l.id)}" aria-label="Omlaag"${i < ls.length - 1 ? '' : ' disabled'}>${ic('down2')}</button></span></div>`; }).join('')}</section>`).join(''));
}
function coFileBox(path, pending) {
  if (!path) return `<div class="co-file"><span class="hint">Geen bestand</span></div>`;
  return `<div class="co-file"><span class="co-fn">${ic('doc')} ${esc(path.split('/').pop())}${pending ? ' ' + badge('nieuw') : ''}</span><span class="spacer"></span>
    <button type="button" class="icon-btn sm" data-co="file-open" data-path="${esc(path)}" aria-label="Bekijken">${ic('eye')}</button><button type="button" class="icon-btn sm" data-co="file-clear" aria-label="Bestand loskoppelen">${ic('x')}</button></div><div class="co-pv" id="coPv"></div>`;
}
function coLessonForm(c, l) {
  const n = !!l._new, fp = CO.pend ? CO.pend.path : CO.pend === '' ? '' : l.file_path, mods = [...new Set(coLess(c.id).map(x => x.module).filter(Boolean))];
  return coHead(n ? 'Nieuwe les' : l.title) + `<form class="card card-pad bk-edit co-form" data-coform="lesson" data-id="${esc(l.id || '')}" data-cid="${esc(c.id)}">
    <label class="au-f"><span>Titel</span><input name="title" value="${esc(l.title || '')}" required maxlength="200"></label>
    <div class="co-3"><label class="au-f"><span>Module</span><input name="module" value="${esc(l.module || '')}" list="coMods" maxlength="120"><datalist id="coMods">${mods.map(m => `<option value="${esc(m)}">`).join('')}</datalist></label>
      <label class="au-f"><span>Minuten</span><input name="duration_min" type="number" min="0" max="999" value="${esc(l.duration_min ?? '')}"></label>
      <label class="au-f"><span>Volgorde</span><input name="sort" type="number" value="${esc(l.sort ?? (coLess(c.id).length + 1) * 10)}"></label></div>
    <label class="au-f"><span>Tekst (markdown)</span><textarea name="body" rows="8">${esc(l.body || '')}</textarea></label>
    <label class="au-f"><span>Video-URL</span><input name="video_url" type="url" value="${esc(l.video_url || '')}" placeholder="https://"></label>
    <div class="au-f"><span>Bestand · course-media</span>${coFileBox(fp, !!CO.pend)}<div class="co-up" id="coUp"></div>
      <label class="btn-outline sm co-pick">${ic('upload')} ${fp ? 'Vervangen' : 'Uploaden'}<input type="file" id="coFile" hidden></label></div>
    <label class="set-row co-sw"><span class="set-l">Gepubliceerd</span><span class="switch"><input type="checkbox" name="published"${l.published ? ' checked' : ''} aria-label="Gepubliceerd"><i></i></span></label>
    <p class="ld-msg err">${esc(CO.msg)}</p>
    <div class="form-acts">${n ? '' : `<button type="button" class="btn-outline danger" data-co="del-lesson" data-id="${esc(l.id)}">${ic('trash')}</button>`}<span class="spacer"></span><button type="button" class="btn-outline" data-co="cancel-lesson">Annuleren</button><button class="btn-primary">${ic('check')} Opslaan</button></div></form>`;
}
/* ---- admin-only video scripts (course_lesson_scripts: lesson_id + version), never copied into course_lessons.body ---- */
async function coScripts(lid, force) {
  if (CO.scripts[lid] && !force) return;
  CO.scripts[lid] = CO.scripts[lid] || null;
  try { CO.scripts[lid] = await THP_SB.rest('course_lesson_scripts?select=id,lesson_id,version,title,script,notes,updated_at&lesson_id=eq.' + lid + '&order=version.asc'); }
  catch (e) { CO.scripts[lid] = []; CO.smsg = e.message; }
  render();
}
function coScriptPanel(l) {
  const rows = CO.scripts[l.id];
  if (rows === undefined) { coScripts(l.id); }
  const head = `<div class="co-sh"><b>Videoscript</b>${badge('admin')}<span class="spacer"></span><button type="button" class="icon-btn sm" data-co="s-new" data-id="${esc(l.id)}" aria-label="Nieuwe versie">${ic('plus')}</button></div>`;
  if (!rows) return `<section class="card card-pad co-script">${head}<div class="hint">Laden…</div></section>`;
  const cur = rows.find(r => r.version === CO.sv[l.id]) || rows[rows.length - 1];
  const chips = rows.length ? `<div class="chips co-sv" role="tablist">${rows.map(r => `<button type="button" class="chip" role="tab" aria-selected="${r === cur}" data-co="s-ver" data-id="${esc(l.id)}" data-v="${esc(r.version)}">${esc(r.version)}</button>`).join('')}</div>` : '';
  const err = CO.smsg ? `<p class="au-err">${esc(CO.smsg)}</p>` : '';
  if (CO.sedit && CO.sedit.lid === l.id) {
    const r = CO.sedit.row || {};
    return `<section class="card card-pad co-script">${head}<form class="bk-edit" data-coscript data-lid="${esc(l.id)}" data-sid="${esc(r.id || '')}">
      <div class="co-3"><label class="au-f"><span>Versie</span><input name="version" value="${esc(r.version || CO.sedit.version || 'V1')}" required maxlength="20"${r.id ? ' readonly' : ''}></label><label class="au-f co-span2"><span>Titel</span><input name="title" value="${esc(r.title || '')}" maxlength="300"></label></div>
      <label class="au-f"><span>Script</span><textarea name="script" rows="12" required>${esc(r.script || '')}</textarea></label>
      <label class="au-f"><span>Notities</span><textarea name="notes" rows="3">${esc(r.notes || '')}</textarea></label>${err}
      <div class="form-acts">${r.id ? `<button type="button" class="btn-outline danger" data-co="s-del" data-sid="${esc(r.id)}" data-id="${esc(l.id)}">${ic('trash')}</button>` : ''}<span class="spacer"></span><button type="button" class="btn-outline" data-co="s-cancel">Annuleren</button><button class="btn-primary">${ic('check')} Opslaan</button></div></form></section>`;
  }
  return `<section class="card card-pad co-script">${head}${chips}${err}${cur ? `<div class="co-st"><b>${esc(cur.title || cur.version)}</b><button type="button" class="icon-btn sm" data-co="s-edit" data-id="${esc(l.id)}" data-sid="${esc(cur.id)}" aria-label="Script bewerken">${ic('edit')}</button></div>
    <div class="co-scr">${esc(cur.script)}</div>${cur.notes ? `<div class="co-sn">${esc(cur.notes)}</div>` : ''}` : '<div class="hint">—</div>'}</section>`;
}
function coLessonView(c, l) {
  const md = typeof mdToHtml === 'function' ? mdToHtml(String(l.body || '')) : `<p>${esc(l.body || '')}</p>`, safe = typeof docSanitize === 'function' ? docSanitize(md) : md;
  const vurl = /^https:\/\//.test(l.video_url || '') ? l.video_url : '';
  return coHead(l.title, `<a class="icon-btn" href="#/academy/courses/${esc(c.id)}/${esc(l.id)}/edit" aria-label="Les bewerken">${ic('edit')}</a>`) +
    `<div class="bk-meta">${l.published ? badge('Gepubliceerd', 'white') : badge('Concept')}${l.module ? `<span class="hint">${esc(l.module)}</span>` : ''}${l.duration_min ? `<span class="hint">${esc(l.duration_min)} min</span>` : ''}</div>
    ${l.body ? `<section class="card card-pad doc-body">${safe}</section>` : ''}
    ${vurl ? `<section class="card card-pad"><a class="btn-outline" href="${esc(vurl)}" target="_blank" rel="noopener noreferrer">${ic('play')} Video openen</a></section>` : ''}
    ${coScriptPanel(l)}
    ${l.file_path ? `<section class="card card-pad">${coFileBox(l.file_path).replace(/<button type="button" class="icon-btn sm" data-co="file-clear"[^]*?<\/button>/, '')}</section>` : ''}`;
}
function viewCourses() {
  if (!coOk()) return coHead('Courses') + (typeof authForm === 'function' ? authForm('Courses') : '');
  coLoad();
  const p = (location.hash.match(/^#\/academy\/courses\/?(.*)$/) || [])[1].split('/').filter(Boolean);
  if (p[0] === 'new') return coCourseForm({});
  if (!p.length) return coListView();
  const c = (CO.list || []).find(x => x.id === p[0]);
  if (!c) return coHead('Courses') + `<div class="card card-pad"><div class="empty">${CO.list ? 'Niet gevonden' : 'Laden…'}</div></div>`;
  if (p[1] === 'edit') return coCourseForm(c);
  if (!p[1]) return coCourseView(c);
  if (p[1] === 'new') return coLessonForm(c, { id: CO.newId || (CO.newId = coUuid()), _new: 1 });
  const l = coLess(c.id).find(x => x.id === p[1]);
  if (!l) return coHead(c.title) + `<div class="card card-pad"><div class="empty">Les niet gevonden</div></div>`;
  return p[2] === 'edit' ? coLessonForm(c, l) : coLessonView(c, l);
}
/* ---- actions ---- */
async function coDropPending() { if (CO.pend && CO.pend.path) { const p = CO.pend.path; CO.pend = null; try { await coStore().remove([p]); } catch (e) {} } CO.pend = null; }
window.addEventListener('hashchange', () => { if (!/^#\/academy\/courses\/[^/]+\/(new|[^/]+\/edit)$/.test(location.hash)) { coDropPending(); CO.newId = null; CO.msg = ''; } });
async function coSwap(id, dir) {
  const l = Object.values(CO.lessons).flat().find(x => x.id === id); if (!l) return;
  const ls = coLess(l.course_id), i = ls.indexOf(l), j = i + dir; if (j < 0 || j >= ls.length) return;
  const o = ls[j]; let a = o.sort ?? j * 10, b = l.sort ?? i * 10; if (a === b) { a = j * 10; b = i * 10; }
  try { await THP_SB.rest('course_lessons?id=eq.' + l.id, { method: 'PATCH', body: { sort: a } }); await THP_SB.rest('course_lessons?id=eq.' + o.id, { method: 'PATCH', body: { sort: b } });
    l.sort = a; o.sort = b; ls.sort((x, y) => (x.sort ?? 0) - (y.sort ?? 0)); render(); } catch (e) { THP.ui.toast(e.message, { type: 'err' }); }
}
async function coOpen(path) {
  const box = document.getElementById('coPv'); if (!box) return;
  box.innerHTML = '<div class="hint">Laden…</div>';
  try {
    const url = await coStore().signedUrl(path, 3600), k = coKind(path), u = esc(url);
    box.innerHTML = k === 'img' ? `<img src="${u}" alt="">` : k === 'video' ? `<video src="${u}" controls playsinline preload="metadata"></video>` : k === 'audio' ? `<audio src="${u}" controls></audio>` : k === 'pdf' ? `<iframe src="${u}" title="PDF"></iframe>` : `<a class="btn-outline" href="${u}" target="_blank" rel="noopener noreferrer">${ic('dl')} Downloaden</a>`;
  } catch (e) { box.innerHTML = `<p class="au-err">${esc(e.message)}</p>`; }
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-co]'); if (!b) return;
  const a = b.dataset.co;
  if (a === 'refresh') { CO.scripts = {}; return coLoad(true); }
  if (a === 's-ver') { CO.sv[b.dataset.id] = b.dataset.v; return render(); }
  if (a === 's-edit') { const r = (CO.scripts[b.dataset.id] || []).find(x => x.id === b.dataset.sid); CO.sedit = { lid: b.dataset.id, row: r }; CO.smsg = ''; return render(); }
  if (a === 's-new') { const rows = CO.scripts[b.dataset.id] || [], n = rows.reduce((m, r) => Math.max(m, parseInt(String(r.version).replace(/\D/g, ''), 10) || 0), 0) + 1; CO.sedit = { lid: b.dataset.id, row: null, version: 'V' + n }; CO.smsg = ''; return render(); }
  if (a === 's-cancel') { CO.sedit = null; CO.smsg = ''; return render(); }
  if (a === 's-del') {
    if (!await THP.ui.confirm({ title: 'Scriptversie verwijderen?', message: (CO.sedit && CO.sedit.row && CO.sedit.row.version) || '', confirm: 'Verwijderen', danger: true })) return;
    try { await THP_SB.rest('course_lesson_scripts?id=eq.' + b.dataset.sid, { method: 'DELETE' }); CO.scripts[b.dataset.id] = (CO.scripts[b.dataset.id] || []).filter(x => x.id !== b.dataset.sid); CO.sedit = null; render(); } catch (er) { CO.smsg = er.message; render(); }
    return;
  }
  if (a === 'up' || a === 'down') return coSwap(b.dataset.id, a === 'up' ? -1 : 1);
  if (a === 'file-open') return coOpen(b.dataset.path);
  if (a === 'file-clear') { await coDropPending(); CO.pend = ''; return render(); }
  if (a === 'cancel-lesson') { const f = b.closest('form'); await coDropPending(); location.hash = '#/academy/courses/' + f.dataset.cid + (f.dataset.id && !/\/new$/.test(location.hash) ? '/' + f.dataset.id : ''); return; }
  if (a === 'del-lesson') {
    const l = Object.values(CO.lessons).flat().find(x => x.id === b.dataset.id); if (!l) return;
    if (!await THP.ui.confirm({ title: 'Les verwijderen?', message: l.title + (l.file_path ? ' · inclusief bestand' : ''), confirm: 'Verwijderen', danger: true })) return;
    try { await THP_SB.rest('course_lessons?id=eq.' + l.id, { method: 'DELETE' }); if (l.file_path) { try { await coStore().remove([l.file_path]); } catch (er) {} }
      CO.lessons[l.course_id] = coLess(l.course_id).filter(x => x !== l); location.hash = '#/academy/courses/' + l.course_id; THP.ui.toast('Les verwijderd', { type: 'ok' }); } catch (er) { THP.ui.toast(er.message, { type: 'err' }); }
  }
  if (a === 'del-course') {
    const c = (CO.list || []).find(x => x.id === b.dataset.id); if (!c) return;
    if (coLess(c.id).length) return THP.ui.alert({ title: 'Course heeft lessen', message: 'Verwijder eerst de ' + coLess(c.id).length + ' lessen.' });
    if (!await THP.ui.confirm({ title: 'Course verwijderen?', message: c.title, confirm: 'Verwijderen', danger: true })) return;
    try { await THP_SB.rest('courses?id=eq.' + c.id, { method: 'DELETE' }); CO.list = CO.list.filter(x => x !== c); coCacheW(); location.hash = '#/academy/courses'; } catch (er) { THP.ui.toast(er.message, { type: 'err' }); }
  }
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'coFile' || !e.target.files[0]) return;
  const f = e.target.files[0], form = e.target.closest('form'), path = `${form.dataset.cid}/${form.dataset.id}/${Date.now().toString(36)}-${coSafe(f.name)}`, up = document.getElementById('coUp');
  await coDropPending();
  try { up.innerHTML = '<div class="cl-bar"><i></i></div>'; const bar = up.querySelector('i');
    await coStore().upload(path, f, { upsert: false, onProgress: n => { bar.style.width = Math.round(n / f.size * 100) + '%'; } });
    CO.pend = { path }; keepForm(form); render();
  } catch (er) { up.innerHTML = `<p class="au-err">${esc(er.message)}</p>`; }
});
const CO_KEEP = {};
function keepForm(form) { CO_KEEP[location.hash] = Object.fromEntries([...form.elements].filter(x => x.name).map(x => [x.name, x.type === 'checkbox' ? x.checked : x.value])); }
if (typeof osAfterRender === 'function') {
  const _ar = osAfterRender;
  osAfterRender = function (mod) { // eslint-disable-line no-global-assign
    _ar(mod);
    const v = CO_KEEP[location.hash], f = document.querySelector('[data-coform]'); if (!v || !f) return;
    delete CO_KEEP[location.hash]; Object.entries(v).forEach(([k, x]) => { const el = f.elements[k]; if (el) el.type === 'checkbox' ? (el.checked = x) : (el.value = x); });
  };
}
document.addEventListener('submit', async e => {
  const sf = e.target.closest('[data-coscript]');
  if (sf) {
    e.preventDefault(); CO.smsg = '';
    const lid = sf.dataset.lid, body = { title: sf.title.value.trim(), script: sf.script.value, notes: sf.notes.value.trim() || null };
    if (!body.script.trim()) return;
    try {
      const out = sf.dataset.sid ? await THP_SB.rest('course_lesson_scripts?id=eq.' + sf.dataset.sid, { method: 'PATCH', body, prefer: 'return=representation' })
        : await THP_SB.rest('course_lesson_scripts', { method: 'POST', body: { lesson_id: lid, version: sf.version.value.trim(), ...body }, prefer: 'return=representation' });
      if (!out || !out[0]) throw new Error('Niet opgeslagen (geen schrijfrechten?)');
      const rows = CO.scripts[lid] = (CO.scripts[lid] || []).filter(x => x.id !== out[0].id); rows.push(out[0]); rows.sort((a, b) => String(a.version).localeCompare(String(b.version), undefined, { numeric: true }));
      CO.sv[lid] = out[0].version; CO.sedit = null; THP.ui.toast('Script opgeslagen · ' + out[0].version, { type: 'ok' }); render();
    } catch (er) { CO.smsg = /duplicate|unique/i.test(er.message) ? 'Deze versie bestaat al.' : er.message; CO.sedit.row = Object.assign(CO.sedit.row || {}, { version: sf.version.value, ...body }); render(); }
    return;
  }
  const f = e.target.closest('[data-coform]'); if (!f) return;
  e.preventDefault(); CO.msg = '';
  const num = v => v === '' ? null : Math.round(+v);
  try {
    if (f.dataset.coform === 'course') {
      const body = { title: f.title.value.trim(), slug: f.slug.value.trim() || coSlug(f.title.value), description: f.description.value.trim() || null, cover_url: f.cover_url.value.trim() || null,
        pillar: f.pillar.value || null, min_role: f.min_role.value, min_membership: f.min_membership.value, sort: num(f.sort.value) ?? 0, published: f.published.checked };
      if (body.cover_url && !/^https:\/\//.test(body.cover_url)) throw new Error('Cover-URL moet met https:// beginnen.');
      const id = f.dataset.id;
      const out = id ? await THP_SB.rest('courses?id=eq.' + id, { method: 'PATCH', body, prefer: 'return=representation' }) : await THP_SB.rest('courses', { method: 'POST', body, prefer: 'return=representation' });
      if (!out || !out[0]) throw new Error('Niet opgeslagen (geen schrijfrechten?)');
      const i = (CO.list || []).findIndex(x => x.id === out[0].id); if (i >= 0) CO.list[i] = out[0]; else (CO.list = CO.list || []).push(out[0]);
      CO.list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0)); coCacheW(); THP.ui.toast('Opgeslagen', { type: 'ok' }); location.hash = '#/academy/courses/' + out[0].id;
    } else {
      const cid = f.dataset.cid, id = f.dataset.id, isNew = /\/new$/.test(location.hash), old = coLess(cid).find(x => x.id === id);
      const fp = CO.pend ? CO.pend.path : CO.pend === '' ? null : old ? old.file_path : null;
      const body = { course_id: cid, title: f.title.value.trim(), module: f.module.value.trim() || null, body: f.body.value || null, video_url: f.video_url.value.trim() || null,
        file_path: fp, duration_min: num(f.duration_min.value), sort: num(f.sort.value) ?? 0, published: f.published.checked };
      if (body.video_url && !/^https:\/\//.test(body.video_url)) throw new Error('Video-URL moet met https:// beginnen.');
      const out = isNew ? await THP_SB.rest('course_lessons', { method: 'POST', body: { id, ...body }, prefer: 'return=representation' }) : await THP_SB.rest('course_lessons?id=eq.' + id, { method: 'PATCH', body, prefer: 'return=representation' });
      if (!out || !out[0]) throw new Error('Niet opgeslagen (geen schrijfrechten?)');
      const replaced = old && old.file_path && old.file_path !== fp ? old.file_path : null;
      CO.pend = null; CO.newId = null;
      const ls = CO.lessons[cid] = coLess(cid).filter(x => x.id !== id); ls.push(out[0]); ls.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
      if (replaced) { try { await coStore().remove([replaced]); } catch (er) {} }
      THP.ui.toast('Opgeslagen', { type: 'ok' }); location.hash = '#/academy/courses/' + cid + '/' + id;
    }
  } catch (er) { CO.msg = er.message; keepForm(f); render(); }
});
if (window.THP_SB) THP_SB.onChange(() => { CO.list = null; CO.lessons = {}; });
