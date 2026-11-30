/* THP iPhone widget: Scriptable script + private snapshot sync (opt-in). */
'use strict';
Object.assign(ICON, {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.6L4 8.5M4 13a8 8 0 0 0 14.3 4.6L20 15.5"/><path d="M4 4v4.5h4.5M20 20v-4.5h-4.5"/>'
});
MOD_ICON.widget = 'phone';
const WIDGET_MOD = { id: 'widget', name: 'iPhone widget', fn: 'Home & lock screen', db: null, desc: 'Your open tasks and latest notes, and a daily THP quote, on your iPhone home screen with the free Scriptable app.' };
const WG = {
  KEY: 'thp-widget-v1',
  API: 'https://jspsfhpuxuqzimhobhfv.supabase.co/rest/v1/widget_snapshots',
  PUB: 'sb_publishable_JiKTqi1h-CSCGFnQT-OyeQ_WZn5I3C2', // public client key (not a secret)
  SCRIPT_URL: 'widget/THP-Widget.js',
  script: null, lastJson: '', busy: false, timer: 0
};
const wgLoad = () => { try { return JSON.parse(localStorage.getItem(WG.KEY)) || {}; } catch (e) { return {}; } };
const wgSave = s => { try { localStorage.setItem(WG.KEY, JSON.stringify(s)); } catch (e) {} };
function wgNewKey() { const a = new Uint8Array(24); crypto.getRandomValues(a); return 'thp_' + [...a].map(b => b.toString(16).padStart(2, '0')).join(''); }

