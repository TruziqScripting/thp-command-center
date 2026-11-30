# THP Command Center — Project THP V3

**The Heart Pulse · Command & Control Center**
*Live the Moment. Embrace the Shock. Feel the Pulse.*

An installable web app (PWA) for running Project THP: 15 modules, 9 central databases, 4 pillars, 1 connected ecosystem.

**Live app:** https://truziqscripting.github.io/thp-command-center/

## Install on your phone

**iPhone (Safari)**
1. Open the live link above in **Safari**.
2. Tap the **Share** button (square with an arrow).
3. Choose **Add to Home Screen** → **Add**.

**Android (Chrome)**
1. Open the live link above in **Chrome**.
2. Tap **Install app** in the banner, or open the **⋮** menu → **Install app** (or **Add to Home screen**).

The app then opens full screen with its own THP icon and also works offline.

## Features
- **Command Dashboard** – stats, the four pillars, database overview, task counts per status, all modules.
- **Task Manager** – kanban: Backlog → Planned → In Progress → Review → Completed (add, edit, delete, move, deadline, pillar tag; drag & drop on desktop).
- **THP Knowledge Center** – entries with status Final / Approved / Draft / Archived / Deprecated, filter and search.
- **File Center** – file records by category: Designs, Documents, Information, Media, Templates, Archive (metadata and links only).
- **Project Management** – projects with pillar, status and progress.
- **All other modules** – description, linked database and an item list (add, edit, delete).
- **Settings & Archive** – custom colors (accent, background, surface, text) with preset themes and live preview, export/import a JSON backup (includes your colors), reset data, archive list.

## iPhone widget (Scriptable)
Home-screen (small / medium / large) and lock-screen widgets via the free iOS app **Scriptable**: open tasks per status, next tasks and latest notes.
1. In the app: **iPhone widget** → choose your options (live preview) → **Kopieer mijn script**. This turns on sync and puts your private key and options in the script. The clipboard write happens inside the tap, so it also works in iOS Safari / the home-screen app.
2. In Scriptable: **+** → name it `THP-Widget` → paste → run once.
3. Add a Scriptable widget to your home screen → **Edit widget → Script: THP-Widget**.

**Options** (baked in at the top of the script as `DEFAULT_*`):

| Option | Values | Default |
|---|---|---|
| Language | `en`, `nl` | `en` |
| Colour | `auto` (follows iPhone light/dark), `dark`, `light` (pure black & white; old `offwhite` = `light`) | `auto` |
| List | `all` open tasks, `due` (only tasks with a deadline), `active` (In Progress + Review) | `all` |
| Tasks in the list | `2`–`6`. Large shows up to 4 with notes and up to 6 without; medium shows up to 3; small shows 1 | `4` |
| Notes | on / off (large widget) | on |

The counts always cover all open tasks. The widget **Parameter** in Scriptable still overrides the options, using words in any order, e.g. `dark,nl`, `light due 5`, `active nonotes`.

Script: [`widget/THP-Widget.js`](widget/THP-Widget.js) (hosted at `/widget/THP-Widget.js`, without a key).
**Sync (opt-in):** while the app is open, a compact snapshot (task titles, status, deadline; latest 5 note titles — no descriptions, note text or files) is upserted to the `widget_snapshots` table in the free Supabase project, keyed by a random 192-bit device key. Row Level Security only lets a request with that same key (header `x-widget-key`) read or write the row. Turning sync off deletes the row. See `supabase/migrations/20261130_widget_snapshots.sql`.

## Daily Pulse — quote widget
One quote a day from **PROJECT THP — 50 Official Quotes v1.0** (English verbatim, with Dutch translations). Themes are the five chapters: The Pulse · The Shock · The Movement · The Inner War · The Evolution (NL: De Pulse · De Shock · De Beweging · De Innerlijke Strijd · De Evolutie). Every quote shows once per 50-day cycle, never the same quote two days in a row; on a given date everyone sees the same quote number in both languages. It runs fully offline and needs no sync or key.

**Configurator / web widget:** https://truziqscripting.github.io/thp-command-center/widget/quote.html (also linked from **iPhone widget** in the app). Choose Language, Colour and a preview size, then tap **Copy my script**: you get `THP-Quote.js` with `DEFAULT_LANG` / `DEFAULT_THEME` filled in, so no widget parameter is needed. Your choice is kept in the URL (shareable) and on the device. URL options, all optional and combinable:

