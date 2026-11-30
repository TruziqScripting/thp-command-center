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
function wgFetchScript() {
  if (WG.script) return Promise.resolve(WG.script);
  return fetch(WG.SCRIPT_URL + '?v=33', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(t => (WG.script = t));
}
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
function wgLegacyCopy(text) {
  // off-screen textarea (a textarea inside a closed <details> cannot be selected); if that fails, show the manual box
  const tmp = document.createElement('textarea');
  tmp.value = text; tmp.setAttribute('readonly', ''); tmp.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.appendChild(tmp); tmp.focus(); tmp.select(); tmp.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
  tmp.remove();
  const ta = document.getElementById('wgScriptText');
  if (ta) { ta.value = text; if (!ok) { ta.closest('details').open = true; ta.focus(); ta.select(); } }
  return ok;
}
/* iOS: the clipboard write must start inside the tap. So: turn sync on locally first (key + flag, no network),
   build the script from the prefetched source synchronously, write it, and only then push the first sync in the background. */
function wgCopy(btn) {
  const s = wgLoad(); let enabled = false;
  if (!s.on || !s.key) { if (!s.key) s.key = wgNewKey(); s.on = true; s.err = ''; wgSave(s); WG.lastJson = ''; enabled = true; }
  const o = wgOpts(), cb = navigator.clipboard, key = s.key;
  let p;
  try {
    if (WG.script) {
      const text = wgBuildScript(WG.script, key, o);
      p = cb && cb.writeText ? cb.writeText(text).then(() => true, () => wgLegacyCopy(text)) : Promise.resolve(wgLegacyCopy(text));
    } else if (cb && cb.write && window.ClipboardItem) {
      p = cb.write([new ClipboardItem({ 'text/plain': wgFetchScript().then(t => new Blob([wgBuildScript(t, key, o)], { type: 'text/plain' })) })])
        .then(() => true, () => wgFetchScript().then(t => wgLegacyCopy(wgBuildScript(t, key, o))));
    } else {
      p = wgFetchScript().then(t => { const text = wgBuildScript(t, key, o); return cb && cb.writeText ? cb.writeText(text).then(() => true, () => wgLegacyCopy(text)) : wgLegacyCopy(text); });
    }
  } catch (e) { p = Promise.resolve(false); }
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
.wgx-stage{display:flex;justify-content:center;align-items:center;min-height:200px;padding:18px 8px;border-radius:20px;background:#e4e4e9;margin-bottom:14px}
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
.wgx-row+.wgx-row{margin-top:12px}
.wgx-label{display:block;font-family:var(--display);font-weight:600;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin:0 0 6px 2px}
.wgx-seg{display:flex;gap:4px;padding:4px;background:var(--panel2);border-radius:14px}
.wgx-seg button{flex:1;min-width:0;min-height:38px;border:0;border-radius:10px;background:transparent;color:var(--text);font:600 13.5px var(--body);cursor:pointer;-webkit-tap-highlight-color:transparent;padding:0 4px}
.wgx-seg button[aria-checked=true]{background:var(--accent);color:var(--on-accent);box-shadow:0 2px 6px rgba(0,0,0,.18)}
.wgx-note-t{margin:6px 2px 0;font-size:12.5px;color:var(--mute);line-height:1.35}
.wgx-copy{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:54px;margin-top:16px;border:0;border-radius:16px;background:var(--accent);color:var(--on-accent);font:600 16.5px var(--display);cursor:pointer;box-shadow:var(--glow-shadow)}
.wgx-copy.ok{background:#00a152;color:#fff}.wgx-copy.err{background:#c62828;color:#fff}
.wgx-sum{text-align:center;margin:9px 0 2px;font-weight:600;font-size:13.5px}.wgx-sum span{color:var(--mute);font-weight:500}
.wgx-steps{margin:12px 0 0;padding-left:20px;font-size:14px;line-height:1.45;color:var(--sec)}.wgx-steps li+li{margin-top:6px}
.wgx-links{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:12px}`;
function wgxStyle() { if (!document.getElementById('wgxStyle')) { const st = document.createElement('style'); st.id = 'wgxStyle'; st.textContent = WGX_CSS; document.head.appendChild(st); } }
const WGO_LABELS = {
  lang: ['Taal', { en: 'English', nl: 'Nederlands' }], theme: ['Kleur', { auto: 'Auto', dark: 'Dark', light: 'Light', offwhite: 'Off-white' }],
  list: ['Lijst', { all: 'Alle open', due: 'Deadlines', active: 'Bezig' }], tasks: ['Aantal taken', { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6' }],
  notes: ['Notities (groot)', { true: 'Aan', false: 'Uit' }], size: ['Formaat (preview)', { small: 'S', medium: 'M', large: 'L' }]
};
const wgoSeg = (k, o) => `<div class="wgx-row"><span class="wgx-label" id="wgxL-${k}">${WGO_LABELS[k][0]}</span><div class="wgx-seg" role="radiogroup" aria-labelledby="wgxL-${k}">${WGO_OPTS[k].map(v =>
  `<button type="button" role="radio" data-wgo="${k}" data-v="${v}" aria-checked="${o[k] === v}">${WGO_LABELS[k][1][v]}</button>`).join('')}</div>${k === 'theme' ? '<p class="wgx-note-t">Auto volgt de lichte / donkere modus van je iPhone.</p>' : k === 'tasks' ? '<p class="wgx-note-t">Groot: tot 4 met notities, tot 6 zonder · middel: max 3 · klein: 1.</p>' : k === 'size' ? '<p class="wgx-note-t">Alleen voor deze preview — de echte maat kies je bij het plaatsen van de widget.</p>' : ''}</div>`;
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

/* Daily Pulse: copy widget/THP-Quote.js. Prefetched when the widget page opens, so the clipboard write runs
   synchronously inside the tap (iOS Safari); ClipboardItem + Promise and textarea/execCommand as fallbacks. */
const DP = { URL: 'widget/THP-Quote.js', script: null, p: null };
function dpFetch() {
  if (!DP.p) DP.p = fetch(DP.URL, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(t => (DP.script = t), e => { DP.p = null; throw e; });
  return DP.p;
}
function dpLegacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
  ta.remove(); return ok;
}
function dpCopy() {
  const cb = navigator.clipboard;
  if (DP.script !== null) return cb && cb.writeText ? cb.writeText(DP.script).then(() => true, () => dpLegacyCopy(DP.script)) : Promise.resolve(dpLegacyCopy(DP.script));
  if (cb && cb.write && window.ClipboardItem) {
    try { return cb.write([new ClipboardItem({ 'text/plain': dpFetch().then(t => new Blob([t], { type: 'text/plain' })) })]).then(() => true, () => dpFetch().then(dpLegacyCopy)); } catch (e) {}
  }
  return dpFetch().then(t => cb && cb.writeText ? cb.writeText(t).then(() => true, () => dpLegacyCopy(t)) : dpLegacyCopy(t));
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-dpcopy]'); if (!b) return;
  const o = b.dataset.label || (b.dataset.label = b.innerHTML);
  dpCopy().catch(() => false).then(ok => {
    b.innerHTML = ok ? `${ic('check')} Gekopieerd ✓` : `${ic('x')} Kopiëren mislukt — tik op View script`;
    clearTimeout(b._t); b._t = setTimeout(() => { b.innerHTML = o; }, 2500);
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
function viewWidget(mod) {
  const s = wgLoad();
  wgFetchScript().catch(() => {});
  dpFetch().catch(() => {});
  const o = wgOpts(); wgxStyle();
  return `<div class="page-head"><h1 class="h1">iPhone widget</h1></div>
    <section class="card card-pad" id="wgxCfg">${cardHead('Takenwidget — kies je opties', 'phone')}
      <div id="wgxPreview">${wgPreview(o)}</div>
      ${['lang', 'theme', 'list', 'tasks', 'notes', 'size'].map(k => wgoSeg(k, o)).join('')}
      <button type="button" class="wgx-copy" data-wgact="copy">${ic('copy')} Kopieer mijn script</button>
      <p class="wgx-sum" id="wgxSum" aria-live="polite">${wgoSummary(o)}</p>
      <ol class="wgx-steps"><li>Open <b>Scriptable</b>, tik op <b>+</b>, noem het script <b>THP-Widget</b> en plak.</li><li>Draai het één keer en sta internettoegang toe.</li><li>Beginscherm ingedrukt houden → <b>+</b> → <b>Scriptable</b> → kies een formaat → <b>Wijzig widget</b> → Script: <b>THP-Widget</b>.</li></ol>
      <p class="wgx-note-t">Je persoonlijke sleutel en opties zitten in het script; sync gaat automatisch aan. Een widget-parameter (bv. <b>dark,nl</b> of <b>due 5</b>) overschrijft de opties.</p>
      <div class="wgx-links"><a class="btn-outline btn-sm" href="${WG.SCRIPT_URL}" target="_blank" rel="noopener">${ic('down')} View script</a></div>
      <details class="wg-manual"><summary>Copy by hand</summary><textarea id="wgScriptText" readonly rows="6" aria-label="Widget script"></textarea></details></section>
    <section class="card card-pad">${cardHead('Daily Pulse — quote widget', 'phone')}
      <div class="btn-row wrap"><a class="btn-primary" href="widget/quote.html" target="_blank" rel="noopener">Kies opties &amp; kopieer ${ic('chev')}</a>
      <button type="button" class="btn-outline" data-dpcopy>${ic('copy')} Copy script</button>
      <a class="btn-outline" href="widget/THP-Quote.js" target="_blank" rel="noopener">${ic('down')} View script</a></div></section>
    <section class="card card-pad">${cardHead('Widget sync', 'sync', s.on ? `<button type="button" class="btn-ghost btn-sm" data-wgact="sync">${ic('refresh')} Sync now</button>` : '')}
      <div class="wg-status big" data-wgstatus>${wgStatusHtml()}</div>
      <div class="btn-row wrap">${s.on ? `<button type="button" class="btn-outline danger" data-wgact="off">${ic('x')} Turn off & delete synced data</button>` : `<button type="button" class="btn-primary" data-wgact="on">${ic('sync')} Turn on sync</button>`}</div></section>
    <a class="btn-outline" href="#/werkwijze/widget">${ic('info')} Werkwijze</a>`;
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
  else if (a === 'off') { if (confirm('Turn off widget sync and delete the synced copy? The widget will show its last cached data until you turn sync on again (then copy the script again).')) { await wgDisable(); render(); } }
});