/* Compact snapshot: only what the widget shows (titles, status, deadline). No descriptions, note bodies or files. */
function wgSnapshot() {
  const open = state.tasks.filter(t => t.status !== 'Completed');
  const rank = s => ['In Progress', 'Review', 'Planned', 'Backlog'].indexOf(s);
  open.sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || rank(a.status) - rank(b.status));
  const counts = {}; TASK_STATUSES.forEach(s => { counts[s] = state.tasks.filter(t => t.status === s).length; });
  const notes = (typeof NOTES !== 'undefined' ? NOTES : []).slice().sort((a, b) => (b.updated || 0) - (a.updated || 0))
    .filter(n => n.title || (typeof textOf === 'function' && textOf(n.html))).slice(0, 5)
    .map(n => ({ id: n.id, t: String(n.title || (textOf(n.html) || '').slice(0, 60) || 'Untitled note').slice(0, 80), u: n.updated || 0, pin: !!n.pinned }));
  return { v: 1, tasks: open.slice(0, 20).map(t => ({ t: String(t.title || '').slice(0, 80), s: t.status, d: t.deadline || '' })), counts, notes, nNotes: (typeof NOTES !== 'undefined' ? NOTES.length : 0) };
}
async function wgPush(force) {
  const s = wgLoad(); if (!s.on || !s.key || WG.busy) return;
  const snap = wgSnapshot(), json = JSON.stringify(snap);
  if (!force && json === WG.lastJson) return;
  if (!navigator.onLine) { s.err = 'Offline — will sync when online'; wgSave(s); wgStatusPaint(); return; }
  WG.busy = true;
  try {
    const r = await fetch(WG.API + '?on_conflict=device_key', { method: 'POST', keepalive: true,
      headers: { apikey: WG.PUB, 'x-widget-key': s.key, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ device_key: s.key, data: { ...snap, at: new Date().toISOString() } }) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    WG.lastJson = json; const n = wgLoad(); n.last = Date.now(); n.err = ''; wgSave(n);
  } catch (e) { const n = wgLoad(); n.err = 'Sync failed (' + (e.message || e) + ')'; wgSave(n); }
  WG.busy = false; wgStatusPaint();
}
function wgSchedule() { clearTimeout(WG.timer); WG.timer = setTimeout(() => wgPush(false), 1500); }
async function wgEnable() {
  const s = wgLoad(); if (!s.key) s.key = wgNewKey(); s.on = true; s.err = ''; wgSave(s); WG.lastJson = ''; await wgPush(true);
}
async function wgDisable() {
  const s = wgLoad(); if (!s.key) return;
  try { await fetch(WG.API + '?device_key=eq.' + encodeURIComponent(s.key), { method: 'DELETE', headers: { apikey: WG.PUB, 'x-widget-key': s.key } }); } catch (e) {}
  wgSave({}); WG.lastJson = '';
}
/* fetch a script once and keep it (o.script), so a later copy can run synchronously inside the tap */
const wgGet = (o, url) => o.p || (o.p = fetch(url, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
  .then(t => (o.script = t), e => { o.p = null; throw e; }));
const wgFetchScript = () => wgGet(WG, WG.SCRIPT_URL + '?v=37');
const wgFill = (src, key) => src.replace(/const DEVICE_KEY = "[^"]*";/, `const DEVICE_KEY = "${key}";`);
/* ---------- Tasks widget options (configurator) ---------- */
const WGO_KEY = 'thp-widget-opts-v1';
const WGO_OPTS = { lang: ['en', 'nl'], theme: ['auto', 'dark', 'light', 'offwhite'], list: ['all', 'due', 'active'], tasks: [2, 3, 4, 5, 6], notes: [true, false], size: ['small', 'medium', 'large'] };
const WGO_DEFAULT = { lang: 'en', theme: 'auto', list: 'all', tasks: 4, notes: true, size: 'medium' };
function wgOpts() {
  let o = {}; try { o = JSON.parse(localStorage.getItem(WGO_KEY)) || {}; } catch (e) {}
  const r = {}; Object.keys(WGO_DEFAULT).forEach(k => { r[k] = WGO_OPTS[k].includes(o[k]) ? o[k] : WGO_DEFAULT[k]; }); return r;
}
function wgOptsSave(o) { try { localStorage.setItem(WGO_KEY, JSON.stringify(o)); } catch (e) {} }
/* THP-Widget.js with your private key and options baked in as defaults (a widget Parameter still overrides them) */
function wgBuildScript(src, key, o) {
  const set = (re, line) => { if (!re.test(src)) throw new Error('THP-Widget.js is missing ' + line.split(' =')[0]); src = src.replace(re, line); };
  set(/^const DEVICE_KEY = "[^"]*";/m, `const DEVICE_KEY = "${key}";`);
  set(/^const DEFAULT_THEME = "[^"]*";/m, `const DEFAULT_THEME = "${o.theme}";`);
  set(/^const DEFAULT_LANG = "[^"]*";/m, `const DEFAULT_LANG = "${o.lang}";`);
  set(/^const DEFAULT_LIST = "[^"]*";/m, `const DEFAULT_LIST = "${o.list}";`);
  set(/^const DEFAULT_TASKS = \d+;/m, `const DEFAULT_TASKS = ${o.tasks};`);
  set(/^const DEFAULT_NOTES = (true|false);/m, `const DEFAULT_NOTES = ${o.notes};`);
  return src;
}
/* iOS-safe clipboard. text ready → written synchronously inside the tap; otherwise later() gives a Promise of it
   (ClipboardItem + Promise). Last resort: off-screen textarea + execCommand (a textarea inside a closed <details> cannot be selected). */
function wgLegacyCopy(text, after) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
  ta.remove(); if (after) after(text, ok); return ok;
}
function wgClip(text, later, after) {
  const cb = navigator.clipboard, lg = t => wgLegacyCopy(t, after), wt = t => cb && cb.writeText ? cb.writeText(t).then(() => true, () => lg(t)) : lg(t);
  if (text != null) return Promise.resolve(wt(text));
  if (cb && cb.write && window.ClipboardItem) {
    try { return cb.write([new ClipboardItem({ 'text/plain': later().then(t => new Blob([t], { type: 'text/plain' })) })]).then(() => true, () => later().then(lg)); } catch (e) {}
  }
  return later().then(wt);
}
/* iOS: the clipboard write must start inside the tap. So: turn sync on locally first (key + flag, no network),
   build the script from the prefetched source synchronously, write it, and only then push the first sync in the background. */
function wgCopy(btn) {
  const s = wgLoad(); let enabled = false;
  if (!s.on || !s.key) { if (!s.key) s.key = wgNewKey(); s.on = true; s.err = ''; wgSave(s); WG.lastJson = ''; enabled = true; }
  const o = wgOpts(), key = s.key, build = t => wgBuildScript(t, key, o);
  // if the copy fails, put the script in the "Copy by hand" box and open it
  const manual = (t, ok) => { const ta = document.getElementById('wgScriptText'); if (ta) { ta.value = t; if (!ok) { ta.closest('details').open = true; ta.focus(); ta.select(); } } };
  let p;
  try { p = wgClip(WG.script !== null ? build(WG.script) : null, () => wgFetchScript().then(build), manual); } catch (e) { p = Promise.resolve(false); }
  if (enabled) wgPush(true);
  return p.catch(() => false).then(ok => {
    if (btn) {
      const o2 = btn.dataset.label || (btn.dataset.label = btn.innerHTML);
      btn.classList.toggle('ok', !!ok); btn.classList.toggle('err', !ok);
      btn.innerHTML = ok ? `${ic('check')} Gekopieerd ✓ — plak in Scriptable` : `${ic('x')} Kopiëren mislukt — kopieer hieronder`;
      clearTimeout(btn._t); btn._t = setTimeout(() => { btn.innerHTML = o2; btn.classList.remove('ok', 'err'); if (enabled && location.hash.startsWith('#/widget')) render(); }, 2600);
    }
    wgStatusPaint();
    return ok;
  });
}
const wgAgo = t => { if (!t) return 'never'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
function wgStatusHtml() {
  const s = wgLoad();
  if (!s.on) return `<span class="wg-dot off"></span><span>Sync off</span>`;
  return `<span class="wg-dot${s.err ? ' err' : ''}"></span><span>${s.err ? esc(s.err) : 'Synced ' + wgAgo(s.last)}</span>`;
}
function wgStatusPaint() { document.querySelectorAll('[data-wgstatus]').forEach(el => { el.innerHTML = wgStatusHtml(); }); }

/* Settings card */
function widgetSettingsCard() {
  return `<section class="card card-pad wg-card">${cardHead('iPhone widget', 'phone', `<a class="btn-outline btn-sm" href="#/widget">Set up ${ic('chev')}</a>`)}
    <div class="wg-status" data-wgstatus>${wgStatusHtml()}</div></section>`;
}

/* Page: live preview of the Tasks widget (mirrors THP-Widget.js) */
const WGT = {
  en: { tasks: 'TASKS', cc: 'COMMAND CENTER', open: 'open', overdue: 'overdue', dueToday: 'due today', next: 'NEXT', list: { all: 'NEXT UP', due: 'DEADLINES', active: 'IN PROGRESS' },
        clear: 'All clear ✓', tasksLink: 'Tasks →', notes: 'LATEST NOTES', notesLink: 'Notes →', noNotes: 'No notes yet', synced: 'Synced just now', today: 'Today', tomorrow: 'Tomorrow',
        overdueOn: 'Overdue · ', months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], status: {}, doing: 'Doing', untitled: 'Untitled' },
  nl: { tasks: 'TAKEN', cc: 'COMMAND CENTER', open: 'open', overdue: 'te laat', dueToday: 'vandaag', next: 'VOLGENDE', list: { all: 'VOLGENDE', due: 'DEADLINES', active: 'BEZIG' },
        clear: 'Alles klaar ✓', tasksLink: 'Taken →', notes: 'LAATSTE NOTITIES', notesLink: 'Notities →', noNotes: 'Nog geen notities', synced: 'Gesynct zojuist', today: 'Vandaag', tomorrow: 'Morgen',
        overdueOn: 'Te laat · ', months: ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'], status: { 'In Progress': 'Bezig', Planned: 'Gepland' }, doing: 'Bezig', untitled: 'Zonder titel' }
};
function wgPreview(o) {
  o = o || wgOpts();
  const T = WGT[o.lang], snap = wgSnapshot(), ST = ['In Progress', 'Review', 'Planned', 'Backlog'], sn = x => T.status[x] || x;
  const pad = n => String(n).padStart(2, '0'), d0 = new Date(), today = d0.getFullYear() + '-' + pad(d0.getMonth() + 1) + '-' + pad(d0.getDate());
  const due = d => { if (!d) return null; const days = Math.round((new Date(d + 'T00:00:00') - new Date(today + 'T00:00:00')) / 864e5), [, m, dd] = d.split('-');
    return { hot: days <= 0, label: days < 0 ? T.overdueOn + (+dd) + ' ' + T.months[+m - 1] : days === 0 ? T.today : days === 1 ? T.tomorrow : (+dd) + ' ' + T.months[+m - 1] }; };
  const counts = snap.counts, open = ST.reduce((a, x) => a + (counts[x] || 0), 0), max = Math.max(1, ...ST.map(x => counts[x] || 0));
  const overdue = snap.tasks.filter(t => t.d && t.d < today).length, dueToday = snap.tasks.filter(t => t.d === today).length;
  const list = o.list === 'due' ? snap.tasks.filter(t => t.d) : o.list === 'active' ? snap.tasks.filter(t => t.s === 'In Progress' || t.s === 'Review') : snap.tasks;
  const right = overdue ? overdue + ' ' + T.overdue : dueToday ? dueToday + ' ' + T.dueToday : '';
  const head = (label, r) => `<div class="wgx-head"><span class="logo top-mark wgx-mark"></span><span>${label}</span>${r ? `<em>${esc(r)}</em>` : ''}</div>`;
  const meta = t => { const d = due(t.d); return `<small class="${d && d.hot ? 'hot' : ''}">${esc([sn(t.s), d && d.label].filter(Boolean).join(' · '))}</small>`; };
  const line = t => { const d = due(t.d); return `<div class="wgx-task"><span class="wgx-dot${t.s === 'In Progress' || t.s === 'Review' || (d && d.hot) ? ' on' : ''}"></span><div><b>${esc(t.t || T.untitled)}</b>${meta(t)}</div></div>`; };
  const big = (n, cls) => `<div class="wgx-big ${cls || ''}">${n}<small>${T.open}</small></div>`;
  let inner = '';
  if (o.size === 'small') {
    const nx = list[0];
    inner = head(T.tasks) + big(open, 'xl') + (overdue ? `<span class="wgx-pill">${overdue} ${T.overdue}</span>` : '') + `<div class="wgx-fill"></div>` +
      (nx ? `<div class="wgx-eye">${o.list === 'all' ? T.next : T.list[o.list]}</div><div class="wgx-nt">${esc(nx.t || T.untitled)}</div>${meta(nx)}` : `<div class="wgx-nt">${T.clear}</div>`);
  } else if (o.size === 'medium') {
    inner = head(T.cc, right) + `<div class="wgx-body"><div class="wgx-left">${big(open)}${ST.map(x => `<div class="wgx-bar"><div><span>${sn(x)}</span><b>${counts[x] || 0}</b></div><i><u style="width:${(counts[x] || 0) / max * 100}%"></u></i></div>`).join('')}</div>
      <div class="wgx-right"><div class="wgx-eye">${T.list[o.list]}</div>${list.slice(0, Math.min(3, o.tasks)).map(line).join('') || `<div class="wgx-nt">${T.clear}</div>`}</div></div>`;
  } else {
    const n = o.notes ? Math.min(o.tasks, 4) : o.tasks;
    inner = head(T.cc, right) + `<div class="wgx-top">${big(open, 'lg')}<div class="wgx-chips">${ST.map(x => `<span><b>${counts[x] || 0}</b>${x === 'In Progress' ? T.doing : sn(x)}</span>`).join('')}</div></div>
      <div class="wgx-sec"><span>${T.list[o.list]}</span><span>${T.tasksLink}</span></div><div class="wgx-list">${list.slice(0, n).map(line).join('') || `<div class="wgx-nt">${T.clear}</div>`}</div>` +
      (o.notes ? `<hr><div class="wgx-sec"><span>${T.notes}</span><span>${T.notesLink}</span></div><div class="wgx-list">${snap.notes.slice(0, 3).map(x => `<div class="wgx-note"><i>${x.pin ? '★' : '≡'}</i><b>${esc(x.t)}</b></div>`).join('') || `<small>${T.noNotes}</small>`}</div>` : '') +
      `<div class="wgx-fill"></div><div class="wgx-foot"><span>${T.synced}</span><span>THE HEART PULSE</span></div>`;
  }
  const th = o.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : o.theme;
  return `<div class="wgx-stage${th === 'dark' ? ' dark' : ''}"><div class="wgx w-${o.size} t-${th}" aria-hidden="true">${inner}</div></div>`;
}
const WGX_CSS = `
.wgx-stage{display:flex;justify-content:center;align-items:center;padding:14px 8px;border-radius:20px;background:#e4e4e9;margin-bottom:10px}
.wgx-stage.dark{background:#1c1c1e}
.wgx{--b:#000;--f:#fff;--s:rgba(255,255,255,.62);--m:rgba(255,255,255,.42);--t:rgba(255,255,255,.16);--c:#1c1c1c;box-sizing:border-box;display:flex;flex-direction:column;background:var(--b);color:var(--f);border-radius:22px;box-shadow:0 10px 30px rgba(0,0,0,.18);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;overflow:hidden;text-align:left}
.wgx.t-light{--b:#fff;--f:#000;--s:rgba(0,0,0,.6);--m:rgba(0,0,0,.42);--t:rgba(0,0,0,.08);--c:#f2f2f2}
.wgx.t-offwhite{--b:#f5f3ee;--f:#000;--s:rgba(0,0,0,.6);--m:rgba(0,0,0,.42);--t:rgba(0,0,0,.08);--c:#e9e6df}
.wgx.w-small{width:170px;height:170px;padding:14px 14px 12px}
.wgx.w-medium{width:min(364px,100%);height:170px;padding:12px 15px}
.wgx.w-large{width:min(364px,100%);height:382px;padding:16px 16px 14px}
.wgx-head{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:700;letter-spacing:.03em;color:var(--m);margin-bottom:6px;white-space:nowrap}
.wgx-head em{margin-left:auto;font-style:normal;font-weight:600}
.wgx-mark{height:13px;width:26px;background:var(--f)!important}
.wgx-big{font-size:26px;font-weight:800;line-height:1;margin-bottom:4px}.wgx-big.xl{font-size:40px}.wgx-big.lg{font-size:34px;flex:0 0 92px}
.wgx-big small{font-size:11px;font-weight:600;color:var(--s);margin-left:4px}
.wgx-pill{align-self:flex-start;background:var(--f);color:var(--b);font-size:9px;font-weight:700;border-radius:6px;padding:2px 6px;margin-top:4px}
.wgx-fill{flex:1}
.wgx-eye{font-size:9px;font-weight:700;color:var(--m);margin-bottom:2px}
.wgx-nt{font-size:13px;font-weight:600;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.wgx small{display:block;font-size:10px;font-weight:500;color:var(--m);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wgx small.hot{font-weight:700;color:var(--f)}
.wgx-body{display:flex;gap:14px;min-height:0}
.wgx-left{flex:0 0 118px}
.wgx-bar{margin-bottom:4px}.wgx-bar div{display:flex;justify-content:space-between;font-size:10px;color:var(--s);margin-bottom:2px}.wgx-bar b{color:var(--f)}
.wgx-bar i{display:block;height:4px;border-radius:2px;background:var(--t);overflow:hidden}.wgx-bar u{display:block;height:100%;background:var(--f);border-radius:2px}
.wgx-right{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
.wgx-task{display:flex;align-items:center;gap:7px;min-width:0}.wgx-task>div{min-width:0}
.wgx-task b,.wgx-note b{display:block;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wgx-dot{flex:none;width:7px;height:7px;border-radius:50%;border:1.5px solid var(--f);box-sizing:border-box}.wgx-dot.on{background:var(--f)}
.wgx-top{display:flex;align-items:center;gap:10px;margin:4px 0 12px}
.wgx-chips{display:flex;gap:6px;flex:1;min-width:0}
.wgx-chips span{flex:1;min-width:0;background:var(--c);border-radius:9px;padding:5px 7px;font-size:9px;color:var(--s);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wgx-chips b{display:block;font-size:15px;font-weight:800;color:var(--f)}
.wgx-sec{display:flex;justify-content:space-between;font-size:9px;font-weight:700;color:var(--m);margin-bottom:7px}
.wgx-list{display:flex;flex-direction:column;gap:8px}
.wgx hr{border:0;height:1px;background:var(--t);margin:11px 0 10px}
.wgx-note{display:flex;align-items:center;gap:7px;min-width:0}.wgx-note i{flex:none;display:grid;place-items:center;width:18px;height:18px;border-radius:5px;background:var(--c);font-style:normal;font-size:10px;font-weight:700}
.wgx-foot{display:flex;justify-content:space-between;font-size:9px;font-weight:600;color:var(--m)}
.wgx-opts{background:var(--panel);border-radius:14px;padding:8px}
.wgx-row{display:grid;grid-template-columns:64px 1fr;align-items:center;gap:8px}.wgx-row+.wgx-row{margin-top:6px}
.wgx-label{font-family:var(--display);font-weight:600;font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--mute);line-height:1.15}
.wgx-seg{display:flex;gap:3px;padding:3px;background:var(--panel2);border-radius:11px}
.wgx-seg button{flex:1;min-width:0;min-height:34px;border:0;border-radius:8px;background:transparent;color:var(--text);font:600 12.5px var(--body);cursor:pointer;-webkit-tap-highlight-color:transparent;padding:0 2px}
.wgx-seg button[aria-checked=true]{background:var(--accent);color:var(--on-accent)}
.wgx-note-t{margin:8px 2px 0;font-size:12px;color:var(--mute);line-height:1.35}
.wgx-copy{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:50px;margin-top:10px;border:0;border-radius:14px;background:var(--accent);color:var(--on-accent);font:600 16px var(--display);cursor:pointer;box-shadow:var(--glow-shadow)}
.wgx-copy.ok{background:#00a152;color:#fff}.wgx-copy.err{background:#c62828;color:#fff}
.wgx-sum{text-align:center;margin:6px 0 0;font-weight:600;font-size:13px}.wgx-sum span{color:var(--mute);font-weight:500}
.wgx-how{margin-top:8px}.wgx-how>summary{cursor:pointer;padding:8px 2px;font-weight:600;font-size:13.5px;color:var(--sec)}
.wgx-steps{margin:2px 0 0;padding-left:20px;font-size:14px;line-height:1.45;color:var(--sec)}.wgx-steps li+li{margin-top:6px}
@media (min-width:760px){#wgxCfg .wgx-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}#wgxCfg .wgx-stage{margin:0;min-height:410px}}
.wgx-links{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 4px}
/* iPhone: 44px tap targets, 16px text in fields (no zoom on focus) */
.wgx-seg button{min-height:44px}
.wgx-card .btn-primary,.wgx-card .btn-outline,.wgx-card .btn-ghost,.wgx-how>summary,.wg-manual>summary{min-height:44px}
.wg-manual textarea{font-size:16px}
/* widget page cards: same lift as the THP tiles */
.wgx-card{transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}
@media (hover:hover){.wgx-card:hover{transform:translateY(-2px);box-shadow:0 6px 18px rgba(0,0,0,.10);border-color:var(--mute)}}
.wgx-copy{transition:transform .16s ease,filter .16s ease}.wgx-copy:active,.wgx-seg button:active{transform:scale(.98)}
.wgx-more{margin-top:12px}.wgx-card .thp-tile{font:inherit;line-height:1.45;text-align:left}.wgx-card button.thp-tile{padding:10px;border:1px solid var(--line)}.wgx-card .thp-tile__label{min-height:2.4em} /* 1- and 2-line labels start on the same line */
.thp-tile.is-ok .thp-tile__icon{background:#00a152;color:#fff}
@media (prefers-reduced-motion:reduce){.wgx-card,.wgx-copy{transition:none}.wgx-card:hover,.wgx-copy:active,.wgx-seg button:active{transform:none}}
/* THP dialog fallback (ui.js not loaded yet) — dark sheet on phones, modal on wider screens */
.thp-dialog{box-sizing:border-box;width:min(92vw,420px);max-width:none;max-height:90vh;margin:auto;padding:0;border:1px solid rgba(255,255,255,.12);border-radius:22px;background:#0d0d0d;color:#fff;box-shadow:0 24px 48px rgba(0,0,0,.45);font:500 15px/1.45 Urbanist,-apple-system,BlinkMacSystemFont,system-ui,sans-serif;overflow:auto}
.thp-dialog::backdrop{background:rgba(0,0,0,.6);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
.thp-dialog__box{padding:22px 20px 18px}
.thp-dialog__eyebrow{margin:0 0 6px;font:600 11px Urbanist,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.55)}
.thp-dialog__title{margin:0 0 8px;font:600 22px/1.15 "Clash Display",Urbanist,system-ui,sans-serif;letter-spacing:-.01em;color:#fff}
.thp-dialog__body{margin:0;color:rgba(255,255,255,.72)}
.thp-dialog__acts{display:flex;gap:10px;margin-top:20px}
.thp-dialog__btn{flex:1 1 0;min-width:0;min-height:48px;padding:0 12px;border-radius:14px;border:1px solid rgba(255,255,255,.22);background:transparent;color:#fff;font:600 15px "Clash Display",Urbanist,system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .16s ease,background-color .16s ease,border-color .16s ease}
.thp-dialog__btn--primary{background:#fff;border-color:#fff;color:#000}
.thp-dialog__btn--danger{background:#c62828;border-color:#c62828;color:#fff}
@media (hover:hover){.thp-dialog__btn:hover{border-color:#fff}.thp-dialog__btn--danger:hover{background:#d93636;border-color:#d93636}}
.thp-dialog__btn:active{transform:scale(.98)}
.thp-dialog__btn:focus-visible{outline:2px solid #fff;outline-offset:2px}
.thp-dialog[open]{animation:thpDlgIn .2s ease}
@keyframes thpDlgIn{from{opacity:0;transform:translateY(16px)}}
@media (max-width:640px){.thp-dialog{width:100%;max-width:none;margin:auto 0 0;border-radius:22px 22px 0 0;border-bottom:0;max-height:92vh}.thp-dialog__box{padding-bottom:max(18px,calc(12px + env(safe-area-inset-bottom)))}}
@media (prefers-reduced-motion:reduce){.thp-dialog[open]{animation:none}.thp-dialog__btn{transition:none}.thp-dialog__btn:active{transform:none}}
.thp-dialog__input{box-sizing:border-box;width:100%;min-height:48px;margin-top:14px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.22);background:#000;color:#fff;font:500 16px Urbanist,system-ui,sans-serif}
.thp-dialog__input:focus{outline:2px solid #fff;outline-offset:1px}
.thp-toast{position:fixed;left:50%;bottom:max(20px,calc(12px + env(safe-area-inset-bottom)));z-index:1000;transform:translateX(-50%);max-width:calc(100vw - 32px);padding:12px 18px;border-radius:14px;background:#0d0d0d;color:#fff;border:1px solid rgba(255,255,255,.12);box-shadow:0 12px 30px rgba(0,0,0,.35);font:600 14px Urbanist,system-ui,sans-serif;animation:thpDlgIn .2s ease;transition:opacity .25s}
.thp-toast.out{opacity:0}
@media (prefers-reduced-motion:reduce){.thp-toast{animation:none;transition:none}}
/* fallback for tiles.css (same class names and values; :where() = zero specificity, so tiles.css wins once it is loaded) */
:where(.thp-grid){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
:where(.thp-tile){position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:4px;aspect-ratio:1/1;min-width:0;min-height:44px;padding:10px;border-radius:14px;background:var(--panel);border:1px solid var(--line);box-shadow:var(--shadow);color:var(--text);font:inherit;text-align:left;text-decoration:none;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}
:where(.thp-tile):active{transform:scale(.96)}
@media (hover:hover){:where(.thp-tile):hover{transform:translateY(-2px);box-shadow:0 6px 18px rgba(0,0,0,.10);border-color:var(--mute)}:where(.thp-tile):active{transform:scale(.96)}}
:where(.thp-tile__icon){display:grid;place-items:center;flex:none;width:34px;height:34px;border-radius:10px;background:var(--accent);color:var(--on-accent)}
:where(.thp-tile__icon) .ic{width:18px;height:18px}
:where(.thp-tile__label){margin-top:auto;width:100%;font-family:var(--display);font-weight:600;font-size:13.5px;line-height:1.2;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
:where(.thp-tile__sub){width:100%;min-height:1.3em;font-size:11px;line-height:1.3;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
:where(.thp-tile--wide){grid-column:1/-1;aspect-ratio:auto;display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;column-gap:12px;row-gap:1px;align-items:center;padding:12px 14px;background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
:where(.thp-tile--wide) :where(.thp-tile__icon){grid-row:1/3;width:40px;height:40px;background:var(--on-accent);color:var(--accent)}
:where(.thp-tile--wide) :where(.thp-tile__label){margin:0;align-self:end;font-size:17px;-webkit-line-clamp:1;line-clamp:1}
:where(.thp-tile--wide) :where(.thp-tile__sub){align-self:start;color:inherit;opacity:.75;font-size:12px}
@media (prefers-reduced-motion:reduce){:where(.thp-tile){transition:none}:where(.thp-tile):active,:where(.thp-tile):hover{transform:none}}`;
function wgxStyle() { if (!document.getElementById('wgxStyle')) { const st = document.createElement('style'); st.id = 'wgxStyle'; st.textContent = WGX_CSS; document.head.appendChild(st); } }
const WGO_LABELS = {
  lang: ['Taal', { en: 'English', nl: 'Nederlands' }], theme: ['Kleur', { auto: 'Auto', dark: 'Dark', light: 'Light', offwhite: 'Off-white' }],
  list: ['Lijst', { all: 'Alle open', due: 'Deadlines', active: 'Bezig' }], tasks: ['Taken', { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6' }],
  notes: ['Notities', { true: 'Aan', false: 'Uit' }], size: ['Preview', { small: 'S', medium: 'M', large: 'L' }]
};
const wgoSeg = (k, o) => `<div class="wgx-row"><span class="wgx-label" id="wgxL-${k}">${WGO_LABELS[k][0]}</span><div class="wgx-seg" role="radiogroup" aria-labelledby="wgxL-${k}">${WGO_OPTS[k].map(v =>
  `<button type="button" role="radio" data-wgo="${k}" data-v="${v}" aria-checked="${o[k] === v}">${WGO_LABELS[k][1][v]}</button>`).join('')}</div></div>`;
const wgoSummary = o => `<span>Script:</span> ${WGO_LABELS.lang[1][o.lang]} · ${WGO_LABELS.theme[1][o.theme]} · ${WGO_LABELS.list[1][o.list]} · ${o.tasks} taken · notities ${o.notes ? 'aan' : 'uit'}`;
function wgCfgPaint() {
  const o = wgOpts(), pv = document.getElementById('wgxPreview'); if (!pv) return;
  pv.innerHTML = wgPreview(o);
  document.querySelectorAll('[data-wgo]').forEach(b => b.setAttribute('aria-checked', String(String(o[b.dataset.wgo]) === b.dataset.v)));
  const sm = document.getElementById('wgxSum'); if (sm) sm.innerHTML = wgoSummary(o);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-wgo]'); if (!b) return;
  const k = b.dataset.wgo, o = wgOpts(), v = WGO_OPTS[k].find(x => String(x) === b.dataset.v);
  if (v === undefined) return; o[k] = v; wgOptsSave(o); wgCfgPaint();
});

/* Daily Pulse: copy widget/THP-Quote.js (prefetched when the widget page opens) */
const DP = { script: null, p: null }, dpFetch = () => wgGet(DP, 'widget/THP-Quote.js');
document.addEventListener('click', e => {
  const b = e.target.closest('[data-dpcopy]'); if (!b) return;
  const lb = b.querySelector('.thp-tile__label') || b, o = b.dataset.label || (b.dataset.label = lb.innerHTML);
  wgClip(DP.script, dpFetch).catch(() => false).then(ok => {
    lb.textContent = ok ? 'Gekopieerd ✓' : 'Mislukt — tik op View script'; b.classList.toggle('is-ok', !!ok);
    clearTimeout(b._t); b._t = setTimeout(() => { lb.innerHTML = o; b.classList.remove('is-ok'); }, 2500);
  });
});
const WG_STEPS = [
    ['Installeer Scriptable', 'Download de gratis app <b>Scriptable</b> uit de App Store.'],
    ['Kopieer het script', 'Kies je opties en tik op <b>Kopieer mijn script</b>. Je persoonlijke sleutel en opties zitten er al in, en sync gaat automatisch aan.'],
    ['Nieuw script', 'Open Scriptable, tik op <b>+</b> (rechtsboven), tik op de titel en noem het <b>THP-Widget</b>.'],
    ['Plakken', 'Tik in het lege script → <b>Plakken</b> en tik op <b>Gereed</b>.'],
    ['Eén keer draaien', 'Tik op het script in de lijst. Kies <b>Medium</b> om de preview te zien; sta internettoegang toe als iOS dat vraagt.'],
    ['Widget toevoegen', 'Houd je beginscherm ingedrukt → <b>Wijzig</b> → <b>Voeg widget toe</b> → zoek <b>Scriptable</b> → kies klein, middel of groot → <b>Voeg widget toe</b>.'],
    ['Widget instellen', 'Houd de widget ingedrukt → <b>Wijzig widget</b> → <b>Script: THP-Widget</b>.'],
    ['Bij tikken', 'Kies bij <b>When Interacting</b>: <b>Open URL</b> (opent THP in Safari) of <b>Run Script</b> (toont je takenlijst direct in Scriptable — aangeraden, zie tip).'],
    ['Toegangsscherm (optioneel)', 'Houd het toegangsscherm ingedrukt → <b>Pas aan</b> → <b>Toegangsscherm</b> → tik op het widgetvak → <b>Scriptable</b> → kies rond of rechthoekig → tik erop → <b>Script: THP-Widget</b>.']
  ];
/* Fallback for the shared THP dialog helper (ui.js: THP.ui / THPM.ui), same API:
   confirm({ title, message, confirm, cancel, danger }) → Promise<boolean> · alert({ title, message, confirm }) → Promise<true>
   prompt({ title, message, value, placeholder, confirm, cancel }) → Promise<string|null> · toast(text)
   Dark sheet on phones / modal on wider screens. Native <dialog>.showModal() keeps the page inert; Tab is trapped,
   Esc or a tap on the backdrop cancels, focus returns to the trigger. Used only until ui.js is loaded. */
var thpUiFallback = (function () {
  function open(o, kind) {
    if (typeof o === 'string') o = { message: o };
    return new Promise(function (res) {
      var doc = document, last = doc.activeElement, d = doc.createElement('dialog'), done = false;
      d.className = 'thp-dialog'; d.setAttribute('aria-labelledby', 'thpDlgTitle'); d.setAttribute('aria-describedby', 'thpDlgBody');
      d.innerHTML = '<form class="thp-dialog__box" method="dialog">' + (o.eyebrow ? '<p class="thp-dialog__eyebrow"></p>' : '') +
        '<h2 class="thp-dialog__title" id="thpDlgTitle"></h2><p class="thp-dialog__body" id="thpDlgBody"></p>' +
        (kind === 'prompt' ? '<input class="thp-dialog__input" type="text" autocomplete="off">' : '') + '<div class="thp-dialog__acts">' +
        (kind === 'alert' ? '' : '<button type="button" class="thp-dialog__btn" data-dlg="cancel"></button>') +
        '<button type="submit" class="thp-dialog__btn thp-dialog__btn--' + (o.danger ? 'danger' : 'primary') + '" data-dlg="ok"></button></div></form>';
      var q = function (s) { return d.querySelector(s); }, inp = q('.thp-dialog__input');
      if (o.eyebrow) q('.thp-dialog__eyebrow').textContent = o.eyebrow;
      q('.thp-dialog__title').textContent = o.title || ''; q('.thp-dialog__body').textContent = o.message || '';
      if (!o.message) q('.thp-dialog__body').hidden = true;
      if (q('[data-dlg=cancel]')) q('[data-dlg=cancel]').textContent = o.cancel || 'Annuleren';
      q('[data-dlg=ok]').textContent = o.confirm || 'OK';
      if (inp) { inp.value = o.value || ''; inp.placeholder = o.placeholder || ''; inp.setAttribute('aria-label', o.title || ''); }
      var no = kind === 'prompt' ? null : kind !== 'alert' ? false : true;
      function fin(v) { if (done) return; done = true; try { if (d.open) d.close(); } catch (e) {} d.remove(); if (last && last.focus) last.focus(); res(v); }
      var yes = function () { fin(kind === 'prompt' ? inp.value : true); };
      q('form').addEventListener('submit', function (e) { e.preventDefault(); yes(); });
      d.addEventListener('cancel', function (e) { e.preventDefault(); fin(no); });
      d.addEventListener('click', function (e) { if (e.target === d) return fin(no); var b = e.target.closest && e.target.closest('[data-dlg=cancel]'); if (b) fin(no); });
      d.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); return fin(no); }
        if (e.key !== 'Tab') return;
        var f = [].slice.call(d.querySelectorAll('button,input')), i = f.indexOf(doc.activeElement);
        if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      });
      doc.body.appendChild(d);
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
      (inp || q('[data-dlg=cancel]') || q('[data-dlg=ok]')).focus();
    });
  }
  function toast(text) {
    var t = document.createElement('div'); t.className = 'thp-toast'; t.setAttribute('role', 'status'); t.textContent = typeof text === 'string' ? text : (text && text.message) || '';
    document.body.appendChild(t); setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 250); }, 2200);
  }
  return { confirm: function (o) { return open(o, 'confirm'); }, alert: function (o) { return open(o, 'alert'); }, prompt: function (o) { return open(o, 'prompt'); }, toast: toast };
})();
/* the shared helper wins as soon as it is loaded */
function thpUi() { return (window.THP && window.THP.ui) || (window.THPM && window.THPM.ui) || thpUiFallback; }
/* shared THP tile (tiles.css: .thp-grid / .thp-tile); tag = element + attributes */
const wgTile = (tag, icon, label, sub, mod) => `<${tag} class="thp-tile${mod ? ' ' + mod : ''}"><span class="thp-tile__icon">${ic(icon)}</span><span class="thp-tile__label">${label}</span><span class="thp-tile__sub">${sub}</span></${tag.split(' ')[0]}>`;
function viewWidget(mod) {
  const s = wgLoad();
  wgFetchScript().catch(() => {});
  dpFetch().catch(() => {});
  const o = wgOpts(); wgxStyle();
  return `<div class="page-head"><h1 class="h1">iPhone widget</h1></div>
    <section class="card card-pad wgx-card" id="wgxCfg">${cardHead('Takenwidget — kies je opties', 'phone')}
      <div class="wgx-grid"><div id="wgxPreview">${wgPreview(o)}</div><div>
      <div class="wgx-opts">${['lang', 'theme', 'list', 'tasks', 'notes', 'size'].map(k => wgoSeg(k, o)).join('')}</div>
      <p class="wgx-note-t">Auto volgt licht/donker van je iPhone. Taken: groot tot 4 met notities, 6 zonder · middel 3 · klein 1. Notities alleen op groot. Preview-maat kies je echt bij het plaatsen.</p>
      <button type="button" class="wgx-copy" data-wgact="copy">${ic('copy')} Kopieer mijn script</button>
      <p class="wgx-sum" id="wgxSum" aria-live="polite">${wgoSummary(o)}</p>
      <details class="wgx-how"><summary>Installeren in Scriptable</summary>
      <ol class="wgx-steps"><li>Open <b>Scriptable</b>, tik op <b>+</b>, noem het script <b>THP-Widget</b> en plak.</li><li>Draai het één keer en sta internettoegang toe.</li><li>Beginscherm ingedrukt houden → <b>+</b> → <b>Scriptable</b> → kies een formaat → <b>Wijzig widget</b> → Script: <b>THP-Widget</b>.</li></ol>
      <p class="wgx-note-t">Je persoonlijke sleutel en opties zitten in het script; sync gaat automatisch aan. Een widget-parameter (bv. <b>dark,nl</b> of <b>due 5</b>) overschrijft de opties.</p>
      <div class="wgx-links"><a class="btn-outline btn-sm" href="${WG.SCRIPT_URL}" target="_blank" rel="noopener">${ic('down')} View script</a></div>
      <details class="wg-manual"><summary>Copy by hand</summary><textarea id="wgScriptText" readonly rows="6" aria-label="Widget script"></textarea></details></details></div></div></section>
    <section class="card card-pad wgx-card">${cardHead('Daily Pulse — quote widget', 'phone')}
      <div class="thp-grid">${wgTile('a href="widget/quote.html" target="_blank" rel="noopener"', 'chev', 'Kies opties &amp; kopieer', 'EN/NL · kleur')}
      ${wgTile('button type="button" data-dpcopy', 'copy', 'Copy script', 'EN · Auto')}
      ${wgTile('a href="widget/THP-Quote.js" target="_blank" rel="noopener"', 'down', 'View script', 'THP-Quote.js')}</div></section>
    <section class="card card-pad wgx-card">${cardHead('Widget sync', 'sync', s.on ? `<button type="button" class="btn-ghost btn-sm" data-wgact="sync">${ic('refresh')} Sync now</button>` : '')}
      <div class="wg-status big" data-wgstatus>${wgStatusHtml()}</div>
      <div class="btn-row wrap">${s.on ? `<button type="button" class="btn-outline danger" data-wgact="off">${ic('x')} Turn off & delete synced data</button>` : `<button type="button" class="btn-primary" data-wgact="on">${ic('sync')} Turn on sync</button>`}</div></section>
    <div class="thp-grid wgx-more">${wgTile('a href="#/werkwijze/widget"', 'info', 'Werkwijze', 'Installeren, sync en toegangsscherm — stap voor stap', 'thp-tile--wide')}</div>`;
}

/* Auto sync: check for changes every few seconds while the app is open, and when it is hidden */
setInterval(() => { if (!document.hidden && wgLoad().on) wgPush(false); }, 4000);
document.addEventListener('visibilitychange', () => { if (document.hidden) wgPush(false); else wgPush(false); });
window.addEventListener('online', () => wgPush(true));
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-wgact]'); if (!b) return;
  const a = b.dataset.wgact;
  if (a === 'copy') wgCopy(b);
  else if (a === 'on') { await wgEnable(); render(); }
  else if (a === 'sync') { await wgPush(true); }
  else if (a === 'off') { if (await thpUi().confirm({ title: 'Sync uitzetten?', message: 'De gesynchroniseerde kopie wordt verwijderd. De widget toont zijn laatste data tot je sync weer aanzet (kopieer daarna het script opnieuw).', confirm: 'Uitzetten & verwijderen', cancel: 'Annuleren', danger: true })) { await wgDisable(); render(); } }
});
