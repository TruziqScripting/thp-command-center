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

## Data
All data is stored locally on the device (`localStorage`). It does not sync between devices — use **Settings & Archive → Export JSON / Import JSON** to move or back up your data.

## Tech
Plain HTML, CSS and JavaScript (no build step), hosted on GitHub Pages. `sw.js` caches the app shell for offline use; `manifest.webmanifest` + icons make it installable.
