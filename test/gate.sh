#!/usr/bin/env bash
# THP CC release gate: every suite must pass before a push. Usage: test/gate.sh [URL]  (default: local server on :8765)
# Suites: smoke (repo), mocked regression suites (THP_SUITES, default /workspace/thp-gate), THP Tools academy test, cards, dashboard, Lesmanager, RLS suite.
# RLS needs SUPABASE_DB_URL in the environment; without it the RLS step is SKIPPED with a warning (never prompts for secrets).
set -uo pipefail
URL=${1:-http://localhost:8765/}
ROOT=$(cd "$(dirname "$0")/.." && pwd)
SUITES=${THP_SUITES:-/workspace/thp-gate}
export NODE_PATH=${NODE_PATH:-/tmp/pwt/node_modules}
# v47: the login gate is armed by default; mocked suites opt their fresh test profile out (test/ungate.js). gate47 keeps the gate.
export NODE_OPTIONS="${NODE_OPTIONS:-} --require $ROOT/test/ungate.js"
T=$(mktemp -d /tmp/thp-gate.XXXXXX)   # per-run output dir (other agents run gates in parallel)
FAIL=0; ok(){ echo "PASS  $1"; }; ko(){ echo "FAIL  $1"; FAIL=1; }
for f in "$ROOT"/*.js "$ROOT"/academy/*.js; do node --check "$f" 2>/dev/null || ko "syntax $f"; done; ok syntax
if grep -nE ' on[a-z]+="' "$ROOT"/index.html >/dev/null; then ko "inline handlers in index.html"; else ok "no inline handlers"; fi
if grep -nE 'service_role|sb_secret_|SUPABASE_DB_URL=|BEGIN (RSA|EC|OPENSSH) PRIVATE' "$ROOT"/*.js "$ROOT"/index.html >/dev/null; then ko "secret-like string in frontend"; else ok "no secrets in frontend"; fi
V=$(grep -o "thp-cc-v[0-9]*" "$ROOT"/sw.js | head -1 | sed 's/thp-cc-v//'); BAD=$(grep -ho '?v=[0-9]*' "$ROOT"/index.html "$ROOT"/sw.js "$ROOT"/widget.js | sort -u | grep -v "?v=$V$" || true)
[ -z "$BAD" ] && ok "cache v$V and ?v= aligned" || ko "?v= mismatch: $BAD"
node "$ROOT"/test/smoke.js "$URL" >$T/smoke.txt 2>&1 && ok smoke || { ko smoke; tail -5 $T/smoke.txt; }
if [ -d "$SUITES" ]; then
  (cd "$SUITES" && bash runall.sh "$URL" gate) >$T/runall.txt 2>&1
  if grep -qE "errs \[\] bad \[\]" $T/runall.txt && ! grep -qE "errs \[['\"]|bad \[['\"{]|Error|Traceback" $T/runall.txt; then ok runall; else ko runall; fi
  THP_KEEP_GATE=1 timeout 150 node "$SUITES/gate47.js" "$URL" >$T/gate47.txt 2>&1; grep -q '"errs": \[\]' $T/gate47.txt && ok "gate47 (login gate, fonts, pdf.js, CSP, a11y, push topic, deep link)" || { ko gate47; grep ASSERT $T/gate47.txt | head -5; }
  node "$SUITES/sw47.js" "$ROOT" >$T/sw47.txt 2>&1; grep -q '"errs":\[\]' $T/sw47.txt && ok "sw47 (cache strategy)" || { ko sw47; cat $T/sw47.txt; }
  for s in v38 bk38 co39 ios40 shs40 rm40 rm44 eco40 novis45; do timeout 150 node "$SUITES/$s.js" "$URL" >$T/$s.txt 2>&1; grep -q '"errs": \[\]' $T/$s.txt && ok "$s" || ko "$s"; done
else echo "WARN  suites dir $SUITES missing: mocked regression suites not run"; FAIL=1; fi
if [ -f /workspace/thp-academy-addons/test/academy-test.js ]; then
  (cd /workspace/thp-academy-addons && NODE_PATH=/workspace/thp/node_modules timeout 300 node test/academy-test.js "$ROOT" $T/ac) >$T/academy.txt 2>&1 && ok "academy (THP Tools)" || { ko academy; tail -5 $T/academy.txt; }
fi
node "$ROOT"/test/cards-test.js "$ROOT" >$T/cards.txt 2>&1 && ok "cards v2 (THP Tools)" || { ko "cards v2"; tail -5 $T/cards.txt; }
NODE_PATH=/workspace/thp/node_modules node "$ROOT"/test/dash-test.js "$ROOT" >$T/dash.txt 2>&1 && ok "dashboard + chat + feed" || { ko "dashboard + chat + feed"; tail -8 $T/dash.txt; }
ONLY_MENU=1 NODE_PATH=/workspace/thp/node_modules timeout 200 node "$ROOT"/test/click-test.js "$ROOT" >$T/click.txt 2>&1 && ok "click-test (zijbalk/menu klikbaar, desktop + iPhone)" || { ko "click-test"; tail -8 $T/click.txt; }
NODE_PATH=/workspace/thp/node_modules timeout 200 node "$ROOT"/test/seed-sync-test.js "$ROOT" >$T/seed.txt 2>&1 && ok "seed-sync (geen starters naar cloud met rijen)" || { ko "seed-sync"; tail -8 $T/seed.txt; }
NODE_PATH=/workspace/thp/node_modules timeout 120 node "$ROOT"/test/edge-strip.js "$URL" >$T/edge.txt 2>&1 && ok "edge-strip (iOS 26 bovenrand zonder blur)" || { ko "edge-strip"; tail -8 $T/edge.txt; }
node "$ROOT"/test/lesmanager.js "$ROOT" $T/lm >$T/lesmanager.txt 2>&1 && ok "lesmanager ($(tail -1 $T/lesmanager.txt))" || { ko lesmanager; grep -E "✗|Error" $T/lesmanager.txt | head -5; }
node "$ROOT"/test/events-test.js "$ROOT" >$T/events.txt 2>&1 && ok "events ($(tail -1 $T/events.txt))" || { ko events; grep -E '✗|Error' $T/events.txt | head -5; }
node "$ROOT"/test/nosymbols-test.js "$ROOT" >$T/nosym.txt 2>&1 && ok "geen middot of pijl in schermen" || { ko nosymbols; tail -8 $T/nosym.txt; }
node "$ROOT"/test/lessons-live-test.js >$T/lesslive.txt 2>&1 && ok "14 live lessen in voorbeeld ($(tail -1 $T/lesslive.txt))" || { ko lessons-live; tail -5 $T/lesslive.txt; }
node "$ROOT"/test/colors-test.js "$ROOT" >$T/colors.txt 2>&1 && ok "vier Brand Kit-kleuren ($(tail -1 $T/colors.txt))" || { ko colors; tail -3 $T/colors.txt; }
timeout 150 node "$ROOT"/test/website.js "$URL" $T >$T/website.txt 2>&1; grep -q '"errs": \[\]' $T/website.txt && ok "website + Apply Now (applications)" || { ko "website + Apply Now"; grep ASSERT $T/website.txt | head -5; }
NODE_PATH=/tmp/pwt/node_modules node "$ROOT"/test/apparel.js "$URL" >$T/apparel.txt 2>&1; grep -q '"errs": \[\]' $T/apparel.txt && ok "apparel (geen leerpijler)" || { ko apparel; grep ASSERT $T/apparel.txt | head -5; }
node "$ROOT"/test/docs-folders.js "$URL" >$T/docs-folders.txt 2>&1 && ok "docs folders" || { ko "docs folders"; tail -8 $T/docs-folders.txt; }
RLS=/workspace/thp-members/supabase/tests/run.sh
if [ -z "${SUPABASE_DB_URL:-}" ]; then echo "WARN  RLS suite SKIPPED: SUPABASE_DB_URL is not set (run by THP Database / with the URL in env)";
elif [ -x "$RLS" ] || [ -f "$RLS" ]; then bash "$RLS" >$T/rls.txt 2>&1 && ok RLS || { ko RLS; tail -5 $T/rls.txt; }; fi
echo "logs  $T"
[ $FAIL = 0 ] && echo "GATE PASSED" || { echo "GATE FAILED"; exit 1; }
