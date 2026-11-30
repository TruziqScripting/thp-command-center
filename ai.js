/* THP AI Assistant + Kennisbank (knowledge-base chat).
   The LLM key lives server-side in the Supabase Edge Function "thp-ai"; this file only talks to that endpoint.
   Retrieval for Kennisbank runs locally (BM25 over tasks, knowledge, notes, items, projects). */
'use strict';
Object.assign(ICON, {
  spark: '<path d="M12 3l1.8 4.9L18.7 9.7l-4.9 1.8L12 16.4l-1.8-4.9L5.3 9.7l4.9-1.8z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5 20 4"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V5.5A2 2 0 0 0 13.5 3.5h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4.5h4.5"/><path d="M12 8v4.5l3 2"/>',
  book: '<path d="M4.5 4.5A1.5 1.5 0 0 1 6 3h12.5v15H6a1.5 1.5 0 0 0-1.5 1.5z"/><path d="M4.5 19.5A1.5 1.5 0 0 0 6 21h12.5v-3"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>'
});
MOD_ICON.ai = 'spark';
const AI_MOD = { id: 'ai', name: 'AI Assistant', fn: 'Assistant & Kennisbank', db: null, desc: 'Ask for captions, content plans and tasks — or ask questions about your own THP data.' };
const AI_DEFAULT_ENDPOINT = 'https://jspsfhpuxuqzimhobhfv.supabase.co/functions/v1/thp-ai';
const AI_KEY = 'thp-ai-v1', CHATS_KEY = 'thp-ai-chats-v1';
const aiCfg = (() => { try { return { endpoint: AI_DEFAULT_ENDPOINT, token: '', ...JSON.parse(localStorage.getItem(AI_KEY) || '{}') }; } catch (e) { return { endpoint: AI_DEFAULT_ENDPOINT, token: '' }; } })();
const saveAiCfg = () => { try { localStorage.setItem(AI_KEY, JSON.stringify(aiCfg)); } catch (e) {} };
let CHATS = (() => { try { return JSON.parse(localStorage.getItem(CHATS_KEY) || '[]'); } catch (e) { return []; } })();
const saveChats = () => { CHATS = CHATS.sort((a, b) => b.updated - a.updated).slice(0, 60); try { localStorage.setItem(CHATS_KEY, JSON.stringify(CHATS)); } catch (e) {} };
Object.assign(ui, { aiMode: 'assistant', aiChat: null });
const aiStatus = { state: 'unknown', model: null, checked: 0, msg: '' };
let aiBusy = null; // AbortController while streaming

