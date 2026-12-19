#!/bin/bash
# Runs the whole pty_smoke binary RUNS times in a row (default 15) and fails on the first red run.
# A harness that flakes about one run in five fails this with high probability; a fixed one passes.
set -u
ROOT=$(git rev-parse --show-toplevel) || exit 1
cd "$ROOT" || exit 1
M=.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml
RUNS=${RUNS:-15}
LOG=$(mktemp -t pty-stress.XXXXXX)
cargo test --locked --manifest-path "$M" --test pty_smoke --no-run >"$LOG" 2>&1 || { tail -20 "$LOG"; echo BUILD_FAIL; exit 1; }
for i in $(seq 1 "$RUNS"); do
  if ! cargo test --locked --manifest-path "$M" --test pty_smoke >"$LOG" 2>&1; then
    grep -E '^test .* FAILED|panicked|^test result' "$LOG" | head -10
    echo "run $i of $RUNS failed"
    rm -f "$LOG"
    exit 1
  fi
  grep '^test result' "$LOG" | tail -1
done
rm -f "$LOG"
echo "all $RUNS runs passed"
