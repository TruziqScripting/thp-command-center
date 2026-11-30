/* Test preload (NODE_OPTIONS="--require test/ungate.js"): since v47 the CC login gate is armed by default.
   Mocked suites run without a session, so on a fresh test profile we opt that device out (localStorage thp-gate = '0',
   only when the key was never set; a real sign-in still sets '1'). THP_KEEP_GATE=1 disables this (gate tests). */
'use strict';
if (!process.env.THP_KEEP_GATE) {
  const Module = require('module'), load = Module._load;
  const INIT = "try{if(localStorage.getItem('thp-gate')===null)localStorage.setItem('thp-gate','0')}catch(e){}";
  const pagePP = async p => { await p.evaluateOnNewDocument(INIT).catch(() => {}); return p; };
  const wrapPP = obj => {
    if (!obj || obj.__ung) return obj; obj.__ung = 1;
    const np = obj.newPage && obj.newPage.bind(obj); if (np) obj.newPage = async (...a) => pagePP(await np(...a));
    for (const k of ['createBrowserContext', 'createIncognitoBrowserContext']) { const f = obj[k] && obj[k].bind(obj); if (f) obj[k] = async (...a) => wrapPP(await f(...a)); }
    const pages = obj.pages && obj.pages.bind(obj); if (pages) obj.pages = async () => Promise.all((await pages()).map(pagePP));
    return obj;
  };
  const wrapPW = obj => {
    if (!obj || obj.__ung) return obj; obj.__ung = 1;
    const nc = obj.newContext && obj.newContext.bind(obj); if (nc) obj.newContext = async (...a) => { const c = await nc(...a); await c.addInitScript(INIT); return c; };
    const np = obj.newPage && obj.newPage.bind(obj); if (np) obj.newPage = async (...a) => { const p = await np(...a); await p.context().addInitScript(INIT); return p; };
    return obj;
  };
  Module._load = function (req, ...rest) {
    const m = load.call(this, req, ...rest);
    if (m && typeof m === 'object' && !m.__ung && typeof m.launch === 'function' && typeof m.connect === 'function' && !m.chromium) { m.__ung = 1; const L = m.launch.bind(m); m.launch = async (...a) => wrapPP(await L(...a)); if (m.default && m.default.launch) m.default.launch = m.launch; }
    if (m && typeof m === 'object' && !m.__ung && m.chromium && typeof m.chromium.launch === 'function') { m.__ung = 1; for (const t of ['chromium', 'firefox', 'webkit']) if (m[t]) { const L = m[t].launch.bind(m[t]); m[t].launch = async (...a) => wrapPW(await L(...a)); const LP = m[t].launchPersistentContext && m[t].launchPersistentContext.bind(m[t]); if (LP) m[t].launchPersistentContext = async (...a) => { const c = await LP(...a); await c.addInitScript(INIT); return c; }; } }
    return m;
  };
}
