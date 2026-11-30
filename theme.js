/* THP theme: loaded synchronously in <head> so colours apply before first paint. */
(function () {
  'use strict';
  var KEY = 'thp-theme-v1';
  var DEFAULT = { accent: '#00e676', bg: '#000000', surface: '#0d0d0d', text: '#ffffff' };
  var PRESETS = [
    { id: 'default', name: 'Default (green)', accent: '#00e676', bg: '#000000', surface: '#0d0d0d', text: '#ffffff' },
    { id: 'blue', name: 'Blue', accent: '#2979ff', bg: '#000000', surface: '#0d0d0d', text: '#ffffff' },
    { id: 'red', name: 'Red', accent: '#ff1744', bg: '#000000', surface: '#0d0d0d', text: '#ffffff' },
    { id: 'gold', name: 'Gold', accent: '#ffc400', bg: '#000000', surface: '#0d0d0d', text: '#ffffff' },
    { id: 'light', name: 'Light (green)', accent: '#00c853', bg: '#ffffff', surface: '#f2f2f2', text: '#000000' }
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
  function clean(t) { t = t || {}; return { accent: norm(t.accent, DEFAULT.accent), bg: norm(t.bg, DEFAULT.bg), surface: norm(t.surface, DEFAULT.surface), text: norm(t.text, DEFAULT.text) }; }
  function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return clean(DEFAULT); } }
  function save(t) { try { localStorage.setItem(KEY, JSON.stringify(clean(t))); } catch (e) {} }
  function apply(t) {
    t = clean(t);
    var dark = lum(t.bg) < 0.4;
    var v = {
      '--bg': t.bg, '--panel': t.surface, '--text': t.text, '--accent': t.accent,
      '--panel2': mix(t.surface, t.text, 0.07), '--line': mix(t.surface, t.text, 0.16),
      '--mute': mix(t.text, t.bg, 0.36),
      '--accent2': readable(mix(t.accent, dark ? '#ffffff' : '#000000', dark ? 0.35 : 0.25), t.bg, 3),
      '--accent-text': readable(t.accent, t.bg, 3),
      '--sec': mix(t.text, t.bg, 0.16),
      '--accent-soft': rgba(t.accent, 0.1), '--accent-line': rgba(t.accent, 0.4),
      '--banner-bg': mix(t.bg, t.accent, dark ? 0.12 : 0.1), '--banner-border': rgba(t.accent, 0.35),
      '--shadow': dark ? 'none' : '0 1px 2px rgba(10,10,10,.04), 0 1px 1px rgba(10,10,10,.06)',
      '--glow-shadow': '0 10px 15px -3px ' + rgba(t.accent, 0.22) + ', 0 4px 6px -4px ' + rgba(t.accent, 0.12),
      '--on-accent': onColor(t.accent),
      '--bar-bg': rgba(t.bg, 0.78), '--glow': rgba(t.accent, 0.7), '--glow0': rgba(t.accent, 0),
      '--hero-glow': rgba(t.accent, 0.22), '--tint': mix(t.bg, t.accent, 0.08), '--tint-line': mix(t.surface, t.accent, 0.3)
    };
    var s = document.documentElement.style;
    for (var k in v) s.setProperty(k, v[k]);
    s.colorScheme = dark ? 'dark' : 'light';
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t.bg);
    return t;
  }
  window.THPTheme = { KEY: KEY, DEFAULT: DEFAULT, PRESETS: PRESETS, load: load, save: save, apply: apply, clean: clean, contrast: contrast, onColor: onColor };
  apply(load());
})();
