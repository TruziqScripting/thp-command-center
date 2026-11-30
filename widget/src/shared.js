// Shared by THP-Quote.js and THP-Widget.js (build.js puts it into both scripts, minified).
const MARK = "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";
const MONTHS = { en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], nl: ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"] };
const DAYS = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], nl: ["zo", "ma", "di", "wo", "do", "vr", "za"] };
const markImage = () => Image.fromData(Data.fromBase64String(MARK));

// Defaults + widget Parameter → options. Colour and language words are shared; extra(word, o) handles the rest.
function parseOpts(raw, o, extra) {
  const t = String(o.theme).toLowerCase();
  o.theme = ["dark", "light"].includes(t) ? t : ["offwhite", "off-white", "off"].includes(t) ? "light" : "auto"; // off-white retired → white
  o.lang = String(o.lang).toLowerCase() === "nl" ? "nl" : "en";
  String(raw || "").toLowerCase().split(/[\s,;\/|]+/).forEach(w => {
    if (["auto", "system"].includes(w)) o.theme = "auto";
    else if (["dark", "light"].includes(w)) o.theme = w;
    else if (["offwhite", "off-white", "off"].includes(w)) o.theme = "light"; // old Parameter words keep working
    else if (["nl", "nederlands", "dutch"].includes(w)) o.lang = "nl";
    else if (["en", "english", "engels"].includes(w)) o.lang = "en";
    else if (extra) extra(w, o);
  });
  return o;
}

// THP colours, pure black & white: auto follows iPhone light/dark; dark and light are fixed. Neutrals #F2F2F2 / #1C1C1C.
function palette(theme) {
  const C = (h, a) => new Color(h, a), D = (l, d) => Color.dynamic(l, d);
  const fixed = (bg, fg, chip) => ({ BG: C(bg), FG: C(fg), SEC: C(fg, 0.6), MUTE: C(fg, 0.42), TRACK: C(fg, fg === "#FFFFFF" ? 0.16 : 0.08), CHIP: C(chip) });
  if (theme === "dark") return fixed("#000000", "#FFFFFF", "#1C1C1C");
  if (theme === "light") return fixed("#FFFFFF", "#000000", "#F2F2F2");
  return { BG: D(C("#FFFFFF"), C("#000000")), FG: D(C("#000000"), C("#FFFFFF")), SEC: D(C("#000000", 0.6), C("#FFFFFF", 0.62)),
    MUTE: D(C("#000000", 0.4), C("#FFFFFF", 0.42)), TRACK: D(C("#000000", 0.08), C("#FFFFFF", 0.16)), CHIP: D(C("#F2F2F2"), C("#1C1C1C")) };
}
