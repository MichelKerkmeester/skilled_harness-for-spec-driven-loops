---
title: "DLM-034 -- A flaky trials verify cannot pass and a real change can"
description: "This scenario validates repeated verify runs for DLM-034. It grades an alternating verify and a real change over four runs each."
version: 1.0.3.0
---

# DLM-034 -- A flaky trials verify cannot pass and a real change can

This document captures the operator request, runner output, execution flow and source anchors for DLM-034.

---

## 1. OVERVIEW

This scenario validates the `trials:` line in `loop.cjs`. It checks that an item whose verify alternates pass and fail records `failed` over four runs, and that an item whose verify fails before the change and passes after it records `verified`.

### Why This Matters

A single exit cannot separate a lucky pass from a real improvement. Repeated runs on the untouched tree and on the changed tree give the runner two pass rates to compare, so an alternating scorer stays below the bound while a clean flip clears it.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-034 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a flaky trials verify cannot record verified and that a real change on a trials item can.
- Real user request: `Grade one noisy item over repeated runs and one real change, and report which records verified.`
- Prompt: `Grade one noisy item over repeated runs and one real change, and report which records verified.`
- Expected execution process: Build one packet with `trials: grade 4` whose verify alternates through a counter file, one packet with `trials: fix 4` whose verify requires `fixed.txt`, capture each baseline with `next`, then record the unchanged flaky item and the changed real item.
- Expected signals: `check` prints `"trials":{"grade":4}` and `"trials":{"fix":4}`. The flaky `record --run` exits 0 with `"status":"failed"` and `verify.trials` equal to `{"runs":4,"passes":2,"exits":[1,0,1,0]}`, even though its `verify.exit` is 0. The real baseline stores `"passes":0`, and its `record --run` exits 0 with `"status":"verified"` and `verify.trials` equal to `{"runs":4,"passes":4,"exits":[0,0,0,0]}`.
- Desired user-visible outcome: The operator can read both rows as four-run counts and state the pass rates that decided each one.
- Pass/fail: PASS if the flaky item records `failed` at two passes against two baseline passes and the real item records `verified` at four passes against zero. FAIL if either record differs, a `trials` field is missing, or a single exit decides the row.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Grade one noisy item over repeated runs and one real change, and report which records verified.`

### Commands

~~~bash
DLM=/tmp/dlm-034
REPO=$(pwd)
node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })' "$DLM"
mkdir -p "$DLM/flaky" "$DLM/real" "$DLM/project"

cat > "$DLM/project/flaky.cjs" <<'EOF'
const fs = require('node:fs');
const countPath = 'flaky-count.txt';
const count = fs.existsSync(countPath) ? Number(fs.readFileSync(countPath, 'utf8')) : 0;
const next = count + 1;
fs.writeFileSync(countPath, String(next));
process.exit(next % 2 === 0 ? 0 : 1);
EOF

cat > "$DLM/flaky/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/flaky/loop.md" <<'EOF'
---
title: "Loop: grade one noisy item"
description: "One mutating item graded over four runs."
trigger_phrases:
  - "grade one noisy item"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| grade | | local agent | yes | the graded result is stable across runs | node flaky.cjs |

trials: grade 4
EOF

cat > "$DLM/real/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/real/loop.md" <<'EOF'
---
title: "Loop: grade one real change"
description: "One mutating item graded over four runs."
trigger_phrases:
  - "grade one real change"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| fix | | local agent | yes | fixed.txt is present | test -s fixed.txt |

trials: fix 4
EOF

cd "$DLM/project"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" check --packet "$DLM/flaky"
echo "flaky check exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/flaky"
echo "flaky rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/flaky"
echo "flaky next exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/flaky" --item grade --run
echo "flaky record exit=$?"
node -e 'const fs=require("node:fs"); const rows=fs.readFileSync(process.argv[1],"utf8").trim().split(/\n/).map(JSON.parse); console.log(JSON.stringify(rows.map(({kind,item,status,verify})=>({kind,item,status,trials:verify.trials,exit:verify.exit}))))' "$DLM/flaky/loop-state.jsonl"

node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" check --packet "$DLM/real"
echo "real check exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/real"
echo "real rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/real"
echo "real next exit=$?"
printf 'fixed\n' > fixed.txt
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/real" --item fix --run
echo "real record exit=$?"
node -e 'const fs=require("node:fs"); const rows=fs.readFileSync(process.argv[1],"utf8").trim().split(/\n/).map(JSON.parse); console.log(JSON.stringify(rows.map(({kind,item,status,verify})=>({kind,item,status,trials:verify.trials,exit:verify.exit}))))' "$DLM/real/loop-state.jsonl"
~~~

Run the block from the repository root. Every verify runs from `$DLM/project`, and the state logs sit under `/tmp/dlm-034`.

### Expected

- `flaky check` prints `"ok":true`, `"shape":"list"` and `"trials":{"grade":4}`, then `flaky check exit=0`.
- `flaky next` exits 0 with a one-item `ready` array holding `grade`, and the state log gains one `kind: "baseline"` row.
- `flaky record` prints `"status":"failed"` with `verify.trials` equal to `{"runs":4,"passes":2,"exits":[1,0,1,0]}` and `verify.exit` 0, then `flaky record exit=0`.
- The flaky state summary prints `[{"kind":"rebind"},{"kind":"baseline","item":"grade","status":"baseline","trials":{"runs":4,"passes":2,"exits":[1,0,1,0]},"exit":0},{"item":"grade","status":"failed","trials":{"runs":4,"passes":2,"exits":[1,0,1,0]},"exit":0}]`.
- `real check` prints `"trials":{"fix":4}` and `real check exit=0`. `real next` exits 0 and appends a baseline row whose `trials.passes` is 0.
- After `fixed.txt` exists, `real record` prints `"status":"verified"` with `verify.trials` equal to `{"runs":4,"passes":4,"exits":[0,0,0,0]}` and `verify.exit` 0, then `real record exit=0`.
- The real state summary prints `[{"kind":"rebind"},{"kind":"baseline","item":"fix","status":"baseline","trials":{"runs":4,"passes":0,"exits":[1,1,1,1]},"exit":1},{"item":"fix","status":"verified","trials":{"runs":4,"passes":4,"exits":[0,0,0,0]},"exit":0}]`.

### Evidence

Capture the full command transcript, both state logs, `flaky-count.txt`, both loop files and every exit line. The fixture lives under `/tmp/dlm-034`.

### Pass / Fail

- **Pass**: The flaky item records `failed` at two passes against two baseline passes, and the real item records `verified` at four passes against zero.
- **Fail**: Either row differs, `verify.trials` is missing, a single exit decides the record, or an exit status differs.

### Failure Triage

1. If `check` refuses a packet, confirm the `trials:` line names a mutating item and a count from 4 to 20.
2. If the flaky item records `verified`, confirm `flaky-count.txt` started absent and the verify alternates on every run.
3. If the real baseline passes, confirm `fixed.txt` is absent before `real record`.
4. If the `trials` fields are missing, confirm the runner at `scripts/loop.cjs` is the current one.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Noisy verify trials guard](../../references/feature-catalog/features--safety-guards.md#noisy-verify-trials-guard) | Feature-catalog entry for the repeated-run rule |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Parses the `trials:` line, runs the baseline and record trials and stores `verify.trials` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs` | Owns the Wilson interval and the compare rule |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers a flaky trials verify that records failed and a real change that records verified |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/trial-stats.test.cjs` | Covers the known Wilson values and the compare rule |

---

## 5. SOURCE METADATA

- Group: Dispatch and Recording
- Playbook ID: DLM-034
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `dispatch-and-recording/noisy-verify-trials.md`
