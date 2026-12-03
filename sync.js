/* THP OS cloud sync: tasks, notes, docs and file metadata ⇄ Supabase table admin_items (file blobs in bucket admin-cloud under <uid>/sync/files/).
   Local-first and loss-averse:
   - first sync uploads everything; local data is never overwritten without first keeping a "(lokaal)" copy when both sides changed
   - last write wins on the local edit time (data._u); a content hash per item detects edits that did not bump a timestamp
   - deletes travel as soft tombstones (deleted=true) and only for items that were synced before; a remote tombstone removes a local item
     only when that item is unchanged since the last sync; rows are never hard-deleted
   - if a store failed to load or 40%+ (and more than 3) of the synced items of a kind are suddenly missing, nothing of that kind is tombstoned
     (the remote copies are restored locally instead). */
'use strict';
const SYNC_KEY = 'thp-sync-v1', SYNC_ON = 'thp-sync-on';
const SYNC = { running: false, last: 0, err: '', pushed: 0, pulled: 0, timer: null };
const syRead = () => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) { return {}; } };
const syWrite = s => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(s)); } catch (e) {} };
const syEnabled = () => localStorage.getItem(SYNC_ON) !== '0';
function syHash(o) { const s = JSON.stringify(o, (k, v) => (k === '_u' || k === '_h' || k === 'blob') ? undefined : v); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); }
const syClean = o => { const c = { ...o }; delete c.blob; delete c._u; delete c._h; return c; };
/* Swappable storage: THP_SYNC_STORE can be replaced (tests, another backend). Default = Supabase via THP_SB. */
window.THP_SYNC_STORE = window.THP_SYNC_STORE || {
  async pull() { const out = []; for (let from = 0; ; from += 1000) { const r = await THP_SB.rest('admin_items?select=id,kind,data,file_path,deleted,updated_at&order=kind.asc,id.asc', { range: `${from}-${from + 999}` }); out.push(...r); if (r.length < 1000) break; } return out; },
  async push(rows) { for (let i = 0; i < rows.length; i += 200) await THP_SB.rest('admin_items?on_conflict=owner_id,kind,id', { method: 'POST', body: rows.slice(i, i + 200), prefer: 'resolution=merge-duplicates,return=minimal' }); },
  async putBlob(path, blob) { return THP_SB.storage.upload(path, blob, { upsert: true }); },
  async getBlob(path) { return THP_SB.storage.download(path); },
  uid: () => THP_SB.uid()
};
/* Local adapters per kind: list / apply (insert or replace) / drop */
const SY_KINDS = {
  task: { ok: () => true, list: () => state.tasks, apply: o => { const i = state.tasks.findIndex(t => t.id === o.id); i < 0 ? state.tasks.push(o) : (state.tasks[i] = o); save(); }, drop: id => { state.tasks = state.tasks.filter(t => t.id !== id); save(); } },
  note: { ok: () => typeof NOTES !== 'undefined' && notesReady && !notesError, list: () => NOTES, apply: async o => { const i = NOTES.findIndex(n => n.id === o.id); i < 0 ? NOTES.push(o) : (NOTES[i] = o); await NDB.put('notes', o); }, drop: async id => { NOTES = NOTES.filter(n => n.id !== id); await NDB.del('notes', id); } },
  doc: { ok: () => typeof DOCS !== 'undefined' && docsReady, list: () => DOCS, apply: async o => { const i = DOCS.findIndex(n => n.id === o.id); i < 0 ? DOCS.push(o) : (DOCS[i] = o); await NDB.put('docs', o); }, drop: async id => { DOCS = DOCS.filter(n => n.id !== id); await NDB.del('docs', id); } },
  /* file = File Center records (state.files, _src 'cc') + note/doc attachments with their blob (NFILES, _src 'blob') */
  file: { ok: () => typeof NFILES !== 'undefined' && notesReady && !notesError,
    list: () => [...state.files.map(f => ({ ...f, _src: 'cc' })), ...NFILES.map(f => ({ ...f, _src: 'blob' }))],
    apply: async (o, blob) => {
      if (o._src === 'cc') { const c = { ...o }; delete c._src; const i = state.files.findIndex(f => f.id === c.id); i < 0 ? state.files.push(c) : (state.files[i] = c); save(); return; }
      const cur = NFILES.find(f => f.id === o.id), c = { ...o, blob: blob || (cur && cur.blob) }; delete c._src; if (!c.blob) return;
      if (typeof dropUrl === 'function') dropUrl(c.id); const i = NFILES.findIndex(f => f.id === c.id); i < 0 ? NFILES.push(c) : (NFILES[i] = c); await NDB.put('files', c);
    },
    drop: async (id) => { if (state.files.some(f => f.id === id)) { state.files = state.files.filter(f => f.id !== id); save(); return; } if (typeof dropUrl === 'function') dropUrl(id); NFILES = NFILES.filter(f => f.id !== id); await NDB.del('files', id); } }
};
const syTitled = (o, kind) => { const c = { ...o, id: uid() }; if (kind === 'file') c.name = String(c.name || c.title || 'file').replace(/(\.[^.]*)?$/, ' (lokaal)$1'); else c.title = (c.title || '') + ' (lokaal)'; return c; };
async function syncNow(manual) {
  const ST = window.THP_SYNC_STORE;
  if (SYNC.running || !ST.uid() || !(window.THP_SB && THP_SB.isAdmin()) || (!manual && !syEnabled()) || !navigator.onLine) return;
  SYNC.running = true; SYNC.err = ''; SYNC.pushed = SYNC.pulled = 0; syPaint();
  try {
    const meta = syRead(), uidNow = ST.uid();
    if (meta.uid && meta.uid !== uidNow) { meta.seen = {}; } // other account on this device: start fresh (no tombstones)
    meta.uid = uidNow; const seen = meta.seen = meta.seen || {}, now = Date.now();
    const remote = new Map((await ST.pull()).map(r => [r.kind + ':' + r.id, r]));
    const rows = [], uploads = [], newSeen = {};
    for (const [kind, K] of Object.entries(SY_KINDS)) {
      if (!K.ok()) { Object.keys(seen).filter(k => k.startsWith(kind + ':')).forEach(k => { newSeen[k] = seen[k]; }); continue; }
      const local = new Map(K.list().map(o => [kind + ':' + o.id, o]));
      const seenK = Object.keys(seen).filter(k => k.startsWith(kind + ':')), missing = seenK.filter(k => !local.has(k)).length;
      const allowTomb = !(missing > 3 && missing >= seenK.length * 0.4); // many synced items gone at once → treat as data loss, not deletes
      const keys = new Set([...local.keys(), ...[...remote.keys()].filter(k => k.startsWith(kind + ':'))]);
      const starter = window.thpSeedGet ? (window.thpSeedGet()[kind] || {}) : {};
      for (const key of keys) {
        const L = local.get(key), R = remote.get(key), S = seen[key];
        /* v49: cloud heeft al rijen → ongewijzigde startersinhoud van een verse browser nooit pushen (dubbele rijen); lokaal opruimen */
        if (L && !R && !S && remote.size > 0 && Object.prototype.hasOwnProperty.call(starter, L.id) && (starter[L.id] ? window.thpSeedHash(L) === starter[L.id] : !L.updated)) { await K.drop(L.id); continue; }
        const Lh = L && syHash(syClean(L)), Rh = R && (R.data._h || syHash(syClean(R.data)));
        let Lt = L ? (L.updated || L.created || 0) : 0; if (L && S && Lh !== S.h && Lt <= S.u) Lt = now;
        const Rt = R ? (+R.data._u || Date.parse(R.updated_at) || 0) : 0;
        const push = (o, deleted = false) => { const data = { ...syClean(o), _u: deleted ? now : Lt, _h: deleted ? (Rh || '') : Lh }; const row = { owner_id: uidNow, id: o.id, kind, data, deleted, file_path: R && R.file_path || null };
          if (!deleted && kind === 'file' && o._src === 'blob' && o.blob && (!R || !R.file_path || R.data.size !== o.size || R.deleted)) uploads.push({ row, blob: o.blob, name: o.name });
          rows.push(row); newSeen[key] = { u: data._u, h: data._h }; };
        const pull = async o => { let blob = null; if (kind === 'file' && o._src === 'blob' && R.file_path) { const cur = L && L.blob; blob = cur && L.size === o.size ? cur : await ST.getBlob(R.file_path); }
          await K.apply({ ...syClean(o) }, blob); newSeen[key] = { u: Rt, h: Rh }; SYNC.pulled++; };
        if (L && !R) push(L);
        else if (L && R && !R.deleted) {
          if (Lh === Rh) newSeen[key] = { u: Math.max(Lt, Rt), h: Lh };
          else {
            const lc = !S || Lh !== S.h, rc = !S || Rh !== S.h;
            if (lc && !rc) push(L);
            else if (rc && !lc) await pull(R.data);
            else if (Lt >= Rt) push(L);
            else { const copy = syTitled(L, kind); await K.apply(copy, kind === 'file' ? L.blob : null); await pull(R.data); } // both changed, remote newer: keep a local copy first
          }
        } else if (L && R && R.deleted) {
          if (S && Lh === S.h && allowTomb) { await K.drop(L.id); SYNC.pulled++; } else push(L); // unchanged since sync → follow the delete; changed → local wins
        } else if (!L && R && !R.deleted) {
          if (S && allowTomb) push({ ...R.data, id: R.data.id || key.split(':').slice(1).join(':') }, true); // deleted here after sync started → soft tombstone
          else await pull(R.data);
        }
      }
    }
    for (const u of uploads) { const safe = String(u.name || 'file').replace(/[^\w.\- ]+/g, '_').slice(-120); u.row.file_path = `${uidNow}/sync/files/${u.row.id}/${safe}`; await ST.putBlob(u.row.file_path, u.blob); }
    if (rows.length) await ST.push(rows);
    SYNC.pushed = rows.length; meta.seen = newSeen; meta.last = SYNC.last = Date.now(); syWrite(meta);
    if (SYNC.pulled && typeof render === 'function') render();
  } catch (e) { SYNC.err = String(e && e.message || e); }
  SYNC.running = false; syPaint();
}
function syPaint() { const el = document.getElementById('syncStatus'); if (el) el.innerHTML = syncStatusHtml(); }
function syncStatusHtml() {
  const m = syRead(), last = SYNC.last || m.last;
  return SYNC.running ? '<span class="lz-spin sm"></span> Synchroniseren…' : SYNC.err ? `<span class="au-err">${esc(SYNC.err)}</span>` : last ? `✓ ${new Date(last).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${SYNC.pushed || SYNC.pulled ? ` · ↑${SYNC.pushed} ↓${SYNC.pulled}` : ''}` : '—';
}
function syncStart() {
  clearInterval(SYNC.timer); SYNC.timer = setInterval(() => { if (!document.hidden) syncNow(); }, 60000);
  const kick = () => { if ((typeof notesReady === 'undefined' || notesReady) && (typeof docsReady === 'undefined' || docsReady)) syncNow(); else setTimeout(kick, 500); };
  setTimeout(kick, 1500);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) syncNow(); });
window.addEventListener('online', () => syncNow());
window.THP_SYNC = { now: syncNow, start: syncStart, status: () => ({ ...SYNC, meta: syRead() }), enabled: syEnabled, setEnabled: on => { localStorage.setItem(SYNC_ON, on ? '1' : '0'); if (on) syncNow(true); } };
