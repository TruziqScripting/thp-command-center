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
