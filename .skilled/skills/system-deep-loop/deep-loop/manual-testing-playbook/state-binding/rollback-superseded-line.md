---
title: "DLM-033 -- A rollback reopens a verified item and refuses a hand-edited line"
description: "This scenario validates the rollback row, the item it reopens and the line-hash refusal every runner command applies after a hand edit."
version: 1.0.4.0
---

# DLM-033 -- A rollback reopens a verified item and refuses a hand-edited line

This document captures the operator request, runner output, execution flow and source anchors for DLM-033.

---

## 1. OVERVIEW

This scenario verifies one list item, rolls the verified row back and shows `status` return to `continue` with the item offered again. It then edits the superseded line by hand and shows `status` refuse the log instead of reading the edited row as work.

### Why This Matters

Reopening a finished loop used to mean editing `loop-state.jsonl` by hand. A rollback row takes a verified line back through the runner, and the stored line hash proves the log still holds the text the rollback named, so a hand edit is refused rather than trusted.

Scenario style: single prompt. The verdict is the rollback row, the reopened status and the refusal that names both lines.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-033 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that rolling back a verified row returns the loop to `continue`, offers the item again and refuses a log whose superseded line was edited by hand.
- Real user request: Roll back a verified item, show it reopens, then hand-edit the line it superseded and show the runner refuses the log.
- Prompt: `Roll back a verified item, show it reopens, then hand-edit the line it superseded and show the runner refuses the log.`
- Expected execution process: Approve a one-item list packet, record the item through `record --run`, run `rollback --line 2 --reason`, read `status` and `next`, save a copy of the log, replace the superseded line's text, then run `status` again.
- Expected signals: `status` before the rollback reports `done` with one completed item. `rollback` exits 0 and prints `"kind":"rollback"`, `"supersedes_line":2`, a 64-character hex `supersedes_sha256`, `"item":"inspect"`, `"area":null` and the reason. `status` after it reports `continue` with `"items_done":0` and the item open, and `next` offers `inspect`. The edited log makes `status` exit 1 with `loop-state.jsonl line 3 rolls back line 2, whose text no longer matches its recorded sha256`.
- Desired user-visible outcome: The operator can reopen a verified item through the runner and can see that a log edited outside the runner is refused by name.
- Pass/fail: PASS if the rollback row names line 2 and its hash, the item reopens and the hand-edited log is refused with the exact message. FAIL if the rollback is refused, the item stays verified, or the edited log is read without error.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Roll back a verified item, show it reopens, then hand-edit the line it superseded and show the runner refuses the log.`

### Commands

~~~bash
DLM=/tmp/dlm-w13d/rollback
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
title: "Loop: inspect one note"
description: "One read-only item that can be taken back."
trigger_phrases:
  - "inspect one note"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the note exists | test -s note.txt |
EOF

cd "$DLM/project"
printf 'ready\n' > note.txt
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/packet"
echo "rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/packet" --item inspect --run
echo "record exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" status --packet "$DLM/packet"
echo "status before exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rollback --packet "$DLM/packet" --line 2 --reason "The note changed after the verify."
echo "rollback exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" status --packet "$DLM/packet"
echo "status after exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/packet"
echo "next after exit=$?"

cp "$DLM/packet/loop-state.jsonl" "$DLM/state.backup"
sed '2s|"status":"verified"|"status":"failed"|' "$DLM/state.backup" > "$DLM/packet/loop-state.jsonl"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" status --packet "$DLM/packet"
echo "status tampered exit=$?"
~~~

Run the block from the repository root. Line 1 of the log is the approval pin, line 2 is the verified `inspect` row and line 3 is the rollback row the command appends.

### Expected

- `rebind` and the record exit 0, and the record prints `"status":"verified"` with `"verify":{"cmd":"test -s note.txt","exit":0,...}`.
- `status` before the rollback prints `"stop":"done"`, reason `every item is verified` and `"items_done":1`, then `status before exit=0`.
- `rollback` prints `{"kind":"rollback","supersedes_line":2,"supersedes_sha256":"<64-character hex>","item":"inspect","area":null,"reason":"The note changed after the verify.",...}` and exits 0, then `rollback exit=0`.
- `status` after the rollback prints `"stop":"continue"`, reason `work remains`, `"items_done":0`, `"open_items":[{"id":"inspect","area":null}]` and empty `stalls` and `stale` lists, then `status after exit=0`.
- `next` after the rollback prints `"ready":[{"id":"inspect","area":null,"mutates":false,...}]` and `"stop":"continue"`, then `next after exit=0`.
- The edited log makes `status` print `{"ok":false,"errors":["loop-state.jsonl line 3 rolls back line 2, whose text no longer matches its recorded sha256"]}` and exit 1, then `status tampered exit=1`. The command appends no row.

### Evidence

Capture the packet files, the verified row, the rollback row, both status lines, the `next` line and the refusal. Keep the saved `state.backup` beside the fixture so the original line text is readable. The fixture lives under `/tmp/dlm-w13d/rollback`.

### Pass / Fail

- **Pass**: The rollback row names line 2 and its hash, `status` returns to `continue` with the item open, `next` offers it again and the hand-edited log is refused with the exact message.
- **Fail**: The rollback is refused, the item stays verified, `next` offers nothing, or the edited log is read without error.

### Failure Triage

1. If the rollback is refused, read the message: only a verified run row or a passed final row can be rolled back, and the line must not already be superseded.
2. If the rollback names another line, read the log and confirm the verified row's position, because the command names a 1-based line in the file.
3. If `status` still reports `done`, confirm the rollback row is the last line and its `supersedes_line` matches the verified row.
4. If the hand edit is not refused, confirm the edit changed the superseded line's text after the rollback row was written, because the hash covers that line exactly.
5. If the refusal names line 2 instead of line 3, the rollback row was edited or reordered; restore the saved log and rerun the block.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [State binding and refusals](../../references/feature-catalog/features--safety-guards.md#state-binding-and-refusals) | Feature-catalog entry for the state log and its row guards |
| [Status command](../../references/feature-catalog/features--runner-items.md#status-command) | Feature-catalog entry for the stop the rollback changes |
| [Rollback command](../../references/feature-catalog/features--runner-contract-and-recovery.md#rollback-command) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Appends rollback rows, drops superseded rows and checks the stored line hash |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Rollback row fields, the superseded-line rule and the hash refusal |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers rollback reopening a done loop and the hand-edit refusal |

---

## 5. SOURCE METADATA

- Group: State Binding
- Playbook ID: DLM-033
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `state-binding/rollback-superseded-line.md`
- Scenario style: single prompt
