#!/usr/bin/env bash
# Tries the launcher with throwaway data and a pretend browser, so no window opens.
cd "$(dirname "$0")/.." || exit 1
export YEAR_QUILT_DATA=$(mktemp -d) YEAR_QUILT_PORT=48060 YEAR_QUILT_BROWSER=echo XDG_STATE_HOME=$(mktemp -d)
pid() { curl -s "http://127.0.0.1:48060/api/ping" | python3 -c 'import json,sys; print(json.load(sys.stdin)["pid"])'; }
a=$(bin/year-quilt); one=$(pid); b=$(bin/year-quilt); two=$(pid); kill "$one"
[ "$a" = "--app=http://127.0.0.1:48060/" ] && [ "$a" = "$b" ] && [ "$one" = "$two" ] && echo "  ok  launcher starts one server, then reuses it" || { echo "  FAILED launcher: $a / $b / $one / $two"; exit 1; }
