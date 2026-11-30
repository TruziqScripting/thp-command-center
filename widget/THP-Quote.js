// THP-Quote — Daily Pulse quote widget for iPhone (home & lock screen), THP · The Heart Pulse.
// For the free iOS app Scriptable. Live the Moment. Embrace the Shock. Feel the Pulse.
// Easiest: choose your options at https://truziqscripting.github.io/thp-command-center/widget/quote.html
//   and tap "Copy my script" — your language and colour are then filled in below as defaults.
// Setup: Scriptable → + → name it "THP-Quote" → paste this script → run once.
// Then: long-press home screen → + → Scriptable → pick a size → Edit widget → Script: THP-Quote.
// Optional widget Parameter (Edit widget → Parameter) overrides the defaults below: colour and/or language,
//   in any order, separated by a space, comma, semicolon or slash. Case doesn't matter. Unknown words are ignored.
//   Colour:   auto | light | dark | offwhite   (auto = follows iPhone light/dark mode)
//   Language: en | nl                          ("english"/"nederlands"/"dutch" also work)
//   Examples: "nl"   "dark,nl"   "offwhite nl"   "light"   "en dark"
// "DAILY PULSE", the tagline and the brand terms Moment/Shock/Pulse stay English in both languages.
// Latest version: https://truziqscripting.github.io/thp-command-center/widget/THP-Quote.js
// Works offline: the 60 quotes live inside this script; a new one appears every day at midnight.

// Your defaults (filled in by the configurator; a widget Parameter still overrides them)
const DEFAULT_LANG = "en";    // "en" | "nl"
const DEFAULT_THEME = "auto"; // "auto" | "dark" | "light" | "offwhite"

const APP_URL = "https://truziqscripting.github.io/thp-command-center/"; // tap opens THP Command Center
const MARK = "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";

