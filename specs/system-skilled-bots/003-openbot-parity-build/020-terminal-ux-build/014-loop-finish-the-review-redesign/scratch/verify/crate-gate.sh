#!/bin/bash
# The whole bots-tui crate gate: fmt, clippy with warnings denied, then every test target
# under the shared suite lock. Exits nonzero on any failure or a zero test count.
set -u
ROOT=$(git rev-parse --show-toplevel) || exit 1
cd "$ROOT" || exit 1
M=.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml
LOCK=/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/.state/openbot-build/suite-lock.sh
LOG=$(mktemp -t crate-gate.XXXXXX)
cargo fmt --check --manifest-path "$M" || { echo FMT_FAIL; exit 1; }
cargo clippy --locked --all-targets --manifest-path "$M" -- -D warnings >"$LOG" 2>&1 || { tail -30 "$LOG"; echo CLIPPY_FAIL; exit 1; }
if [ -f "$LOCK" ]; then
  bash "$LOCK" "$PWD" cargo test --locked --manifest-path "$M" >"$LOG" 2>&1
else
  cargo test --locked --manifest-path "$M" >"$LOG" 2>&1
fi
rc=$?
counts=$(grep '^test result' "$LOG" | awk '{p+=$4; f+=$6} END {print p+0, f+0}')
passed=${counts% *}
failed=${counts#* }
grep -E '^test .* FAILED|panicked' "$LOG" | head -20
echo "passed $passed failed $failed test_rc=$rc"
rm -f "$LOG"
[ "$rc" -eq 0 ] && [ "$failed" -eq 0 ] && [ "$passed" -ge 1199 ]