| Option | Values | Default |
|---|---|---|
| `lang` | `en`, `nl` | `en` |
| `size` | `small`, `medium`, `large` | `large` |
| `theme` | `dark`, `light`, `auto` (follows the device) | `dark` |
| `date` | `YYYY-MM-DD` (preview another day) | today |
| `bare` | (no value) hides the option links and page background, for embedding in an `<iframe>` | off |

Example: `widget/quote.html?lang=nl&size=medium&theme=light`.

**iPhone widget (Scriptable):** [`widget/THP-Quote.js`](widget/THP-Quote.js). Supports home-screen small / medium / large and lock-screen circular / rectangular / inline.
1. In Scriptable: **+** → name it `THP-Quote` → paste the script → run once.
2. Add a Scriptable widget → **Edit widget → Script: THP-Quote**.
3. Optional **Parameter**: colour and/or language in any order, separated by a space, comma, semicolon or `/`. Case doesn't matter.
   - Colour: `light`, `dark` (pure black & white; the old `offwhite` now shows white). If you leave it empty, the widget follows iPhone light/dark mode.
   - Language: `en` or `nl` (`english`, `nederlands`, `dutch` also work). Default is `en`.
   - Examples: `nl`, `dark,nl`, `light nl`, `en dark`.

In Dutch, the quotes, theme labels and date are localised. "DAILY PULSE", the tagline and the brand terms Moment / Shock / Pulse stay English on purpose.

**Editing the widgets:** the sources live in `widget/src/`: `quotes.json` (the 50 official quotes, each entry `[chapter, English, Nederlands]`; keep the order, because the day → quote mapping depends on it), `quote.js` and `tasks.js` (the two Scriptable widgets), `shared.js` (code both use: logo, colours, Parameter words, month names) and `quote.html` (the Daily Pulse configurator). Then run `cd widget/src && npm ci && node build.js`, which regenerates `widget/THP-Quote.js`, `widget/THP-Widget.js` and `widget/quote.html` (minified; the readable header with the `DEFAULT_*` lines stays on top of each script). Commit the outputs too. Don't edit the generated files directly.

## Data
All data is stored locally on the device (`localStorage`). It does not sync between devices — use **Settings & Archive → Export JSON / Import JSON** to move or back up your data.

## Tech
Plain HTML, CSS and JavaScript (no build step), hosted on GitHub Pages. `sw.js` caches the app shell for offline use; `manifest.webmanifest` + icons make it installable.

## v27 — THP OS
The app is now a small **OS / launcher** (`#/home`): status bar, glance card, app grid and dock. Long-press an app to enter edit mode: drag to reorder, tap − to hide (stored in `localStorage` `thp-os-v1`). Apps are registered in `apps.js` — a new app is one entry (`id, name, icon, route`, plus `entry`/`match` for standalone views). Command Center (`#/m/00`) and all 15 modules are unchanged.

- **Docs** (`docs.js`, `#/docs`, `#/doc/<id>`): rich documents (headings, lists, quotes, tables, images, links), folders, status, pillar, attachments, links to tasks/notes. Stored in IndexedDB `thp-notes` v2 (`docs` store). Export: .md, .html, .docx, PDF (print). Import .docx/.md/.html via Converter. Notes ⇄ Docs conversion. Searchable in Pulse AI. On first run the THP knowledge is written into 7 docs in the folder **THP Knowledge** (originals kept, no tasks deleted).
- **Converter** (`convert.js`, `#/convert`): images (PNG/JPG/WebP, HEIC in Safari; resize/compress), images → PDF, PDF → images (pdf.js from CDN), MP4/M4A/WAV → MP3/WAV (Web Audio + lamejs, vendored), video tools (compress, trim, MP4, GIF, M4A via ffmpeg.wasm single-thread, ~32 MB loaded from jsDelivr on first use, not precached), documents (docx/md/html/txt), file maker. Results: download, share, or save to Files.
- **Downloader** (`dl.js`, `#/dl`): paste a link → platform, title, creator, thumbnail via the Supabase Edge Function `thp-media` (official oEmbed + Open Graph only). Direct media URLs (.mp4/.mp3/.jpg…) download or save to Files (helper proxy up to 60 MB). Platform videos (YouTube, TikTok, Instagram, X, Facebook) are not exposed publicly and are not extracted. "Save to Content Library" makes a doc with link, metadata and thumbnail.
- `supabase/functions/thp-media/index.ts`: GET `?url=` (metadata) and `?action=proxy&url=` (image/video/audio only, https, private hosts blocked, 60 MB cap). No storage, no logging.

