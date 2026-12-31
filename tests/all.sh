#!/usr/bin/env bash
# Runs every check side by side, always with throwaway data. Pictures land in /tmp/yq-shots. About a minute.
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d)
# at most 7 at a time, so the pretend browsers don't slow each other down
run() { local name=$1; shift; while [ "$(jobs -rp | wc -l)" -ge 7 ]; do wait -n; done; { timeout 100 "$@" >"$out/$name" 2>&1 || echo "$name" >>"$out/.failed"; } & }
for n in family solo small palettes pwa years restore readings; do run "phone-$n" node tests/phone.mjs $n; done
for n in daily milestones years hands readings; do run "computer-$n" node tests/app.mjs $n; done
run server python3 tests/test_server.py; run launcher tests/launcher.sh; run sync node tests/sync.mjs; run sync-phones node tests/family.mjs; run readings node tests/readings.mjs; run invite node tests/qr.mjs; run stamp node tools/stamp.mjs --check
wait; cat "$out"/*; [ -e "$out/.failed" ] || { echo "ALL GOOD"; exit 0; }
echo "SOMETHING FAILED:" $(cat "$out/.failed"); exit 1