/* ---------- Connection status ---------- */
async function checkAi(force) {
  if (!force && Date.now() - aiStatus.checked < 60000 && aiStatus.state !== 'unknown') return aiStatus;
  if (!aiCfg.endpoint) { Object.assign(aiStatus, { state: 'no_endpoint', checked: Date.now() }); return aiStatus; }
  aiStatus.state = 'checking'; paintAiStatus();
  try {
    const r = await fetch(aiCfg.endpoint, { method: 'GET', cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.configured) Object.assign(aiStatus, { state: 'ready', model: d.model, msg: '' });
    else if (r.ok) Object.assign(aiStatus, { state: 'not_configured', model: null, msg: '' });
    else Object.assign(aiStatus, { state: 'offline', msg: d.error || ('HTTP ' + r.status) });
  } catch (e) { Object.assign(aiStatus, { state: 'offline', msg: navigator.onLine ? 'Server not reachable' : 'You are offline' }); }
  aiStatus.checked = Date.now(); paintAiStatus(); return aiStatus;
}
const STATUS_TXT = { unknown: 'Not checked', checking: 'Checking…', ready: 'Connected', not_configured: 'Not connected yet', offline: 'Unreachable', no_endpoint: 'No endpoint set' };
function paintAiStatus() {
  document.querySelectorAll('[data-ai-status]').forEach(el => { el.textContent = STATUS_TXT[aiStatus.state] + (aiStatus.state === 'ready' && aiStatus.model ? ' · ' + aiStatus.model : '') + (aiStatus.state === 'offline' && aiStatus.msg ? ' · ' + aiStatus.msg : ''); el.dataset.state = aiStatus.state; });
  const banner = document.getElementById('aiBanner'); if (banner) banner.outerHTML = aiBannerHtml();
}
function aiBannerHtml() {
  if (aiStatus.state === 'ready' || aiStatus.state === 'checking' || aiStatus.state === 'unknown') return '<div id="aiBanner"></div>';
  const kb = ui.aiMode === 'kb';
  return `<div id="aiBanner" class="ai-banner">${ic('spark')}<div><div class="banner-t">AI not connected yet</div>
    <div class="hint">${aiStatus.state === 'offline' ? 'The AI server could not be reached right now. ' : 'The chat is ready, but no AI provider key has been added yet. '}${kb ? 'Kennisbank still searches your own data and shows the best matching sources.' : 'Once it’s connected, answers appear here.'}</div>
    <a class="link" href="#/m/14" data-ai-settings>AI settings ${ic('chev')}</a></div></div>`;
}

/* ---------- Local retrieval (BM25) ---------- */
const STOP = new Set('a an and are as at be but by for from has have how i in is it its of on or our that the their this to was we what when where which who why with you your de het een en van in op te dat die is zijn voor met aan als ook wat wie hoe waar welke er niet maar om bij naar je jij mijn ik we wij zij hij ze dit deze dan of tot uit door over'.split(' '));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const toks = s => norm(s).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w));
function corpus() {
  const docs = [];
  const add = (type, id, title, text, meta, col) => { const t = String(text || '').trim(); if (title || t) docs.push({ type, id, title: title || 'Untitled', text: t, meta, col }); };
  state.knowledge.forEach(k => add('knowledge', k.id, k.title, k.body, k.status));
  if (typeof NOTES !== 'undefined') NOTES.forEach(n => add('note', n.id, n.title || 'Untitled note', textOf(n.html), n.status));
  state.projects.forEach(p => add('project', p.id, p.title, [p.notes, `Status: ${p.status}`, `Progress: ${p.progress}%`, p.pillar && ('Pillar: ' + (pillarById(p.pillar) || {}).name), p.deadline && ('Deadline: ' + p.deadline)].filter(Boolean).join('. '), p.status));
  state.tasks.forEach(t => add('task', t.id, t.title, [t.desc, `Status: ${t.status}`, t.deadline && ('Deadline: ' + t.deadline), t.pillar && ('Pillar: ' + (pillarById(t.pillar) || {}).name)].filter(Boolean).join('. '), t.status));
  state.files.forEach(f => add('file', f.id, f.title, [f.category, f.notes, f.link].filter(Boolean).join('. '), f.category));
  Object.entries(state.items || {}).forEach(([col, list]) => { const m = MODULES.find(x => 'm' + x.id === col); (list || []).forEach(it => add('item', it.id, it.title, [m && m.name, it.notes, it.status && ('Status: ' + it.status)].filter(Boolean).join('. '), m ? m.name : col, col)); });
  PILLARS.forEach(p => add('pillar', p.id, p.name, `${p.sub}. Module ${p.module}.`, 'Pillar'));
  MODULES.forEach(m => add('module', m.id, `${m.id} · ${m.name}`, `${m.fn}. ${m.desc}`, 'Module'));
  add('brand', 'principle', 'THP brand basics', 'THP – The Heart Pulse. Tagline: Live the Moment. Embrace the Shock. Feel the Pulse. Core principle: ONE COMMAND CENTER · ONE KNOWLEDGE BASE · ONE CONNECTED ECOSYSTEM. Pillars: THP Academy (Learn · Develop), THP Lifestyle (Live · Grow), THP Movement (Connect · Experience), THP Apparel (Fashion · Express, PULSE fashion line).', 'Brand');
  return docs;
}
function retrieve(query, k = 6) {
  const docs = corpus(), q = [...new Set(toks(query))]; if (!q.length) return [];
  const W = { knowledge: 1.25, note: 1.2, brand: 1.1, project: 1.05, item: 1, task: 1, file: .9, pillar: .9, module: .7 };
  const tf = docs.map(d => { const words = [...toks(d.title), ...toks(d.title), ...toks(d.text)], m = new Map(); words.forEach(w => m.set(w, (m.get(w) || 0) + 1)); return { m, len: words.length }; });
  const avg = tf.reduce((s, x) => s + x.len, 0) / (tf.length || 1), N = docs.length, k1 = 1.4, b = 0.75;
  const df = w => tf.reduce((s, x) => s + (x.m.has(w) || [...x.m.keys()].some(k => k.length > 3 && w.length > 3 && (k.startsWith(w) || w.startsWith(k))) ? 1 : 0), 0);
  const idf = Object.fromEntries(q.map(w => { const n = df(w); return [w, Math.log(1 + (N - n + .5) / (n + .5))]; }));
  return docs.map((d, i) => {
    let s = 0; const { m, len } = tf[i];
    q.forEach(w => { let f = m.get(w) || 0; if (!f && w.length > 3) for (const [k, v] of m) if (k.length > 3 && (k.startsWith(w) || w.startsWith(k))) f += v * .7; if (f) s += idf[w] * (f * (k1 + 1)) / (f + k1 * (1 - b + b * len / avg)); });
    return { d, s: s * (W[d.type] || 1) };
  }).filter(x => x.s > 0.2).sort((a, b) => b.s - a.s).slice(0, k).map(({ d, s }) => ({ ...d, score: +s.toFixed(2), snippet: snippetOf(d, q) }));
}
function snippetOf(d, q) {
  const t = d.text.replace(/\s+/g, ' '); if (t.length <= 420) return t;
  const n = norm(t); let pos = -1; for (const w of q) { pos = n.indexOf(w); if (pos >= 0) break; }
  const st = Math.max(0, (pos < 0 ? 0 : pos) - 140); return (st ? '…' : '') + t.slice(st, st + 420) + '…';
}
const TYPE_LABEL = { knowledge: 'Knowledge', note: 'Note', project: 'Project', task: 'Task', file: 'File', item: 'Item', pillar: 'Pillar', module: 'Module', brand: 'Brand' };
function openSource(s) {
  if (!s) return;
  if (s.type === 'note') { if (typeof goNote === 'function') goNote(s.id); return; }
  if (s.type === 'module') { location.hash = '#/m/' + s.id; return; }
  if (s.type === 'pillar') { const p = pillarById(s.id); location.hash = '#/m/' + (p ? p.module : '02'); return; }
  if (s.type === 'brand') { location.hash = '#/m/01'; return; }
  const col = { knowledge: 'knowledge', project: 'projects', task: 'tasks', file: 'files' }[s.type] || s.col;
  if (col && getCol(col).some(r => r.id === s.id)) openForm(col, s.id);
}