// 60 original THP quotes: [theme, English, Nederlands]
const QUOTES = [
    ["Moment","You were not made to watch your life. You were made to live it.","Je bent niet gemaakt om naar je leven te kijken. Je bent gemaakt om het te leven."],
    ["Moment","Today is not practice. This is the moment.","Vandaag is geen oefening. Dit is het moment."],
    ["Moment","Put the phone down. The moment is looking at you.","Leg je telefoon weg. Het moment kijkt naar jou."],
    ["Moment","Most people wait for a better day. Live this one.","De meeste mensen wachten op een betere dag. Leef deze."],
    ["Moment","A memory is just a moment you were fully present for.","Een herinnering is een moment waarin je echt aanwezig was."],
    ["Moment","Now is the only place life ever happens.","Het leven gebeurt alleen nu."],
    ["Moment","Don't scroll past your own life.","Scroll niet voorbij aan je eigen leven."],
    ["Moment","Slow down long enough to feel it.","Vertraag. Lang genoeg om het te voelen."],
    ["Moment","The best moments don't ask for permission. They ask for presence.","De beste momenten vragen geen toestemming. Ze vragen aanwezigheid."],
    ["Moment","One fully lived hour beats a year on autopilot.","Eén uur echt leven wint van een jaar op de automatische piloot."],
    ["Shock","Comfort is quiet. Growth is loud.","Comfort is stil. Groei maakt lawaai."],
    ["Shock","The shock is the start, not the end.","De shock is het begin, niet het einde."],
    ["Shock","If it scares you a little, it's probably the right door.","Maakt het je een beetje bang? Dan is het waarschijnlijk de juiste deur."],
    ["Shock","Your comfort zone has no view.","Vanuit je comfortzone heb je geen uitzicht."],
    ["Shock","Step out. Feel the cold. Come back stronger.","Stap eruit. Voel de kou. Kom sterker terug."],
    ["Shock","The moment you hesitate is the moment that matters.","Het moment dat je twijfelt, is het moment dat telt."],
    ["Shock","Nothing changes until something shakes.","Niets verandert tot er iets schudt."],
    ["Shock","Choose the uncomfortable truth over the comfortable story.","Kies de ongemakkelijke waarheid boven het comfortabele verhaal."],
    ["Shock","Every boundary you push becomes your new ground.","Elke grens die je verlegt, wordt je nieuwe basis."],
    ["Shock","Be afraid. Do it anyway. Feel the pulse.","Wees bang. Doe het toch. Voel de pulse."],
    ["Pulse","Find what moves you. Then move.","Vind wat je raakt. En kom dan in beweging."],
    ["Pulse","Your heartbeat is proof you're not finished.","Je hartslag is het bewijs dat je nog niet klaar bent."],
    ["Pulse","Listen inward. The pulse never lies.","Luister naar binnen. De pulse liegt nooit."],
    ["Pulse","What makes your heart race is pointing somewhere.","Waar je hart sneller van gaat kloppen, wijst ergens naartoe."],
    ["Pulse","Live by the pulse within, not the noise around you.","Leef naar de pulse in jezelf, niet naar het lawaai om je heen."],
    ["Pulse","Feel first. Then decide.","Eerst voelen. Dan beslissen."],
    ["Pulse","A life without pulse is just a schedule.","Een leven zonder pulse is gewoon een agenda."],
    ["Pulse","When you feel it, follow it.","Voel je het? Volg het."],
    ["Pulse","The pulse is quiet. That's why you have to listen.","De pulse is stil. Daarom moet je luisteren."],
    ["Pulse","Energy doesn't lie. Notice where yours goes.","Energie liegt niet. Let op waar die van jou naartoe gaat."],
    ["Awareness","Awareness is the first step. Action is the second. Growth is the reward.","Bewustzijn is stap één. Actie is stap twee. Groei is de beloning."],
    ["Awareness","You can't change what you refuse to see.","Je kunt niet veranderen wat je weigert te zien."],
    ["Awareness","Notice the pattern. Break the pattern.","Zie het patroon. Doorbreek het patroon."],
    ["Awareness","Wake up before life wakes you up.","Word wakker voordat het leven je wakker schudt."],
    ["Awareness","The illusion is that you have time. The truth is you have now.","De illusie is dat je tijd hebt. De waarheid is dat je nu hebt."],
    ["Awareness","See clearly. Then choose boldly.","Kijk helder. Kies dan gedurfd."],
    ["Growth","Growth is never comfortable. It's always worth it.","Groei is nooit comfortabel. Het is het altijd waard."],
    ["Growth","Become who you'd follow.","Word iemand die jij zelf zou volgen."],
    ["Growth","Small steps. Every day. No excuses.","Kleine stappen. Elke dag. Geen excuses."],
    ["Growth","Goals set the direction. Habits do the walking.","Doelen geven de richting. Gewoontes zetten de stappen."],
    ["Growth","The person you become is built in the moments nobody sees.","Wie je wordt, bouw je in de momenten die niemand ziet."],
    ["Growth","Learn. Live. Grow. Repeat.","Leer. Leef. Groei. Herhaal."],
    ["Discipline","Discipline turns a wish into a date.","Discipline maakt van een wens een afspraak."],
    ["Discipline","Feelings come and go. The work stays.","Gevoelens komen en gaan. Het werk blijft."],
    ["Discipline","Show up on the days you don't feel it. Those days count double.","Kom opdagen op de dagen dat je het niet voelt. Die dagen tellen dubbel."],
    ["Discipline","Your future is built quietly. Keep building.","Je toekomst wordt in stilte gebouwd. Blijf bouwen."],
    ["Authenticity","Show up as you are. That's the whole point.","Kom zoals je bent. Daar draait het om."],
    ["Authenticity","Be real. It's rarer than perfect.","Wees echt. Dat is zeldzamer dan perfect."],
    ["Authenticity","Less decoration. More meaning.","Minder decoratie. Meer betekenis."],
    ["Authenticity","Wear who you are.","Draag wie je bent."],
    ["Authenticity","Stop performing your life. Start living it.","Stop met je leven opvoeren. Begin het te leven."],
    ["Connection","Some moments only exist when you share them.","Sommige momenten bestaan alleen als je ze deelt."],
    ["Connection","Find your people. Feel the pulse together.","Vind je mensen. Voel samen de pulse."],
    ["Connection","Alone you move. Together you become a movement.","Alleen kom je in beweging. Samen word je een beweging."],
    ["Connection","The right people make every moment louder.","De juiste mensen maken elk moment luider."],
    ["Connection","Give more than you take. That's how movements grow.","Geef meer dan je neemt. Zo groeit een beweging."],
    ["Legacy","Build something your future self will thank you for.","Bouw iets waar je toekomstige zelf je dankbaar voor is."],
    ["Legacy","Legacy isn't what you leave behind. It's how you live today.","Nalatenschap is niet wat je achterlaat. Het is hoe je vandaag leeft."],
    ["Legacy","Live in a way that leaves a pulse behind.","Leef zo dat je een pulse achterlaat."],
    ["Legacy","Don't just exist. Leave a mark.","Besta niet alleen. Laat een spoor achter."]
  ];
