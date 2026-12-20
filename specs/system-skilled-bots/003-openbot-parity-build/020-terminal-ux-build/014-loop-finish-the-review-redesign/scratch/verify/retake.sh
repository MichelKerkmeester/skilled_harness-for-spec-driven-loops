#!/bin/bash
# Every published terminal-screen PNG, the contact sheet and the index are newer than the last
# commit that touched the bots-tui crate.
set -u
ROOT=$(git rev-parse --show-toplevel) || exit 1
cd "$ROOT" || exit 1
C=.skilled/skills/system-skilled-bots/runtime/bots-tui
S=.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen
since=$(git log -1 --format=%ct -- "$C") || exit 1
stale=0; total=0
for f in "$S"/desktop/*.png "$S"/mobile/*.png "$S"/contact-sheet.html "$S"/index.md; do
  [ -e "$f" ] || { echo "missing $f"; stale=$((stale+1)); continue; }
  total=$((total+1))
  m=$(stat -f %m "$f")
  if [ "$m" -le "$since" ]; then stale=$((stale+1)); echo "older than the crate: $f"; fi
done
echo "checked $total files, $stale older than the last crate commit"
[ "$total" -gt 100 ] && [ "$stale" -eq 0 ]
