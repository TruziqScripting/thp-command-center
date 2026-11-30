// THP-Widget — iPhone home & lock screen widget for THP Command Center (The Heart Pulse)
// For the free iOS app Scriptable. Live the Moment. Embrace the Shock. Feel the Pulse.
// Setup: THP app → iPhone widget → choose your options → "Copy my script" (fills in your key and options).
// Sizes: small, medium, large + lock screen (circular, rectangular, inline). Refreshes about every 15 min.
// Optional widget Parameter (Edit widget → Parameter) overrides the options below, words in any order,
//   separated by a space, comma, semicolon or slash:
//   colour auto|dark|light|offwhite · language en|nl · list all|due|active · a number 2–6 (tasks in the list)
//   · notes|nonotes (large widget).  Examples: "nl"  "dark,nl"  "offwhite due 5"  "active nonotes"

const DEVICE_KEY = ""; // filled in by the THP app; keep it private

// Your options (filled in by the THP app's widget configurator; a widget Parameter still overrides them)
const DEFAULT_THEME = "auto"; // "auto" (follows iPhone light/dark) | "dark" | "light" | "offwhite"
const DEFAULT_LANG = "en";    // "en" | "nl"
const DEFAULT_LIST = "all";   // "all" open tasks | "due" only tasks with a deadline | "active" In Progress + Review
const DEFAULT_TASKS = 4;      // tasks in the list: 2–6 on large (medium shows up to 3, small 1)
const DEFAULT_NOTES = true;   // large widget: show latest notes
const APP_URL = "https://truziqscripting.github.io/thp-command-center/";
const API = "https://jspsfhpuxuqzimhobhfv.supabase.co/rest/v1/widget_snapshots";
const PUBLIC_KEY = "sb_publishable_JiKTqi1h-CSCGFnQT-OyeQ_WZn5I3C2"; // public client key, not a secret
const REFRESH_MIN = 15;
const MARK = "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";

const STATUSES = ["In Progress", "Review", "Planned", "Backlog"];

// ---------- options ----------
function parseOptions(raw) {
  const o = {
    theme: ["dark", "light", "offwhite"].includes(String(DEFAULT_THEME).toLowerCase()) ? String(DEFAULT_THEME).toLowerCase() : "auto",
    lang: String(DEFAULT_LANG).toLowerCase() === "nl" ? "nl" : "en",
    list: ["due", "active"].includes(String(DEFAULT_LIST).toLowerCase()) ? String(DEFAULT_LIST).toLowerCase() : "all",
    tasks: Math.min(6, Math.max(2, parseInt(DEFAULT_TASKS, 10) || 4)),
    notes: DEFAULT_NOTES !== false
  };
  String(raw || "").toLowerCase().split(/[\s,;\/|]+/).forEach(w => {
    if (["auto", "system", "dark", "light", "offwhite"].includes(w)) o.theme = w === "system" ? "auto" : w;
    else if (["off-white", "off"].includes(w)) o.theme = "offwhite";
    else if (["nl", "nederlands", "dutch"].includes(w)) o.lang = "nl";
    else if (["en", "english", "engels"].includes(w)) o.lang = "en";
    else if (["all", "alles"].includes(w)) o.list = "all";
    else if (["due", "deadline", "deadlines"].includes(w)) o.list = "due";
    else if (["active", "actief", "doing", "bezig"].includes(w)) o.list = "active";
    else if (["notes", "notities"].includes(w)) o.notes = true;
    else if (["nonotes", "no-notes", "geennotities"].includes(w)) o.notes = false;
    else if (/^[2-6]$/.test(w)) o.tasks = +w;
  });
  return o;
}
const OPT = parseOptions(typeof args !== "undefined" && args ? args.widgetParameter : "");