const L10N = {
  en: { months: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], days: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], no: "No.", themes: {} },
  nl: { months: ["jan","feb","mrt","apr","mei","jun","jul","aug","sep","okt","nov","dec"], days: ["zo","ma","di","wo","do","vr","za"], no: "Nr.",
        themes: { Awareness: "Bewustzijn", Growth: "Groei", Authenticity: "Echtheid", Connection: "Verbinding", Legacy: "Nalatenschap" } }
};
const STEP = 37; // coprime with 60 → each quote once per 60-day cycle (same order as the web widget)

function palette(mode) {
  const fixed = (bg, fg) => ({ bg: new Color(bg), fg: new Color(fg), sec: new Color(fg, 0.62), mute: new Color(fg, 0.42) });
  if (mode === "dark") return fixed("#000000", "#FFFFFF");
  if (mode === "light") return fixed("#FFFFFF", "#000000");
  if (mode === "offwhite") return fixed("#F5F3EE", "#000000");
  return {
    bg: Color.dynamic(new Color("#FFFFFF"), new Color("#000000")),
    fg: Color.dynamic(new Color("#000000"), new Color("#FFFFFF")),
    sec: Color.dynamic(new Color("#000000", 0.6), new Color("#FFFFFF", 0.62)),
    mute: Color.dynamic(new Color("#000000", 0.4), new Color("#FFFFFF", 0.42)),
  };
}
function indexFor(d) {
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  return ((day * STEP) % QUOTES.length + QUOTES.length) % QUOTES.length;
}
function markImage(fg) {
  // tint the black/white PNG mark to the text colour
  return Image.fromData(Data.fromBase64String(MARK));
}
function font(w, s) {
  const names = { 700: "AvenirNext-Bold", 600: "AvenirNext-DemiBold", 500: "AvenirNext-Medium" };
  return new Font(names[w] || "AvenirNext-Medium", s) || Font.boldSystemFont(s);
}
function fit(text, base, max) { return text.length > max ? Math.max(base * 0.72, base * max / text.length) : base; }

// "dark,nl" / "offwhite nl" / "NL" → { mode, lang }
function parseParam(raw) {
  const t = String(DEFAULT_THEME).toLowerCase(), l = String(DEFAULT_LANG).toLowerCase();
  const out = { mode: ["light", "dark", "offwhite"].includes(t) ? t : "", lang: l === "nl" ? "nl" : "en" };
  String(raw || "").toLowerCase().split(/[\s,;\/|]+/).forEach(w => {
    if (["light", "dark", "offwhite"].includes(w)) out.mode = w;
    else if (["auto", "system"].includes(w)) out.mode = "";
    else if (["off-white", "off"].includes(w)) out.mode = "offwhite";
    else if (["nl", "nederlands", "dutch"].includes(w)) out.lang = "nl";
    else if (["en", "english", "engels"].includes(w)) out.lang = "en";
  });
  return out;
}

