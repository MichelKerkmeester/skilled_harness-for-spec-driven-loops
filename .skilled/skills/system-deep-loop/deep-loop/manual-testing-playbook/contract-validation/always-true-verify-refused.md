---
title: "DLM-026 -- An always-true verify is refused"
description: "This scenario validates always-true verify rejection for DLM-026. It checks both contract validation and repaired records."
version: 1.0.1.0
---

# DLM-026 -- An always-true verify is refused

This document captures the operator request, runner output, execution flow and source anchors for DLM-026.

---

## 1. OVERVIEW

This scenario checks the two `loop.cjs` paths that reject an always-true verify. `check` rejects a declared `true` command and `record --status repaired` rejects it as a replacement command.

### Why This Matters

A verify command must be capable of failing. A command that always succeeds cannot show that the item meets its evidence bar.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-026 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that an always-true verify is refused both in `loop.md` and in a repaired record.
- Real user request: Check a loop with true as its verify command, then try repairing a valid loop with true.
- Prompt: `Check a loop with true as its verify command, then try repairing a valid loop with true.`
- Expected execution process: Create one packet whose verify is `true` and run `check`. Create a second valid packet, pin it with `rebind` and attempt a repaired record whose `--new-cmd` is `true`.
- Expected signals: `check` exits 1 with `loop.md item "inspect" has an always-true verify command "true"`. The repaired record exits 1 with `repaired verify command "true" is always true and could not fail`.
- Desired user-visible outcome: The operator can see that both a declared and a replacement always-true command are refused.
- Pass/fail: PASS if both commands exit 1 with their exact refusal and no repaired row is appended. FAIL if either command accepts `true`, appends a repaired row or prints a different refusal.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Check a loop with true as its verify command, then try repairing a valid loop with true.`

### Commands

~~~bash
DLM=/tmp/dlm-w13d/always-true
REPO=$(pwd)
node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })' "$DLM"
mkdir -p "$DLM/project" "$DLM/check-packet" "$DLM/repair-packet"

cat > "$DLM/check-packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/check-packet/loop.md" <<'EOF'
---
title: "Loop: inspect one note"
description: "One read-only item."
trigger_phrases:
  - "inspect one note"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the note is present | true |
EOF

cat > "$DLM/repair-packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/repair-packet/loop.md" <<'EOF'
---
title: "Loop: inspect one note"
description: "One read-only item."
trigger_phrases:
  - "inspect one note"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the note is present | test -e note.txt |
EOF

cd "$DLM/project"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" check --packet "$DLM/check-packet"
echo "check exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/repair-packet"
echo "rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/repair-packet" --item inspect --status repaired --old-cmd "test -e note.txt" --new-cmd "true" --reason "Try a command that cannot fail."
echo "repaired record exit=$?"
~~~

Run the block from the repository root. The fixture packets live under `/tmp/dlm-w13d/always-true`.

### Expected

- `check` prints `"ok":false` with `loop.md item "inspect" has an always-true verify command "true"`, then `check exit=1`.
- `rebind` prints a row with `"kind":"rebind"`, then `rebind exit=0`.
- The repaired record prints `"ok":false` with `repaired verify command "true" is always true and could not fail`, then `repaired record exit=1`.

### Evidence

Capture both packet files, the rebind row, the full JSON output and every exit line. Confirm that the repaired packet state contains no `status: "repaired"` row.

### Pass / Fail

- **Pass**: `check` and the repaired record refuse `true` with the exact messages and both exit 1.
- **Fail**: Either command accepts `true`, the repaired state changes or an error message or exit differs.

### Failure Triage

1. If `check` does not name `true`, confirm that the check packet's verify cell is exactly `true`.
2. If the repaired record is accepted, confirm it uses `--status repaired` and `--new-cmd "true"`.
3. If `rebind` fails, check that the repair packet retains a meaningful verify command.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Loop Mode (/deep:loop)](../../../references/feature-catalog-deep-loop-mode-classification.md#loop-mode-deeploop) | Feature-catalog entry for the loop runner |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Checks declared and repaired verify commands |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers always-true check and repaired-record refusals |

---

## 5. SOURCE METADATA

- Group: Contract Validation
- Playbook ID: DLM-026
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `contract-validation/always-true-verify-refused.md`