function palette(theme) {
  const fixed = (bg, fg, chip) => ({ BG: new Color(bg), FG: new Color(fg), SEC: new Color(fg, 0.6), MUTE: new Color(fg, 0.42), TRACK: new Color(fg, fg === "#FFFFFF" ? 0.16 : 0.08), CHIP: new Color(chip) });
  if (theme === "dark") return fixed("#000000", "#FFFFFF", "#1C1C1C");
  if (theme === "light") return fixed("#FFFFFF", "#000000", "#F2F2F2");
  if (theme === "offwhite") return fixed("#F5F3EE", "#000000", "#E9E6DF");
  return {
    BG: Color.dynamic(new Color("#FFFFFF"), new Color("#000000")),
    FG: Color.dynamic(new Color("#000000"), new Color("#FFFFFF")),
    SEC: Color.dynamic(new Color("#000000", 0.6), new Color("#FFFFFF", 0.62)),
    MUTE: Color.dynamic(new Color("#000000", 0.4), new Color("#FFFFFF", 0.42)),
    TRACK: Color.dynamic(new Color("#000000", 0.08), new Color("#FFFFFF", 0.16)),
    CHIP: Color.dynamic(new Color("#F2F2F2"), new Color("#1C1C1C"))
  };
}
const { BG, FG, SEC, MUTE, TRACK, CHIP } = palette(OPT.theme);
const INV_BG = FG, INV_FG = BG;

// ---------- texts ----------
const TEXT = {
  en: { tasks: "TASKS", cc: "COMMAND CENTER", open: "open", overdue: "overdue", dueToday: "due today", next: "NEXT",
        list: { all: "NEXT UP", due: "DEADLINES", active: "IN PROGRESS" }, clear: "All clear ✓", tasksLink: "Tasks →", notes: "LATEST NOTES",
        notesLink: "Notes →", noNotes: "No notes yet", offline: "Offline · cached ", synced: "Synced ", today: "Today", tomorrow: "Tomorrow",
        overdueOn: "Overdue · ", months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
        status: { "In Progress": "In Progress", Review: "Review", Planned: "Planned", Backlog: "Backlog" }, doing: "Doing",
        now: "just now", min: " min ago", h: " h ago", d: " d ago", untitled: "Untitled", untitledNote: "Untitled note",
        missingKey: "Open THP → iPhone widget and tap Copy my script.", notSynced: "Open the THP app once to sync your tasks.",
        noData: "No data yet — open the THP app with internet once.", setUp: "THP · set up widget", setUpLong: "Set up in THP → iPhone widget",
        connected: "Connected · ", openTasks: " open tasks", taskList: "Task list", done: "Done", close: "Close", openThp: "Open THP", openApp: "Open THP app",
        latestNotes: "Latest notes", syncedLower: "synced " },
  nl: { tasks: "TAKEN", cc: "COMMAND CENTER", open: "open", overdue: "te laat", dueToday: "vandaag", next: "VOLGENDE",
        list: { all: "VOLGENDE", due: "DEADLINES", active: "BEZIG" }, clear: "Alles klaar ✓", tasksLink: "Taken →", notes: "LAATSTE NOTITIES",
        notesLink: "Notities →", noNotes: "Nog geen notities", offline: "Offline · opgeslagen ", synced: "Gesynct ", today: "Vandaag", tomorrow: "Morgen",
        overdueOn: "Te laat · ", months: ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"],
        status: { "In Progress": "Bezig", Review: "Review", Planned: "Gepland", Backlog: "Backlog" }, doing: "Bezig",
        now: "zojuist", min: " min geleden", h: " u geleden", d: " d geleden", untitled: "Zonder titel", untitledNote: "Notitie zonder titel",
        missingKey: "Open THP → iPhone widget en tik op Kopieer mijn script.", notSynced: "Open de THP-app één keer om je taken te syncen.",
        noData: "Nog geen data — open de THP-app één keer met internet.", setUp: "THP · widget instellen", setUpLong: "Stel in via THP → iPhone widget",
        connected: "Verbonden · ", openTasks: " open taken", taskList: "Takenlijst", done: "Klaar", close: "Sluiten", openThp: "Open THP", openApp: "Open THP-app",
        latestNotes: "Laatste notities", syncedLower: "gesynct " }
};
const T = TEXT[OPT.lang];
const stName = s => T.status[s] || s;

