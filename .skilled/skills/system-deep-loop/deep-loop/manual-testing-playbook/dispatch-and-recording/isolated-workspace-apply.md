---
title: "DLM-036 -- An isolated item applies a pass, discards a failure and refuses after live drift"
description: "This scenario validates the throwaway workspace for DLM-036. It applies a passing diff, discards a failing one and refuses a pass after the live tree changes."
version: 1.0.3.0
---

# DLM-036 -- An isolated item applies a pass, discards a failure and refuses after live drift

This document captures the operator request, runner output, execution flow and source anchors for DLM-036.

---

## 1. OVERVIEW

This scenario validates the `isolate:` line in `loop.cjs`. It checks that a passing item's diff reaches the live tree, that a failing item's edits stay in the copy, and that a live change after `start` refuses an otherwise passing diff.

### Why This Matters

A mutating executor normally writes the live tree, so a failed item leaves partial edits behind. The copy keeps that work out of the live tree until the verify has passed against the exact tree the operator started from, and the fingerprint refuses a pass that would land on a tree someone else changed.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-036 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that an isolated pass applies its diff, an isolated failure leaves the live tree untouched and a live change after `start` refuses the pass.
- Real user request: `Run three isolated items: one that passes, one that fails its verify and one whose live tree changes after start, and report where each edit lands.`
- Prompt: `Run three isolated items: one that passes, one that fails its verify and one whose live tree changes after start, and report where each edit lands.`
- Expected execution process: Create one git project and three packets that each name one item on `isolate:`, capture each baseline with `next`, run `start` for each item, write in each copy, record the first two and edit a tracked live file after the third `start` before its record.
- Expected signals: The applied record prints `"status":"verified"` with `workspace.applied` true, a 64-character hex `workspace.diff_sha256` and `workspace.files` equal to `["applied.txt"]`; the live tree gains `applied.txt` and the copy is gone. The failing record prints `"status":"failed"` with `workspace.applied` false; the live tree gains no `kept.txt` and the copy is gone. The drift record exits 1 with `isolated item drift-note is refused: the live tree changed since start`, keeps its copy, leaves the live tree without `drift.txt`, and appends no row.
- Desired user-visible outcome: The operator can say which item's edits reached the live tree, which were discarded with the copy and which pass was refused for inspection.
- Pass/fail: PASS if the pass applies with `applied: true`, the failure leaves the live tree byte-identical with `applied: false`, and the drift pass is refused with its copy kept and no row appended. FAIL if a failed item writes the live tree, a refused pass applies, or a copy is removed while its refusal is under inspection.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run three isolated items: one that passes, one that fails its verify and one whose live tree changes after start, and report where each edit lands.`

### Commands

~~~bash
DLM=/tmp/dlm-036
REPO=$(pwd)
RUNNER="$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs"
node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })' "$DLM"
mkdir -p "$DLM/project" "$DLM/a" "$DLM/b" "$DLM/c"
printf 'base\n' > "$DLM/project/base.txt"

for packet in a b c; do
  cat > "$DLM/$packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF
done

cat > "$DLM/a/loop.md" <<'EOF'
---
title: "Loop: apply one note"
description: "One mutating item that runs in a copy."
trigger_phrases:
  - "apply one note"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| apply-note | | local agent | yes | applied.txt is present | test -s applied.txt |

isolate: apply-note
EOF

cat > "$DLM/b/loop.md" <<'EOF'
---
title: "Loop: fail one note"
description: "One mutating item whose verify fails."
trigger_phrases:
  - "fail one note"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| fail-note | | local agent | yes | kept.txt holds ok | grep -qx ok kept.txt |

isolate: fail-note
EOF

cat > "$DLM/c/loop.md" <<'EOF'
---
title: "Loop: drift one note"
description: "One mutating item whose live tree changes after start."
trigger_phrases:
  - "drift one note"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| drift-note | | local agent | yes | drift.txt is present | test -s drift.txt |

isolate: drift-note
EOF

cd "$DLM/project"
git init -q
git -c user.name=deep-loop -c user.email=deep-loop@localhost add base.txt
git -c user.name=deep-loop -c user.email=deep-loop@localhost commit -q -m base

last_workspace_path() {
  node -e 'const fs=require("node:fs"); const rows=fs.readFileSync(process.argv[1],"utf8").trim().split(/\n/).map(JSON.parse); console.log(rows[rows.length - 1].workspace.path)' "$1"
}

node "$RUNNER" check --packet "$DLM/a"
echo "a check exit=$?"
node "$RUNNER" rebind --packet "$DLM/a"
echo "a rebind exit=$?"
node "$RUNNER" next --packet "$DLM/a"
echo "a next exit=$?"
node "$RUNNER" start --packet "$DLM/a" --item apply-note --owner local-agent
echo "a start exit=$?"
COPY_A=$(last_workspace_path "$DLM/a/loop-state.jsonl")
printf 'applied\n' > "$COPY_A/applied.txt"
node "$RUNNER" record --packet "$DLM/a" --item apply-note --run
echo "a record exit=$?"
test -s applied.txt && echo "live=applied"
test -d "$COPY_A" || echo "copy=removed"
node -e 'const fs=require("node:fs"); const rows=fs.readFileSync(process.argv[1],"utf8").trim().split(/\n/).map(JSON.parse); console.log(JSON.stringify(rows[rows.length - 1].workspace))' "$DLM/a/loop-state.jsonl"

node "$RUNNER" check --packet "$DLM/b"
echo "b check exit=$?"
node "$RUNNER" rebind --packet "$DLM/b"
echo "b rebind exit=$?"
node "$RUNNER" next --packet "$DLM/b"
echo "b next exit=$?"
node "$RUNNER" start --packet "$DLM/b" --item fail-note --owner local-agent
echo "b start exit=$?"
COPY_B=$(last_workspace_path "$DLM/b/loop-state.jsonl")
printf 'nope\n' > "$COPY_B/kept.txt"
node "$RUNNER" record --packet "$DLM/b" --item fail-note --run
echo "b record exit=$?"
test ! -e kept.txt && echo "live=untouched"
test -d "$COPY_B" || echo "copy=removed"
node -e 'const fs=require("node:fs"); const rows=fs.readFileSync(process.argv[1],"utf8").trim().split(/\n/).map(JSON.parse); console.log(JSON.stringify(rows[rows.length - 1].workspace))' "$DLM/b/loop-state.jsonl"

node "$RUNNER" check --packet "$DLM/c"
echo "c check exit=$?"
node "$RUNNER" rebind --packet "$DLM/c"
echo "c rebind exit=$?"
node "$RUNNER" next --packet "$DLM/c"
echo "c next exit=$?"
node "$RUNNER" start --packet "$DLM/c" --item drift-note --owner local-agent
echo "c start exit=$?"
COPY_C=$(last_workspace_path "$DLM/c/loop-state.jsonl")
printf 'drift\n' > "$COPY_C/drift.txt"
printf 'edit\n' >> base.txt
node "$RUNNER" record --packet "$DLM/c" --item drift-note --run
echo "c record exit=$?"
test -d "$COPY_C" && echo "copy=kept"
test ! -e drift.txt && echo "live=untouched"
node -e 'const fs=require("node:fs"); const rows=fs.readFileSync(process.argv[1],"utf8").trim().split(/\n/).map(JSON.parse); console.log("rows="+rows.length)' "$DLM/c/loop-state.jsonl"
~~~

Run the block from the repository root. The three verifies run from their copies under the system temp directory, while `base.txt` and the applied files belong to `/tmp/dlm-036/project`.

### Expected

- Each `check` prints `"ok":true` and exits 0.
- Each `start` prints a `"kind":"started"` row whose `workspace.path` contains `loop-workspace-`, then `start exit=0`.
- `a record` prints `"status":"verified"` with `workspace.applied` true, a 64-character hex `workspace.diff_sha256` and `workspace.files` equal to `["applied.txt"]`, then `a record exit=0` and `live=applied`.
- `COPY_A` no longer exists, so the output includes `copy=removed`.
- `b record` prints `"status":"failed"` with `workspace.applied` false, then `b record exit=0`, `live=untouched` and `copy=removed`.
- `c record` exits 1 with `"ok":false` and `isolated item drift-note is refused: the live tree changed since start`, then `c record exit=1`, `copy=kept` and `live=untouched`.
- The drift state summary prints `rows=3`, so the refused pass appended no row.

### Evidence

Capture the full command transcript, the three `start` rows, each `workspace` object printed after the record, the path checks for every copy, `base.txt` before and after the drift edit and every exit line. The fixture lives under `/tmp/dlm-036`.

### Pass / Fail

- **Pass**: The passing diff lands in the live tree with `applied: true`, the failing item leaves the live tree untouched with `applied: false`, and the drift pass is refused with its copy kept and no row appended.
- **Fail**: A failed item writes the live tree, a refused pass applies its diff, a copy is removed before inspection, or an exit status differs.

### Failure Triage

1. If `start` refuses, confirm the packet is approved with `rebind` and the project root is a git repository.
2. If the applied file is missing, inspect `git -C "$COPY_A" status` before the record and confirm the copy path came from the latest state row.
3. If the drift refusal is missing, confirm `base.txt` changed after `c start` and before `c record`.
4. If a failed item leaves its copy, confirm the record appended its row before cleanup.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Isolated workspace guard](../../references/feature-catalog/features--safety-guards.md#isolated-workspace-guard) | Feature-catalog entry for the throwaway copy and apply rule |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Parses `isolate:`, creates the copy at `start` and verifies, applies or discards it at `record --run` |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract text for the copy, the fingerprint and the refusals |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Passes the workspace path to the executor as its working directory |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers an applied pass, a discarded failure, a live write that refuses the pass and a record without an open workspace |

---

## 5. SOURCE METADATA

- Group: Dispatch and Recording
- Playbook ID: DLM-036
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `dispatch-and-recording/isolated-workspace-apply.md`
