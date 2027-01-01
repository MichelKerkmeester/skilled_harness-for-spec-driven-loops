---
title: "DLM-027 -- A passing baseline blocks a verified record"
description: "This scenario validates passing baseline enforcement for DLM-027. It checks the lazy baseline created by record --run."
version: 1.0.3.0
---

# DLM-027 -- A passing baseline blocks a verified record

This document captures the operator request, runner output, execution flow and source anchors for DLM-027.

---

## 1. OVERVIEW

This scenario uses `record --run` on a mutating item whose verify already passes. The runner captures that passing result as a baseline, runs the verify and refuses to record the item as verified.

### Why This Matters

A passing verify before a mutation does not prove that the mutation fixed anything. The baseline must fail before a later passing verify can count.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-027 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a passing baseline blocks a verified record and remains in the state log.
- Real user request: Record a mutating item whose verify already passes and show why the runner refuses the result.
- Prompt: `Record a mutating item whose verify already passes and show why the runner refuses the result.`
- Expected execution process: Create the verify's marker before approval, pin the packet with `rebind`, run `record --run` for the mutating item and inspect the state rows.
- Expected signals: `record --run` exits 1 with `verified is refused because the baseline already passed for update-note`. The state summary has the `rebind` row and one `kind: "baseline"` row whose `verify.cmd` is `test -e marker.txt`, `verify.exit` is 0 and `timed_out` is false. No verified row is appended.
- Desired user-visible outcome: The operator can see the passing pre-run result in the baseline row and the reason it cannot count as a verified result.
- Pass/fail: PASS if the baseline is recorded with exit 0, the later verified result is refused with the exact message and no verified row is appended. FAIL if the item is recorded as verified or the baseline is missing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Record a mutating item whose verify already passes and show why the runner refuses the result.`

### Commands

~~~bash
DLM=/tmp/dlm-w13d/baseline
REPO=$(pwd)
node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })' "$DLM"
mkdir -p "$DLM/project" "$DLM/packet"
printf 'exists\n' > "$DLM/project/marker.txt"

cat > "$DLM/packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/packet/loop.md" <<'EOF'
---
title: "Loop: update one note"
description: "One mutating item."
trigger_phrases:
  - "update one note"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| update-note | | local agent | yes | the marker exists | test -e marker.txt |
EOF

cd "$DLM/project"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/packet"
echo "rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/packet" --item update-note --run
echo "record --run exit=$?"
node -e 'const fs=require("node:fs"); const rows=fs.readFileSync(process.argv[1],"utf8").trim().split(/\n/).map(JSON.parse); console.log(JSON.stringify(rows.map(({kind,item,verify})=>({kind,item,verify}))))' "$DLM/packet/loop-state.jsonl"
~~~

Run the block from the repository root. The marker and verify run from `$DLM/project`. The packet state is under `/tmp/dlm-w13d/baseline/packet`.

### Expected

- `rebind` prints `"kind":"rebind"` and exits 0.
- `record --run` prints `"ok":false` with `verified is refused because the baseline already passed for update-note`, then `record --run exit=1`.
- The state summary prints `[{"kind":"rebind"},{"kind":"baseline","item":"update-note","verify":{"cmd":"test -e marker.txt","exit":0,"timed_out":false,"output_tail":""}}]`.

### Evidence

Capture the goal and loop files, marker, full runner output, state summary and exit lines. Confirm the state has one baseline row and no `status: "verified"` row.

### Pass / Fail

- **Pass**: The baseline exits 0, the runner refuses verification with the exact message and no verified row is present.
- **Fail**: The baseline is missing or fails, a verified row is appended or the refusal or exit differs.

### Failure Triage

1. If no baseline row appears, confirm that `update-note` is marked `mutates: yes` and `record` used `--run`.
2. If the baseline exits nonzero, confirm that `marker.txt` exists under `$DLM/project`.
3. If a verified row is appended, compare the refusal and the state log against the expected signals.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Verified record guard](../../references/feature-catalog/features--safety-guards.md#verified-record-guard) | Feature-catalog entry for verified and repaired records |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Captures the baseline and refuses a verified row after a passing baseline |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers baseline capture and passing-baseline refusal |

---

## 5. SOURCE METADATA

- Group: Dispatch and Recording
- Playbook ID: DLM-027
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `dispatch-and-recording/passing-baseline-refused.md`