// ---------- data ----------
function cachePath() {
  const fm = FileManager.local();
  return fm.joinPath(fm.documentsDirectory(), "thp-widget-cache.json");
}
function readCache() {
  try { const fm = FileManager.local(), p = cachePath(); return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null; } catch (e) { return null; }
}
function writeCache(d) { try { FileManager.local().writeString(cachePath(), JSON.stringify(d)); } catch (e) {} }

async function loadData() {
  if (!DEVICE_KEY) return { snap: null, offline: false, missingKey: true };
  try {
    const req = new Request(API + "?select=data,updated_at&device_key=eq." + encodeURIComponent(DEVICE_KEY));
    req.headers = { apikey: PUBLIC_KEY, "x-widget-key": DEVICE_KEY, Accept: "application/json" };
    req.timeoutInterval = 10;
    const rows = await req.loadJSON();
    if (Array.isArray(rows) && rows[0] && rows[0].data) {
      const snap = rows[0].data; snap.syncedAt = rows[0].updated_at;
      writeCache(snap);
      return { snap, offline: false };
    }
    if (Array.isArray(rows)) return { snap: readCache(), offline: false, notSynced: !readCache() };
    throw new Error("bad response");
  } catch (e) {
    return { snap: readCache(), offline: true };
  }
}

// ---------- helpers ----------
const pad = n => String(n).padStart(2, "0");
const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const MONTHS = T.months;
function dueInfo(d) {
  if (!d) return null;
  const t = todayStr();
  const days = Math.round((new Date(d + "T00:00:00") - new Date(t + "T00:00:00")) / 864e5);
  const [, m, dd] = d.split("-");
  const label = days < 0 ? T.overdueOn + (+dd) + " " + MONTHS[+m - 1] : days === 0 ? T.today : days === 1 ? T.tomorrow : (+dd) + " " + MONTHS[+m - 1];
  return { days, label, hot: days <= 0 };
}
function sortTasks(tasks) {
  const rank = s => { const i = STATUSES.indexOf(s); return i < 0 ? 9 : i; };
  return (tasks || []).slice().sort((a, b) => {
    const da = a.d || "9999", db = b.d || "9999";
    return da < db ? -1 : da > db ? 1 : rank(a.s) - rank(b.s);
  });
}
function hhmm(iso) { if (!iso) return ""; const d = new Date(iso); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
function ago(iso) {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return T.now; if (m < 60) return m + T.min;
  const h = Math.round(m / 60); if (h < 24) return h + T.h;
  return Math.round(h / 24) + T.d;
}
function stats(snap) {
  const tasks = sortTasks(snap.tasks);
  const counts = snap.counts || {};
  const open = STATUSES.reduce((n, s) => n + (counts[s] || 0), 0);
  const t = todayStr();
  const overdue = tasks.filter(x => x.d && x.d < t).length;
  const today = tasks.filter(x => x.d === t).length;
  // the list follows the chosen filter; the counts always cover all open tasks
  const list = OPT.list === "due" ? tasks.filter(x => x.d) : OPT.list === "active" ? tasks.filter(x => x.s === "In Progress" || x.s === "Review") : tasks;
  return { tasks, list, counts, open, overdue, today, notes: snap.notes || [] };
}

// ---------- drawing ----------
function markImage() { return Image.fromData(Data.fromBase64String(MARK)); }
function addMark(stack, h, color) {
  const img = stack.addImage(markImage());
  img.imageSize = new Size(Math.round(h * 1.97), h);
  img.tintColor = color || FG;
  return img;
}
function txt(stack, s, size, weight, color, lines) {
  const t = stack.addText(String(s));
  t.font = weight === "heavy" ? Font.heavySystemFont(size) : weight === "bold" ? Font.boldSystemFont(size) : weight === "semibold" ? Font.semiboldSystemFont(size) : weight === "medium" ? Font.mediumSystemFont(size) : Font.systemFont(size);
  t.textColor = color || FG;
  if (lines) t.lineLimit = lines;
  return t;
}
function header(w, label, right) {
  const h = w.addStack(); h.layoutHorizontally(); h.centerAlignContent();
  addMark(h, 13);
  h.addSpacer(6);
  txt(h, label, 10, "bold", MUTE, 1);
  h.addSpacer();
  if (right) txt(h, right, 10, "semibold", MUTE, 1);
  return h;
}
function bar(stack, width, value, max, height) {
  const track = stack.addStack();
  track.size = new Size(width, height || 6); track.cornerRadius = (height || 6) / 2; track.backgroundColor = TRACK;
  track.layoutHorizontally();
  const fw = max > 0 ? Math.max(value ? height || 6 : 0, Math.round(width * value / max)) : 0;
  if (fw > 0) { const fill = track.addStack(); fill.size = new Size(fw, height || 6); fill.cornerRadius = (height || 6) / 2; fill.backgroundColor = FG; }
  track.addSpacer();
  return track;
}
function statusBars(stack, st, width) {
  const max = Math.max(1, ...STATUSES.map(s => st.counts[s] || 0));
  STATUSES.forEach((s, i) => {
    const row = stack.addStack(); row.layoutVertically(); row.spacing = 2;
    const top = row.addStack(); top.layoutHorizontally(); top.size = new Size(width, 0);
    txt(top, stName(s), 10, "medium", SEC, 1); top.addSpacer(); txt(top, st.counts[s] || 0, 10, "bold", FG, 1);
    bar(row, width, st.counts[s] || 0, max, 4);
    if (i < STATUSES.length - 1) stack.addSpacer(4);
  });
}
function taskLine(stack, t, compact) {
  const row = stack.addStack(); row.layoutHorizontally(); row.centerAlignContent(); row.spacing = 7;
  const dot = row.addStack(); dot.size = new Size(7, 7); dot.cornerRadius = 3.5;
  const due = dueInfo(t.d);
  if (t.s === "In Progress" || t.s === "Review" || (due && due.hot)) dot.backgroundColor = FG; else { dot.borderColor = FG; dot.borderWidth = 1.5; }
  const col = row.addStack(); col.layoutVertically(); col.spacing = 1;
  txt(col, t.t || T.untitled, compact ? 12 : 13, "semibold", FG, 1);
  const meta = [stName(t.s), due && due.label].filter(Boolean).join(" · ");
  if (meta) txt(col, meta, 10, due && due.hot ? "bold" : "medium", due && due.hot ? FG : MUTE, 1);
  row.addSpacer();
  return row;
}
function emptyState(stack, msg, size) {
  txt(stack, msg, size || 12, "medium", SEC, 3);
}
function footer(w, data) {
  const f = w.addStack(); f.layoutHorizontally();
  const s = data.snap && (data.snap.syncedAt || data.snap.at);
  txt(f, data.offline ? T.offline + hhmm(s) : T.synced + ago(s), 9, "medium", MUTE, 1);
  f.addSpacer();
  txt(f, "THE HEART PULSE", 9, "bold", MUTE, 1);
}
function noDataMessage(data) {
  if (data.missingKey) return T.missingKey;
  if (data.notSynced) return T.notSynced;
  return T.noData;
}

function smallWidget(data) {
  const w = new ListWidget(); w.backgroundColor = BG; w.setPadding(14, 14, 12, 14);
  w.url = APP_URL + "#/m/09";
  header(w, T.tasks);
  w.addSpacer(6);
  if (!data.snap) { emptyState(w, noDataMessage(data), 11); w.addSpacer(); return w; }
  const st = stats(data.snap);
  const big = w.addStack(); big.layoutHorizontally(); big.bottomAlignContent();
  const n = txt(big, st.open, 40, "heavy", FG, 1); n.minimumScaleFactor = 0.6;
  big.addSpacer(5);
  const lbl = big.addStack(); lbl.layoutVertically(); txt(lbl, T.open, 12, "semibold", SEC, 1); lbl.addSpacer(7);
  big.addSpacer();
  if (st.overdue) {
    const br = w.addStack(); br.layoutHorizontally();
    const b = br.addStack(); b.backgroundColor = INV_BG; b.cornerRadius = 6; b.setPadding(2, 6, 2, 6);
    txt(b, st.overdue + " " + T.overdue, 9, "bold", INV_FG, 1); br.addSpacer();
  }
  w.addSpacer();
  const next = st.list[0];
  if (next) {
    txt(w, OPT.list === "all" ? T.next : T.list[OPT.list], 9, "bold", MUTE, 1);
    w.addSpacer(2);
    txt(w, next.t || T.untitled, 13, "semibold", FG, 2);
    const due = dueInfo(next.d);
    txt(w, [stName(next.s), due && due.label].filter(Boolean).join(" · "), 10, due && due.hot ? "bold" : "medium", due && due.hot ? FG : MUTE, 1);
  } else txt(w, T.clear, 13, "semibold", FG, 1);
  return w;
}

function mediumWidget(data) {
  const w = new ListWidget(); w.backgroundColor = BG; w.setPadding(12, 15, 12, 15);
  w.url = APP_URL + "#/m/09";
  const st = data.snap ? stats(data.snap) : null;
  header(w, T.cc, st ? (st.overdue ? st.overdue + " " + T.overdue : st.today ? st.today + " " + T.dueToday : "") : "");
  w.addSpacer(6);
  if (!st) { emptyState(w, noDataMessage(data)); w.addSpacer(); return w; }
  const body = w.addStack(); body.layoutHorizontally(); body.topAlignContent();
  const left = body.addStack(); left.layoutVertically(); left.size = new Size(118, 0);
  const big = left.addStack(); big.layoutHorizontally(); big.bottomAlignContent();
  txt(big, st.open, 26, "heavy", FG, 1); big.addSpacer(4);
  const l = big.addStack(); l.layoutVertically(); txt(l, T.open, 11, "semibold", SEC, 1); l.addSpacer(4);
  left.addSpacer(4);
  statusBars(left, st, 112);
  body.addSpacer(14);
  const right = body.addStack(); right.layoutVertically(); right.spacing = 9;
  txt(right, T.list[OPT.list], 9, "bold", MUTE, 1);
  const list = st.list.slice(0, Math.min(3, OPT.tasks));
  if (!list.length) txt(right, T.clear, 13, "semibold", FG, 1);
  list.forEach(t => { const r = taskLine(right, t, true); r.url = APP_URL + "#/m/09"; });
  right.addSpacer();
  return w;
}

function largeWidget(data) {
  const w = new ListWidget(); w.backgroundColor = BG; w.setPadding(16, 16, 14, 16);
  w.url = APP_URL + "#/m/09";
  const st = data.snap ? stats(data.snap) : null;
  header(w, T.cc, st ? (st.overdue ? st.overdue + " " + T.overdue : st.today ? st.today + " " + T.dueToday : "") : "");
  w.addSpacer(10);
  if (!st) { emptyState(w, noDataMessage(data), 14); w.addSpacer(); return w; }
  const top = w.addStack(); top.layoutHorizontally(); top.centerAlignContent();
  const big = top.addStack(); big.layoutHorizontally(); big.bottomAlignContent(); big.size = new Size(92, 0);
  txt(big, st.open, 34, "heavy", FG, 1); big.addSpacer(4);
  const l = big.addStack(); l.layoutVertically(); txt(l, T.open, 11, "semibold", SEC, 1); l.addSpacer(6);
  top.addSpacer(10);
  const chips = top.addStack(); chips.layoutHorizontally(); chips.spacing = 6;
  STATUSES.forEach(s => {
    const c = chips.addStack(); c.layoutVertically(); c.backgroundColor = CHIP; c.cornerRadius = 9; c.setPadding(5, 7, 5, 7); c.size = new Size(52, 0);
    txt(c, st.counts[s] || 0, 15, "heavy", FG, 1);
    const lt = txt(c, s === "In Progress" ? T.doing : stName(s), 9, "medium", SEC, 1); lt.minimumScaleFactor = 0.7;
  });
  w.addSpacer(12);
  const ttl = w.addStack(); ttl.layoutHorizontally(); txt(ttl, T.list[OPT.list], 9, "bold", MUTE, 1); ttl.addSpacer(); txt(ttl, T.tasksLink, 9, "bold", MUTE, 1);
  ttl.url = APP_URL + "#/m/09";
  w.addSpacer(7);
  const tl = w.addStack(); tl.layoutVertically(); tl.spacing = 8;
  // without notes there is room for more tasks
  const list = st.list.slice(0, OPT.notes ? Math.min(OPT.tasks, 4) : OPT.tasks);
  if (!list.length) txt(tl, T.clear, 13, "semibold", FG, 1);
  list.forEach(t => { const r = taskLine(tl, t); r.url = APP_URL + "#/m/09"; });
  if (!OPT.notes) { w.addSpacer(); footer(w, data); return w; }
  w.addSpacer(12);
  const div = w.addStack(); div.size = new Size(0, 1); div.backgroundColor = TRACK; div.layoutHorizontally(); div.addSpacer();
  w.addSpacer(10);
  const nt = w.addStack(); nt.layoutHorizontally(); txt(nt, T.notes, 9, "bold", MUTE, 1); nt.addSpacer(); txt(nt, T.notesLink, 9, "bold", MUTE, 1);
  nt.url = APP_URL + "#/notes";
  w.addSpacer(7);
  const nl = w.addStack(); nl.layoutVertically(); nl.spacing = 7;
  const notes = st.notes.slice(0, 3);
  if (!notes.length) txt(nl, T.noNotes, 12, "medium", SEC, 1);
  notes.forEach(n => {
    const r = nl.addStack(); r.layoutHorizontally(); r.centerAlignContent(); r.spacing = 7;
    const ic = r.addStack(); ic.size = new Size(18, 18); ic.cornerRadius = 5; ic.backgroundColor = CHIP; ic.centerAlignContent();
    txt(ic, n.pin ? "★" : "≡", 10, "bold", FG, 1);
    txt(r, n.t || T.untitledNote, 12, "semibold", FG, 1);
    r.addSpacer();
    txt(r, ago(n.u ? new Date(n.u).toISOString() : ""), 9, "medium", MUTE, 1);
    r.url = APP_URL + "#/note/" + n.id;
  });
  w.addSpacer();
  footer(w, data);
  return w;
}

function accessoryWidget(data, family) {
  const w = new ListWidget(); w.url = APP_URL + "#/m/09";
  const st = data.snap ? stats(data.snap) : null;
  if (family === "accessoryInline") { txt(w, st ? "THP · " + st.open + " " + T.open + (st.overdue ? " · " + st.overdue + " " + T.overdue : "") : T.setUp, 12, "semibold"); return w; }
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const r1 = s.addStack(); r1.addSpacer(); addMark(r1, 8, Color.white()); r1.addSpacer();
    const r2 = s.addStack(); r2.addSpacer(); txt(r2, st ? st.open : "–", 20, "heavy", Color.white(), 1); r2.addSpacer();
    const r3 = s.addStack(); r3.addSpacer(); txt(r3, T.open, 8, "semibold", Color.white(), 1); r3.addSpacer();
    return w;
  }
  // accessoryRectangular
  const h = w.addStack(); h.layoutHorizontally(); h.centerAlignContent(); addMark(h, 9, Color.white()); h.addSpacer(5);
  txt(h, st ? st.open + " " + T.open + (st.overdue ? " · " + st.overdue + " " + T.overdue : "") : "THP", 12, "bold", Color.white(), 1);
  const next = st && st.list[0];
  txt(w, next ? next.t : st ? T.clear : T.setUpLong, 13, "semibold", Color.white(), 1);
  if (next) { const due = dueInfo(next.d); txt(w, [stName(next.s), due && due.label].filter(Boolean).join(" · "), 11, "medium", Color.white(), 1); }
  return w;
}

