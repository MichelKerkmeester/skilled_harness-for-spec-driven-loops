#!/bin/bash
# suite-mac.sh: runs the whole bots suite on this Mac, on a committed state.
# usage: suite-mac.sh, run from the project root
set -euo pipefail
if [ -n "$(git status --porcelain -- .skilled/skills/system-skilled-bots .skilled/bin/bots.cjs)" ]; then
  echo "the bots files hold a change that is not committed"; exit 1
fi
echo "mac suite on $(git rev-parse HEAD)"
heavy=$PWD/.skilled/bin/heavy-run
cd .skilled/skills/system-skilled-bots/runtime
"$heavy" run -- npx vitest run --no-coverage
