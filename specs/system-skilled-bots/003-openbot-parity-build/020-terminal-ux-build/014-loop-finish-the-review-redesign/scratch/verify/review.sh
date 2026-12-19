#!/bin/bash
# The newest review round file ends the review with no P0 and no open P1.
set -u
ROOT=$(git rev-parse --show-toplevel) || exit 1
D="$ROOT/specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/scratch"
last=$(ls "$D"/review-round-*.md 2>/dev/null | sort -V | tail -1)
[ -n "$last" ] || { echo "no review round file"; exit 1; }
echo "newest round: $last"
grep -E '^RESULT: P0=[0-9]+ P1=[0-9]+' "$last" | tail -1
grep -qE '^RESULT: P0=0 P1=0\s*$' "$last"
