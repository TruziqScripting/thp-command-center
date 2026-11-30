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
1. In the app: **Settings & Archive → iPhone widget → Copy widget script** (this turns on sync and puts your private key in the script).
2. In Scriptable: **+** → name it `THP-Widget` → paste → run once.
3. Add a Scriptable widget to your home screen → **Edit widget → Script: THP-Widget**.

Script: [`widget/THP-Widget.js`](widget/THP-Widget.js) (hosted at `/widget/THP-Widget.js`, without a key).
**Sync (opt-in):** while the app is open, a compact snapshot (task titles, status, deadline; latest 5 note titles — no descriptions, note text or files) is upserted to the `widget_snapshots` table in the free Supabase project, keyed by a random 192-bit device key. Row Level Security only lets a request with that same key (header `x-widget-key`) read or write the row. Turning sync off deletes the row. See `supabase/migrations/20261130_widget_snapshots.sql`.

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
