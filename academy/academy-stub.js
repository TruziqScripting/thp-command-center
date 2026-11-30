/* THP Academy · stub voor THP OS (altijd geladen, klein). Registreert één "Academy"-tegel, de route #/academy/*,
   de Werkwijze-sectie en de host-koppeling. De tools (academy.min.js + .min.css) laden pas bij het eerste bezoek. */
'use strict';
/* Host-adapter: het ENIGE contactpunt tussen de Academy-tools en de app. Een andere app (bijv. het ledenplatform)
   definieert vóór academy.min.js zijn eigen window.ACADEMY_HOST met dezelfde velden (zie README › Storage-adapter). */
var ACADEMY_HOST = window.ACADEMY_HOST || {
  store: { load: () => state.academy, save: a => { state.academy = a; save(); } }, // standaard: Command Center-opslag (localStorage)
  render: () => render(), modal: () => document.getElementById('modal'),
  ic, esc, uid, badge, icons: o => Object.assign(ICON, o)
};
const AC_V = 46, AC_BASE = 'academy/';
let acLoading = 0;
function acLoad() {
  if (acLoading) return; acLoading = 1;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `${AC_BASE}academy.min.css?v=${AC_V}`; document.head.append(l);
  const s = document.createElement('script'); s.src = `${AC_BASE}academy.min.js?v=${AC_V}`;
  s.onload = () => render(); s.onerror = () => { acLoading = 2; render(); }; document.head.append(s);
}
function acRoute(mod) {
  if (window.ACADEMY) return ACADEMY.view(mod);
  acLoad();
  return `<div class="page-head app-head"><h1 class="h1">THP Academy</h1></div><p class="empty">${acLoading === 2 ? 'Kon THP Academy niet laden. <a href="#/home">Home</a>' : 'Laden…'}</p>`;
}
/* Voor Pulse AI e.d.: Academy-data (leeg zolang de tools niet geladen zijn) */
const acData = () => window.ACADEMY ? ACADEMY.data() : { maps: [], moments: [], triggers: [], shocks: [], stories: [], daily: {}, chall: { status: {}, custom: [], hidden: [] } };
/* Eén Home-tegel "Academy" + 7 sub-tools (parent: 'academy' → niet op Home/menu, terug = Academy) */
[['academy', 'THP Academy', 'academy', ''], ['ac-map', 'Pulse Mapping', 'acmap', 'map'], ['ac-chal', 'Challenges', 'acchal', 'challenges'], ['ac-time', 'Moment Timeline', 'actime', 'timeline'],
  ['ac-trig', 'Pulse Trigger Journal', 'actrig', 'triggers'], ['ac-shock', 'Shock Breakdown Template', 'acshock', 'shock'], ['ac-story', 'Story Reflection Page', 'acstory', 'story'], ['ac-daily', 'Daily Reflection', 'acday', 'daily']].forEach(([id, name, icon, k]) => {
  if (!THP_APPS.some(a => a.id === id)) THP_APPS.push({ id, name, icon, category: 'addon', entry: 'acRoute', route: '#/academy' + (k && '/' + k), match: k ? new RegExp(`^#\\/academy\\/${k}(\\/|$)`) : /^#\/academy\/?$/, desc: name,
    ...(k ? { parent: 'academy' } : { line: () => { const a = state.academy || {}, n = Object.values((a.chall || {}).status || {}).filter(s => s.s === 'Voltooid').length, d = (((a.daily || {})[new Date().toLocaleDateString('sv')] || {}).a || []).some(x => String(x || '').trim());
      return [n && `${n} challenge${n === 1 ? '' : 's'} voltooid`, d && 'vandaag ✓'].filter(Boolean).join(' · '); } }) });
});
/* Terugknop op detailpagina's (map/<id>, shock/<id>, story/<id>, daily/<datum>): naar de lijst van de tool */
if (typeof osAfterRender === 'function') {
  const _ar = osAfterRender;
  osAfterRender = function (mod) { // eslint-disable-line no-global-assign
    _ar(mod);
    const m = location.hash.match(/^#\/academy\/(map|shock|story|daily)\/[^/]/), b = document.querySelector('#app .app-back');
    if (m && b) { const ap = THP_APPS.find(a => a.route === '#/academy/' + m[1]); b.href = ap.route; b.querySelector('span').textContent = ap.name; }
  };
}
const ACADEMY_WW = () => ({ id: 'academy', icon: 'academy', title: 'THP Academy · THP Tools', body: `<ul class="ww-ul">
  <li>De <b>THP Academy</b>-tegel op Home opent twee secties: <b>Courses</b> en <b>THP Tools</b> (de 7 tools). De tools laden pas bij het eerste bezoek.</li>
  <li><b>01 Pulse Mapping</b>: een map per onderwerp met gedachten (●), gevoelens, ervaringen (■) en patronen (◆). De grootte is de intensiteit. Sleep punten om ze te ordenen. Met <b>Verbinden</b> tik je twee punten aan om ze te koppelen; nog een keer tikken ontkoppelt. Tik een punt om het te bewerken.</li>
  <li><b>02 Challenges</b>: comfortzone-opdrachten in categorieën en 3 niveaus. Status Nieuw → Bezig → Voltooid (of Overgeslagen), met een reflectie. <b>Verras me</b> kiest een nieuwe challenge. Je kunt eigen challenges toevoegen en standaard-challenges verbergen of terugzetten.</li>
  <li><b>03 Moment Timeline</b>: momenten met datum, soort (Moment, Shock, Verandering, Mijlpaal, Inzicht), impact van −5 tot +5 en een les, plus een impactcurve. <b>Reflecteer</b> maakt er een Story Reflection van; bij een Shock-moment maakt <b>Ontleed</b> er een Shock Breakdown van.</li>
  <li><b>04 Pulse Trigger Journal</b>: trigger, emoties, intensiteit (0–10), gedachte, reactie, lichaam, patroon, behoefte en een alternatieve reactie. Met inzichten, zoeken en filteren op emotie.</li>
  <li><b>05 Shock Breakdown Template</b>: ontleed een shockmoment in 5 vragen: wat er gebeurde, wat je lichaam voelde, wat er in je hoofd gebeurde, wat er sindsdien veranderde en wat je jezelf nu in dat moment zou zeggen. Wordt automatisch opgeslagen en kan aan een moment gekoppeld worden. <b>Wat ik mezelf nu zeg</b> verzamelt die zinnen.</li>
  <li><b>06 Story Reflection Page</b>: 7 stappen van ervaring naar les en actie. Wordt automatisch opgeslagen en kan aan een moment gekoppeld worden. <b>Mijn lessen</b> verzamelt alle lessen.</li>
  <li><b>07 Daily Reflection</b>: elke dag een tekst met drie vragen. Op dezelfde datum ziet iedereen dezelfde tekst. Antwoorden worden per dag opgeslagen, met een reeks, favorieten en een archief.</li>
  <li>Alle THP Tools-data staat op dit apparaat en gaat mee in <b>Export / Import JSON</b>.</li></ul>` });
