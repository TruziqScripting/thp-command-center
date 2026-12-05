/* THP Academy · Lesmanager (#/lessen, admin): courses → modules → lessen op public.courses / course_lessons (module = tekstveld),
   lesteksten gestructureerd bewerken (quote, intro, secties, Jouw opdracht met Tools bij de opdracht; een oude losse toolkop gaat bij opslaan op in Jouw opdracht) met een voorbeeld dat dezelfde opmaak gebruikt
   als de lezer in de ledenapp, concept/publiceren, volgorde, lokale autosave + verlaat-bewaking, scripts (course_lesson_scripts) en
   voltooiingen per les (course_progress, alleen lezen). Schrijft alleen via RLS (private.is_admin()); anon key uit THP_SB. */
'use strict';
Object.assign(ICON, { lmnotes: '<path d="M6 3.5h8.5L19 8v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1-1.5z"/><path d="M14 3.5V8h5M8.5 12.5h7M8.5 16h5"/>',
  lmup: '<path d="m6 15 6-6 6 6"/>', lmdown: '<path d="m6 9 6 6 6-6"/>', lmx: '<path d="M6 6l12 12M18 6 6 18"/>', lmcheck: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  lmlink: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', lmsort: '<path d="M7 4v16M3.5 7.5 7 4l3.5 3.5M17 20V4M13.5 16.5 17 20l3.5-3.5"/>', lmmore: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>' }, ICON);
