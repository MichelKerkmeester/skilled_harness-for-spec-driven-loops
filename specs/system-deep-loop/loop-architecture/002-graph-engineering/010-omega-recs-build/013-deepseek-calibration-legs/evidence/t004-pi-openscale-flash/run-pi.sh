#!/usr/bin/env bash
# Live Pi leg dispatch for the binding run. Mirrors the pinned launch contract:
# the machine-wide slot wrapper first, the OpenScale model at max effort, a
# passive blackhole flag, and the command document inlined with its arguments
# substituted because print mode cannot expand a dash command.
set -u

REPO="/Users/michelkerkmeester/worktrees/public/726-omega-recs-build"
EV="$REPO/specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/t004-pi-openscale-flash"
SLOT="$REPO/.skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh"

export PI_BLACKHOLE_PASSIVE=true
export AI_SESSION_CHILD=1
export SYSTEM_SPEC_GATE_ENFORCE=0

cd "$REPO" || exit 64
date -u +%Y-%m-%dT%H:%M:%SZ > "$EV/started-at.txt"
"$SLOT" pi -p --offline \
  --model openscale/deepseek/deepseek-v4.1-flash \
  --thinking max \
  "$(cat "$EV/scratch/prompt.md")" \
  </dev/null > "$EV/transcript.txt" 2> "$EV/stderr.log"
CODE=$?
date -u +%Y-%m-%dT%H:%M:%SZ > "$EV/ended-at.txt"
printf '%s\n' "$CODE" > "$EV/exit-code.txt"
exit "$CODE"
