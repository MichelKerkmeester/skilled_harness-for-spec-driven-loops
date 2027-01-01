---
title: "DLM-032 -- Status reports a stale item after a scoped file changes"
description: "This scenario validates the scoped tree fingerprint and the stale list status reports when a declared file changes after its verify passed."
version: 1.0.4.0
---

# DLM-032 -- Status reports a stale item after a scoped file changes

This document captures the operator request, runner output, execution flow and source anchors for DLM-032.

---

## 1. OVERVIEW

This scenario records a verified item whose `scope:` line names one file, then edits a file outside that scope and a file inside it. `status` stays clear after the unrelated edit and names the item once its scoped file changes. In the root summary form: Verify that a run row records the fingerprint of the files an item's `scope:` line names and that `status` reports the item stale only after one of those files changes.

### Why This Matters

A verified row says the item passed against content. When that content changes later, the operator has to know before trusting the row. The fingerprint covers only the files the item declared, so an unrelated edit never marks the whole loop stale.

Scenario style: single prompt. The verdict is the fingerprint on the run row and the `stale` list after each edit.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-032 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that editing a file outside an item's `scope:` line leaves `stale` empty and editing a scoped file adds one entry naming the item and its row.
- Real user request: Record a scoped item, edit a file outside its scope and then a file inside it, and show when status reports it stale.
- Prompt: `Record a scoped item, edit a file outside its scope and then a file inside it, and show when status reports it stale.`
- Expected execution process: Create and approve a one-item list packet with `scope: inspect notes/note.txt`, record `inspect` through `record --run`, edit `other.txt`, run `status`, edit the scoped file, then run `status` again.
- Expected signals: `check` prints `"scopes":{"inspect":["notes/note.txt"]}` and exits 0. The verified row carries `tree.scope_sha256` as a 64-character hex string. The first `status` prints `"stale":[]`, the stop is unchanged, and `status` exits 0. The second `status` prints `"stale":[{"item":"inspect","line":2}]` while the stop and reason stay as they were.
- Desired user-visible outcome: The operator can see that only a change to the declared files is reported and that the staleness is advisory rather than a new stop.
- Pass/fail: PASS if the unrelated edit leaves `stale` empty and the scoped edit adds the one entry with the row line while the stop is unchanged. FAIL if either edit changes the stop, the unrelated edit marks the item stale or the scoped edit is missed.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Record a scoped item, edit a file outside its scope and then a file inside it, and show when status reports it stale.`

### Commands

~~~bash
DLM=/tmp/dlm-w13d/stale-scope
REPO=$(pwd)
node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })' "$DLM"
mkdir -p "$DLM/project/notes" "$DLM/packet"

cat > "$DLM/packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/packet/loop.md" <<'EOF'
---
title: "Loop: inspect a scoped note"
description: "One read-only item whose file is fingerprinted."
trigger_phrases:
  - "inspect a scoped note"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the note reads ready | grep -q ready notes/note.txt |

scope: inspect notes/note.txt
EOF

cd "$DLM/project"
printf 'ready\n' > notes/note.txt
printf 'unrelated\n' > other.txt
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" check --packet "$DLM/packet"
echo "check exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/packet"
echo "rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/packet" --item inspect --run
echo "record exit=$?"
printf 'edited\n' > other.txt
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" status --packet "$DLM/packet"
echo "status unrelated exit=$?"
printf 'ready, edited\n' > notes/note.txt
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" status --packet "$DLM/packet"
echo "status scoped exit=$?"
~~~

Run the block from the repository root. The packet sits outside the project directory named by `$DLM/project`, and each scope path resolves from that project root.

### Expected

- `check` prints `"ok":true` with `"scopes":{"inspect":["notes/note.txt"]}` and exits 0.
- `rebind` exits 0. The record exits 0 with `"status":"verified"` and `"tree":{"head":null,"scope_sha256":"<64-character hex>"}`.
- After `other.txt` changes, `status` prints `"stop":"done"`, reason `every item is verified` and `"stale":[]`, then `status unrelated exit=0`.
- After the scoped file changes, `status` prints the same stop and reason with `"stale":[{"item":"inspect","line":2}]`, then `status scoped exit=0`.

### Evidence

Capture the two project files before and after each edit, the verified run row with its `tree.scope_sha256`, both status JSON lines and every exit line. The fixture lives under `/tmp/dlm-w13d/stale-scope`.

### Pass / Fail

- **Pass**: The unrelated edit leaves `stale` empty and the scoped edit adds the one entry with line 2 while the stop stays `done`.
- **Fail**: The stop changes, an unrelated edit is reported, or the scoped edit is not reported.

### Failure Triage

1. If the run row has no `scope_sha256`, confirm the `scope:` line names the item id and at least one path and that `check` printed `scopes`.
2. If the unrelated edit is reported, confirm its path is not listed in the `scope:` line.
3. If the scoped edit is not reported, confirm the file content changed and the path in `scope:` matches the edited file.
4. If the reported line is not 2, count the state rows before the work row, because the line names the row's position in `loop-state.jsonl`.
5. If `status` refuses instead of reporting, read the errors array: a scope change is part of the contract and needs `rebind`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Status command](../../references/feature-catalog/features--runner-items.md#status-command) | Feature-catalog entry for the status fields |
| [Record command](../../references/feature-catalog/features--runner-items.md#record-command) | Feature-catalog entry for the run row and its tree fingerprint |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Parses `scope:`, hashes the declared files and builds the `stale` list |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Scope line, tree fingerprint and the advisory stale rule |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers scoped and unscoped staleness |

---

## 5. SOURCE METADATA

- Group: Stop and Status
- Playbook ID: DLM-032
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `stop-and-status/stale-scoped-item.md`
- Scenario style: single prompt