(() => { if (!document.querySelector('link[data-lm]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.lm = '1'; l.href = 'lesmanager.css' + (typeof THP_V !== 'undefined' && THP_V ? '?v=' + THP_V : ''); document.head.appendChild(l); } })();

/* Bestaande tools in de ledenapp (de routes die de lezer als tikbare rij opent) */
const LM_TOOLS = [['Pulse Mapping', '#/academy/map'], ['Challenges', '#/academy/challenges'], ['Moment Timeline', '#/academy/timeline'], ['Pulse Trigger Journal', '#/academy/triggers'],
  ['Shock Breakdown Template', '#/academy/shock'], ['Story Reflection Page', '#/academy/story'], ['Daily Reflection', '#/academy/daily'], ['Notes', '#/a/notes'], ['To do', '#/a/todo'], ['Habit tracker', '#/a/habits']];
const LM = { c: null, l: null, prog: null, err: '', busy: 0, ed: null, sc: {}, sd: null, sort: '', saving: 0 };
const LM_CACHE = 'thp-lessen-cache-v1', LM_DRAFT = 'thp-lm-d:';
const lmOk = () => !!(window.THP_SB && THP_SB.session && THP_SB.isAdmin());
const lmUuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));
const lmChip = p => p ? badge('Gepubliceerd', 'white') : badge('Concept');
const lmN = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const lmEnc = s => encodeURIComponent(s || '');

/* ---------- data ---------- */
async function lmLoad(force) {
  if (LM.busy || (LM.c && !force) || !lmOk()) return;
  LM.busy = 1;
  try {
    const [c, l] = await Promise.all([THP_SB.rest('courses?select=id,slug,title,published,sort,updated_at&order=sort.asc,title.asc'),
      THP_SB.rest('course_lessons?select=id,course_id,module,title,body,duration_min,sort,published,updated_at&order=sort.asc,title.asc')]);
    LM.c = c || []; LM.l = l || []; LM.err = '';
    try { localStorage.setItem(LM_CACHE, JSON.stringify({ n: LM.l.length, t: Date.now() })); } catch (e) {}
  } catch (e) { LM.err = e.message || 'Laden mislukt'; LM.c = LM.c || []; LM.l = LM.l || []; }
  LM.busy = 0; render();
  lmProg();
}
async function lmProg() {
  try { const r = await THP_SB.rest('course_progress?select=lesson_id'); const m = {}; (r || []).forEach(x => { m[x.lesson_id] = (m[x.lesson_id] || 0) + 1; }); LM.prog = m; }
  catch (e) { LM.prog = null; }
  if (/^#\/lessen/.test(location.hash) && !lmFocusIn()) render();
}
const lmFocusIn = () => { const a = document.activeElement; return !!(a && a.closest && a.closest('.lm-ed') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)); };
const lmLessons = cid => (LM.l || []).filter(l => l.course_id === cid).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
function lmMods(cid) { const out = []; lmLessons(cid).forEach(l => { const k = l.module || ''; let g = out.find(m => m.k === k); if (!g) out.push(g = { k, ls: [] }); g.ls.push(l); }); return out; }
/* Archief: ingetrokken lessen (module begint met Archief, bv. The Pulse Within oude week 3, 5, 7). Blijven beheerbaar, tellen niet mee in lessen, modules en voltooid. */
const lmArch = l => /^archief/i.test(String(l && l.module || '').trim());
const lmLive = cid => lmLessons(cid).filter(l => !lmArch(l));
const lmArchN = cid => lmLessons(cid).filter(lmArch).length;
const lmDone = id => LM.prog ? LM.prog[id] || 0 : null;

/* ---------- lestekst: parse en schrijf (verliesvrij; wat niet past blijft een vrije sectie) ---------- */
const lmNorm = s => String(s || '').replace(/\r/g, '').split('\n').map(x => x.replace(/\s+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
const LM_WS = /^(#\/[a-z0-9][a-z0-9\/_-]*)\s*(?:,\s*(.*))?$/i, LM_VR = /^voor\s+((?:vraag|vragen|vraagen)\s+\d[\d\s,&en]*?)\s*$/i;
function lmWsParse(t) {
  const m = t.match(/^(.+?):\s*(.*)$/); if (!m) return { name: t, route: '', vraag: '', note: '' };
  const r = m[2].match(LM_WS); if (!r) return { name: m[1], route: '', vraag: '', note: m[2] };
  const v = (r[2] || '').match(LM_VR); return { name: m[1], route: r[1], vraag: v ? v[1] : '', note: v ? '' : r[2] || '' };
}
const lmWsSer = w => '- ' + String(w.name || '').trim() + (w.route ? ': ' + w.route + (w.vraag ? ', voor ' + w.vraag : w.note ? ', ' + w.note : '') : w.note ? ': ' + w.note : '');
function lmSecSer(s) {
  if (s.k === 'wb') return s.w.map(lmWsSer).join('\n');
  if (s.k === 'task') return [lmNorm(s.lead), s.q.map(x => String(x).replace(/\s+/g, ' ').trim()).filter(Boolean).map((x, i) => `${i + 1}. ${x}`).join('\n'), (s.w || []).filter(w => String(w.name || '').trim()).map(lmWsSer).join('\n'), lmNorm(s.outro)].filter(Boolean).join('\n\n');
  return lmNorm(s.raw);
}
function lmParse(src) {
  const lines = lmNorm(src).split('\n'), head = [], secs = []; let cur = null;
  lines.forEach(ln => { const m = ln.match(/^(#{2,4})\s+(.+)$/); if (m) secs.push(cur = { h: m[1], t: m[2].trim(), l: [] }); else (cur ? cur.l : head).push(ln); });
  const ht = lmNorm(head.join('\n')); let quote = '', intro = ht;
  const qm = ht.match(/^>\s?([^\n]*)(?:\n\n([^]*))?$/);
  if (qm && !/^>/.test(qm[2] || '') && lmNorm('> ' + qm[1] + (qm[2] ? '\n\n' + qm[2] : '')) === ht) { quote = qm[1]; intro = qm[2] || ''; }
  const out = secs.map(s => {
    const raw = lmNorm(s.l.join('\n')), base = { h: s.h, t: s.t, k: 'text', raw };
    if (/^werkblad/i.test(s.t) && raw) {
      const ls = raw.split('\n').filter(x => x.trim());
      return { ...base, k: 'wb', w: ls.map(x => lmWsParse(x.replace(/^[-*]\s+/, '').trim())) };
    }
    if (/^jouw opdracht/i.test(s.t)) {
      const bl = raw ? raw.split('\n\n') : [], isOl = b => b.split('\n').every(x => /^\d+[.)]\s+\S/.test(x)), ix = bl.map((b, i) => isOl(b) ? i : -1).filter(i => i >= 0);
      if (ix.length <= 1) {
        const i = ix.length ? ix[0] : bl.length, isT = b => !!b && b.split('\n').every(x => /^-\s+\S/.test(x)), tb = ix.length && isT(bl[i + 1]);
        const t = { ...base, k: 'task', lead: bl.slice(0, i).join('\n\n'), q: ix.length ? bl[i].split('\n').map(x => x.replace(/^\d+[.)]\s+/, '')) : [], w: tb ? bl[i + 1].split('\n').map(x => lmWsParse(x.replace(/^-\s+/, ''))) : [], outro: ix.length ? bl.slice(i + (tb ? 2 : 1)).join('\n\n') : '' };
        if (lmSecSer(t) === raw) return t;
      }
    }
    return base;
  });
  const task = out.find(x => x.k === 'task');
  if (task) { out.filter(x => x.k === 'wb').forEach(x => { task.w = (x.w || []).concat(task.w || []); }); return { quote, intro, secs: out.filter(x => x.k !== 'wb') }; }
  out.forEach((x, i) => { if (x.k === 'wb') out[i] = { h: x.h, t: 'Jouw opdracht', k: 'task', lead: '', q: [], w: x.w, outro: '' }; });
  return { quote, intro, secs: out };
}
function lmSer(d) {
  const head = [d.quote.trim() ? '> ' + d.quote.replace(/\s+/g, ' ').trim() : '', lmNorm(d.intro)].filter(Boolean).join('\n\n');
  return [head, ...d.secs.filter(s => String(s.t || '').trim()).map(s => { const c = lmSecSer(s); return `${s.h || '##'} ${String(s.t).trim()}` + (c ? '\n\n' + c : ''); })].filter(Boolean).join('\n\n');
}

/* ---------- voorbeeld: dezelfde opbouw als lessonBody() in de ledenapp (v17), eigen klassen ---------- */
/* zelfde werkblad-regel als WS_RE/wsNote in de ledenapp: "Naam: #/route", optioneel ", voor vraag 1", ", voor vragen 1 en 2" of een toelichting */
const LM_WSR = /^([^:#]+?):\s*(#\/[a-z0-9][a-z0-9\/_-]*)\s*(?:[,:]\s*(.+?))?\s*\.?$/i;
const lmWsNote = t => { const s = String(t || '').trim(), v = s.match(/^voor\s+((?:vraag|vragen|vraagen)\s+\d.*)$/i), x = v ? v[1].replace(/^vraagen/i, 'vragen') : s; return x ? x[0].toUpperCase() + x.slice(1) : ''; };
/* links in lestekst, gelijk aan LINK_RE/inl() in de ledenapp: [label](#/route) of [label](https://...), alles ge-escaped */
const LM_LINK = /\[([^\[\]\n]{1,160})\]\(\s*(#\/[a-z0-9][a-z0-9\/_-]*|https:\/\/[^\s()<>"'`]+)\s*\)/gi, LM_LINKU = /^(#\/[a-z0-9][a-z0-9\/_-]*|https:\/\/[^\s()<>"'`]+)$/i;
const lmInl = t => { const s = String(t), out = []; let i = 0; s.replace(LM_LINK, (m, l, u, at) => { out.push(esc(s.slice(i, at)), u[0] === '#' ? `<a class="lmp-ln" data-lmp="${esc(u)}">${esc(l)}</a>` : `<a class="lmp-ln" data-lmp="${esc(u)}" target="_blank" rel="noopener">${esc(l)}</a>`); i = at + m.length; return m; }); out.push(esc(s.slice(i))); return out.join(''); };
function lmBody(src) {
  const lines = String(src || '').replace(/\r/g, '').split('\n'), head = [], secs = []; let cur = null;
  lines.forEach(ln => { const m = ln.match(/^#{2,4}\s+(.+)$/); if (m) secs.push(cur = { t: m[1].trim(), l: [] }); else (cur ? cur.l : head).push(ln); });
  const blocks = ls => { const out = []; let list = null, para = [];
    const flushP = () => { if (para.length) out.push(`<p>${para.map(lmInl).join('<br>')}</p>`); para = []; };
    const flushL = () => { if (!list) return;
      const ws = list.t === 'ul' && list.i.map(x => x.match(LM_WSR));
      if (ws && ws.every(Boolean)) out.push(`<div class="lmp-list lmp-wsl">${ws.map(w => `<a class="lmp-li lmp-ws" data-lmp="${esc(w[2])}"><span class="lmp-ic">${ic('lmnotes')}</span><span class="lmp-tx"><b>${esc(w[1].trim())}</b>${w[3] ? `<small>${esc(lmWsNote(w[3]))}</small>` : ''}</span>${ic('chev')}</a>`).join('')}</div>`);
      else out.push(`<${list.t} class="${list.t === 'ol' ? 'lmp-qs' : ''}">${list.i.map((x, k) => { const w = ws && ws[k]; return `<li>${w ? `<a class="lmp-wsa" data-lmp="${esc(w[2])}">${esc(w[1].trim())}</a>${w[3] ? ` <small class="lmp-mute">${esc(lmWsNote(w[3]))}</small>` : ''}` : lmInl(x)}</li>`; }).join('')}</${list.t}>`);
      list = null; };
    ls.forEach(ln => { const s = ln.trim(); let m;
      if (!s) { flushP(); flushL(); return; }
      if ((m = s.match(/^>\s?(.*)$/))) { flushP(); flushL(); out.push(`<blockquote class="lmp-lq">${lmInl(m[1])}</blockquote>`); return; }
      if ((m = s.match(/^[-*]\s+(.+)$/)) || (m = s.match(/^\d+[.)]\s+(.+)$/))) { flushP(); const t = /^\d/.test(s) ? 'ol' : 'ul'; if (!list || list.t !== t) { flushL(); list = { t, i: [] }; } list.i.push(m[1]); return; }
      flushL(); para.push(s); });
    flushP(); flushL(); return out.join(''); };
  return blocks(head) + secs.map((s, i) => { const task = /^jouw opdracht/i.test(s.t), wb = /^werkblad/i.test(s.t); return `<details class="lmp-ls${task ? ' lmp-task' : ''}${wb ? ' lmp-wb' : ''}"${task || wb || i === 0 ? ' open' : ''}><summary><span>${esc(s.t)}</span>${ic('chev')}</summary><div class="lmp-b">${blocks(s.l)}</div></details>`; }).join('');
}
function lmPreview(c, l, d) {
  const ls = lmLessons(c.id).filter(x => x.id === l.id || !lmArch(x)), i = Math.max(0, ls.findIndex(x => x.id === l.id)), n = ls.length || 1, at = l._new ? n + 1 : i + 1, tot = l._new ? n + 1 : n, pc = Math.round(at / tot * 100);
  const prev = l._new ? ls[n - 1] : ls[i - 1], next = l._new ? null : ls[i + 1];
  return `<div class="lmp-app"><span class="lmp-back">${ic('left')}${esc(c.title)}</span><article class="lmp-reader"><div class="lmp-meta"><span class="lmp-eb">${esc(d.module || c.title)}</span><span class="lmp-eb">${at}/${tot}</span></div><span class="lmp-bar lmp-rdbar"><i style="width:${pc}%"></i></span><h1 class="lmp-h1">${esc(d.title || 'Zonder titel')}</h1>
    <div class="lmp-lesson">${lmBody(lmSer(d))}</div>
    <span class="lmp-btn">${ic('lmcheck')}Markeer als gedaan</span>
    ${prev || next ? `<div class="lmp-list lmp-nav">${prev ? `<span class="lmp-li">${ic('left')}<span class="lmp-tx"><small>Vorige</small><b>${esc(prev.title)}</b></span></span>` : ''}${next ? `<span class="lmp-li"><span class="lmp-tx"><small>Volgende</small><b>${esc(next.title)}</b></span>${ic('chev')}</span>` : ''}</div>` : ''}</article></div>`;
}

/* ---------- editorstatus + lokale autosave ---------- */
const lmSnap = l => ({ title: l.title || '', module: l.module || '', duration_min: l.duration_min ?? '', ...lmParse(l.body) });
const lmSig = d => JSON.stringify([d.title.trim(), d.module.trim(), String(d.duration_min ?? '').trim(), lmSer(d)]);
function lmEdOpen(c, l) {
  if (LM.ed && LM.ed.id === l.id) return LM.ed;
  const d = lmSnap(l), ed = LM.ed = { id: l.id, cid: c.id, base: l._new ? null : l, d, sig: lmSig(d), dirty: false, tab: 'edit', local: null, msg: '' };
  try { const s = JSON.parse(localStorage.getItem(LM_DRAFT + l.id)); if (s && s.d && lmSig(s.d) !== ed.sig) ed.local = s; } catch (e) {}
  if (ed.local && (l._new || ed.local.u === l.updated_at)) { ed.d = ed.local.d; ed.dirty = true; ed.local = null; ed.restored = true; }
  return ed;
}
let lmT = 0;
function lmChanged() {
  const ed = LM.ed; if (!ed) return;
  ed.dirty = lmSig(ed.d) !== ed.sig;
  clearTimeout(lmT); lmT = setTimeout(() => { try { ed.dirty ? localStorage.setItem(LM_DRAFT + ed.id, JSON.stringify({ d: ed.d, u: ed.base ? ed.base.updated_at : null, t: Date.now() })) : localStorage.removeItem(LM_DRAFT + ed.id); } catch (e) {} }, 300);
  const st = document.querySelector('[data-lm-state]'); if (st) st.outerHTML = lmStateHtml();
  const pv = document.querySelector('.lm-pv');
  if (pv) { const c = (LM.c || []).find(x => x.id === ed.cid), l = ed.base || { id: ed.id, _new: 1 }; if (c) pv.innerHTML = lmPreview(c, l, ed.d); }
}
const lmStateHtml = () => { const ed = LM.ed; return `<span class="lm-state" data-lm-state>${ed && ed.dirty ? '<i></i>Niet opgeslagen' : ed && ed.base ? 'Opgeslagen' : ''}</span>`; };
function lmClearDraft(id) { clearTimeout(lmT); try { localStorage.removeItem(LM_DRAFT + id); } catch (e) {} }

/* ---------- views ---------- */
const lmHead = (t, tools = '', sub = '') => `<div class="page-head lm-top"><div class="lm-tt"><h1 class="h1">${esc(t)}</h1>${sub}</div><span class="lm-tb">${tools}</span></div>`;
const lmEmpty = t => `<div class="card card-pad"><div class="empty">${esc(t)}</div></div>`;
const lmRow = (href, title, sub, chip, extra = '') => `<a class="set-row lm-row" href="${href}"><span class="lm-l"><b>${esc(title)}</b><small>${sub}</small></span><span class="lm-v">${chip}</span>${extra}<span class="set-ch">${ic('chev')}</span></a>`;
function lmViewCourses() {
  const C = LM.c || [];
  return lmHead('Lesmanager', `<button type="button" class="icon-btn" data-lm="refresh" aria-label="Vernieuwen">${ic('refresh')}</button>`) + (LM.err ? `<p class="au-err" role="alert">${esc(LM.err)}</p>` : '') +
    (!C.length ? lmEmpty(LM.c ? 'Nog geen courses' : 'Laden') : `<section class="set-list lm-list">${C.map(c => { const ls = lmLive(c.id), m = lmMods(c.id).filter(g => !/^archief/i.test(g.k.trim())).length, dn = ls.reduce((s, l) => s + (lmDone(l.id) || 0), 0);
      return lmRow('#/lessen/' + esc(c.id), c.title, `${lmN(m, 'module', 'modules')} · ${lmN(ls.length, 'les', 'lessen')}${LM.prog && dn ? ' · ' + dn + ' voltooid' : ''}`, lmChip(c.published)); }).join('')}</section>`);
}
function lmSortBtns(kind, key, i, n) {
  return `<span class="lm-ord"><button type="button" class="icon-btn sm" data-lm="mv" data-k="${kind}" data-id="${esc(key)}" data-d="-1" aria-label="Omhoog"${i ? '' : ' disabled'}>${ic('lmup')}</button><button type="button" class="icon-btn sm" data-lm="mv" data-k="${kind}" data-id="${esc(key)}" data-d="1" aria-label="Omlaag"${i < n - 1 ? '' : ' disabled'}>${ic('lmdown')}</button></span>`;
}
function lmViewCourse(c) {
  const mods = lmMods(c.id), so = LM.sort === c.id;
  const tools = `<button type="button" class="icon-btn${so ? ' on' : ''}" data-lm="sort" data-id="${esc(c.id)}" aria-label="Volgorde" aria-pressed="${so}"${mods.length > 1 ? '' : ' disabled'}>${ic('lmsort')}</button><button type="button" class="icon-btn" data-lm="newmod" data-id="${esc(c.id)}" aria-label="Nieuwe module">${ic('plus')}</button>`;
  return lmHead(c.title, tools, `<div class="lm-sub">${lmChip(c.published)}<span>${lmN(lmLive(c.id).length, 'les', 'lessen')}</span>${lmArchN(c.id) ? `<span>${lmArchN(c.id)} in archief</span>` : ''}</div>`) +
    (!mods.length ? lmEmpty('Nog geen modules') : `<section class="set-list lm-list">${mods.map((m, i) => { const pub = m.ls.every(l => l.published), dn = m.ls.reduce((s, l) => s + (lmDone(l.id) || 0), 0);
      return so ? `<div class="set-row lm-row lm-so"><span class="lm-l"><b>${esc(m.k || 'Lessen')}</b><small>${lmN(m.ls.length, 'les', 'lessen')}</small></span>${lmSortBtns('mod', m.k, i, mods.length)}</div>`
        : lmRow(`#/lessen/${esc(c.id)}/m/${lmEnc(m.k)}`, m.k || 'Lessen', lmN(m.ls.length, 'les', 'lessen') + (LM.prog && dn ? ' · ' + dn + ' voltooid' : ''), lmChip(pub)); }).join('')}</section>`) +
    `<section class="set-list lm-list lm-acts"><button type="button" class="set-row" data-lm="cpub" data-id="${esc(c.id)}"><span class="set-l">${c.published ? 'Course depubliceren' : 'Course publiceren'}</span></button></section>`;
}
function lmViewModule(c, k) {
  const m = lmMods(c.id).find(x => x.k === k); if (!m) return lmHead(c.title) + lmEmpty('Niet gevonden');
  const so = LM.sort === c.id + '|' + k;
  const tools = `<button type="button" class="icon-btn${so ? ' on' : ''}" data-lm="sort" data-id="${esc(c.id + '|' + k)}" aria-label="Volgorde" aria-pressed="${so}"${m.ls.length > 1 ? '' : ' disabled'}>${ic('lmsort')}</button><a class="icon-btn" href="#/lessen/${esc(c.id)}/new/${lmEnc(k)}" aria-label="Nieuwe les">${ic('plus')}</a>`;
  return lmHead(m.k || 'Lessen', tools, `<div class="lm-sub"><span>${esc(c.title)}</span></div>`) + `<section class="set-list lm-list">${m.ls.map((l, i) => {
    const dn = lmDone(l.id), sub = [dn != null ? dn + ' voltooid' : ''].filter(Boolean).join(' · ') || lmN(lmParse(l.body).secs.length, 'sectie', 'secties');
    return so ? `<div class="set-row lm-row lm-so"><span class="lm-l"><b>${esc(l.title)}</b><small>${esc(sub)}</small></span>${lmSortBtns('les', l.id, i, m.ls.length)}</div>` : lmRow(`#/lessen/${esc(c.id)}/l/${esc(l.id)}`, l.title, esc(sub), lmChip(l.published)); }).join('')}</section>`;
}
const lmTa = (f, v, rows = 3, ph = '') => `<textarea class="lm-ta" data-lmf="${f}" rows="${rows}" placeholder="${esc(ph)}">${esc(v || '')}</textarea>`;
const lmIn = (f, v, ph = '', type = 'text', x = '') => `<input class="lm-in" data-lmf="${f}" type="${type}" value="${esc(v ?? '')}" placeholder="${esc(ph)}"${x}>`;
function lmSecHtml(s, i, n, d) {
  const tb = `<span class="lm-stb">${i ? `<button type="button" class="icon-btn sm" data-lm="smv" data-i="${i}" data-d="-1" aria-label="Sectie omhoog">${ic('lmup')}</button>` : ''}${i < n - 1 ? `<button type="button" class="icon-btn sm" data-lm="smv" data-i="${i}" data-d="1" aria-label="Sectie omlaag">${ic('lmdown')}</button>` : ''}<button type="button" class="icon-btn sm" data-lm="sdel" data-i="${i}" aria-label="Sectie verwijderen">${ic('trash')}</button></span>`;
  const title = `<div class="lm-sh"><input class="lm-in lm-st" data-lmf="s.${i}.t" value="${esc(s.t)}" aria-label="Titel sectie" placeholder="Titel">${tb}</div>`;
  if (s.k === 'task' || s.k === 'wb') {
    const qs = (s.q || []).map((q, j) => `<div class="lm-q"><span class="lm-qn">${j + 1}</span><input class="lm-in" data-lmf="s.${i}.q.${j}" value="${esc(q)}" aria-label="Vraag ${j + 1}" placeholder="Vraag"><button type="button" class="icon-btn sm" data-lm="qdel" data-i="${i}" data-j="${j}" aria-label="Vraag verwijderen">${ic('lmx')}</button></div>`).join('');
    const nq = (s.q || []).length, w = s.w || [];
    const rows = w.map((w, j) => { const vo = ['', ...Array.from({ length: nq }, (_, q) => 'vraag ' + (q + 1))]; if (w.vraag && !vo.includes(w.vraag)) vo.push(w.vraag);
      return `<div class="lm-w"><input class="lm-in" data-lmf="s.${i}.w.${j}.name" value="${esc(w.name)}" aria-label="Naam" placeholder="Naam">
        <div class="lm-w2"><select class="lm-in" data-lmf="s.${i}.w.${j}.route" aria-label="Tool"><option value="">Geen tool</option>${LM_TOOLS.map(([nm, r]) => `<option value="${r}"${r === w.route ? ' selected' : ''}>${esc(nm)}</option>`).join('')}${w.route && !LM_TOOLS.some(t => t[1] === w.route) ? `<option value="${esc(w.route)}" selected>${esc(w.route)}</option>` : ''}</select>
        <select class="lm-in" data-lmf="s.${i}.w.${j}.vraag" aria-label="Vraag"${w.route ? '' : ' disabled'}>${vo.map(v => `<option value="${esc(v)}"${v === w.vraag ? ' selected' : ''}>${v ? esc(v.replace(/^v/, 'V')) : 'Alle vragen'}</option>`).join('')}</select>
        <button type="button" class="icon-btn sm" data-lm="wdel" data-i="${i}" data-j="${j}" aria-label="Tool verwijderen">${ic('lmx')}</button></div>
        ${w.note || !w.route ? `<input class="lm-in lm-note" data-lmf="s.${i}.w.${j}.note" value="${esc(w.note)}" aria-label="Omschrijving" placeholder="Omschrijving">` : ''}</div>`; }).join('');
    return `<section class="card lm-sec lm-sec-task" data-sec="${i}">${title}${lmTa(`s.${i}.lead`, s.lead, 2, 'Inleiding')}<div class="lm-qs">${qs}<button type="button" class="lm-add" data-lm="qadd" data-i="${i}">${ic('plus')}Vraag</button></div>
      <div class="lm-tools"><span class="lm-lab">Tools bij de opdracht</span><div class="lm-ws">${rows}</div><button type="button" class="lm-add" data-lm="wadd" data-i="${i}">${ic('plus')}Tool</button></div>${lmTa(`s.${i}.outro`, s.outro, 2, 'Afsluiting')}</section>`;
  }
  return `<section class="card lm-sec" data-sec="${i}">${title}${lmTa(`s.${i}.raw`, s.raw, 4, 'Tekst')}</section>`;
}
function lmEditor(c, l) {
  const ed = lmEdOpen(c, l), d = ed.d, n = d.secs.length, pub = !!(ed.base && ed.base.published), dn = ed.base ? lmDone(ed.id) : null;
  const tabs = `<div class="lm-seg" role="tablist">${[['edit', 'Bewerken'], ['pv', 'Voorbeeld']].map(([k, t]) => `<button type="button" role="tab" class="lm-sg${k === 'pv' ? ' lm-sg-pv' : ''}" data-lm="tab" data-t="${k}" aria-selected="${ed.tab === k}">${t}</button>`).join('')}</div>`;
  const sub = `<div class="lm-sub">${ed.base ? lmChip(pub) : badge('Nieuw')}${dn != null ? `<span>${dn} voltooid</span>` : ''}${lmStateHtml()}</div>`;
  const local = ed.local ? `<div class="card lm-bar"><span>Lokale wijzigingen gevonden</span><span class="spacer"></span><button type="button" class="btn-outline btn-sm" data-lm="ldrop">Weggooien</button><button type="button" class="btn-primary btn-sm" data-lm="lrest">Herstellen</button></div>` : '';
  if (ed.tab === 'script') ed.tab = 'edit';   // Script-tab verborgen: THP Academy is tekst zonder video
  const has = k => d.secs.some(s => s.k === k);
  const form = `<div class="lm-form">
    <section class="card lm-sec"><label class="lm-f"><span>Titel</span>${lmIn('title', d.title, 'Titel', 'text', ' maxlength="160" required')}</label>
      <div class="lm-2"><label class="lm-f"><span>Module</span>${lmIn('module', d.module, 'Module', 'text', ' list="lmMods" maxlength="120"')}</label><label class="lm-f lm-dur"><span>Minuten</span>${lmIn('duration_min', d.duration_min, '', 'number', ' min="0" max="600" inputmode="numeric"')}</label></div>
      <datalist id="lmMods">${lmMods(c.id).map(m => `<option value="${esc(m.k)}">`).join('')}</datalist></section>
    <section class="card lm-sec"><label class="lm-f"><span>Quote</span>${lmTa('quote', d.quote, 2, 'Quote')}</label><label class="lm-f"><span>Intro</span>${lmTa('intro', d.intro, 4, 'Intro')}</label></section>
    ${d.secs.map((s, i) => lmSecHtml(s, i, n, d)).join('')}
    <div class="lm-adds"><button type="button" class="btn-outline" data-lm="sadd" data-k="text">${ic('plus')}Sectie</button><button type="button" class="btn-outline" data-lm="link">${ic('lmlink')}Link</button>${has('task') ? '' : `<button type="button" class="btn-outline" data-lm="sadd" data-k="task">${ic('plus')}Jouw opdracht</button>`}</div>
    ${ed.msg ? `<p class="au-err" role="alert">${esc(ed.msg)}</p>` : ''}
    <div class="lm-actbar">${ed.base ? `<button type="button" class="btn-outline" data-lm="pub" data-p="${pub ? 0 : 1}">${pub ? 'Depubliceren' : 'Publiceren'}</button>` : ''}<span class="spacer"></span><button type="button" class="btn-primary" data-lm="save"${LM.saving ? ' disabled' : ''}>${ic('lmcheck')}${pub ? 'Opslaan' : 'Opslaan als concept'}</button></div></div>`;
  return lmHead(d.title || 'Nieuwe les', '', sub) + tabs + local +
    `<div class="lm-ed lm-tab-${ed.tab}">${form}<aside class="lm-pvw"><div class="lm-pv">${lmPreview(c, ed.base || { id: ed.id, _new: 1 }, d)}</div></aside></div>`;
}
function lmScripts(ed) {
  if (!ed.base) return lmEmpty('Sla de les eerst op');
  const rows = LM.sc[ed.id];
  if (rows === undefined) { LM.sc[ed.id] = null; THP_SB.rest('course_lesson_scripts?select=id,lesson_id,version,title,script,notes,created_at,updated_at&lesson_id=eq.' + ed.id + '&order=created_at.asc')
    .then(r => { LM.sc[ed.id] = r || []; }, e => { LM.sc[ed.id] = []; LM.scErr = e.message; }).then(() => render()); }
  if (!rows) return lmEmpty('Laden');
  if (!LM.sd || LM.sd.lid !== ed.id) { const r = rows[rows.length - 1]; LM.sd = r ? { lid: ed.id, sid: r.id, title: r.title || '', script: r.script || '', notes: r.notes || '' } : { lid: ed.id, sid: '', title: '', script: '', notes: '' }; LM.sd.sig = JSON.stringify([LM.sd.title, LM.sd.script, LM.sd.notes]); }
  const s = LM.sd, lab = (r, i) => r.title || 'Script ' + (i + 1);
  const chips = `<div class="chips lm-chips" role="tablist">${rows.map((r, i) => `<button type="button" class="chip" role="tab" aria-selected="${r.id === s.sid}" data-lm="spick" data-id="${esc(r.id)}">${esc(lab(r, i))}</button>`).join('')}<button type="button" class="chip" role="tab" aria-selected="${!s.sid}" data-lm="snew">${ic('plus')}Nieuw</button></div>`;
  return chips + `<section class="card lm-sec lm-script"><label class="lm-f"><span>Titel</span><input class="lm-in" data-lms="title" value="${esc(s.title)}" maxlength="300" placeholder="Titel"></label>
    <label class="lm-f"><span>Script</span><textarea class="lm-ta lm-mono" data-lms="script" rows="14" placeholder="Script">${esc(s.script)}</textarea></label>
    <label class="lm-f"><span>Notities</span><textarea class="lm-ta" data-lms="notes" rows="3" placeholder="Notities">${esc(s.notes)}</textarea></label>
    ${LM.scErr ? `<p class="au-err" role="alert">${esc(LM.scErr)}</p>` : ''}
    <div class="lm-actbar"><span class="lm-state" data-lms-state>${JSON.stringify([s.title, s.script, s.notes]) !== s.sig ? '<i></i>Niet opgeslagen' : ''}</span><span class="spacer"></span><button type="button" class="btn-primary" data-lm="ssave">${ic('lmcheck')}Opslaan</button></div></section>`;
}
function viewLessen() {
  if (!lmOk()) return lmHead('Lesmanager') + (typeof authForm === 'function' ? authForm('Lesmanager') : '');
  lmLoad();
  setTimeout(lmAfter, 0);
  const p = (location.hash.replace(/^#\/lessen\/?/, '').split('?')[0]).split('/').filter(Boolean).map(decodeURIComponent);
  if (!p.length) { LM.ed = null; return lmViewCourses(); }
  if (!LM.c) return lmHead('Lesmanager') + lmEmpty('Laden');
  const c = LM.c.find(x => x.id === p[0]); if (!c) return lmHead('Lesmanager') + lmEmpty('Niet gevonden');
  if (p[1] === 'l' || p[1] === 'new') {
    if (p[1] === 'new') { const id = LM.ed && LM.ed.cid === c.id && !LM.ed.base ? LM.ed.id : (LM.newId || (LM.newId = lmUuid())); return lmEditor(c, { id, _new: 1, course_id: c.id, module: p[2] || '', title: '', body: '' }); }
    const l = lmLessons(c.id).find(x => x.id === p[2]); if (!l) return lmHead(c.title) + lmEmpty('Les niet gevonden');
    return lmEditor(c, l);
  }
  LM.ed = null; LM.sd = null;
  if (p[1] === 'm') return lmViewModule(c, p[2] || '');
  return lmViewCourse(c);
}
/* Terugknop per niveau (os.js osParent) */
function lmParent(h) {
  const p = h.replace(/^#\/lessen\/?/, '').split('/').filter(Boolean), c = LM.c && LM.c.find(x => x.id === p[0]);
  if (!p.length) return null;
  if (p.length === 1) return { href: '#/lessen', label: 'Lesmanager' };
  const ct = c ? c.title : 'Course';
  if (p[1] === 'm') return { href: '#/lessen/' + p[0], label: ct };
  const l = p[1] === 'l' && LM.l && LM.l.find(x => x.id === p[2]), mk = l ? l.module || '' : decodeURIComponent(p[2] || '');
  return { href: `#/lessen/${p[0]}/m/${lmEnc(mk)}`, label: mk || ct };
}
/* na render: hoogte van tekstvakken, focus terug na een structurele wijziging */
function lmAfter() {
  document.querySelectorAll('.lm-ta').forEach(lmGrow);
  if (LM.focus) { const el = document.querySelector(`[data-lmf="${LM.focus.f}"]`); if (el) { el.focus({ preventScroll: !LM.focus.scroll }); try { if (LM.focus.s != null) el.setSelectionRange(LM.focus.s, LM.focus.s); } catch (e) {} if (LM.focus.scroll) el.scrollIntoView({ block: 'center' }); } LM.focus = null; }
}
const lmGrow = t => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 2000) + 'px'; };

/* ---------- acties ---------- */
function lmSet(path, v) {
  const d = LM.ed.d, p = path.split('.');
  if (p[0] !== 's') { d[p[0]] = v; return; }
  const s = d.secs[+p[1]]; if (!s) return;
  if (p.length === 3) s[p[2]] = v; else if (p[2] === 'q') s.q[+p[3]] = v; else if (p[2] === 'w') { const w = s.w[+p[3]]; w[p[4]] = v; if (p[4] === 'route') { if (!v) w.vraag = ''; const t = LM_TOOLS.find(x => x[1] === v); if (t && !String(w.name).trim()) w.name = t[0]; return 'r'; } }
}
document.addEventListener('input', e => {
  const f = e.target.closest('[data-lmf]'); if (f && f.tagName === 'SELECT') return; if (f && LM.ed) { if (f.tagName === 'TEXTAREA') lmGrow(f); const r = lmSet(f.dataset.lmf, f.value); lmChanged(); if (r === 'r') { LM.focus = { f: f.dataset.lmf }; render(); } return; }
  const s = e.target.closest('[data-lms]'); if (s && LM.sd) { LM.sd[s.dataset.lms] = s.value; if (s.tagName === 'TEXTAREA') lmGrow(s); const st = document.querySelector('[data-lms-state]'); if (st) st.innerHTML = JSON.stringify([LM.sd.title, LM.sd.script, LM.sd.notes]) !== LM.sd.sig ? '<i></i>Niet opgeslagen' : ''; }
});
document.addEventListener('focusout', e => { const t = e.target; if (t && t.tagName === 'TEXTAREA' && t.dataset.lmf && t.closest('.lm-ed')) LM.lastTa = { f: t.dataset.lmf, s: t.selectionStart, e: t.selectionEnd }; });
async function lmInsertLink() {
  const t = LM.lastTa, ta = t && document.querySelector(`textarea[data-lmf="${t.f}"]`);
  if (!ta) { await THP.ui.alert({ title: 'Link invoegen', message: 'Tik eerst in een tekstveld.' }); return; }
  const s = Math.min(t.s, ta.value.length), e = Math.min(t.e, ta.value.length), sel = ta.value.slice(s, e).replace(/[\[\]\n]/g, ' ').trim();
  const u = ((await THP.ui.prompt({ title: 'Link invoegen', placeholder: '#/academy/courses/... of https://', confirm: 'Verder' })) || '').trim(); if (!u) return;
  if (!LM_LINKU.test(u)) { await THP.ui.alert({ title: 'Link invoegen', message: 'Gebruik een route die met #/ begint of een https-adres.' }); return; }
  const l = sel || ((await THP.ui.prompt({ title: 'Linktekst', placeholder: 'Tekst', confirm: 'Invoegen' })) || '').replace(/[\[\]\n]/g, ' ').trim(); if (!l) return;
  const md = `[${l}](${u})`; ta.value = ta.value.slice(0, s) + md + ta.value.slice(e); ta.focus(); ta.setSelectionRange(s + md.length, s + md.length);
  LM.lastTa = { f: t.f, s: s + md.length, e: s + md.length }; ta.dispatchEvent(new Event('input', { bubbles: true }));
}
document.addEventListener('change', e => { const f = e.target.closest('select[data-lmf]'); if (f && LM.ed) { lmSet(f.dataset.lmf, f.value); lmChanged(); LM.focus = { f: f.dataset.lmf }; render(); } });
const lmErr = e => /42501|row-level|permission/i.test(String(e && (e.code || '') + ' ' + (e.message || ''))) ? 'Geen schrijfrechten' : (e && e.message) || 'Niet opgeslagen';
async function lmPatch(table, id, body, guard) {
  const q = `${table}?id=eq.${id}` + (guard ? '&updated_at=eq.' + encodeURIComponent(guard) : '');
  return THP_SB.rest(q, { method: 'PATCH', body, prefer: 'return=representation' });
}
function lmPut(row) { const i = LM.l.findIndex(x => x.id === row.id); if (i >= 0) LM.l[i] = { ...LM.l[i], ...row }; else LM.l.push(row); }
async function lmSave(publish) {
  const ed = LM.ed; if (!ed || LM.saving) return;
  const d = ed.d, title = d.title.trim(); ed.msg = '';
  if (!title) { ed.msg = 'Titel ontbreekt'; LM.focus = { f: 'title', scroll: 1 }; render(); return; }
  const dur = String(d.duration_min ?? '').trim(), body = { title, module: d.module.trim(), duration_min: dur === '' ? null : Math.max(0, Math.round(+dur) || 0) };
  const ser = lmSer(d); if (!ed.base || ser !== lmNorm(ed.base.body)) body.body = ser;
  if (publish !== undefined) body.published = !!publish;
  LM.saving = 1; render();
  try {
    let out;
    if (!ed.base) { const ls = lmLessons(ed.cid); out = await THP_SB.rest('course_lessons', { method: 'POST', body: { id: ed.id, course_id: ed.cid, sort: ls.length ? Math.max(...ls.map(x => x.sort ?? 0)) + 1 : 1, published: false, body: ser, ...body }, prefer: 'return=representation' }); }
    else {
      out = await lmPatch('course_lessons', ed.id, body, ed.base.updated_at);
      if (out && !out.length) {
        const cur = await THP_SB.rest('course_lessons?select=id&id=eq.' + ed.id);
        if (!cur || !cur.length) throw new Error('Geen schrijfrechten');
        LM.saving = 0; render();
        if (!await THP.ui.confirm({ title: 'Les is elders gewijzigd', message: 'Jouw versie overschrijft de nieuwste versie.', confirm: 'Overschrijven', cancel: 'Annuleren' })) return;
        LM.saving = 1; out = await lmPatch('course_lessons', ed.id, { ...body, body: ser });
      }
    }
    if (!out || !out[0]) throw new Error('Geen schrijfrechten');
    lmPut(out[0]); lmClearDraft(ed.id);
    const was = !ed.base; ed.base = out[0]; ed.d = lmSnap(out[0]); ed.sig = lmSig(ed.d); ed.dirty = false; ed.local = null; LM.newId = null;
    THP.ui.toast(publish === true ? 'Gepubliceerd' : publish === false ? 'Concept' : 'Opgeslagen', { type: 'ok' });
    if (was) { LM.saving = 0; history.replaceState(null, '', `#/lessen/${ed.cid}/l/${ed.id}`); }
  } catch (er) { ed.msg = lmErr(er); }
  LM.saving = 0; render();
}
async function lmPublish(on) {
  const ed = LM.ed; if (!ed || !ed.base) return;
  const c = LM.c.find(x => x.id === ed.cid);
  const ok = on ? await THP.ui.confirm({ title: 'Les publiceren', message: c && !c.published ? 'De course is nog concept. Leden zien de les zodra de course gepubliceerd is.' : 'Leden zien deze les direct in de ledenapp.', confirm: 'Publiceren' })
    : await THP.ui.confirm({ title: 'Les depubliceren', message: 'Leden zien deze les niet meer.', confirm: 'Depubliceren', danger: true });
  if (ok) lmSave(!!on);
}
async function lmCoursePub(cid) {
  const c = LM.c.find(x => x.id === cid); if (!c) return; const on = !c.published, n = lmLessons(cid).filter(l => l.published).length;
  const ok = await THP.ui.confirm(on ? { title: 'Course publiceren', message: n ? `Leden zien ${lmN(n, 'gepubliceerde les', 'gepubliceerde lessen')} in de ledenapp.` : 'Er is nog geen les gepubliceerd.', confirm: 'Publiceren' }
    : { title: 'Course depubliceren', message: 'Leden zien deze course niet meer.', confirm: 'Depubliceren', danger: true });
  if (!ok) return;
  try { const out = await lmPatch('courses', cid, { published: on }); if (!out || !out[0]) throw new Error('Geen schrijfrechten'); Object.assign(c, out[0]); THP.ui.toast(on ? 'Gepubliceerd' : 'Concept', { type: 'ok' }); }
  catch (e) { THP.ui.alert({ title: 'Niet gewijzigd', message: lmErr(e) }); }
  render();
}
/* Volgorde: hele course doornummeren (1..n) en alleen gewijzigde rijen bijwerken */
async function lmMove(kind, key, dir) {
  const cid = LM.sort.split('|')[0], mods = lmMods(cid); let order;
  if (kind === 'mod') { const i = mods.findIndex(m => m.k === key), j = i + dir; if (i < 0 || j < 0 || j >= mods.length) return; [mods[i], mods[j]] = [mods[j], mods[i]]; order = mods.flatMap(m => m.ls); }
  else { const m = mods.find(x => x.ls.some(l => l.id === key)), i = m.ls.findIndex(l => l.id === key), j = i + dir; if (j < 0 || j >= m.ls.length) return; [m.ls[i], m.ls[j]] = [m.ls[j], m.ls[i]]; order = mods.flatMap(x => x.ls); }
  const old = order.map(l => [l, l.sort]), ch = order.map((l, i) => [l, i + 1]).filter(([l, s]) => l.sort !== s);
  ch.forEach(([l, s]) => { l.sort = s; }); render();
  try { for (const [l, s] of ch) { const out = await lmPatch('course_lessons', l.id, { sort: s }); if (!out || !out[0]) throw new Error('Geen schrijfrechten'); lmPut(out[0]); } }
  catch (e) { old.forEach(([l, s]) => { l.sort = s; }); THP.ui.alert({ title: 'Volgorde niet opgeslagen', message: lmErr(e) }); await lmLoad(true); }
  render();
}
async function lmScriptSave() {
  const s = LM.sd, ed = LM.ed; if (!s || !ed) return; LM.scErr = '';
  if (!s.script.trim()) { LM.scErr = 'Script is leeg'; render(); return; }
  const rows = LM.sc[ed.id] || [], body = { title: s.title.trim(), script: s.script, notes: s.notes.trim() || null };
  try {
    let out;
    if (s.sid) out = await lmPatch('course_lesson_scripts', s.sid, body);
    else { const used = new Set(rows.map(r => r.version)); let n = rows.length + 1; while (used.has('V' + n)) n++; out = await THP_SB.rest('course_lesson_scripts', { method: 'POST', body: { lesson_id: ed.id, version: 'V' + n, ...body }, prefer: 'return=representation' }); }
    if (!out || !out[0]) throw new Error('Geen schrijfrechten');
    const i = rows.findIndex(r => r.id === out[0].id); if (i >= 0) rows[i] = out[0]; else rows.push(out[0]); LM.sc[ed.id] = rows;
    LM.sd = { lid: ed.id, sid: out[0].id, title: out[0].title || '', script: out[0].script || '', notes: out[0].notes || '' }; LM.sd.sig = JSON.stringify([LM.sd.title, LM.sd.script, LM.sd.notes]);
    THP.ui.toast('Opgeslagen', { type: 'ok' });
  } catch (e) { LM.scErr = lmErr(e); }
  render();
}
const lmScriptDirty = () => !!(LM.sd && JSON.stringify([LM.sd.title, LM.sd.script, LM.sd.notes]) !== LM.sd.sig);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-lm]'); if (!b || b.disabled) return;
  const a = b.dataset.lm, ed = LM.ed, d = ed && ed.d, i = +b.dataset.i, j = +b.dataset.j;
  const re = f => { if (f) LM.focus = f; render(); };
  if (a === 'refresh') { LM.c = null; LM.sc = {}; lmLoad(true); render(); }
  else if (a === 'sort') { LM.sort = LM.sort === b.dataset.id ? '' : b.dataset.id; render(); }
  else if (a === 'mv') lmMove(b.dataset.k, b.dataset.id, +b.dataset.d);
  else if (a === 'cpub') lmCoursePub(b.dataset.id);
  else if (a === 'newmod') { const n = await THP.ui.prompt({ title: 'Nieuwe module', placeholder: 'Naam', confirm: 'Verder' }); if (n && n.trim()) { LM.ed = null; LM.newId = null; location.hash = `#/lessen/${b.dataset.id}/new/${lmEnc(n.trim())}`; } }
  else if (a === 'tab') { if (ed) { ed.tab = b.dataset.t; window.scrollTo(0, 0); render(); } }
  else if (a === 'save') lmSave();
  else if (a === 'pub') lmPublish(b.dataset.p === '1');
  else if (a === 'lrest' && ed && ed.local) { ed.d = ed.local.d; ed.local = null; lmChanged(); render(); }
  else if (a === 'ldrop' && ed) { ed.local = null; lmClearDraft(ed.id); render(); }
  else if (!d) { /* rest needs the editor */ }
  else if (a === 'sadd') { const k = b.dataset.k, s = k === 'task' ? { h: '##', t: 'Jouw opdracht', k, lead: '', q: [''], w: [], outro: '' } : { h: '##', t: '', k: 'text', raw: '' };
    const ti = d.secs.findIndex(x => x.k === 'task'); const at = k === 'task' || ti < 0 ? d.secs.length : ti; d.secs.splice(at, 0, s); lmChanged(); re({ f: `s.${at}.${k === 'text' ? 't' : 'q.0'}`, scroll: 1 }); }
  else if (a === 'smv') { const k = i + +b.dataset.d; if (k < 0 || k >= d.secs.length) return; [d.secs[i], d.secs[k]] = [d.secs[k], d.secs[i]]; lmChanged(); re(); }
  else if (a === 'sdel') { const s = d.secs[i]; if (await THP.ui.confirm({ title: 'Sectie verwijderen', message: s.t ? `"${s.t}" verdwijnt uit de les.` : 'Deze sectie verdwijnt uit de les.', confirm: 'Verwijderen', danger: true })) { d.secs.splice(i, 1); lmChanged(); re(); } }
  else if (a === 'qadd') { d.secs[i].q.push(''); lmChanged(); re({ f: `s.${i}.q.${d.secs[i].q.length - 1}` }); }
  else if (a === 'qdel') { d.secs[i].q.splice(j, 1); lmChanged(); re(); }
  else if (a === 'link') lmInsertLink();
  else if (a === 'wadd') { (d.secs[i].w = d.secs[i].w || []).push({ name: '', route: '', vraag: '', note: '' }); lmChanged(); re({ f: `s.${i}.w.${d.secs[i].w.length - 1}.name` }); }
  else if (a === 'wdel') { d.secs[i].w.splice(j, 1); lmChanged(); re(); }
  else if (a === 'spick' || a === 'snew') {
    if (lmScriptDirty() && !await THP.ui.confirm({ title: 'Niet opgeslagen', message: 'Wijzigingen in dit script gaan verloren.', confirm: 'Doorgaan', cancel: 'Blijven' })) return;
    const r = (LM.sc[ed.id] || []).find(x => x.id === b.dataset.id); LM.sd = r ? { lid: ed.id, sid: r.id, title: r.title || '', script: r.script || '', notes: r.notes || '' } : { lid: ed.id, sid: '', title: '', script: '', notes: '' }; LM.sd.sig = r ? JSON.stringify([LM.sd.title, LM.sd.script, LM.sd.notes]) : '["","",""]'; LM.scErr = ''; render(); }
  else if (a === 'ssave') lmScriptSave();
});
/* Bewaking: niet opgeslagen wijzigingen. Tekst staat al lokaal (autosave); bij weggaan eerst een in-app vraag. */
const lmDirty = () => !!(LM.ed && LM.ed.dirty) || lmScriptDirty();
document.addEventListener('click', async e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || !lmDirty() || !/^#\/lessen\/[^/]+\/(l|new)\//.test(location.hash)) return;
  const to = a.getAttribute('href'); if (to === location.hash) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (await THP.ui.confirm({ title: 'Niet opgeslagen', message: 'Je wijzigingen blijven op dit apparaat bewaard.', confirm: 'Verlaten', cancel: 'Blijven' })) { LM.sd = null; location.hash = to; }
}, true);
window.addEventListener('beforeunload', e => { if (lmDirty()) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('hashchange', () => { const h = location.hash; if (LM.ed && !h.startsWith(`#/lessen/${LM.ed.cid}/l/${LM.ed.id}`) && !(/\/new\//.test(h) && !LM.ed.base)) { LM.ed = null; LM.sd = null; } if (!/\/new\//.test(h)) LM.newId = null; if (!/^#\/lessen/.test(h)) LM.sort = ''; });
if (window.THP_SB) THP_SB.onChange(() => { LM.c = null; LM.l = null; LM.prog = null; LM.sc = {}; });