/* ---------- Markdown (safe, small) ---------- */
function md(src, sources) {
  const blocks = []; let s = esc(String(src || '')).replace(/```([\s\S]*?)(```|$)/g, (_, c) => { blocks.push(`<pre><code>${c.replace(/^\w*\n/, '')}</code></pre>`); return `\u0000${blocks.length - 1}\u0000`; });
  const inline = t => t.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\[(\d{1,2})\]/g, (m, n) => sources && sources[n - 1] ? `<button type="button" class="cite" data-aiact="src" data-i="${n - 1}">${n}</button>` : m);
  const out = []; let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  s.split('\n').forEach(line => {
    let m;
    if (/^\u0000\d+\u0000$/.test(line.trim())) { close(); out.push(line.trim()); }
    else if ((m = line.match(/^(#{1,4})\s+(.*)/))) { close(); out.push(`<h4>${inline(m[2])}</h4>`); }
    else if ((m = line.match(/^\s*[-*•]\s+\[( |x|X)\]\s+(.*)/))) { if (list !== 'ul class="md-check"') { close(); out.push('<ul class="md-check">'); list = 'ul class="md-check"'; } out.push(`<li class="${m[1].trim() ? 'done' : ''}">${inline(m[2])}</li>`); }
    else if ((m = line.match(/^\s*[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if (!line.trim()) { close(); }
    else { close(); out.push(`<p>${inline(line)}</p>`); }
  });
  close();
  return out.join('').replace(/<\/ul class="md-check">/g, '</ul>').replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[i]);
}
const parseTasks = txt => String(txt || '').split('\n').map(l => l.match(/^\s*[-*•]\s+\[( |x|X)\]\s+(.+)/)).filter(Boolean).map(m => m[2].replace(/\*\*/g, '').trim()).filter(Boolean).slice(0, 25);

/* ---------- Prompts ---------- */
function brandContext() {
  return `Brand: THP – The Heart Pulse (Project THP V3 Command & Control Center). Tagline: "Live the Moment. Embrace the Shock. Feel the Pulse." Core principle: ONE COMMAND CENTER · ONE KNOWLEDGE BASE · ONE CONNECTED ECOSYSTEM.
Pillars: THP Academy (Learn · Develop), THP Lifestyle (Live · Grow), THP Movement (Connect · Experience), THP Apparel (Fashion · Express; PULSE fashion line).
Owner: Omar. Active projects: ${state.projects.map(p => `${p.title} (${p.status}, ${p.progress}%)`).join('; ') || 'none'}. Open tasks: ${state.tasks.filter(t => t.status !== 'Completed').map(t => `${t.title} [${t.status}]`).slice(0, 15).join('; ') || 'none'}.`;
}
const SYS_ASSIST = () => `You are the THP AI Assistant inside the THP Command Center app. Help with captions, content plans per pillar, planning, writing and turning notes into tasks.
${brandContext()}
Rules: answer in the language the user writes in (Dutch or English). Be concise and practical; use short markdown (headings, bullets, bold). When you propose tasks, list each task on its own line exactly as "- [ ] Task title" so the app can create them.`;
const SYS_KB = srcs => `You are the THP Kennisbank (knowledge base). Answer ONLY using the numbered sources below from the user's own THP data. Cite sources inline like [1] or [2][3]. If the answer is not in the sources, say so briefly and suggest what to add to the knowledge base. Answer in the user's language (Dutch or English). Be concise.
${srcs.map((s, i) => `[${i + 1}] (${TYPE_LABEL[s.type]}) ${s.title}: ${s.snippet}`).join('\n') || '(no matching sources found)'}`;

/* ---------- Chat state ---------- */
const curChat = () => CHATS.find(c => c.id === ui.aiChat);
function newChat(mode = ui.aiMode, extra = {}) {
  const c = { id: uid(), mode, title: '', messages: [], created: Date.now(), updated: Date.now(), ...extra };
  CHATS.unshift(c); ui.aiChat = c.id; ui.aiMode = mode; saveChats(); return c;
}
async function sendMessage(text, opts = {}) {
  text = String(text || '').trim(); if (!text || aiBusy) return;
  let c = curChat(); if (!c || c.mode !== ui.aiMode) c = newChat(ui.aiMode);
  if (opts.noteId) c.noteId = opts.noteId;
  c.messages.push({ role: 'user', content: opts.display || text, sent: text, t: Date.now() });
  if (!c.title) c.title = (opts.display || text).slice(0, 60);
  const sources = c.mode === 'kb' ? retrieve(text) : [];
  const reply = { role: 'assistant', content: '', t: Date.now(), sources: sources.map(({ type, id, title, col }) => ({ type, id, title, col })), kind: opts.kind || '', noteId: opts.noteId || '' };
  c.messages.push(reply); c.updated = Date.now(); saveChats(); render(); scrollChat();
  await checkAi();
  if (aiStatus.state !== 'ready') {
    reply.offline = true;
    reply.content = c.mode === 'kb'
      ? (sources.length ? `AI is not connected yet, so I can’t write an answer — but these are the most relevant items in your data:\n\n${sources.map((s, i) => `- **${s.title}** (${TYPE_LABEL[s.type]}) [${i + 1}] — ${s.snippet.slice(0, 160)}`).join('\n')}` : 'AI is not connected yet, and I found nothing matching in your data. Try other words, or add it to the Knowledge Center.')
      : 'AI is not connected yet. As soon as an AI provider key is added on the server, I can write captions, plan content and turn notes into tasks for you. 🙂';
    c.updated = Date.now(); saveChats(); render(); scrollChat(); return;
  }
  const hist = c.messages.slice(0, -1).filter(m => !m.offline).slice(-12).map(m => ({ role: m.role, content: m.sent || m.content }));
  const messages = [{ role: 'system', content: c.mode === 'kb' ? SYS_KB(sources) : SYS_ASSIST() }, ...hist];
  aiBusy = new AbortController(); render();
  try {
    const r = await fetch(aiCfg.endpoint, { method: 'POST', signal: aiBusy.signal, headers: { 'Content-Type': 'application/json', ...(aiCfg.token ? { 'x-thp-token': aiCfg.token } : {}) }, body: JSON.stringify({ messages, stream: true }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error === 'not_configured' ? 'AI is not connected yet.' : d.error === 'rate_limited' ? 'Too many requests — try again in a few minutes.' : d.error === 'bad_token' ? 'The app token is wrong (AI settings).' : (d.message || d.error || 'HTTP ' + r.status)); }
    const reader = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); const lines = buf.split('\n'); buf = lines.pop();
      for (const l of lines) { const m = l.match(/^data:\s*(.*)$/); if (!m || m[1] === '[DONE]') continue; try { const j = JSON.parse(m[1]); const d = j.choices && j.choices[0] && (j.choices[0].delta && j.choices[0].delta.content || j.choices[0].message && j.choices[0].message.content); if (d) { reply.content += d; paintStreaming(reply); } } catch (e) {} }
    }
  } catch (e) { if (e.name !== 'AbortError') { reply.error = true; reply.content += (reply.content ? '\n\n' : '') + '⚠ ' + e.message; } }
  aiBusy = null; c.updated = Date.now(); saveChats(); render(); scrollChat();
}
let paintRaf = 0;
function paintStreaming(m) { if (paintRaf) return; paintRaf = requestAnimationFrame(() => { paintRaf = 0; const el = document.querySelector('.msg.streaming .msg-body'); if (el) { el.innerHTML = md(m.content, m.sources); scrollChat(); } }); }
const scrollChat = () => requestAnimationFrame(() => { const el = document.getElementById('chatEnd'); if (el) el.scrollIntoView({ block: 'end' }); });

/* ---------- Views ---------- */
const SUGGEST = {
  assistant: ['Schrijf een Instagram caption voor de eerste PULSE drop', 'Plan a week of content for each pillar', 'Turn my latest note into tasks', 'Summarize my latest note'],
  kb: ['What is our tagline?', 'Welke projecten lopen er nu?', 'What is the core system principle?', 'What do my notes say about the launch?']
};
function msgHtml(m, i, c) {
  if (m.role === 'user') return `<div class="msg user"><div class="msg-body">${esc(m.content).replace(/\n/g, '<br>')}</div></div>`;
  const streaming = aiBusy && i === c.messages.length - 1;
  const tasks = !streaming && !m.offline ? parseTasks(m.content) : [];
  return `<div class="msg bot${streaming ? ' streaming' : ''}${m.error ? ' err' : ''}" data-i="${i}"><div class="msg-av">${ic(c.mode === 'kb' ? 'book' : 'spark')}</div><div class="msg-col">
    <div class="msg-body">${m.content ? md(m.content, m.sources) : '<span class="typing"><i></i><i></i><i></i></span>'}</div>
    ${m.sources && m.sources.length ? `<div class="src-chips">${m.sources.map((s, k) => `<button type="button" class="src-chip" data-aiact="src" data-i="${k}"><b>${k + 1}</b>${ic(s.type === 'note' ? 'note' : s.type === 'task' ? 'tasks' : s.type === 'project' ? 'projects' : 'book')}<span>${esc(s.title)}</span></button>`).join('')}</div>` : ''}
    ${!streaming && m.content ? `<div class="msg-acts"><button type="button" class="btn-ghost btn-sm" data-aiact="copy">${ic('copy')} Copy</button>
      ${tasks.length ? `<button type="button" class="btn-primary btn-sm" data-aiact="mktasks">${ic('plus')} Create ${tasks.length} task${tasks.length > 1 ? 's' : ''}</button>` : ''}
      ${m.kind === 'improve' && m.noteId && !m.offline && !m.error ? `<button type="button" class="btn-outline btn-sm" data-aiact="replacenote">${ic('note')} Replace note text</button>` : ''}
      ${m.created ? `<span class="hint">✓ ${esc(m.created)}</span>` : ''}</div>` : ''}
  </div></div>`;
}
function viewAi() {
  const c = curChat() && curChat().mode === ui.aiMode ? curChat() : null;
  const kb = ui.aiMode === 'kb';
  const head = `<div class="ai-head"><div class="seg" role="tablist" aria-label="Mode">
      <button type="button" role="tab" aria-selected="${!kb}" data-aiact="mode" data-v="assistant">${ic('spark')} Assistant</button>
      <button type="button" role="tab" aria-selected="${kb}" data-aiact="mode" data-v="kb">${ic('book')} Kennisbank</button></div>
    <div class="ai-head-r"><button type="button" class="icon-btn" data-aiact="history" aria-label="Chat history">${ic('history')}</button><button type="button" class="btn-outline btn-sm" data-aiact="new">${ic('plus')} New chat</button></div></div>`;
  const intro = `<div class="ai-empty"><div class="ai-orb">${ic(kb ? 'book' : 'spark')}</div><h1 class="h1 ai-h">${kb ? 'Kennisbank' : 'AI Assistant'}</h1>
    <p class="lead">${kb ? 'Ask anything about your own THP data — knowledge, notes, projects, tasks and brand. Answers cite their sources.' : 'Captions, content plans per pillar, summaries and tasks — tailored to THP.'}</p>
    <div class="sugs">${SUGGEST[ui.aiMode].map(s => `<button type="button" class="sug" data-aiact="sug">${esc(s)}</button>`).join('')}</div></div>`;
  const msgs = c && c.messages.length ? `<div class="chat">${c.messages.map((m, i) => msgHtml(m, i, c)).join('')}<div id="chatEnd"></div></div>` : intro;
  setTimeout(() => checkAi(), 0);
  return `<div class="ai-page">${head}${aiBannerHtml()}${msgs}
    <form class="composer" id="aiForm" autocomplete="off"><textarea id="aiInput" rows="1" placeholder="${kb ? 'Vraag de Kennisbank…' : 'Message the Assistant…'}" aria-label="Message"></textarea>
    ${aiBusy ? `<button type="button" class="send stop" data-aiact="stop" aria-label="Stop">${ic('stop')}</button>` : `<button type="submit" class="send" aria-label="Send">${ic('send')}</button>`}</form></div>`;
}
function aiCard() {
  return `<section class="card card-pad ai-card">${cardHead('AI Assistant', 'spark', `<span class="ai-pill" data-ai-status data-state="${aiStatus.state}">${STATUS_TXT[aiStatus.state]}</span>`)}
    <p class="hint">Write captions, plan content, turn notes into tasks — or ask your Kennisbank.</p>
    <div class="btn-row wrap"><a class="btn-primary btn-sm" href="#/ai" data-aiact="go" data-v="assistant">${ic('spark')} Assistant</a><a class="btn-outline btn-sm" href="#/ai" data-aiact="go" data-v="kb">${ic('book')} Kennisbank</a></div></section>`;
}
function aiSettingsSection() {
  return `<section class="card card-pad" id="aiSettings">${cardHead('AI', 'spark', `<span class="ai-pill" data-ai-status data-state="${aiStatus.state}">${STATUS_TXT[aiStatus.state]}</span>`)}
    <p class="hint">The AI runs through your own server function (Supabase Edge Function <b>thp-ai</b>). The provider key is stored there as a secret — never in this app.</p>
    <div class="ai-fields"><label class="ns-field"><span>Endpoint URL</span><input id="aiEndpoint" type="url" value="${esc(aiCfg.endpoint)}" placeholder="https://…/functions/v1/thp-ai"></label>
    <label class="ns-field"><span>App token (optional)</span><input id="aiToken" type="password" value="${esc(aiCfg.token)}" placeholder="Only if APP_TOKEN is set on the server" autocomplete="off"></label></div>
    <div class="btn-row wrap"><button type="button" class="btn-primary btn-sm" data-aiact="savecfg">${ic('refresh')} Save & test</button><button type="button" class="btn-ghost btn-sm" data-aiact="resetcfg">Reset to default</button>
    <button type="button" class="btn-ghost btn-sm" data-aiact="clearchats">${ic('trash')} Clear chat history</button></div></section>`;
}
function openHistory() {
  const form = $('#modalForm');
  form.innerHTML = `<div class="modal-head"><div><div class="eyebrow-accent">AI</div><h3 class="h2">Chat history</h3></div><button type="button" class="icon-btn" id="xBtn" aria-label="Close">${ic('x')}</button></div>
    <div class="hist">${CHATS.length ? CHATS.map(c => `<button type="button" class="hist-row" data-chat="${c.id}">${ic(c.mode === 'kb' ? 'book' : 'spark')}<span class="hist-t">${esc(c.title || 'New chat')}</span><small>${fmtShort(c.updated)}</small></button>`).join('') : '<div class="empty">No chats yet</div>'}</div>`;
  form.onsubmit = e => e.preventDefault();
  $('#xBtn').onclick = () => $('#modal').close();
  form.querySelectorAll('[data-chat]').forEach(b => b.onclick = () => { const c = CHATS.find(x => x.id === b.dataset.chat); if (c) { ui.aiChat = c.id; ui.aiMode = c.mode; } $('#modal').close(); render(); scrollChat(); });
  $('#modal').showModal();
}
/* From the note editor: summarize / make tasks / improve. */
function aiFromNote(note, kind) {
  const text = textOf(note.html).slice(0, 12000), title = note.title || 'Untitled note';
  const P = {
    summary: [`Vat deze notitie kort samen in bullets (taal van de notitie).`, `Summarize note “${title}”`],
    tasks: [`Turn this note into concrete, actionable tasks. Output each task on its own line as "- [ ] Task title" (max 12), then one short line of context. Use the note's language.`, `Make tasks from “${title}”`],
    improve: [`Improve this note's text: clearer structure, fix spelling and grammar, keep the meaning and language. Return only the improved text in markdown.`, `Improve text of “${title}”`]
  }[kind];
  ui.aiMode = 'assistant'; newChat('assistant', { noteId: note.id });
  location.hash = '#/ai';
  setTimeout(() => sendMessage(`${P[0]}\n\nTitle: ${title}\n\n${text}`, { display: P[1], kind, noteId: note.id }), 50);
}
function openNoteAiMenu(note) {
  const form = $('#modalForm');
  form.innerHTML = `<div class="modal-head"><div><div class="eyebrow-accent">Ask AI</div><h3 class="h2">${esc(note.title || 'Untitled note')}</h3></div><button type="button" class="icon-btn" id="xBtn" aria-label="Close">${ic('x')}</button></div>
    <div class="status-pick">${[['summary', 'Summarize', 'note'], ['tasks', 'Make tasks', 'tasks'], ['improve', 'Improve text', 'edit']].map(([k, l, i]) => `<button type="button" class="sp-opt" data-kind="${k}"><span class="tg-ic">${ic(i)}</span><span>${l}</span></button>`).join('')}</div>`;
  form.onsubmit = e => e.preventDefault();
  $('#xBtn').onclick = () => $('#modal').close();
  form.querySelectorAll('[data-kind]').forEach(b => b.onclick = async () => { $('#modal').close(); if (typeof flushSave === 'function' && saveTimer) await flushSave(); await closeNoteSheet(false); aiFromNote(note, b.dataset.kind); });
  $('#modal').showModal();
}

/* ---------- Events ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-aiact]'); if (!b) return;
  const a = b.dataset.aiact, msgEl = b.closest('.msg'), c = curChat(), m = msgEl && c ? c.messages[+msgEl.dataset.i] : null;
  if (a === 'mode') { ui.aiMode = b.dataset.v; if (c && c.mode !== ui.aiMode) ui.aiChat = (CHATS.find(x => x.mode === ui.aiMode) || {}).id || null; render(); }
  else if (a === 'go') { ui.aiMode = b.dataset.v; const last = CHATS.find(x => x.mode === ui.aiMode); ui.aiChat = last ? last.id : null; }
  else if (a === 'new') { ui.aiChat = null; render(); setTimeout(() => { const i = $('#aiInput'); i && i.focus(); }, 30); }
  else if (a === 'history') openHistory();
  else if (a === 'sug') { ui.aiChat = null; sendMessage(b.textContent); }
  else if (a === 'stop') { if (aiBusy) aiBusy.abort(); }
  else if (a === 'src' && m) openSource(m.sources[+b.dataset.i]);
  else if (a === 'copy' && m) { try { await navigator.clipboard.writeText(m.content); b.innerHTML = `${ic('copy')} Copied`; } catch (err) { b.textContent = 'Copy failed'; } }
  else if (a === 'mktasks' && m) {
    const list = parseTasks(m.content); if (!list.length) return;
    const note = m.noteId && typeof noteById === 'function' ? noteById(m.noteId) : null;
    const made = list.map(title => ({ id: uid(), title: title.slice(0, 140), status: 'Backlog', pillar: note ? note.pillar || '' : '', deadline: '', desc: note ? `From note: ${note.title || 'Untitled'}` : 'Created by AI Assistant', created: Date.now() }));
    state.tasks.unshift(...made); save();
    if (note) { note.taskIds = [...(note.taskIds || []), ...made.map(t => t.id)]; await saveNote(note); }
    m.created = `${made.length} task${made.length > 1 ? 's' : ''} added to Backlog`; saveChats(); render();
  }
  else if (a === 'replacenote' && m) {
    const note = noteById(m.noteId); if (!note || !confirm('Replace the note text with this improved version?')) return;
    note.html = sanitize(md(m.content)); await saveNote(note); m.created = 'Note updated'; saveChats(); render();
  }
  else if (a === 'savecfg') { aiCfg.endpoint = ($('#aiEndpoint').value || '').trim(); aiCfg.token = ($('#aiToken').value || '').trim(); saveAiCfg(); await checkAi(true); }
  else if (a === 'resetcfg') { aiCfg.endpoint = AI_DEFAULT_ENDPOINT; aiCfg.token = ''; saveAiCfg(); render(); checkAi(true); }
  else if (a === 'clearchats') { if (!confirm('Delete all AI chats on this device?')) return; CHATS = []; ui.aiChat = null; saveChats(); render(); }
});
document.addEventListener('submit', e => { if (e.target.id !== 'aiForm') return; e.preventDefault(); const i = $('#aiInput'); const v = i.value; i.value = ''; sendMessage(v); });
document.addEventListener('keydown', e => { if (e.target.id === 'aiInput' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); $('#aiForm').requestSubmit(); } });
document.addEventListener('input', e => { if (e.target.id === 'aiInput') { const t = e.target; t.style.height = 'auto'; t.style.height = Math.min(160, t.scrollHeight) + 'px'; } });
