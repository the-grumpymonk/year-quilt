#!/usr/bin/env bash
# Runs every check side by side, always with throwaway data. Pictures land in /tmp/yq-shots.
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d); pids=()
for n in daily milestones years hands; do timeout 110 node tests/app.mjs $n >"$out/$n" 2>&1 & pids+=($!); done
timeout 110 python3 tests/test_server.py >"$out/server" 2>&1 & pids+=($!)
timeout 30 tests/launcher.sh >"$out/launcher" 2>&1 & pids+=($!)
bad=0; for p in "${pids[@]}"; do wait "$p" || bad=1; done
cat "$out"/*; [ $bad = 0 ] && echo "ALL GOOD" || echo "SOMETHING FAILED"; exit $bad
