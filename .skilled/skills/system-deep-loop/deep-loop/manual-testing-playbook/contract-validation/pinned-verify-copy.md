---
title: "DLM-035 -- An unlisted scorer import fails closed in pinned mode"
description: "This scenario validates the pinned verify store for DLM-035. It grades an unlisted scorer import in both modes and a tampered stored copy."
version: 1.0.3.0
---

# DLM-035 -- An unlisted scorer import fails closed in pinned mode

This document captures the operator request, runner output, execution flow and source anchors for DLM-035.

---

## 1. OVERVIEW

This scenario validates `verify from: pinned` in `loop.cjs`. It checks that the verify grades the stored copy of the scorer instead of the live bytes, so an edited helper the `protected:` line omits cannot change the score, and that a tampered stored copy refuses the next record.

### Why This Matters

A scorer that loads a helper from the live tree grades bytes the operator never approved. Pinned mode copies only the listed files, so an unlisted import fails closed, and the rehash before every run refuses a store edited after approval.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-035 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that pinned mode fails closed on an unlisted scorer import and refuses a record after the stored copy changes.
- Real user request: `Run a scorer with an unlisted helper in live and pinned mode, then tamper the stored copy and show the refusal.`
- Prompt: `Run a scorer with an unlisted helper in live and pinned mode, then tamper the stored copy and show the refusal.`
- Expected execution process: Build one project whose scorer requires `helper.cjs`, one live packet and one pinned packet with the same mutating item, approve both, capture both baselines, edit the helper to pass, record each packet, then append to the stored scorer and record again.
- Expected signals: The live `check` prints `"ok":true` with no `verifyFrom` key, and the pinned `check` prints `"ok":true`, `"protectedFiles":["grader/score.cjs"]` and `"verifyFrom":"pinned"`. Both baselines exit 1. After the helper edit the live `record --run` prints `"status":"verified"`, while the pinned `record --run` prints `"status":"failed"` with `verify.scorer` set to `pinned` and an output tail naming `Cannot find module './helper.cjs'`. The tampered store makes the next pinned `record --run` exit 1 with `pinned copy "grader/score.cjs" differs from the approved digest; run rebind to re-approve` and writes no row.
- Desired user-visible outcome: The operator can see the same helper edit pass in live mode and fail in pinned mode, and can see the tampered store refused with the path named.
- Pass/fail: PASS if the live record is `verified` after the edit, the pinned record is `failed` because the helper is absent from the store, and the tampered store is refused with no new row. FAIL if pinned mode grades the live helper, the tamper is accepted, or a refusal writes a row.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run a scorer with an unlisted helper in live and pinned mode, then tamper the stored copy and show the refusal.`

### Commands

~~~bash
DLM=/tmp/dlm-035
REPO=$(pwd)
node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })' "$DLM"
mkdir -p "$DLM/project/grader" "$DLM/live" "$DLM/pinned"

cat > "$DLM/project/grader/score.cjs" <<'EOF'
const { verdict } = require('./helper.cjs');
if (verdict() !== 'PASS') {
  console.error('grade: ' + verdict());
  process.exit(1);
}
console.log('grade: pass');
EOF

cat > "$DLM/project/grader/helper.cjs" <<'EOF'
module.exports = { verdict: () => 'FAIL' };
EOF

cat > "$DLM/live/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/live/loop.md" <<'EOF'
---
title: "Loop: grade with the live scorer"
description: "One mutating item that reads the live scorer."
trigger_phrases:
  - "grade with the live scorer"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| score-item | | local agent | yes | the helper makes the scorer pass | node grader/score.cjs |
EOF

cat > "$DLM/pinned/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/pinned/loop.md" <<'EOF'
---
title: "Loop: grade with the pinned scorer"
description: "One mutating item that reads the approved scorer copy."
trigger_phrases:
  - "grade with the pinned scorer"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| score-item | | local agent | yes | the helper makes the scorer pass | node "$LOOP_PINNED_DIR/grader/score.cjs" |

protected: grader/score.cjs

verify from: pinned
EOF

cd "$DLM/project"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" check --packet "$DLM/live"
echo "live check exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" check --packet "$DLM/pinned"
echo "pinned check exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/live"
echo "live rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/pinned"
echo "pinned rebind exit=$?"
test -s "$DLM/pinned/.loop-pinned/grader/score.cjs" && echo "store=present"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/live"
echo "live next exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/pinned"
echo "pinned next exit=$?"
printf "module.exports = { verdict: () => 'PASS' };\n" > grader/helper.cjs
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/live" --item score-item --run
echo "live record exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/pinned" --item score-item --run
echo "pinned record exit=$?"
printf '\n// tampered\n' >> "$DLM/pinned/.loop-pinned/grader/score.cjs"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/pinned" --item score-item --run
echo "tamper exit=$?"
node -e 'const fs=require("node:fs"); const rows=fs.readFileSync(process.argv[1],"utf8").trim().split(/\n/).map(JSON.parse); console.log(JSON.stringify(rows.map(({kind,status,verify})=>({kind,status,scorer:verify&&verify.scorer,exit:verify&&verify.exit})))); console.log("rows="+rows.length)' "$DLM/pinned/loop-state.jsonl"
~~~

Run the block from the repository root. Every verify runs from `$DLM/project`, which is the project root, and the pinned store sits inside the packet at `/tmp/dlm-035/pinned`.

### Expected

- `live check` prints `"ok":true` with no `verifyFrom` key, then `live check exit=0`.
- `pinned check` prints `"ok":true`, `"protectedFiles":["grader/score.cjs"]` and `"verifyFrom":"pinned"`, then `pinned check exit=0`.
- Both `rebind` calls exit 0, and `store=present` confirms the stored scorer under `.loop-pinned/grader/`.
- Both `next` calls exit 0 and append a baseline row whose `verify.exit` is 1, because the live helper returns `FAIL` and the stored scorer cannot load a helper.
- `live record` prints `"status":"verified"` with `verify.exit` 0 and no `verify.scorer` field, then `live record exit=0`.
- `pinned record` prints `"status":"failed"` with `verify.exit` 1, `verify.scorer` set to `pinned` and an `output_tail` naming `Cannot find module './helper.cjs'`, then `pinned record exit=0`.
- After the append, `tamper` runs `record --run`, exits 1 with `"ok":false` and `pinned copy "grader/score.cjs" differs from the approved digest; run rebind to re-approve`, then prints `tamper exit=1`.
- The pinned state summary prints `[{"kind":"rebind"},{"kind":"baseline","status":"baseline","scorer":"pinned","exit":1},{"status":"failed","scorer":"pinned","exit":1}]` and `rows=3`, so the refused record wrote no row.

### Evidence

Capture the full command transcript, both loop files, both helper versions, the stored scorer before and after the append, the pinned state summary and every exit line. The fixture lives under `/tmp/dlm-035`.

### Pass / Fail

- **Pass**: The live record is `verified` after the helper edit, the pinned record is `failed` on the missing helper, and the tampered store refuses the next record with the path named and no new row.
- **Fail**: Pinned mode grades the live helper, the pinned record is `verified`, the tamper is accepted, a refusal writes a row, or an exit status differs.

### Failure Triage

1. If `pinned check` refuses the packet, confirm the verify cell names `$LOOP_PINNED_DIR` and `protected:` lists the scorer.
2. If the pinned record is `verified`, confirm `protected:` lists only grader/score.cjs and no `helper.cjs` sits under `.loop-pinned/grader/`.
3. If the live record fails after the edit, confirm `helper.cjs` returns `PASS` before the record.
4. If the tamper refusal is missing, confirm the appended bytes changed the stored scorer after the `rebind` row.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Protected files guard](../../references/feature-catalog/features--safety-guards.md#protected-files-guard) | Feature-catalog entry for protected files and pinned mode |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Parses `verify from:`, fills and rehashes the pinned store and sets `LOOP_PINNED_DIR` |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract text for the pinned store, its refusals and `verify.scorer` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers the unlisted import in both modes and the tampered-store refusal |

---

## 5. SOURCE METADATA

- Group: Contract Validation
- Playbook ID: DLM-035
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `contract-validation/pinned-verify-copy.md`
