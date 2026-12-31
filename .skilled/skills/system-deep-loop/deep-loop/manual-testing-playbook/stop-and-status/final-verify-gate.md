---
title: "DLM-031 -- A list loop reaches done only after the final verify passes"
description: "This scenario validates the optional final verify line, the failed and passed final rows and the status each one reports."
version: 1.0.1.0
---

# DLM-031 -- A list loop reaches done only after the final verify passes

This document captures the operator request, runner output, execution flow and source anchors for DLM-031.

---

## 1. OVERVIEW

This scenario records every item of a list loop and then watches the whole-loop `final verify:` gate. The first `next` runs the command, writes a failed final row and stops `blocked`. After the input appears, the second `next` writes a passed final row and `status` reports `done`.

### Why This Matters

A loop that verifies each item can still fail when the pieces are combined. The final verify is the one check that covers the whole loop, so `done` must wait for it and a failed final must report its own stop instead of a verified item list.

Scenario style: single prompt. The verdict is the status before the gate, the two final rows and the status after each `next`.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-031 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a list loop with a declared final verify reports `continue` until the command passes and that each `next` appends one final row.
- Real user request: Verify a list loop whose final verify fails, then make it pass and show status at each step.
- Prompt: `Verify a list loop whose final verify fails, then make it pass and show status at each step.`
- Expected execution process: Create and approve a one-item list packet with `final verify: test -s done.txt`, record the item, run `status` and `next` with `done.txt` absent, run `status` again, create `done.txt`, then run `next` and `status` again.
- Expected signals: `check` prints the final verify command and exits 0. After the item is recorded, `status` reports `continue` with reason `the final verify has not passed`, one completed item and an empty `open_items`. The first `next` prints `"ready":[]` and `"stop":"blocked"`, and the log gains a `kind: "final"` row with `"status":"failed"` and `verify.exit: 1`. The next `status` reports `blocked` with reason `final verify failed`. The second `next` prints `"stop":"done"` and appends a `final` row with `"status":"passed"` and `verify.exit: 0`, and the last `status` reports `done` with reason `every item is verified`.
- Desired user-visible outcome: The operator can see the whole-loop gate hold `done` back, name the failed final separately from an item failure and release the loop only after the command passes.
- Pass/fail: PASS if the loop reports `continue` before the gate, `blocked` after the failed final and `done` after the passed final, with one final row per `next`. FAIL if the loop reports `done` before a passed final, a final row is missing, or a stop or reason differs.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Verify a list loop whose final verify fails, then make it pass and show status at each step.`

### Commands

~~~bash
DLM=/tmp/dlm-w13d/final-verify
REPO=$(pwd)
node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })' "$DLM"
mkdir -p "$DLM/project" "$DLM/packet"

cat > "$DLM/packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/packet/loop.md" <<'EOF'
---
title: "Loop: inspect and close"
description: "One read-only item behind a whole-loop final verify."
trigger_phrases:
  - "inspect and close"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the note exists | test -s note.txt |

final verify: test -s done.txt
EOF

cd "$DLM/project"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" check --packet "$DLM/packet"
echo "check exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/packet"
echo "rebind exit=$?"
printf 'ready\n' > note.txt
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/packet" --item inspect --run
echo "record exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" status --packet "$DLM/packet"
echo "status before final exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/packet"
echo "next failed exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" status --packet "$DLM/packet"
echo "status blocked exit=$?"
printf 'done\n' > done.txt
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/packet"
echo "next passed exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" status --packet "$DLM/packet"
echo "status done exit=$?"
~~~

Run the block from the repository root. The runner runs the final command from `$DLM/project`, where `done.txt` is absent at the first gate and present at the second.

### Expected

- `check` prints `"ok":true` with `"finalVerify":"test -s done.txt"` and exits 0.
- `rebind` exits 0. The record exits 0 with `"status":"verified"` and `"verify":{"cmd":"test -s note.txt","exit":0,...}`.
- The first `status` prints `"stop":"continue"`, reason `the final verify has not passed`, `"items_done":1`, `"items_total":1` and `"open_items":[]`, then `status before final exit=0`.
- The first `next` prints `{"round":1,"ready":[],"stop":"blocked","in_flight":[]}` and exits 0, then `next failed exit=0`. The log's last row is `{"kind":"final","status":"failed","verify":{"cmd":"test -s done.txt","exit":1,...}}`.
- The next `status` prints `"stop":"blocked"`, reason `final verify failed`, then `status blocked exit=0`.
- The second `next` prints `"stop":"done"` and exits 0, then `next passed exit=0`. The log's last row is `{"kind":"final","status":"passed","verify":{"cmd":"test -s done.txt","exit":0,...}}`.
- The last `status` prints `"stop":"done"`, reason `every item is verified`, then `status done exit=0`.

### Evidence

Capture the fixture files, the `check` line, both final rows and the four status JSON lines with every exit line. The fixture lives under `/tmp/dlm-w13d/final-verify`.

### Pass / Fail

- **Pass**: The loop reports `continue` before any final row, `blocked` after the failed final and `done` only after the passed final, with one final row per `next`.
- **Fail**: `done` appears before a passed final, a `next` appends no final row, or a stop or reason differs.

### Failure Triage

1. If the first `status` reports `done`, confirm `check` printed `finalVerify`, because a missing or misordered line leaves the gate off.
2. If `next` offers an item instead of running the final command, confirm every item is verified and `open_items` is empty.
3. If the failed final is not appended, confirm `next` printed `"ready":[]` and the final gate reason was `the final verify has not passed`.
4. If the second `next` reports `blocked` again, confirm `done.txt` exists in the project root and the command exits 0 when run from there.
5. If the stop is `no_progress`, the failed final reached the failure cap; remove the extra failed final or raise `failure cap`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Next command](../../references/feature-catalog-runner-commands-running-items.md#next-command) | Feature-catalog entry for the `next` call that runs the final verify |
| [Status command](../../references/feature-catalog-runner-commands-running-items.md#status-command) | Feature-catalog entry for the status fields |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Parses `final verify:`, gates the done branch and appends final rows |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Final verify line, final row and the stop order |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers passing and failing final rows and the rotation done branch |

---

## 5. SOURCE METADATA

- Group: Stop and Status
- Playbook ID: DLM-031
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `stop-and-status/final-verify-gate.md`
- Scenario style: single prompt
