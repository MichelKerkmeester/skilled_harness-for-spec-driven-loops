#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: State Sweep Test
# ───────────────────────────────────────────────────────────────
# Runs state-sweep.sh against a scratch .state folder that holds one entry per rule.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
SWEEP="$SCRIPT_DIR/state-sweep.sh"

PASS=0; FAIL=0
expect() { # expect <desc> <cmd...>  -- PASS when cmd succeeds
  local desc="$1"; shift
  if "$@" >/dev/null 2>&1; then PASS=$((PASS+1)); else FAIL=$((FAIL+1)); echo "FAIL: $desc"; fi
}

ROOT="$(mktemp -d "${TMPDIR:-/tmp}/state-sweep.XXXXXX")"
trap 'rm -rf -- "$ROOT"' EXIT
export STATE_SWEEP_ROOT="$ROOT/state"
S="$STATE_SWEEP_ROOT"
OLD=202001010000

mkdir -p "$S/vibe-runs/old run/sub" "$S/vibe-runs/mixed" "$S/spec-gate/.archive" "$S/decision-capture" "$S/retry-loop-stall" "$ROOT/elsewhere"
printf 'x\n' > "$S/vibe-runs/old run/sub/log"
printf 'x\n' > "$S/vibe-runs/mixed/old"
printf 'x\n' > "$S/vibe-runs/README.md"
printf 'x\n' > "$S/spec-gate/.archive/a.json"
printf 'x\n' > "$S/spec-gate/live.json"
printf 'x\n' > "$S/decision-capture/answers.jsonl"
printf 'x\n' > "$S/retry-loop-stall/new.json"
printf 'x\n' > "$ROOT/elsewhere/kept"
ln -s "$ROOT/elsewhere" "$S/vibe-runs/link"
find "$ROOT" -depth ! -type l -exec touch -t "$OLD" {} +
touch -h -t "$OLD" "$S/vibe-runs/link"
printf 'x\n' > "$S/vibe-runs/mixed/new"
touch -t "$OLD" "$S/vibe-runs/mixed"
touch "$S/retry-loop-stall/new.json"

BEFORE="$(find "$ROOT" | sort)"
OUT="$(bash "$SWEEP")"
expect "the dry run is the default and changes nothing" test "$BEFORE" = "$(find "$ROOT" | sort)"
expect "the dry run names the old folder" grep -Fq "would remove: vibe-runs/old run " <<< "$OUT"
expect "the dry run counts two entries" grep -Fq "would remove 2 entries older than 30 days" <<< "$OUT"

OUT="$(bash "$SWEEP" --apply)"
expect "the count matches what was removed" grep -Fq "state sweep: removed 2 entries" <<< "$OUT"
expect "an old folder is removed" test ! -e "$S/vibe-runs/old run"
expect "an old archived gate file is removed" test ! -e "$S/spec-gate/.archive/a.json"
expect "a folder with one recent file is kept" test -e "$S/vibe-runs/mixed/old"
expect "a recent file is kept" test -e "$S/retry-loop-stall/new.json"
expect "README.md is kept" test -e "$S/vibe-runs/README.md"
expect "a symbolic link and its target are kept" test -e "$S/vibe-runs/link/kept"
expect "an old active gate file is kept" test -e "$S/spec-gate/live.json"
expect "unsaved answers are kept" test -e "$S/decision-capture/answers.jsonl"

for bad in 0 soon -1 ""; do
  RC=0; bash "$SWEEP" --days "$bad" >/dev/null 2>&1 || RC=$?
  expect "--days '$bad' exits 2" test "$RC" -eq 2
done
RC=0; bash "$SWEEP" --force >/dev/null 2>&1 || RC=$?
expect "an unknown flag exits 2" test "$RC" -eq 2

echo "state-sweep tests: PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