## v28 — Preview for Docs & Notes
`preview.js`: lists show a 3-line snippet (markdown marks stripped), updated date, thumbnail (first image / inline image) and attachment count. A list ⇄ card-grid toggle sits in the Notes and Docs filter row (remembered in `localStorage` `thp-preview-view-v1`). Tapping an item opens a read-only preview (`#/view/note/<id>`, `#/view/doc/<id>`) with Close, prev/next (buttons, ← →, swipe), Share/Export and Edit (Edit → existing editor; its back/close returns to the preview). Attachments preview inline: images, PDF first page (pdf.js), audio/video players, text files; other types show icon + Open/Download. Pulse AI results for notes and docs open the preview.

### File Center edit/delete (v28)
`fileedit.js`: every stored file has Edit (rename, category, tags, description, optional replace — keeps links) and Delete (confirm dialog). "Select" enables multi-select with bulk Move to category and bulk Delete. Deleting a file attached to a note or doc warns first and removes the link cleanly (inline doc images are removed from the text; the note/doc stays). Nothing is ever deleted automatically.

## v29 — Hub as a real app screen + native feel
- Home (`#/home`) is now an app screen: THP top bar, greeting with an **Edit** button, a compact summary card (date, open, overdue/due today, notes, docs) and large app tiles with a live one-liner (Command Center full width). Apps come from `apps.js` (`line()` gives the live text). Edit mode: drag ≡ handles or ↑↓ to reorder, switches to hide (saved in `thp-os-v1`). No long-press, wiggle, status-bar imitation or dock anymore.
- Bottom tab bar everywhere: Home · Dashboard · New · Tasks · Notes (menu ☰ in the top bar for all modules). Sub-screens get a back link (apps → Home, modules → Dashboard, converter tools → Converter).
- Dashboard: today card, task status (tap a status to filter), compact 14-module grid, recent notes, compact pillars, collapsible System (databases + principle).
- Native feel (`native.js` + CSS): no pinch/double-tap/ctrl zoom (viewport `maximum-scale=1, user-scalable=no`, iOS `gesturestart` blocked, `touch-action: manipulation`), inputs 16px on touch, no text selection/callouts/drag/context menu on UI (inputs, textareas and editors keep them), `overscroll-behavior: none`, hover effects only on hover-capable devices, safe-area insets.

## v30 — Alleen functies, uitleg in Werkwijze
- All explanatory/helper text removed from the UI (module leads, card subtitles, hints, long empty states, hub tile descriptions, Converter/Downloader/Widget/Settings how-tos, "moved to Docs" banner). Only titles, buttons, inputs, live values and short empty states remain.
- Downloader keeps one short legal line: "Alleen eigen content of met toestemming."
- New **Werkwijze** page (`werkwijze.js`, route `#/werkwijze`, `#/werkwijze/<section>`), reachable from ☰ and Settings: collapsible sections per app/module (Home, app behaviour, Dashboard, 15 modules, workflows, Notes, Docs & preview, Files, Converter, Downloader, Pulse AI, widget install steps & sync, Settings & backup).
- Fix: Video tools form no longer overflows horizontally on small screens.

