/* THP Brand Kit: viewer + admin editor on kb_docs (single source: Master Overview V3). Grouped by category, markdown rendered
   escaped + sanitized (no raw HTML), structured data from data jsonb, pointer rows ({source|quotes_ref}) read the referenced table. */
'use strict';
const BK = { rows: null, err: '', busy: false, quotes: null, edit: null, msg: '' };
const BK_CACHE = 'thp-kb-cache-v1';
const BK_CATS = [['brand', 'Brand'], ['pillars', 'Pijlers'], ['academy', 'Academy'], ['ranks', 'Levels'], ['voice', 'Stem & taal'], ['visual', 'Visueel'], ['product', 'Product'], ['ops', 'Operations'], ['other', 'Overig']];
const BK_TOKENS = { colors: [['Black', '#000000'], ['White', '#FFFFFF'], ['Light grey', '#F2F2F2'], ['Dark grey', '#1C1C1C']], fonts: [['Clash Display', 'Headings', 'var(--display)'], ['Urbanist', 'Body', 'var(--body)']] };
const BK_LOGOS = [['thp-mark', 'Mark'], ['thp-mark-wordmark', 'Mark + wordmark'], ['thp-wordmark-stacked', 'Wordmark gestapeld'], ['thp-wordmark-horizontal', 'Wordmark horizontaal']];
const BK_LG = 'assets/brand/logos/';
const bkLogosHtml = () => `<div class="hub-sec"><span>Logo's</span><small>${BK_LOGOS.length}</small></div><section class="bk-lg">${BK_LOGOS.map(([f, n]) => `<div class="bk-lgc" data-logo="${f}">
  <div class="bk-lgp"><span class="on-b"><img src="${BK_LG}${f}-white.svg" alt="${esc(n)} wit"></span><span class="on-w"><img src="${BK_LG}${f}-black.svg" alt="${esc(n)} zwart"></span></div>
  <div class="bk-lgm"><b>${esc(n)}</b>${[['white.svg', 'SVG wit'], ['black.svg', 'SVG zwart'], ['current.svg', 'SVG currentColor'], ['white.png', 'PNG wit'], ['black.png', 'PNG zwart']].map(([v, l]) => `<a href="${BK_LG}${f}-${v}" download="${f}-${v}">${l}</a>`).join('')}</div></div>`).join('')}</section>`;
