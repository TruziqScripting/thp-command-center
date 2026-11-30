# THP Academy (add-on, v36)

- `academy-stub.min.js` wordt altijd geladen (index.html). Daarin: de Home-tegel **Academy** (`category: 'addon'`), de 6 sub-tools (`parent: 'academy'`), de route `#/academy/*`, de Werkwijze-sectie (`ACADEMY_WW`) en `ACADEMY_HOST`. Dat laatste is de enige koppeling met de app: opslag (`state.academy`), render, modal en iconen.
- `academy.min.js` (tools + inhoud) en `academy.min.css` laden pas bij het eerste bezoek aan `#/academy…`. Ze staan wel in de SW-precache, zodat ze offline werken.
- Bronnen: `academy-stub.js`, `academy.js`, `academy-data.js`, `academy.css`. Na een wijziging: `./build.sh` (esbuild via npx). Daarna de `?v=` in index.html, sw.js en `AC_V` in de stub verhogen.
- Opslag is uitwisselbaar: een andere app definieert vóór `academy.min.js` zijn eigen `window.ACADEMY_HOST` met `store: { load(), save(obj) }`. `ACADEMY.toRows()` en `ACADEMY.fromRows()` zetten de data om naar en van rijen `{tool, entry_id, data}` voor `member_academy_entries`.
