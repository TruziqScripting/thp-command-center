/* THP Werkwijze: all explanations of how the app works, in ONE place (v30).
   Route #/werkwijze (optionally #/werkwijze/<section> to open one section). Opened from ☰ and Settings. */
'use strict';
const WW_FLOW = (list, kind) => `<div class="flow">${list.map(s => kind ? badge(s, (typeof KIND !== 'undefined' && KIND[s]) || 'grey') : badge(s)).join(`<span class="arrow">${ic('chev')}</span>`)}</div>`;
const WW_UL = items => `<ul class="ww-ul">${items.map(x => `<li>${x}</li>`).join('')}</ul>`;
const WW_SECTIONS = () => [
  { id: 'home', icon: 'apps', title: 'Home', body: WW_UL([
    'Home is het startscherm met al je apps. Tik op een tegel om de app te openen.',
    'Home heeft twee secties: <b>Apps</b> (Command Center, Docs, Tasks, Files, Widget, Settings) en <b>Add-ons</b> (Notes, Pulse AI, Converter, Downloader, THP Academy). Nieuwe apps komen automatisch in de juiste sectie.',
    'Bovenaan staan de datum en je live cijfers: open taken, te laat of vandaag, notes en docs. Tik op een cijfer om die lijst te openen.',
    '<b>Edit</b>: sleep ≡ of gebruik ↑ ↓ om de volgorde binnen een sectie te wijzigen. Zet een app uit om hem van Home te verbergen — hij blijft in het ☰ menu. <b>Reset to default</b> zet alles terug.',
    'Kleine regels onder een tegel zijn live waarden (bijv. aantal notes, “Sync on”).']) },
  { id: 'app', icon: 'phone', title: 'App-gedrag', body: WW_UL([
    'Onderbalk: Home · Dashboard · New (nieuwe taak, note, doc …) · Tasks · Notes.',
    '☰ menu: alle apps, alle 15 modules en deze Werkwijze.',
    '‹ linksboven gaat terug naar het vorige niveau (bijv. Converter-tool → Converter, module → Dashboard).',
    'De app gedraagt zich als een echte app: niet in- of uitzoomen, geen tekstselectie of pop-upmenu buiten invoervelden. In tekstvelden en de editor kun je wel selecteren en kopiëren.',
    'Installeren: open de site in Safari → Deel → <b>Zet op beginscherm</b>. Werkt daarna ook offline en werkt zichzelf automatisch bij.',
    'Alles (taken, notes, docs, bestanden) staat alleen op dit apparaat, in de browseropslag van de app.']) },
  { id: 'cc', icon: 'cc', title: 'Command Center · Dashboard', body: WW_UL([
    'Vandaag-kaart: cijfers, taken die vandaag of te laat zijn en de aantallen per status; tik op een status om de takenlijst gefilterd te openen.',
    'Modules: snelle toegang tot module 01–14. Bij de vier pijlers (03–06) staat het aantal gekoppelde taken & projecten. Daaronder je recente notes.',
    'System: de 9 databases met het aantal records.']) +
    `<div class="principle dash-pr">ONE <span>COMMAND CENTER</span> · ONE <span>KNOWLEDGE BASE</span> · ONE <span>CONNECTED ECOSYSTEM</span></div>` },
  { id: 'modules', icon: 'grid', title: 'De 15 modules', body: `<div class="ww-mods">${MODULES.map(m => { const db = m.db ? dbById(m.db) : null; return `<div class="ww-mod"><b>${m.id} · ${esc(m.name)}</b><small>${esc(m.fn)}${db ? ` · ${esc(db.name)} (${esc(db.stores)})` : ''}</small><p>${esc(m.desc)}</p></div>`; }).join('')}</div>` },
  { id: 'flows', icon: 'layers', title: 'Workflows', body: `<div class="ww-flow"><b>Taken</b>${WW_FLOW(TASK_STATUSES, true)}</div>
    <div class="ww-flow"><b>Informatie (Knowledge)</b>${WW_FLOW(INFO_STATUSES)}</div>
    <div class="ww-flow"><b>Projecten</b>${WW_FLOW(PROJECT_STATUSES)}</div>
    <div class="ww-flow"><b>Bestandscategorieën</b><div class="flow">${FILE_CATS.map(s => badge(s)).join('')}</div></div>` },
  { id: 'notes', icon: 'note', title: 'Notes', body: WW_UL([
    '<b>Nieuw</b> (+): kies <b>New task</b> of <b>New note</b>. Het formulier opent als blad onderaan en schuift mee boven het toetsenbord; de knop onderin (<b>Add task</b> / <b>Save</b>) blijft altijd zichtbaar. Bij een taak deel je hem of zet je de deadline in je agenda (.ics) met de knoppen bovenin.',
    'Schrijf notes met foto’s, PDF’s en andere bestanden (<b>Attach</b>). Alles staat alleen op dit apparaat.',
    'Koppel een note aan een taak, project of module. Een lege note wordt bij sluiten automatisch weggegooid.',
    'Lijst of raster: wissel met de knop rechtsboven; je keuze wordt onthouden.',
    'Tik op een note voor de preview (alleen lezen); <b>Edit</b> om te bewerken.']) },
  { id: 'docs', icon: 'doc', title: 'Docs & preview', body: WW_UL([
    'Docs is voor alles wat officieel is: THP Knowledge, handleidingen, briefs en je Content Library.',
    'THP Knowledge (merk, pijlers, structuur, workflows) staat in de map <b>THP Knowledge</b> in Docs. De Knowledge Center-module (10) houdt losse entries met status bij.',
    'Exporteren: <b>PDF</b> via Afdrukken → Bewaar als PDF; <b>Web page (.html)</b> inclusief afbeeldingen; Word en Markdown.',
    'Preview: swipe of gebruik ← → voor het volgende/vorige document of note. Knoppen: sluiten, delen/exporteren, bewerken. Bijlagen staan onderaan.']) },
  { id: 'files', icon: 'files', title: 'Files', body: WW_UL([
    'Files toont alle opgeslagen bestanden uit notes, docs, de Converter en de Downloader, plus het bestandsregister (links & metadata).',
    '✎ Bewerken: naam, categorie, tags (komma-gescheiden), beschrijving, of het bestand vervangen — naam, tags en koppelingen blijven behouden.',
    'Verwijderen vraagt altijd om bevestiging. Hangt een bestand aan een note of doc, dan krijg je een waarschuwing en wordt het daar ontkoppeld.',
    '<b>Select</b>: meerdere bestanden tegelijk verplaatsen naar een categorie of verwijderen.',
    '<b>Hernoemen</b>: tik op de bestandsnaam of op ✎ (pen) en typ de nieuwe naam; de extensie staat in een apart vakje en blijft behouden tenzij je hem zelf wijzigt. Enter of ergens anders tikken = opslaan, Esc = annuleren. Ook bij bijlagen in Notes, Docs en de preview staat een pen-knop. Een bestand bestaat maar één keer: de nieuwe naam geldt overal waar het gekoppeld is.']) },
  { id: 'convert', icon: 'convert', title: 'Converter', body: WW_UL([
    'Converteer en maak bestanden op je telefoon. Er wordt niets geüpload — bestanden blijven op dit apparaat.',
    'Afbeeldingen, PDF, documenten en MP4 → MP3 werken offline na de eerste keer laden.',
    'Resultaten kun je downloaden of opslaan in Files. De naam van elk resultaat is direct aan te passen (ook na opslaan: het bestand in Files wordt mee hernoemd).']) +
    `<div class="ww-mods">${(typeof CV_TOOLS !== 'undefined' ? CV_TOOLS : []).map(t => `<div class="ww-mod"><b>${esc(t.name)}</b><p>${esc(t.sub || '')}</p></div>`).join('')}</div>` +
    WW_UL([
      '<b>Afbeeldingen</b>: HEIC (iPhone-foto’s) opent in Safari op iPhone/Mac; andere browsers kunnen HEIC niet lezen.',
      '<b>PDF → afbeeldingen</b>: gebruikt pdf.js (eenmalig geladen, ~1 MB).',
      '<b>Audio</b>: MP3 en WAV worden op je telefoon gemaakt zonder de grote engine. Heel lange bestanden (meer dan ~30 min) kunnen te groot zijn voor het iPhone-geheugen.',
      '<b>Video-tools</b>: de eerste keer wordt de ffmpeg-engine gedownload (~32 MB, daarna gecachet). Liefst via wifi; houd video’s kort (onder ~100 MB). Eén minuut 720p duurt ongeveer 1–3 minuten op een recente iPhone.',
      '<b>Documenten</b>: Word-bestanden bevatten tekst, koppen, vet/cursief, lijsten en tabellen (geen afbeeldingen).']) },
  { id: 'dl', icon: 'dl', title: 'Downloader', body: `<p class="ww-p"><b>Alleen voor je eigen content of content waarvoor je toestemming hebt.</b> Respecteer auteursrecht en de regels van elk platform.</p>` +
    WW_UL([
      'Plak een link en tik op <b>Check link</b>. Elk beschikbaar bestand krijgt een eigen <b>Download</b>-knop; het bestand komt direct in <b>Files</b> (categorie Media). Daarna kun je het ook op je toestel bewaren (<b>Save to device</b>) of van een video een MP3 maken (<b>Make MP3</b>).',
      'Directe links (.mp4, .mp3, .jpg …) geven het volledige bestand (tot 100 MB). Platforms die bestanden zelf openbaar aanbieden (X-foto’s, Pinterest, Imgur, Reddit-media) geven het echte bestand. Bij YouTube, TikTok, Instagram, Facebook, Vimeo en SoundCloud staat <b>Video niet beschikbaar</b>: je krijgt de thumbnail/cover als JPG. Bij Spotify (nummer, album, playlist, artiest, podcast) staat <b>Audio niet beschikbaar</b> (DRM): je krijgt titel, artiest en de cover art als JPG; <b>Content Library</b> maakt een doc met link en Spotify-player. Er wordt geen beveiliging omzeild.',
      'Reddit-video’s worden door Reddit los aangeboden: video zonder geluid en een apart audiospoor.',
      'Bestandsnaam: het naamveld boven de bestanden is vooraf ingevuld (bijv. <b>Artiest - Titel</b> of <b>account-datum</b>). Pas het aan vóór Download, of daarna: het opgeslagen bestand in Files krijgt dan dezelfde nieuwe naam. <b>Save to device</b> gebruikt altijd de huidige naam.',
      'De info komt uit de officiële openbare embed-data (oEmbed) en preview-tags van elk platform, via een kleine gratis helper in je eigen Supabase-project. Daar wordt niets gelogd of bewaard.']) +
    `<div class="dl-table">${(typeof DL_PLATFORMS !== 'undefined' ? DL_PLATFORMS : []).map(([p, i, m]) => `<div class="dl-tr"><b>${p}</b><span><small>Info</small>${i}</span><span><small>Media file</small>${m}</span></div>`).join('')}</div>` },
  { id: 'kb', icon: 'search', title: 'Pulse AI', body: WW_UL([
    'Doorzoek al je THP-data in één keer: knowledge, notes, docs, projecten, taken, bestanden, modules en merk. Direct en op dit apparaat.',
    'Notes en docs uit de resultaten openen in de preview. Recente zoekopdrachten kun je wissen met <b>Clear</b>.']) },
  { id: 'widget', icon: 'phone', title: 'iPhone widget', body: WW_UL([
    'Open taken en je laatste notes op je beginscherm en toegangsscherm, via de gratis app Scriptable.']) +
    `<ol class="wg-steps">${(typeof WG_STEPS !== 'undefined' ? WG_STEPS : []).map(([t, d]) => `<li><b class="wg-st">${t}</b><span>${d}</span></li>`).join('')}</ol>
    <div class="wg-tip"><b>Tip:</b> iOS bewaart de gegevens van de THP-app op je beginscherm los van Safari. Met <b>Open URL</b> opent de widget Safari, waar je eigen data niet staat. Kies daarom <b>Run Script</b> voor je lijst, en open THP zelf via het app-icoon.</div>` +
    WW_UL([
      'iOS bepaalt zelf wanneer widgets verversen (meestal elke 15–30 minuten). De widget toont de laatste data, ook offline.',
      '<b>Sync</b>: terwijl de app open is, gaat elke wijziging binnen een paar seconden mee — geen knoppen nodig. Alleen wat de widget toont wordt verstuurd: taaktitels, status en deadline, en je 5 laatste notetitels. Geen beschrijvingen, notetekst of bestanden. Het staat in je eigen gratis Supabase-project onder een willekeurige privésleutel die alleen deze app en je widgetscript kennen. <b>Turn off</b> verwijdert die kopie.',
      '<b>Daily Pulse</b>: elke dag een van de 50 officiële THP-quotes (Engels of Nederlands), ook offline. Geen sync of sleutel nodig. Maak in Scriptable een nieuw script <b>THP-Quote</b>, plak het script en kies het bij <b>Wijzig widget</b>. Bij <b>Parameter</b> kun je kleur en taal zetten, bijv. <b>nl</b>, <b>dark,nl</b> of <b>light nl</b>.',
      'Lukt kopiëren niet? Gebruik <b>Copy by hand</b> en selecteer alles in het tekstvak.']) },
  { id: 'settings', icon: 'settings', title: 'Settings & backup', body: WW_UL([
    'Alle data — taken, notes en hun bestanden — staat <b>alleen op dit apparaat</b>. Maak regelmatig een backup (Export) en importeer die op een ander apparaat.',
    'De regel onder Data & backup toont het aantal records, notes, bestanden en de gebruikte opslag.',
    'Thema: <b>White</b> of <b>Black</b> (puur zwart-wit, geen accentkleur). Een eerder gekozen kleurthema wordt automatisch White of Black.',
    '<b>Notion-import (JSON)</b> (Data &amp; opslag): kies een export van de Notion-roadmap. Je ziet eerst wat er bijkomt; fases worden projecten, deliverables en taken worden taken (met fase, prioriteit, bron en Notion-link). Wat er al staat (zelfde Notion-id of titel) wordt overgeslagen; niets wordt overschreven of verwijderd.',
    'De Notion-roadmap komt bij de eerste admin-login vanzelf binnen zodra hij in de kennisbank staat, na de eerste sync, zodat een tweede apparaat niets dubbel toevoegt.',
    'Archive: historische informatie (module 14).',
    'Settings is een gegroepeerde lijst: Account, Meldingen, Weergave, Widget, Cloud & sync, Data & opslag, Werkwijze en Over.']) },
  { id: 'account', icon: 'lock', title: 'Account & vergrendeling', body: WW_UL([
    'Log in via <b>Settings → Account</b> met je wachtwoord; een inloglink per e-mail is de tweede optie. Er is geen account aanmaken in de Command Center.',
    'Eén sessie voor alles: ben je in deze browser al als admin ingelogd in de ledenapp, dan ben je dat ook hier (en andersom). Brand Kit, Leden en Courses vragen dan nooit om een aparte login. Een ledensessie zonder adminrechten wordt hier genegeerd, zonder je in de ledenapp uit te loggen. Op iPhone hebben twee losse beginscherm-apps elk hun eigen opslag; daar log je in elke app één keer in.',
    'Te veel inlog-e-mails (limiet van de server): log in met je wachtwoord; een nieuwe inloglink kan pas later weer.',
    'Na de eerste admin-login is de app <b>vergrendeld</b> zonder sessie: eerst inloggen, dan de rest. <b>Vergrendelen</b> sluit direct af; ontgrendelen vraagt opnieuw inloggen (online).',
    'Nieuw wachtwoord: minimaal 10 tekens. Wachtwoorden die in bekende datalekken voorkomen worden geweigerd (controle via k-anonimiteit: alleen de eerste 5 tekens van de hash gaan de deur uit).',
    '<b>Sync</b>: na inloggen worden taken, notes, docs en bestanden met je account gesynchroniseerd (laatste wijziging wint; verwijderen gaat mee). Bestaande lokale data wordt nooit overschreven bij de eerste sync.']) },
  { id: 'cloud', icon: 'cloud', title: 'Cloud', body: WW_UL([
    'Privé bestandsopslag in je account (alleen jij). Mappen maken, uploaden, bekijken, downloaden, hernoemen, verplaatsen en verwijderen.',
    'Tik op een bestand voor een voorbeeld (afbeelding, video, audio, pdf, tekst). Links zijn tijdelijk en verlopen vanzelf.',
    'Vereist inloggen en internet.']) },
  { id: 'notif', icon: 'bell', title: 'Meldingen', body: WW_UL([
    '<b>Settings → Meldingen</b>: hoofdschakelaar, onderwerpen (taken, aankondigingen, chat, habits, deadlines, dagelijkse reflectie, Daily Pulse, leden), tijden, taal van de Daily Pulse en stille uren.',
    'iPhone: pushmeldingen werken alleen als de app op je beginscherm staat (iOS 16.4+). Herinneringen zonder push komen alleen terwijl de app open is.',
    '<b>Apparaten</b>: elk apparaat met meldingen staat in de lijst en kan worden verwijderd. <b>Testmelding</b> stuurt een melding naar je eigen apparaten.',
    'Leden-composer: <b>Ook als pushmelding</b> stuurt een gewone post ook als push. Aankondigingen gaan altijd automatisch als push.']) },
  { id: 'ios', icon: 'phone', title: 'iPhone: delen, agenda & badge', body: WW_UL([
    'Taak openen → <b>deel-knop</b>: stuurt een link via het deelmenu (of kopieert hem). De link opent die taak direct in de app.',
    'Taak met deadline → <b>agenda-knop</b>: maakt een .ics-bestand voor Agenda. <b>Settings → Data & opslag → Deadlines naar agenda</b> exporteert alle open deadlines tegelijk.',
    '<b>App-badge</b> (Settings → Meldingen): het aantal taken dat te laat is of vandaag af moet, op het app-icoon (iOS 16.4+, app op beginscherm, meldingen aan).',
    'Snelkoppelingen (lang drukken op het app-icoon: Nieuwe taak, Nieuwe note, Pulse AI, Cloud) werken op Android en desktop; iOS ondersteunt ze niet.',
    'Admin: <b>Settings → Meldingen → Pushbericht</b> stuurt zelf een pushmelding naar leden (onderwerp, pijler, minimale rol), na bevestiging.']) },
  { id: 'courses', icon: 'academy', title: 'Courses (admin)', body: WW_UL([
    '<b>THP Academy → Courses</b>: alle courses van het ledenplatform, ook concepten. Namen en teksten komen uit de database (bijv. Intro Protocol, The Pulse Within, THP Experience).',
    'Course: titel, slug, beschrijving, cover-URL, pijler, minimale rol en lidmaatschap (free/paid), volgorde en <b>Gepubliceerd</b>. Een course met lessen kan pas weg als de lessen weg zijn.',
    'Modules en volgorde volgen de Notion-structuur zoals die is geïmporteerd: de module van elke les en de volgorde in de database. Een nieuwe module ontstaat door hem bij een les in te vullen.',
    'Les: module (groepeert lessen), titel, tekst (markdown), video-URL, minuten, volgorde, bestand en <b>Gepubliceerd</b>. Volgorde wijzig je ook met de pijltjes in de lijst.',
    'Bestanden staan privé in <b>course-media</b> en openen via een tijdelijke link. Leden zien een bestand alleen als het bij een gepubliceerde les hoort die ze mogen zien.',
    'Een bestand vervangen of loskoppelen verwijdert het oude bestand pas na Opslaan; Annuleren ruimt een net geüpload bestand op.',
    '<b>Videoscript</b> (onder een les, alleen admin): versies V1, V2, … met titel, script en notities. Kies een versie om te lezen, <b>Bewerk</b> om te wijzigen of <b>Nieuwe versie</b>. Scripts staan los van de lestekst en zijn nooit zichtbaar voor leden.']) },
  { id: 'ecosystem', icon: 'layers', title: 'Ecosystem: Ledenapp & widgets', body: WW_UL([
    '<b>Ecosystem</b> op Home bundelt de ledenapp en de widgets. De ledenapp blijft op zijn eigen adres (/thp-members/); hier open je hem, zie je de live versie en ga je naar het beheer.',
    '<b>Ledenapp</b>: <b>Open ledenapp</b> opent de app in een nieuw tabblad. Daaronder de cijfers (leden, betaald, actief en nieuw in 7 dagen) en Beheer: Leden, Feed, Moderatie, Verzoeken, Pushbericht en Courses. <b>Content</b> telt THP Daily, Quotes en Insights per status (concept, goedgekeurd, gepubliceerd).',
    '<b>Telefoonweergave</b> toont de ledenapp op iPhone-formaat (390 × 844) binnen de Command Center. Ben je in deze browser ingelogd, dan zie je de app zoals jij hem ziet.',
    '<b>Widgets</b>: de iPhone-widgets (Takenwidget, Daily Pulse en de ledenwidget) met voorbeeld, installatie en sleutels. Het oude adres #/widget gaat vanzelf hierheen. Leden en Widgets staan ook onder Settings → Ecosystem.']) },
  { id: 'brand', icon: 'brand', title: 'Brand Kit', body: WW_UL([
    'De officiële merkinformatie (Master Overview V3) uit de kennisbank, per categorie: brand, pijlers, academy, levels, stem & taal, visueel, product en operations.',
    'Badges: <b>members</b> of <b>admin</b> (zichtbaarheid), versienummer, en <b>Gepland</b> voor onderdelen die nog niet af zijn.',
    'Official quotes leest de Daily Pulse-quotes; zonder verbinding de 50 quotes van de widget. Visueel toont de vastgelegde kleuren, fonts en logo’s, anders de brand tokens.',
    'Admin: tik op het potlood om tekst, zichtbaarheid of data te wijzigen. Opslaan verhoogt de versie; is het document intussen door iemand anders gewijzigd, dan wordt niets overschreven.']) },
  { id: 'leden', icon: 'users', title: 'Leden (admin)', body: WW_UL([
    'Log in met je THP-account (wachtwoord, of een code per e-mail). Alleen accounts met de rol <b>admin</b> krijgen toegang.',
    'Bovenaan: totaal leden, betaald, actief in 7 dagen en nieuw in 7 dagen.',
    '<b>Leden</b>: zoeken en filteren op rol, pijler en plan. Tik op een lid voor details: rol en lidmaatschap wijzigen, habit-reeksen en aantallen. Inhoud van notes, to-do’s en THP Tools blijft privé; je ziet alleen aantallen.',
    '<b>Feed</b>: post naar de hele community of één pijler, eventueel als aankondiging of vastgezet.',
    '<b>Moderatie</b>: posts en reacties verbergen, tonen of verwijderen; chatberichten verwijderen.',
    '<b>Verzoeken</b>: verwijderverzoeken van leden. <b>Sluiten</b> haalt alleen het verzoek weg; het account zelf verwijder je in Supabase.']) },
  ...(typeof ACADEMY_WW === 'function' ? [ACADEMY_WW()] : [])
];
function viewWerkwijze() {
  const open = (location.hash.match(/^#\/werkwijze\/([\w-]+)/) || [])[1] || '';
  return `<div class="page-head app-head"><h1 class="h1">Werkwijze</h1></div>
    <div class="ww-list">${WW_SECTIONS().map(s => `<details class="card ww-sec" id="ww-${s.id}" data-ww="${s.id}"${s.id === open ? ' open' : ''}><summary>${ic(s.icon)}<b>${esc(s.title)}</b>${ic('chev')}</summary><div class="ww-body">${s.body}</div></details>`).join('')}</div>`;
}
window.addEventListener('hashchange', () => { const m = location.hash.match(/^#\/werkwijze\/([\w-]+)/); if (m) setTimeout(() => { const el = document.getElementById('ww-' + m[1]); if (el) el.scrollIntoView({ block: 'start' }); }, 60); });
