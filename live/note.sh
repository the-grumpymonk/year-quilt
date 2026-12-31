#!/usr/bin/env bash
# Usage: note.sh claude|grok "what I'm doing"   (shows in Agent Studio's Live tab)
who="$1"; shift
echo "$(date '+%-I:%M %p')  $who: $*" >> "/home/thegrumpymonk/apps/year-quilt/live/worklog.txt"
