/* Notion roadmap import ("THP Roadmap & Taken": 3 phases, deliverables, tasks) into Project Management + Task Manager.
   Source (admin-only, never in this public repo): kb_docs row slug 'notion-roadmap-v1' (data.items) or a JSON file chosen in Settings.
   Idempotent: record id = 'nt-<notion id>' (same id on every device, so sync merges instead of duplicating); an existing id or the same
   title is skipped; existing records are never overwritten or deleted. Lands automatically on the first admin load after sync has pulled. */
'use strict';
const RM_DONE = 'thp-roadmap-v1', RM_SLUG = 'notion-roadmap-v1';
const RM_PILLAR = { academy: 'academy', lifestyle: 'lifestyle', movement: 'movement', apparel: 'apparel' };
const RM_PSTAT = { 'Backlog': 'Idea', 'Planned': 'Planned', 'In Progress': 'Active', 'Review': 'Active', 'Completed': 'Completed' };
const rmNorm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w]+/g, ' ').trim();
/* accepts {items:[…]} (our export), a plain array, or Notion query results ({results:[{Naam, Type, Fase, …, url}]}) */
function rmCsv(txt) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(Boolean)) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some(Boolean)) rows.push(row);
  const head = (rows.shift() || []).map(h => h.trim());
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, h === 'pijler' ? String(r[i] || '').split(/\s*[;|]\s*/).filter(Boolean) : (r[i] || '')])));
}
function rmItems(j) {
  const arr = Array.isArray(j) ? j : j && (j.items || j.rows || j.results) || [];
  return arr.map(r => {
    const url = r.url || '', nid = String(r.notion_id || (url.match(/([0-9a-f]{32})(?:\?|$)/i) || [])[1] || r.id || '').replace(/-/g, '');
    let pil = r.pillar ?? r.Pijler ?? r.pijler; if (typeof pil === 'string') { try { pil = JSON.parse(pil); } catch (e) { pil = [pil]; } }
    return { nid, type: r.type || r.Type || 'Taak', title: String(r.title || r.Naam || r.naam || '').trim(), phase: r.phase || r.Fase || r.fase || '', pillar: Array.isArray(pil) ? pil : [],
      priority: r.priority || r.Prioriteit || r.prioriteit || '', status: r.status || r.Status || 'Backlog', deadline: r.deadline || r['date:Deadline:start'] || '', link: r.link || r['OS/CC-koppeling'] || r.oscc_koppeling || '', source: r.source || r.Bron || r.bron || '', url };
  }).filter(r => r.nid && r.title);
}
function rmPlan(items) {
  const tIds = new Set(state.tasks.map(t => t.id)), pIds = new Set(state.projects.map(p => p.id));
  const tTitles = new Set(state.tasks.map(t => rmNorm(t.title))), pTitles = new Set(state.projects.map(p => rmNorm(p.title)));
  const add = { projects: [], tasks: [] }; let skip = 0;
  items.forEach(r => {
    const id = 'nt-' + r.nid, isPhase = /^fase$|^phase$/i.test(r.type), pillar = (r.pillar.map(p => RM_PILLAR[String(p).toLowerCase()]).find(Boolean)) || '';
    const meta = { notion_id: r.nid, source: 'notion', phase: r.phase, priority: r.priority, kind: r.type, notion_url: r.url };
    const info = [r.phase, r.priority, r.type, r.link && 'Koppeling: ' + r.link, r.source && 'Bron: ' + r.source, r.url && 'Notion: ' + r.url].filter(Boolean).join('\n');
    if (isPhase) {
      if (pIds.has(id) || pTitles.has(rmNorm(r.title))) { skip++; return; }
      add.projects.push({ id, created: Date.now(), title: r.title, pillar, status: RM_PSTAT[r.status] || 'Planned', progress: r.status === 'Completed' ? 100 : 0, deadline: r.deadline || '', notes: info, ...meta });
    } else {
      if (tIds.has(id) || tTitles.has(rmNorm(r.title))) { skip++; return; }
      add.tasks.push({ id, created: Date.now(), title: r.title, status: TASK_STATUSES.includes(r.status) ? r.status : 'Backlog', deadline: r.deadline || '', pillar, desc: info, ...meta });
    }
  });
  return { add, skip };
}
function rmApply(plan) {
  plan.add.projects.forEach(p => state.projects.push(p)); plan.add.tasks.forEach(t => state.tasks.push(t));
  save(); render();
  if (window.THP_SYNC && THP_SYNC.enabled()) setTimeout(() => THP_SYNC.now(), 500);
}
const rmSummary = p => `${p.add.projects.length} projecten (fases) · ${p.add.tasks.length} taken (deliverables + taken)${p.skip ? ` · ${p.skip} bestaan al` : ''}`;
async function rmImportFile(file) {
  let j; try { const t = await file.text(); j = /\.csv$/i.test(file.name) || /^\s*notion_id,/.test(t) ? rmCsv(t) : JSON.parse(t); } catch (e) { return THP.ui.alert({ title: 'Notion-import', message: 'Geen geldig JSON- of CSV-bestand.' }); }
  const plan = rmPlan(rmItems(j));
  if (!plan.add.projects.length && !plan.add.tasks.length) return THP.ui.alert({ title: 'Notion-import', message: plan.skip ? 'Alles staat er al in.' : 'Geen items gevonden.' });
  const list = [...plan.add.projects.map(p => '◆ ' + p.title), ...plan.add.tasks.map(t => '· ' + t.title)].slice(0, 30).join('\n');
  if (!await THP.ui.confirm({ title: 'Notion-import', message: rmSummary(plan) + '\n\n' + list, confirm: 'Importeren' })) return;
  rmApply(plan); THP.ui.toast('Geïmporteerd · ' + rmSummary(plan), { type: 'ok' });
}
/* automatic: first admin load, after the first sync pull, from the admin-only kb_docs row */
let rmBusy = false;
async function rmAuto() {
  if (rmBusy || localStorage.getItem(RM_DONE) || !(window.THP_SB && THP_SB.session && THP_SB.isAdmin()) || !navigator.onLine) return;
  rmBusy = true;
  try {
    for (let i = 0; i < 40 && window.THP_SYNC && THP_SYNC.enabled() && !(THP_SYNC.status().last); i++) await new Promise(r => setTimeout(r, 1500));
    const rows = await THP_SB.rest('kb_docs?select=slug,data,version&slug=eq.' + RM_SLUG);
    const row = rows && rows[0]; if (!row) { rmBusy = false; return; } // not provided yet: try again next load
    const plan = rmPlan(rmItems(row.data || {}));
    if (plan.add.projects.length || plan.add.tasks.length) { rmApply(plan); THP.ui.toast('Notion-roadmap geïmporteerd · ' + rmSummary(plan), { type: 'ok' }); }
    localStorage.setItem(RM_DONE, String(row.version || 1));
  } catch (e) {}
  rmBusy = false;
}
document.addEventListener('change', e => { if (e.target.id === 'rmFile' && e.target.files[0]) { rmImportFile(e.target.files[0]); e.target.value = ''; } });
if (window.THP_SB) { THP_SB.onChange(() => setTimeout(rmAuto, 2500)); setTimeout(rmAuto, 4000); }
window.THP_ROADMAP = { items: rmItems, plan: rmPlan, apply: rmApply, auto: rmAuto };
