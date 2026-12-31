#!/usr/bin/env bash
# trial-pictures.sh: runs the capture suite in a Linux container and refuses a skipped case.
# usage: trial-pictures.sh, run from the project root
set -euo pipefail
log=$(mktemp)
trap 'rm -f "$log"' EXIT
bash specs/system-skilled-bots/014-bots-server-hosting/007-linux-pictures/scratch/linux-capture.sh 2>&1 | tee "$log"
for word in 'break out' 'planted opening' 'equal pictures' 'no process left'; do
  grep -qiE "(✓|√).*$word" "$log" || { echo "no passed case has \"$word\" in its name"; exit 1; }
done
if grep -qE '[0-9]+ (skipped|failed)' "$log"; then echo 'a case was skipped or failed'; exit 1; fi
echo 'pictures: ok'
