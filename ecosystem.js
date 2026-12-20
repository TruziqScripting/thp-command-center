/* THP OS · Ecosystem: the members app and the widgets as sections of the Command Center.
   #/ecosystem (hub), #/ecosystem/members (Ledenapp: open, live version, admin views, phone preview), #/ecosystem/widgets (widget.js page).
   Members app URL stays /thp-members/ (same origin); nothing here changes auth. Admin data only via existing RPCs/RLS (counts, never content). */
'use strict';
const ECO = { ver: undefined, content: null, feed: null, busy: false };
const ECO_URL = new URL('../thp-members/', location.href).href;
const FIN_URL = new URL('../thp-finance/', location.href).href;
const ecoAdmin = () => !!(window.THP_SB && THP_SB.session && THP_SB.isAdmin());
const ecoTile = (href, icon, label, sub, o = {}) => `<a class="thp-tile${o.wide ? ' thp-tile--wide' : ''}" href="${href}"${o.ext ? ' target="_blank" rel="noopener"' : ''}${o.id ? ` data-eco="${o.id}"` : ''}><span class="thp-tile__icon">${ic(icon)}</span><span class="thp-tile__label">${esc(label)}</span>${sub ? `<span class="thp-tile__sub">${esc(sub)}</span>` : ''}${o.wide ? `<span class="ht-go">${ic('chev')}</span>` : ''}</a>`;
async function ecoVersion() {
  if (ECO.ver !== undefined) return; ECO.ver = null;
  try { const r = await fetch(ECO_URL + 'config.js', { cache: 'no-store' }), t = r.ok ? await r.text() : ''; const m = t.match(/version:\s*['"](\d+)['"]/); ECO.ver = m ? m[1] : ''; } catch (e) { ECO.ver = ''; }
  render();
}
async function ecoLoad() {
  if (ECO.busy || !ecoAdmin() || !navigator.onLine) return; ECO.busy = true;
  if (typeof ldLoad === 'function') ldLoad();
  const n = (rows, f) => (rows || []).filter(f).length;
  try { const r = await THP_SB.rest('content_items?select=status&limit=2000'); ECO.content = { draft: n(r, x => x.status === 'draft'), approved: n(r, x => x.status === 'approved'), published: n(r, x => x.status === 'published') }; } catch (e) { ECO.content = ECO.content || false; }
  try { const r = await THP_SB.rest('feed_posts?select=id,hidden,announcement&limit=2000'); ECO.feed = { posts: r.length, ann: n(r, x => x.announcement), hidden: n(r, x => x.hidden) }; } catch (e) { ECO.feed = ECO.feed || false; }
  render();
}
const ecoVerTxt = () => ECO.ver ? 'Live' : ECO.ver === '' ? 'Offline' : '…';
function ecoHub() {
  ecoVersion();
  const st = typeof LD !== 'undefined' && LD.stats, wg = (() => { try { return JSON.parse(localStorage.getItem('thp-widget-v1') || '{}').on; } catch (e) { return false; } })();
  return `<div class="page-head app-head"><h1 class="h1">Ecosysteem</h1></div><div class="thp-grid eco-grid fill12" data-r2="1" data-r3="0" data-r4="1">
    ${ecoTile('#/ecosystem/members', 'users', 'Ledenapp', [ecoVerTxt(), st && st.members != null ? st.members + ' leden' : ''].filter(Boolean).join(', '))}
    ${ecoTile('#/ecosystem/widgets', 'phone', 'Widgets', '3 widgets' + (wg ? ', sync aan' : ''))}
    ${ecoTile('#/leden', 'users', 'Leden', 'Admin')}
    ${ecoTile('#/leden/feed', 'feed', 'Feed', 'Updates')}
    ${ecoTile('#/chat', 'chat', 'Chat', typeof chUnread === 'function' && chUnread() ? chUnread() + ' nieuw' : 'Leden en leader')}
    ${ecoTile('#/website', 'layers', 'Website manager', typeof WS !== 'undefined' && WS.newN ? WS.newN + ' nieuw' : 'Apply Now', { id: 'website' })}
    ${ecoTile(typeof SITE_URL !== 'undefined' ? SITE_URL : 'https://truziqscripting.github.io/thp-website/', 'globe', 'Website', 'Live', { ext: true })}
    ${ecoTile(FIN_URL, 'db', 'THP Finance', 'Live', { ext: true })}
    ${ecoTile(typeof dashNotion === 'function' ? dashNotion() : 'https://app.notion.com/', 'doc', 'Notion', 'Roadmap', { ext: true })}</div>`;
}
function ecoMembers() {
  ecoVersion(); const adm = ecoAdmin(); if (adm && ECO.content === null && !ECO.busy) ecoLoad();
  const L = typeof LD !== 'undefined' ? LD : {}, s = L.stats || {}, c = ECO.content, f = ECO.feed, dash = '–';
  const dels = (L.members || []).filter(m => m.deletion_requested_at).length;
  return `<div class="page-head app-head"><div class="eyebrow">${ic('layers')} Ecosysteem</div><h1 class="h1">Ledenapp</h1></div>
    <div class="thp-grid eco-grid">${ecoTile(ECO_URL, 'link', 'Open ledenapp', ecoVerTxt(), { wide: true, ext: true, id: 'open' })}</div>
    ${adm && typeof ldKpi === 'function' ? ldKpi() : ''}
    <div class="hub-sec"><span>Beheer</span></div><div class="thp-grid eco-grid">
      ${ecoTile('#/leden', 'users', 'Leden', s.members != null ? s.members + ' leden' : '')}
      ${ecoTile('#/leden/feed', 'layers', 'Feed', f ? `${f.ann} aankondiging${f.ann === 1 ? '' : 'en'}` : '')}
      ${ecoTile('#/leden/mod', 'quality', 'Moderatie', f ? `${f.hidden} verborgen` : '')}
      ${ecoTile('#/leden/del', 'trash', 'Verzoeken', adm && L.members ? String(dels) : '')}
      ${ecoTile('#/m/14/push', 'bell', 'Pushbericht', '')}
      ${ecoTile('#/academy/courses', 'academy', 'Courses', '')}</div>
    <div class="hub-sec"><span>Content</span></div><section class="card eco-content"><div class="tc-stats">
      <div class="ts"><b>${c ? c.draft : dash}</b><span>Concept</span></div><div class="ts"><b>${c ? c.approved : dash}</b><span>Goedgekeurd</span></div><div class="ts"><b>${c ? c.published : dash}</b><span>Gepubliceerd</span></div></div></section>
    <div class="hub-sec"><span>Voorbeeld</span></div><div class="thp-grid eco-grid">${ecoTile('#/ecosystem/members/preview', 'phone', 'Telefoonweergave', '390 × 844', { wide: true, id: 'preview' })}</div>`;
}
function ecoPreview() {
  return `<div class="page-head app-head"><h1 class="h1">Telefoonweergave</h1></div>
    <div class="eco-phone"><iframe src="${esc(ECO_URL)}" title="THP Members" width="390" height="844" loading="lazy" referrerpolicy="same-origin"></iframe></div>
    <div class="btn-row"><a class="btn-outline btn-sm" href="${esc(ECO_URL)}" target="_blank" rel="noopener">${ic('link')} Open</a></div>`;
}
function viewEco() {
  const h = location.hash;
  if (/^#\/ecosystem\/members\/preview/.test(h)) return ecoPreview();
  if (/^#\/ecosystem\/members/.test(h)) return ecoMembers();
  return ecoHub();
}
if (window.THP_SB) THP_SB.onChange(() => { ECO.content = null; ECO.feed = null; });
