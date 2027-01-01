#!/bin/bash
# lp.sh <loop command> [args]: run the loop runner on this packet
cd /Users/michelkerkmeester/MEGA/Development/Skilled || exit 1
export LOOP_VERIFY_TIMEOUT_MS=1500000
c=$1; shift
exec node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs "$c" --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog "$@"
