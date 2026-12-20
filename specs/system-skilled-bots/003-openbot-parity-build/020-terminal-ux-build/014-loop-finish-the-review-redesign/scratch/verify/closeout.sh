#!/bin/bash
# Both the build phase and this loop phase validate strict with an explicit RESULT: PASSED, and
# the build phase has no open task.
set -u
ROOT=$(git rev-parse --show-toplevel) || exit 1
cd "$ROOT" || exit 1
B=specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build
V=.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh
ok=0
for p in "$B/013-review-redesign-build" "$B/014-loop-finish-the-review-redesign"; do
  out=$(bash "$V" "$p" --strict 2>&1)
  if printf '%s\n' "$out" | grep -q 'RESULT: PASSED'; then echo "PASS validate $p"; else echo "FAIL validate $p"; printf '%s\n' "$out" | tail -15; ok=1; fi
done
open=$(grep -cE '^- \[ \] T[0-9]+' "$B/013-review-redesign-build/tasks.md")
echo "open 013 tasks: $open"
[ "$open" -eq 0 ] || ok=1
exit $ok