## v31 — Add-ons + Downloader makes real files
- `apps.js`: every app has `category: 'core' | 'addon'`. Home shows **Apps** (Command Center, Docs, Tasks, Files, Widget, Settings) and **Add-ons** (Notes, Pulse AI, Converter, Downloader). Edit mode works per section (drag / ↑↓ within a section, show/hide); saved order and hidden apps are kept.
- Downloader: one **Download** button per available file; the file is saved straight into Files (Media), then *Save to device* and *Make MP3* (for video/audio) are offered.
  - Direct media links → full file via the `thp-media` helper (limit raised to 100 MB, streamed).
  - X photos (original size, via X's public embed data), Pinterest pin images (originals), Imgur media, Reddit media (i.redd.it, galleries, v.redd.it video-without-sound + audio track; post JSON read in the browser because Reddit blocks servers) → the real file.
  - YouTube, TikTok, Instagram, Facebook, Vimeo, SoundCloud → "Video niet beschikbaar" + thumbnail/cover saved as JPG. No protection circumvention.
- `supabase/functions/thp-media` v3: returns `media` (real files), `images` (thumbnails/covers) and `videoBlocked`.

## v42 — THP Experience
- Course name **THP Experience** (no s) in UI/docs (Omar, 30 nov); slugs, URLs and data unchanged. Course modules and order follow the imported Notion structure (data-driven, nothing hardcoded); Werkwijze says so.
- Auth links that land on the site root are forwarded by the new root page (repo `TruziqScripting.github.io`) to the members app.
- SW `thp-cc-v42`, all assets `?v=42`.

## v41 — Ecosysteem → Widgets
- THP Widget's widgets page (`ecosystem-widgets.js`, branch `feat/ecosystem-widgets` fa08781): CC-, Quote- and Ledenwidget as equal cards with live preview, install, key management and status at `#/ecosystem/widgets`; the CC card keeps the S/M/L size preview. Old `#/widget` redirects.
- Drawer group **Ecosysteem** (Ledenapp, Widgets, Leden); hub renamed Ecosysteem. UI copy trimmed (how-to on Werkwijze).
- SW `thp-cc-v41`, all assets `?v=41`.

## v40 — iOS polish
- Splash screens (apple-touch-startup-image, 13 iPhone sizes), manifest shortcuts (`?action=new-task|new-note|search|cloud`), `launch_handler`.
- Deep links `#/task/<id>`; share sheet (`navigator.share`, clipboard fallback); `.ics` export per task and for all open deadlines.
- Badging API (overdue + due today; push payload `badge` sets it from the SW); admin push composer `#/m/14/push` (thp-push).
- New task / New note composer redesigned: bottom sheet above the keyboard (`visualViewport` → `--kb`/`--vvh`), 16px inputs, sticky primary button, safe areas, no overflow 375–430px.
- One shared admin session with THP Members (same-origin `thpm-auth` key, newer token wins on refresh); non-admin member sessions are ignored without signing the members app out. Password login first, magic link second, no sign-up; Dutch message for the e-mail rate limit (429).
- Courses: admin-only video scripts per lesson (`course_lesson_scripts`, versions V1, V2, …), never copied into the lesson body.
- Pure black/white palette: themes White/Black only (saved colour themes migrate), off-white tokens removed; no accent colour.
- THP Tools: **Shock Breakdown Template** as 7th tool (`#/academy/shock`; numbering Shock 05, Story Reflection 06, Daily Reflection 07), Ontleed from Shock moments (THP Tools branch `feat/academy-v36-on-v35`, 35d69d3, merged on v39).
- Notion roadmap import (`roadmap.js`): phases → projects, deliverables/tasks → tasks (`notion_id`, phase, priority, source); ids `nt-<notion id>`, skip by id or title, never overwrite/delete. Auto on first admin load from the admin-only `kb_docs` row `notion-roadmap-v1` (after the first sync pull); manual JSON import with preview in Settings → Data & opslag. The roadmap data is not in this public repo.
- **Ecosystem** (`ecosystem.js`, lazy with `leden.js`): `#/ecosystem` hub, `#/ecosystem/members` (open the members app at /thp-members/, live version from its `config.js`, admin KPIs/Leden/Feed/Moderatie/Verzoeken/Pushbericht/Courses, content_items counts per status, phone preview `#/ecosystem/members/preview`), `#/ecosystem/widgets` (widget page; old `#/widget` redirects). Leden and Widgets moved under Ecosystem (`parent: 'ecosystem'`); Settings → Ecosystem.
- SW `thp-cc-v40`, all assets `?v=40`.

## v39 — Courses editor
- THP Academy → Courses (`#/academy/courses`): admin editor on `courses` / `course_lessons` (publish, role/membership gate, modules, order).
- Lesson files in private `course-media`, opened only via `createSignedUrl(file_path)`; `THP_SB.bucket(name)` gives the storage API for any bucket.
- Pulse AI also searches the Brand Kit (`kb_docs`) rows cached on this device. Test notification uses real push (local fallback on error / 0 devices).

## v38 — Account, Cloud, Meldingen, Brand Kit, platform hardening
- Login gate (admin) after the first sign-in; magic-link/recovery redirect back to the CC; HIBP + 10-char password rule.
- Sync of tasks/notes/docs/files to `admin_items` (LWW, soft-delete, never overwrites local on first sync); Cloud app on the private `admin-cloud` bucket.
- Settings as an iOS grouped list; Meldingen (Web Push via `push_subscriptions` + `notification_settings`, local reminders); THP.ui dialogs (no native confirm/alert/prompt).
- Shared tile component (`tiles.css`), black iOS status bar, self-hosted brand fonts (`assets/fonts`, licenses included), brand tokens.
- Brand Kit viewer/editor on `kb_docs` (sanitized markdown, versioned saves).
- Strict CSP (no inline scripts/handlers), release gate `test/gate.sh` (smoke + suites + RLS when `SUPABASE_DB_URL` is set).

## v37 — Leden (admin) + THP Academy structure

- New core app **Leden** (`leden.js`, lazy): admin-only members dashboard on the THP member database. KPIs from `rpc('admin_stats')`, member list from `rpc('admin_members')` (search; filter by role, pillar, plan), member detail with `rpc('admin_member_progress')` (THP Tools counts per tool, habit streaks and checks, to-do/note counts — never content), role/membership/membership_until via `PATCH profiles`, feed composer (`feed_posts`, whole community or one pillar, announcement/pinned), moderation (hide/unhide/delete posts and comments, delete chat messages) and the deletion-request queue.
- `sb.js`: one small Supabase client (auth session, REST, RPC, Storage incl. resumable uploads) shared as `window.THP_SB`; `auth.js`: the sign-in form (password, e-mail code, reset link). Session persists in localStorage. Publishable key only.
- THP Academy is now the parent: its tile opens **Courses** (empty until the course tables exist) and **THP Tools** (the 6 former Academy tools). Internal ids and data keys are unchanged.
- Includes THP Widget's 50 official Daily Pulse quotes (branch `feat/official-quotes`).
- SW `thp-cc-v37`, all assets `?v=37`.

## v36 — THP Academy add-on

- THP Tools' Academy add-on (`academy/`): one **Academy** tile under Add-ons, 6 sub-tools with `parent: 'academy'` (Pulse Mapping, Challenges, Moment Timeline, Trigger Journal, Story Reflection, Daily Reflection). A small stub always loads; `academy.min.js`/`.min.css` load on the first visit to `#/academy` (still precached for offline use). Data lives in `state.academy` (included in Export/backup). See `academy/README.md`.
- Pulse AI also searches your Academy entries, and the challenges (via `ACADEMY.chAll()`) once the Academy has been opened.
- Werkwijze: Academy section; Home/Dashboard texts updated for v35.
- SW `thp-cc-v36`, all assets `?v=36`.

## v35 — Compact & faster

- Denser phone UI: smaller paddings and gaps, lower header and tab bar, 3-column Home tiles, 4-column module grid, compact lists, forms and cards (tap targets stay at least 44px).
- Duplicates removed: Home date moved into the header (no separate date row to the Dashboard), Dashboard task status merged into the Today card, Four pillars card removed (its counts are now on the pillar module tiles), extra New note button in Recent notes removed.
- Lazy loading: Converter, Downloader, Pulse AI and Werkwijze load on first open (`LAZY` in os.js; `thpNeed(id)` loads an add-on's scripts). All files are still precached by the SW for offline use.
- Unused CSS and JS removed.
- Includes THP Widget's compact widgets (branch `feat/widgets-compact`: shared Scriptable code in `widget/src`, minified build, compact configurators).
- SW `thp-cc-v35`, all assets `?v=35`.

## v34 — Hub ready for add-on suites

- `THP_APPS` entries accept an optional `parent: '<app id>'`: a sub-tool opened from its parent app's screen. It is not shown on Home, in the Home edit list or in the menu, and the back button returns to the parent app.
- To add an add-on: register one tile in `apps.js` with `category: 'addon'` (plus `entry`/`match`), and any sub-tools with `parent` set to that tile's id.
- SW `thp-cc-v34`, all assets `?v=34`.

## v32 — Rename files everywhere + Spotify
- One stored file, renamed everywhere it is linked (`fileRename` in `fileedit.js`): File Center (tap the name or ✎ for inline rename; base name and extension in separate fields), attachments in Notes (chips and image thumbs), Docs editor and preview (✎ opens a small Rename dialog).
- Converter: every result has an editable name before Download/Save; renaming after saving renames the file in Files.
- Downloader: editable name field, prefilled with a clean default (`Artist - Title`, `account-YYYY-MM-DD`, original file name …); renaming after saving renames the stored file; *Save to device* uses the current name.
- Spotify (track, album, playlist, artist, show, episode): title, artist, type and cover art via Spotify's public oEmbed + page meta (thp-media v5). Download saves the cover as JPG (album art up to 1500×1500, playlists 640×640). "Audio niet beschikbaar" — no audio ripping.
