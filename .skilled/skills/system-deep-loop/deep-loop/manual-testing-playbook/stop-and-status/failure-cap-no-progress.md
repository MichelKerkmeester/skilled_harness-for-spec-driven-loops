---
title: "DLM-028 -- The failure cap stops with no_progress"
description: "This scenario validates the per-item failure cap for DLM-028. It focuses on the no_progress reason and refused record."
version: 1.0.1.0
---

# DLM-028 -- The failure cap stops with no_progress

This document captures the operator request, runner output, execution flow and source anchors for DLM-028.

---

## 1. OVERVIEW

This scenario records two failed runs for one list item with `failure cap: 2`. It checks that `status` reports `no_progress` with the item and count and that another record is refused.

### Why This Matters

A loop that repeatedly fails the same item must stop and name the failure count instead of accepting more records.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-028 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that reaching the per-item failure cap reports `no_progress` and blocks another record.
- Real user request: Fail one list item's verification twice, then show its status and what happens to a third record.
- Prompt: `Fail one list item's verification twice, then show its status and what happens to a third record.`
- Expected execution process: Create and approve a list packet with `failure cap: 2` and a verify that fails because `missing.txt` is absent. Run `record --run` twice, inspect `status` and try one more record.
- Expected signals: Each `record --run` exits 0 and appends a `status: "failed"` row with `verify.exit: 1`. `status` exits 0 with `"stop":"no_progress"` and reason `inspect failed 2 times, reaching the failure cap of 2`. The post-cap record exits 1 with `record is refused while the loop stop is no_progress (inspect failed 2 times, reaching the failure cap of 2)`.
- Desired user-visible outcome: The operator can see the exact item and failure count that stopped the loop and the refusal for the next record.
- Pass/fail: PASS if two failed rows produce the exact `no_progress` reason and a third record is refused. FAIL if another record is accepted, the stop or count differs or a command exit disagrees.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Fail one list item's verification twice, then show its status and what happens to a third record.`

### Commands

~~~bash
DLM=/tmp/dlm-w13d/failure-cap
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
title: "Loop: inspect a missing note"
description: "One read-only item with a failure cap."
trigger_phrases:
  - "inspect a missing note"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the note exists | test -e missing.txt |

failure cap: 2
EOF

cd "$DLM/project"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/packet"
echo "rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/packet" --item inspect --run
echo "first record exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/packet" --item inspect --run
echo "second record exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" status --packet "$DLM/packet"
echo "status exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/packet" --item inspect --status failed
echo "post-cap record exit=$?"
~~~

Run the block from the repository root. The runner executes `test -e missing.txt` from `$DLM/project`, where the file is absent.

### Expected

- `rebind` prints `"kind":"rebind"` and exits 0.
- Both `record --run` calls print `"status":"failed"` and `"verify":{"cmd":"test -e missing.txt","exit":1,"timed_out":false,"output_tail":""}`, then each record exit line is 0.
- `status` prints `"shape":"list"`, `"stop":"no_progress"` and reason `inspect failed 2 times, reaching the failure cap of 2`, then `status exit=0`.
- The final record prints `"ok":false` with `record is refused while the loop stop is no_progress (inspect failed 2 times, reaching the failure cap of 2)`, then `post-cap record exit=1`.

### Evidence

Capture the fixture files, both failed state rows, the status JSON line, the post-cap refusal and every exit line. The fixture lives under `/tmp/dlm-w13d/failure-cap`.

### Pass / Fail

- **Pass**: Two failed rows reach the configured cap, `status` reports the exact `no_progress` reason and a later record is refused.
- **Fail**: The count or stop differs, a third record is accepted or an output or exit differs.

### Failure Triage

1. If a record does not append a failed row, confirm that `missing.txt` is absent and the verify command is exactly `test -e missing.txt`.
2. If `status` reports another stop, count the failed rows for `inspect` and check `failure cap: 2`.
3. If the post-cap record is accepted, compare the state row count and status reason before the attempted record.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Stop values](../../references/feature-catalog-runner-commands-running-items.md#stop-values) | Feature-catalog entry for loop stop values |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Counts failed rows and returns `no_progress` at the failure cap |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers the default and configured failure cap |

---

## 5. SOURCE METADATA

- Group: Stop and Status
- Playbook ID: DLM-028
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `stop-and-status/failure-cap-no-progress.md`