const bkSignedIn = () => !!(window.THP_SB && THP_SB.session && THP_SB.isAdmin());
async function bkLoad(force) {
  if (BK.busy || (BK.rows && !force)) return;
  if (!BK.rows) { try { BK.rows = JSON.parse(localStorage.getItem(BK_CACHE)) || null; } catch (e) {} }
  if (!bkSignedIn() || !navigator.onLine) { BK.rows = BK.rows || []; return; }
  BK.busy = true;
  try { BK.rows = (await THP_SB.rest('kb_docs?select=slug,category,title,body,data,visibility,version,sort,updated_at&order=category.asc,sort.asc,title.asc')).filter(r => !/^notion-roadmap/.test(r.slug)); BK.err = ''; try { localStorage.setItem(BK_CACHE, JSON.stringify(BK.rows)); } catch (e) {} }
  catch (e) { BK.err = e.message; BK.rows = BK.rows || []; }
  BK.busy = false; render();
}
async function bkQuotes() {
  if (BK.quotes) return BK.quotes;
  try { if (!bkSignedIn()) throw 0; const r = await THP_SB.rest('daily_pulse_quotes?select=no,theme_en,theme_nl,text_en,text_nl&order=no.asc'); if (!r || !r.length) throw 0; BK.quotes = r.map(q => ({ no: q.no, theme: q.theme_en, en: q.text_en, nl: q.text_nl, src: 'daily_pulse_quotes' })); }
  catch (e) { try { const j = await (await fetch('widget/src/quotes.json')).json(); BK.quotes = j.map((q, i) => ({ no: i + 1, theme: q[0], en: q[1], nl: q[2], src: 'bundled' })); } catch (er) { BK.quotes = []; } }
  render(); return BK.quotes;
}
const bkMd = md => { const h = typeof mdToHtml === 'function' ? mdToHtml(String(md || '')) : `<p>${esc(md || '')}</p>`; return typeof docSanitize === 'function' ? docSanitize(h) : h; };
const bkBadges = r => `${r.data && r.data.status === 'planned' ? badge('Gepland', 'grey') : r.data && r.data.status === 'in_development' ? badge('In ontwikkeling', 'grey') : ''}${r.visibility === 'admin' ? badge('admin', 'white') : badge('members')}<span class="bk-v">v${esc(r.version || 1)}</span>`;
/* generic structured data → HTML */
function bkVal(v, k) {
  if (v == null || v === '') return '<span class="bk-none">Nog niet vastgelegd</span>';
  if (Array.isArray(v)) {
    if (!v.length) return '<span class="bk-none">—</span>';
    if (v.every(x => typeof x !== 'object')) return `<div class="bk-chips">${v.map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div>`;
    return `<ol class="bk-ol">${v.map(o => `<li><b>${esc(o.name || o.title || o.key || '')}</b>${['line', 'focus', 'domain', 'type', 'duration'].filter(f => o[f]).map(f => ` <span class="hint">· ${esc(o[f])}</span>`).join('')}${Array.isArray(o.modules) ? `<div class="bk-chips">${o.modules.map(m => `<span class="tag">${esc(typeof m === 'object' ? m.name : m)}</span>`).join('')}</div>` : ''}</li>`).join('')}</ol>`;
  }
  if (typeof v === 'object') return `<dl class="bk-dl">${Object.entries(v).map(([a, b]) => `<dt>${esc(a.replace(/_/g, ' '))}</dt><dd>${typeof b === 'object' && b ? bkVal(b) : esc(b)}</dd>`).join('')}</dl>`;
  return esc(v);
}
function bkVisual(d) {
  const cols = Array.isArray(d.colors) && d.colors.length ? d.colors.map(c => typeof c === 'string' ? [c, c] : [c.name || c.hex, c.hex || c.value]) : BK_TOKENS.colors;
  const fonts = Array.isArray(d.fonts) && d.fonts.length ? d.fonts.map(f => typeof f === 'string' ? [f, '', `'${f}'`] : [f.name, f.use || f.role || '', `'${f.name}'`]) : BK_TOKENS.fonts;
  const safe = c => /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : 'transparent';
  return `<div class="bk-sec"><div class="eyebrow">Kleuren${d.colors ? '' : ' · brand tokens'}</div><div class="bk-sw">${cols.map(([n, h]) => `<div class="bk-swc"><i style="background:${safe(h)}"></i><b>${esc(n)}</b><small>${esc(h)}</small></div>`).join('')}</div></div>
    <div class="bk-sec"><div class="eyebrow">Fonts${d.fonts ? '' : ' · brand tokens'}</div>${fonts.map(([n, u, ff]) => `<div class="bk-font"><span style="font-family:${String(ff).replace(/[^\w '(),-]/g, '')}">Feel the Pulse</span><small>${esc(n)}${u ? ' · ' + esc(u) : ''}</small></div>`).join('')}</div>
    <div class="bk-sec"><div class="eyebrow">Logo's</div>${Array.isArray(d.logos) && d.logos.length ? `<div class="bk-chips">${d.logos.map(l => `<span class="tag">${esc(typeof l === 'object' ? l.name || l.path : l)}</span>`).join('')}</div>` : `<div class="bk-logos"><span class="logo top-mark"></span><span class="logo logo-wordmark top-word"></span></div>`}</div>`;
}
function bkQuotesHtml() {
  if (!BK.quotes) { bkQuotes(); return '<div class="empty">Laden…</div>'; }
  if (!BK.quotes.length) return '<div class="empty">Geen quotes</div>';
  return `<div class="hint bk-src">${BK.quotes[0].src === 'daily_pulse_quotes' ? 'daily_pulse_quotes' : 'Widget-quotes'} · ${BK.quotes.length}</div><ol class="bk-q">${BK.quotes.map(q => `<li><small>${esc(q.theme || '')}</small><b>${esc(q.en)}</b><span>${esc(q.nl || '')}</span></li>`).join('')}</ol>`;
}
function bkDetail(slug) {
  const r = (BK.rows || []).find(x => x.slug === slug);
  if (!r) return `<div class="page-head"><h1 class="h1">Brand Kit</h1></div><div class="card card-pad"><div class="empty">${BK.rows ? 'Niet gevonden' : 'Laden…'}</div></div>`;
  const d = r.data || {}, isPtr = d.source === 'daily_pulse_quotes' || r.slug === 'official-quotes' || (d.quotes_ref && r.category === 'voice' && !r.body);
  if (BK.edit === slug) return bkEditForm(r);
  const skip = new Set(['source', 'status', 'status_note', 'quotes_ref', 'colors', 'fonts', 'logos']);
  const rest = Object.entries(d).filter(([k]) => !skip.has(k));
  return `<div class="page-head ld-top"><h1 class="h1">${esc(r.title)}</h1>${bkSignedIn() ? `<span class="ld-tb"><button type="button" class="icon-btn" data-bk="edit" data-slug="${esc(r.slug)}" aria-label="Bewerken">${ic('edit')}</button></span>` : ''}</div>
    <div class="bk-meta">${bkBadges(r)}${d.status_note ? `<span class="hint">${esc(d.status_note)}</span>` : ''}</div>
    ${r.body ? `<section class="card card-pad bk-body doc-body">${bkMd(r.body)}</section>` : ''}
    ${r.category === 'visual' ? `<section class="card card-pad">${bkVisual(d)}</section>` : ''}
    ${rest.length ? `<section class="card card-pad">${rest.map(([k, v]) => `<div class="bk-sec"><div class="eyebrow">${esc(k.replace(/_/g, ' '))}</div>${bkVal(v, k)}</div>`).join('')}</section>` : ''}
    ${isPtr || d.quotes_ref ? `<section class="card card-pad"><div class="eyebrow">Official quotes</div>${bkQuotesHtml()}</section>` : ''}`;
}
function bkEditForm(r) {
  return `<div class="page-head"><h1 class="h1">${esc(r.title)}</h1></div><form class="card card-pad bk-edit" data-bkform data-slug="${esc(r.slug)}">
    <label class="au-f"><span>Titel</span><input name="title" value="${esc(r.title)}" required maxlength="200"></label>
    <label class="au-f"><span>Zichtbaarheid</span><select name="visibility"><option value="members"${r.visibility !== 'admin' ? ' selected' : ''}>members</option><option value="admin"${r.visibility === 'admin' ? ' selected' : ''}>admin</option></select></label>
    <label class="au-f"><span>Tekst (markdown)</span><textarea name="body" rows="14">${esc(r.body || '')}</textarea></label>
    <label class="au-f"><span>Data (JSON)</span><textarea name="data" rows="8" spellcheck="false">${esc(JSON.stringify(r.data || {}, null, 2))}</textarea></label>
    <p class="ld-msg err">${esc(BK.msg)}</p>
    <div class="form-acts"><button type="button" class="btn-outline" data-bk="cancel">Annuleren</button><span class="spacer"></span><button class="btn-primary">${ic('check')} Opslaan · v${(r.version || 1) + 1}</button></div></form>`;
}
function viewBrand() {
  bkLoad();
  const m = location.hash.match(/^#\/brand\/([\w-]+)/); if (m) return bkDetail(m[1]);
  const rows = BK.rows || [], known = new Set(BK_CATS.map(c => c[0]));
  const groups = BK_CATS.map(([k, l]) => [l, rows.filter(r => (known.has(r.category) ? r.category : 'other') === k)]).filter(g => g[1].length);
  return `<div class="page-head ld-top"><h1 class="h1">Brand Kit</h1><span class="ld-tb">${bkSignedIn() ? `<button type="button" class="icon-btn" data-bk="refresh" aria-label="Vernieuwen">${ic('refresh')}</button>` : ''}</span></div>
    ${bkLogosHtml()}
    ${BK.err ? `<p class="au-err" role="alert">${esc(BK.err)}</p>` : ''}
    ${!rows.length ? (bkSignedIn() ? `<div class="card card-pad"><div class="empty">${BK.busy || !BK.rows ? 'Laden…' : 'Nog geen documenten'}</div></div>` : (typeof authForm === 'function' ? authForm('Brand Kit') : '')) :
      groups.map(([l, list]) => `<div class="hub-sec"><span>${esc(l)}</span><small>${list.length}</small></div><section class="set-list bk-list">${list.map(r => `<a class="set-row" href="#/brand/${esc(r.slug)}"><span class="set-l">${esc(r.title)}</span><span class="set-v">${bkBadges(r)}</span><span class="set-ch">${ic('chev')}</span></a>`).join('')}</section>`).join('')}`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-bk]'); if (!b) return;
  const a = b.dataset.bk;
  if (a === 'refresh') { BK.quotes = null; bkLoad(true); }
  else if (a === 'edit') { BK.edit = b.dataset.slug; BK.msg = ''; render(); }
  else if (a === 'cancel') { BK.edit = null; render(); }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-bkform]'); if (!f) return;
  e.preventDefault();
  const r = (BK.rows || []).find(x => x.slug === f.dataset.slug); if (!r) return;
  let data; try { data = JSON.parse(f.data.value || '{}'); } catch (er) { BK.msg = 'Data is geen geldige JSON.'; return render(); }
  const body = { title: f.title.value.trim(), visibility: f.visibility.value === 'admin' ? 'admin' : 'members', body: f.body.value, data, version: (r.version || 1) + 1 };
  try {
    const out = await THP_SB.rest('kb_docs?slug=eq.' + encodeURIComponent(r.slug) + '&version=eq.' + (r.version || 1), { method: 'PATCH', body, prefer: 'return=representation' });
    if (!out || !out.length) throw new Error('Niet opgeslagen: iemand anders heeft dit document gewijzigd (vernieuw) of er zijn geen schrijfrechten.');
    Object.assign(r, out[0]); BK.edit = null; BK.msg = ''; try { localStorage.setItem(BK_CACHE, JSON.stringify(BK.rows)); } catch (er) {}
    THP.ui.toast('Opgeslagen · v' + r.version, { type: 'ok' }); render();
  } catch (er) { BK.msg = er.message; render(); }
});
if (window.THP_SB) THP_SB.onChange(s => { BK.rows = null; BK.quotes = null; if (!s) try { localStorage.removeItem(BK_CACHE); } catch (e) {} });
