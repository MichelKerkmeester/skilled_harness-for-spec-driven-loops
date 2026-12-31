#!/usr/bin/env bash
# trial-drill.sh: walks the update and the way back on Linux, plants a fault and swaps two images.
# usage: trial-drill.sh, run from the project root after the image trial left its two images
set -euo pipefail
checks=$(cd "$(dirname "$0")" && pwd)
drill=.skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs
"$checks/linux-box.sh" drill "node $drill --from v4.2.2.2 && echo 'drill: way there and back ok' && {
  if node $drill --from v4.2.2.2 --plant-fault conversation > /tmp/fault.log 2>&1; then echo 'the planted fault was not found'; exit 1; fi
  grep -i conversation /tmp/fault.log && echo 'drill: planted fault found'; }"
node "$drill" --image skilled-bots:check-old skilled-bots:check-new
echo 'drill: two images ok'
