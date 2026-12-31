#!/usr/bin/env bash
# suite-mac.sh: runs the whole bots suite on this Mac, on a committed state.
# usage: suite-mac.sh, run from the project root
# Two files are left out: they start a real Chrome, which would open on the screen of the person at this Mac.
# The Linux suite runs both of them without a screen, and its check fails when one is missing or skips a case.
set -euo pipefail
if [ -n "$(git status --porcelain -- .skilled/skills/system-skilled-bots .skilled/bin/bots.cjs)" ]; then
  echo "the bots files hold a change that is not committed"; exit 1
fi
echo "mac suite on $(git rev-parse HEAD)"
heavy=$PWD/.skilled/bin/heavy-run
cd .skilled/skills/system-skilled-bots/backend
# Vitest ignores --exclude when the config holds projects, so the files are named one by one.
files=$(ls tests/*.vitest.ts | grep -v -e '^tests/factory-capture\.vitest\.ts$' -e '^tests/factory-verbs\.vitest\.ts$')
"$heavy" run -- npx vitest run --no-coverage $files
