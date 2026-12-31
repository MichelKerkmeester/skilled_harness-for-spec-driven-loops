---
title: "DLM-030 -- A repeated failure is reported as a stall"
description: "This scenario validates the stored failure signature and the stall entry status reports when two failed rows share one normalized output."
version: 1.0.1.0
---

# DLM-030 -- A repeated failure is reported as a stall

This document captures the operator request, runner output, execution flow and source anchors for DLM-030.

---

## 1. OVERVIEW

This scenario records the same failing verify twice for one list item. The two runs print the same failure with only a duration changed, so both rows carry one failure signature and `status` reports a stall while the stop stays `blocked`.

### Why This Matters

A retry that changes nothing looks like progress until the failure cap stops the loop. The stall is advisory: it names the unit and signature so the operator can see the repeat, and it never changes the stop value a record or a close reports.

Scenario style: single prompt. The verdict is a direct reading of two failed rows, one status line and its `stalls` entry.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-030 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that two failed rows with the same normalized output give one `stalls` entry and that the stop stays `blocked`.
- Real user request: Fail one list item twice with the same output and show its status and stall entry.
- Prompt: `Fail one list item twice with the same output and show its status and stall entry.`
- Expected execution process: Create and approve a list packet whose verify prints a failure with an elapsed time and exits nonzero, run `record --run` twice and inspect `status`.
- Expected signals: Both `record --run` calls exit 0 and append a `status: "failed"` row with `verify.exit: 1` and the same 16-character hex `verify.failure_signature`. `status` exits 0 with `"stop":"blocked"`, reason `latest row for inspect is failed`, `"items_done":0`, one open item and exactly one `stalls` entry naming `inspect` with that signature.
- Desired user-visible outcome: The operator can see that the second failure repeats the first and that the loop is blocked by the failure rather than stopped by the cap.
- Pass/fail: PASS if both rows carry one signature, `status` prints one matching stall entry and the stop is `blocked`. FAIL if the signatures differ, `stalls` is empty or holds another unit, or the stop is not `blocked`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Fail one list item twice with the same output and show its status and stall entry.`

### Commands

~~~bash
DLM=/tmp/dlm-w13d/repeat-failure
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
title: "Loop: inspect a stalled build"
description: "One read-only item whose failure repeats."
trigger_phrases:
  - "inspect a stalled build"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the build log has no stall | node -e "console.log('build stalled after ' + Date.now() + ' ms'); process.exit(1)" |

failure cap: 3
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
~~~

Run the block from the repository root. The runner executes the declared verify from `$DLM/project`. The two runs print a different elapsed time, and the normalizer replaces both integers before hashing, so the signatures match.

### Expected

- `rebind` prints `"kind":"rebind"` and exits 0.
- Both records print `"status":"failed"`, `"verify":{"cmd":"node -e \"console.log('build stalled after ' + Date.now() + ' ms'); process.exit(1)\"","exit":1,...}` and a 16-character hex `"failure_signature"`. The two signature values are equal, and each record exit line is 0.
- `status` prints `"shape":"list"`, `"stop":"blocked"`, reason `latest row for inspect is failed`, `"items_done":0`, `"open_items":[{"id":"inspect","area":null}]` and `"stalls":[{"item":"inspect","area":null,"failure_signature":"<the shared signature>"}]`, then `status exit=0`.

### Evidence

Capture the fixture files, both failed rows, the status JSON line and every exit line. The fixture lives under `/tmp/dlm-w13d/repeat-failure`.

### Pass / Fail

- **Pass**: Both failed rows carry one signature, `status` reports one matching stall entry and the stop stays `blocked`.
- **Fail**: The signatures differ, no stall is reported, the stall names another unit or the stop changes.

### Failure Triage

1. If the two signatures differ, confirm the verify prints only an integer that changes between runs and no other changing text.
2. If `stalls` is empty, confirm both rows are `failed`, both carry a non-empty `failure_signature` and `failure cap` is above 2.
3. If `status` reports `no_progress`, lower the cap count in `loop.md` or remove the extra failed row.
4. If the stall names an area, confirm the item is not a `repeat` item, because a stall is reported per item and area.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Status command](../../references/feature-catalog-runner-commands-running-items.md#status-command) | Feature-catalog entry for the status fields |
| [Record command](../../references/feature-catalog-runner-commands-running-items.md#record-command) | Feature-catalog entry for the failed run row |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Stores the failure signature and builds the `stalls` list |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Row fields and the advisory stall rule |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers equal and different failure signatures |

---

## 5. SOURCE METADATA

- Group: Stop and Status
- Playbook ID: DLM-030
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `stop-and-status/repeat-failure-stall.md`
- Scenario style: single prompt