function build(family, mode, lang) {
  const L = L10N[lang] || L10N.en, MONTHS = L.months, DAYS = L.days;
  const now = new Date(), d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const i = indexFor(d), q = QUOTES[i], text = lang === "nl" ? q[2] : q[1], theme = L.themes[q[0]] || q[0];
  const w = new ListWidget();
  w.url = APP_URL;
  w.refreshAfterDate = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 5);

  // ----- lock screen -----
  if (family === "accessoryInline") { w.addText("THP · " + text); return w; }
  if (family === "accessoryCircular") {
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const a = s.addText("THP"); a.font = Font.boldSystemFont(12); a.centerAlignText();
    const b = s.addText(theme.toUpperCase().slice(0, 6)); b.font = Font.semiboldSystemFont(8); b.centerAlignText();
    return w;
  }
  if (family === "accessoryRectangular") {
    const h = w.addText("THP · " + theme.toUpperCase()); h.font = Font.boldSystemFont(10); h.textOpacity = 0.7;
    const t = w.addText(text); t.font = Font.semiboldSystemFont(13); t.minimumScaleFactor = 0.6; t.lineLimit = 3;
    return w;
  }

  // ----- home screen -----
  const c = palette(mode);
  const small = family === "small", large = family === "large";
  w.backgroundColor = c.bg;
  w.setPadding(small ? 14 : 15, small ? 15 : 18, small ? 13 : 14, small ? 15 : 18);

  const head = w.addStack(); head.centerAlignContent();
  const m = head.addImage(markImage()); m.imageSize = new Size(26, 13); m.tintColor = c.fg;
  if (!small) { head.addSpacer(8); const e = head.addText("DAILY PULSE"); e.font = font(600, 10); e.textColor = c.mute; }
  head.addSpacer();
  const dt = head.addText((small ? "" : DAYS[d.getDay()] + " ") + d.getDate() + " " + MONTHS[d.getMonth()]);
  dt.font = font(600, 10); dt.textColor = c.mute;

  w.addSpacer();
  if (large) {
    const pulse = w.addText("────────────╱╲╱‾──────────"); pulse.font = Font.systemFont(9); pulse.textColor = c.fg; pulse.lineLimit = 1; pulse.minimumScaleFactor = 0.5;
    w.addSpacer(8);
  }
  const base = small ? 17 : large ? 30 : 21, max = small ? 58 : large ? 120 : 92;
  const qt = w.addText(text); qt.font = font(700, fit(text, base, max)); qt.textColor = c.fg; qt.minimumScaleFactor = 0.6;
  w.addSpacer();

  const foot = w.addStack(); foot.centerAlignContent();
  const chip = foot.addStack(); chip.backgroundColor = c.fg; chip.cornerRadius = 9; chip.setPadding(3, 8, 3, 8);
  const ct = chip.addText(theme.toUpperCase()); ct.font = font(600, 9); ct.textColor = c.bg;
  foot.addSpacer();
  if (!small) { const no = foot.addText(L.no + " " + String(i + 1).padStart(2, "0") + " / " + QUOTES.length); no.font = font(600, 10); no.textColor = c.mute; }

  if (large) {
    w.addSpacer(10);
    const tag = w.addText("Live the Moment. Embrace the Shock. Feel the Pulse."); tag.font = font(500, 11); tag.textColor = c.sec; tag.lineLimit = 1; tag.minimumScaleFactor = 0.7;
  }
  return w;
}

const { mode, lang } = parseParam(args.widgetParameter);
if (config.runsInWidget || config.runsInAccessoryWidget) {
  Script.setWidget(build(config.widgetFamily, mode, lang));
} else {
  const pick = new Alert(); pick.title = "THP · Daily Pulse"; pick.message = "Preview size";
  ["small", "medium", "large"].forEach(s => pick.addAction(s)); pick.addCancelAction("Cancel");
  const r = await pick.presentSheet();
  if (r >= 0) { const s = ["small", "medium", "large"][r], w = build(s, mode, lang); await w["present" + s[0].toUpperCase() + s.slice(1)](); }
}
Script.complete();
// GENERATED by widget/daily-pulse/build.js from quotes.json — edit the sources, not this file.