function buildWidget(data, family) {
  let w;
  if (family === "small") w = smallWidget(data);
  else if (family === "large" || family === "extraLarge") w = largeWidget(data);
  else if (family && family.startsWith("accessory")) w = accessoryWidget(data, family);
  else w = mediumWidget(data);
  w.refreshAfterDate = new Date(Date.now() + REFRESH_MIN * 60000);
  return w;
}

// In-app view (tap with "When interacting: Run Script", or run in Scriptable)
async function showInApp(data) {
  if (!data.snap) {
    const a = new Alert(); a.title = "THP widget"; a.message = noDataMessage(data); a.addAction(T.openThp); a.addCancelAction(T.close);
    if ((await a.presentAlert()) === 0) Safari.open(APP_URL + "#/widget");
    return;
  }
  const st = stats(data.snap), t = new UITable(); t.showSeparators = true;
  const head = new UITableRow(); head.isHeader = true; head.height = 60;
  head.addText("THP · " + st.open + " " + T.open, (st.overdue ? st.overdue + " " + T.overdue + " · " : "") + T.syncedLower + ago(data.snap.syncedAt || data.snap.at)).titleFont = Font.heavySystemFont(20);
  t.addRow(head);
  st.list.forEach(x => { const r = new UITableRow(); const d = dueInfo(x.d); r.addText(x.t || T.untitled, [stName(x.s), d && d.label].filter(Boolean).join(" · ")); r.height = 54; r.onSelect = () => Safari.open(APP_URL + "#/m/09"); t.addRow(r); });
  if (st.notes.length) { const nh = new UITableRow(); nh.isHeader = true; nh.addText(T.latestNotes); t.addRow(nh); }
  st.notes.forEach(n => { const r = new UITableRow(); r.addText(n.t || T.untitledNote, ago(n.u ? new Date(n.u).toISOString() : "")); r.height = 50; r.onSelect = () => Safari.open(APP_URL + "#/note/" + n.id); t.addRow(r); });
  const o = new UITableRow(); o.addButton(T.openApp).onTap = () => Safari.open(APP_URL); t.addRow(o);
  await t.present();
}

async function main() {
  const data = await loadData();
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    Script.setWidget(buildWidget(data, config.widgetFamily));
  } else if (args && args.queryParameters && args.queryParameters.preview) {
    await buildWidget(data, args.queryParameters.preview).presentLarge();
  } else if (config.runsInApp && !config.runsFromHomeScreen) {
    // Running in Scriptable: preview the medium widget, then offer the list view
    const a = new Alert(); a.title = "THP widget"; a.message = data.snap ? T.connected + stats(data.snap).open + T.openTasks : noDataMessage(data);
    ["Small", "Medium", "Large", T.taskList].forEach(x => a.addAction(x)); a.addCancelAction(T.done);
    const i = await a.presentSheet();
    if (i === 0) await buildWidget(data, "small").presentSmall();
    else if (i === 1) await buildWidget(data, "medium").presentMedium();
    else if (i === 2) await buildWidget(data, "large").presentLarge();
    else if (i === 3) await showInApp(data);
  } else {
    await showInApp(data);
  }
  Script.complete();
}
await main();
