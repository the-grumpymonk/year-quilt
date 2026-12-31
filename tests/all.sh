#!/usr/bin/env bash
# Runs every check side by side, always with throwaway data. Pictures land in /tmp/yq-shots. About a minute.
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d); pids=()
run() { local name=$1; shift; timeout 110 "$@" >"$out/$name" 2>&1 & pids+=($!); }
for n in daily milestones years hands; do run "computer-$n" node tests/app.mjs $n; done
for n in solo family palettes pwa restore years small; do run "phone-$n" node tests/phone.mjs $n; done
run server python3 tests/test_server.py; run launcher tests/launcher.sh; run sync node tests/sync.mjs; run sync-phones node tests/family.mjs; run invite node tests/qr.mjs; run stamp node tools/stamp.mjs --check
bad=0; for p in "${pids[@]}"; do wait "$p" || bad=1; done
cat "$out"/*; [ $bad = 0 ] && echo "ALL GOOD" || echo "SOMETHING FAILED"; exit $bad
