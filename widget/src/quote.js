// THP-Quote — Daily Pulse quote widget for iPhone (home & lock screen), THP · The Heart Pulse · source: widget/src/quote.js
// For the free iOS app Scriptable. Live the Moment. Embrace the Shock. Feel the Pulse.
// Easiest: choose your options at https://truziqscripting.github.io/thp-command-center/widget/quote.html
//   and tap "Copy my script" — your language and colour are then filled in below as defaults.
// Setup: Scriptable → + → name it "THP-Quote" → paste this script → run once.
// Then: long-press home screen → + → Scriptable → pick a size → Edit widget → Script: THP-Quote.
// Optional widget Parameter (Edit widget → Parameter) overrides the defaults below: colour and/or language,
//   in any order, separated by a space, comma, semicolon or slash. Case doesn't matter. Unknown words are ignored.
//   Colour:   auto | light | dark   (auto = follows iPhone light/dark mode)
//   Language: en | nl                          ("english"/"nederlands"/"dutch" also work)
//   Examples: "nl"   "dark,nl"   "light nl"   "light"   "en dark"
// "DAILY PULSE", the tagline and the brand terms Moment/Shock/Pulse stay English in both languages.
// Latest version: https://truziqscripting.github.io/thp-command-center/widget/THP-Quote.js
// Works offline: the 50 official THP quotes live inside this script; a new one appears every day at midnight.

// Your defaults (filled in by the configurator; a widget Parameter still overrides them)
const DEFAULT_LANG = "en";    // "en" | "nl"
const DEFAULT_THEME = "auto"; // "auto" | "dark" | "light"
// ---- end of header (kept readable; the code below is minified by build.js) ----
const APP_URL = "https://truziqscripting.github.io/thp-command-center/"; // tap opens THP Command Center
const QUOTES = /*QUOTES*/; // PROJECT THP — 50 Official Quotes v1.0: [chapter, English, Nederlands]
const THEME_NL = { "The Pulse": "De Pulse", "The Shock": "De Shock", "The Movement": "De Beweging", "The Inner War": "De Innerlijke Strijd", "The Evolution": "De Evolutie" };
const EPOCH = Date.UTC(2026, 11, 3); // Daily Pulse chronologisch (THP Database / THP Widget): 3 dec 2026 (Europe/Amsterdam) = quote 1, dan 2..50, daarna weer 1
const OPT = parseOpts(args.widgetParameter, { theme: DEFAULT_THEME, lang: DEFAULT_LANG });
const amsDate = d => { const p = {}; try { new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).forEach(x => { p[x.type] = x.value; }); } catch (e) {} return p.year ? [+p.year, +p.month - 1, +p.day] : [d.getFullYear(), d.getMonth(), d.getDate()]; };
const indexFor = d => { const [y, m, dd] = amsDate(d), day = Math.round((Date.UTC(y, m, dd) - EPOCH) / 864e5); return ((day % QUOTES.length) + QUOTES.length) % QUOTES.length; };
const font = (w, s) => new Font(w === 700 ? "AvenirNext-Bold" : w === 600 ? "AvenirNext-DemiBold" : "AvenirNext-Medium", s);
const fit = (t, base, max) => t.length > max ? Math.max(base * 0.72, base * max / t.length) : base;
function addText(stack, s, f, color, lines, scale) {
  const t = stack.addText(s); t.font = f; if (color) t.textColor = color; if (lines) t.lineLimit = lines; if (scale) t.minimumScaleFactor = scale; return t;
}

function build(family) {
  const nl = OPT.lang === "nl", now = new Date(), d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const i = indexFor(d), q = QUOTES[i], text = nl ? q[2] : q[1], theme = (nl && THEME_NL[q[0]]) || q[0];
  const w = new ListWidget();
  w.url = APP_URL;
  w.refreshAfterDate = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 5);

  // lock screen
  if (family === "accessoryInline") { w.addText("THP · " + text); return w; }
  if (family === "accessoryCircular") {
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const r1 = s.addStack(); r1.addSpacer(); addLogo(r1, "mark", 11, Color.white(), "dark"); r1.addSpacer();
    s.addSpacer(2);
    const r2 = s.addStack(); r2.addSpacer(); addText(r2, String(i + 1).padStart(2, "0"), Font.semiboldSystemFont(9)).centerAlignText(); r2.addSpacer();
    return w;
  }
  if (family === "accessoryRectangular") {
    const h = w.addStack(); h.centerAlignContent(); addLogo(h, "mark", 9, Color.white(), "dark"); h.addSpacer(5);
    addText(h, theme.toUpperCase(), Font.boldSystemFont(10)).textOpacity = 0.7;
    addText(w, text, Font.semiboldSystemFont(13), null, 3, 0.6);
    return w;
  }

  // home screen
  const c = palette(OPT.theme), small = family === "small", large = family === "large";
  w.backgroundColor = c.BG;
  w.setPadding(small ? 14 : 15, small ? 15 : 18, small ? 13 : 14, small ? 15 : 18);
  const head = w.addStack(); head.centerAlignContent();
  addLogo(head, "mark", 13, c.FG, OPT.theme); // official THP monogram
  if (!small) { head.addSpacer(8); addText(head, "DAILY PULSE", font(600, 10), c.MUTE); }
  head.addSpacer();
  addText(head, (small ? "" : DAYS[OPT.lang][d.getDay()] + " ") + d.getDate() + " " + MONTHS[OPT.lang][d.getMonth()], font(600, 10), c.MUTE);
  w.addSpacer();
  if (large) { addText(w, "────────────╱╲╱‾──────────", Font.systemFont(9), c.FG, 1, 0.5); w.addSpacer(8); }
  addText(w, text, font(700, fit(text, small ? 17 : large ? 30 : 21, small ? 58 : large ? 120 : 92)), c.FG, 0, 0.6);
  w.addSpacer();
  const foot = w.addStack(); foot.centerAlignContent();
  const chip = foot.addStack(); chip.backgroundColor = c.FG; chip.cornerRadius = 9; chip.setPadding(3, 8, 3, 8);
  addText(chip, theme.toUpperCase(), font(600, 9), c.BG);
  foot.addSpacer();
  if (!small) addText(foot, (nl ? "Nr. " : "No. ") + String(i + 1).padStart(2, "0") + " / " + QUOTES.length, font(600, 10), c.MUTE);
  if (large) { w.addSpacer(10); addText(w, "Live the Moment. Embrace the Shock. Feel the Pulse.", font(500, 11), c.SEC, 1, 0.7); }
  return w;
}

if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(build(config.widgetFamily));
else {
  const sizes = ["small", "medium", "large"], pick = new Alert(); pick.title = "THP · Daily Pulse"; pick.message = "Preview size";
  sizes.forEach(s => pick.addAction(s)); pick.addCancelAction("Cancel");
  const r = await pick.presentSheet();
  if (r >= 0) await build(sizes[r])["present" + sizes[r][0].toUpperCase() + sizes[r].slice(1)]();
}
Script.complete();
