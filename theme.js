/* THP theme: loaded synchronously in <head> so colours apply before first paint. */
(function () {
  'use strict';
  var KEY = 'thp-theme-v1';
  var DEFAULT = { accent: '#000000', bg: '#ffffff', surface: '#f2f2f2', text: '#000000' };
  var OLD_DEFAULT = { accent: '#00e676', bg: '#000000', surface: '#0d0d0d', text: '#ffffff' };
  var MIG_KEY = 'thp-theme-mig';
  var PRESETS = [
    { id: 'default', name: 'White', accent: '#000000', bg: '#ffffff', surface: '#f2f2f2', text: '#000000' },
    { id: 'dark', name: 'Black', accent: '#ffffff', bg: '#000000', surface: '#1c1c1c', text: '#ffffff' },
  ];
  var HEX = /^#[0-9a-f]{6}$/i;
  function norm(h, fb) { h = String(h || '').trim(); if (/^#[0-9a-f]{3}$/i.test(h)) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return HEX.test(h) ? h.toLowerCase() : fb; }
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function hex(c) { return '#' + c.map(function (v) { return Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'); }).join(''); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function rgba(h, a) { var c = rgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function lum(h) { return rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function onColor(h) { return contrast(h, '#000000') >= contrast(h, '#ffffff') ? '#000000' : '#ffffff'; }
  function readable(c, bg, min) { var tgt = lum(bg) < 0.4 ? '#ffffff' : '#000000', out = c; for (var i = 1; i <= 10 && contrast(out, bg) < min; i++) out = mix(c, tgt, i / 10); return out; }
  /* Brand palette is black/white only (Omar, 30 nov 2026): any stored theme resolves to White or Black; no accent colour. */
  function clean(t) { t = t || {}; var bg = norm(t.bg, DEFAULT.bg); return lum(bg) < 0.4 ? { accent: '#ffffff', bg: '#000000', surface: '#1c1c1c', text: '#ffffff' } : { accent: '#000000', bg: '#ffffff', surface: '#f2f2f2', text: '#000000' }; }
  function same(a, b) { return a.accent === b.accent && a.bg === b.bg && a.surface === b.surface && a.text === b.text; }
  /* One-time v14 migration: a theme still equal to the old green default moves to the new white/black default; custom colours are kept. */
  function migrate() {
    try {
      if (localStorage.getItem(MIG_KEY) === '14') return;
      var raw = localStorage.getItem(KEY);
      if (raw && same(clean(JSON.parse(raw)), OLD_DEFAULT)) localStorage.setItem(KEY, JSON.stringify(DEFAULT));
      localStorage.setItem(MIG_KEY, '14');
    } catch (e) {}
  }
  function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return clean(DEFAULT); } }
  function save(t) { try { localStorage.setItem(KEY, JSON.stringify(clean(t))); } catch (e) {} }
  function apply(t) {
    t = clean(t);
    var dark = lum(t.bg) < 0.4;
    var mono = contrast(t.accent, t.text) < 1.6; /* accent equals the text colour (black on white / white on black) */
    var a2 = mono ? mix(t.accent, t.bg, 0.45) : readable(mix(t.accent, dark ? '#ffffff' : '#000000', dark ? 0.35 : 0.25), t.bg, 3);
    var seg = mono ? [mix(t.text, t.bg, 0.78), mix(t.text, t.bg, 0.6), mix(t.text, t.bg, 0.42), mix(t.text, t.bg, 0.22), t.accent]
                   : [mix(t.text, t.bg, 0.36), mix(t.text, t.bg, 0.16), a2, t.text, t.accent];
    var v = {
      '--s1': seg[0], '--s2': seg[1], '--s3': seg[2], '--s4': seg[3], '--s5': seg[4],
      /* v52: vlakken, lijnen en grijzen van de website (thp-website PR #14), afgerond op zuiver grijs */
      '--bg': t.bg, '--panel': dark ? '#0b0b0b' : '#f5f5f5', '--text': t.text, '--accent': t.accent,
      '--panel2': dark ? '#131313' : '#ededed', '--line': dark ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.09)',
      '--line-strong': dark ? 'rgba(255,255,255,.24)' : 'rgba(0,0,0,.22)', '--line-in': dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)',
      '--hi': dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.035)', '--mute2': dark ? '#a1a1a1' : '#636363',
      '--mute': dark ? '#8e8e8e' : '#6e6e6e',
      '--accent2': a2,
      '--accent-text': readable(t.accent, t.bg, 3),
      '--sec': dark ? '#c8c8c8' : '#3a3a3a',
      '--accent-soft': rgba(t.accent, mono ? 0.07 : 0.1), '--accent-line': rgba(t.accent, mono ? 0.3 : 0.4),
      '--banner-bg': mono ? (dark ? '#0b0b0b' : '#f5f5f5') : mix(t.bg, t.accent, dark ? 0.12 : 0.1), '--banner-border': rgba(t.accent, 0.35),
      '--shadow': 'none',
      '--glow-shadow': mono ? '0 6px 14px -4px ' + rgba(t.text, 0.25) : '0 10px 15px -3px ' + rgba(t.accent, 0.22) + ', 0 4px 6px -4px ' + rgba(t.accent, 0.12),
      '--on-accent': onColor(t.accent),
      '--bar-bg': rgba(t.bg, 0.72), '--glow': rgba(t.accent, 0.7), '--glow0': rgba(t.accent, 0),
      '--hero-glow': rgba(t.accent, 0.22), '--tint': mix(t.bg, t.accent, 0.08), '--tint-line': mix(t.surface, t.accent, 0.3)
    };
    var s = document.documentElement.style;
    for (var k in v) s.setProperty(k, v[k]);
    s.colorScheme = dark ? 'dark' : 'light';
    var ms = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < ms.length; i++) ms[i].setAttribute('content', t.bg);
    document.documentElement.setAttribute('data-dark', dark ? '1' : '0');
    document.documentElement.style.backgroundColor = t.bg;
    if (document.body) document.body.style.backgroundColor = t.bg;
    return t;
  }
  window.THPTheme = { KEY: KEY, DEFAULT: DEFAULT, OLD_DEFAULT: OLD_DEFAULT, PRESETS: PRESETS, load: load, save: save, apply: apply, clean: clean, contrast: contrast, onColor: onColor };
  migrate();
  apply(load());
})();
