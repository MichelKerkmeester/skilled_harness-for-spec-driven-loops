---
title: "DLM-025 -- A verify swap requires editing and rebind"
description: "This scenario validates the repaired verify contract for DLM-025. It focuses on the refusal until the declared verify is edited and rebound."
version: 1.1.4.0
---

# DLM-025 -- A verify swap requires editing and rebind

This document captures the operator request, runner output, execution flow and source anchors for DLM-025.

---

## 1. OVERVIEW

This scenario checks that `record --status repaired` cannot silently replace an item's declared verify. The operator must edit the verify cell in `loop.md` and approve the changed contract with `rebind`.

### Why This Matters

A repaired verify changes what future `record --run` calls execute. The operator must approve that changed command through the existing contract digest.

In `:auto` the approval is the review. `gate_rebind_approval` runs `step_verify_review` on the edited contract, a passing review of the edited verify cell lets `rebind --require-review` pin the swap without a person. A first `fail` verdict follows the auto_fail_rule of `step_verify_review`: it is repaired once and reviewed once more. A second `fail` stops, and an `unavailable` verdict stops with `verify change needs approval`. Because `rebind --require-review` also compares `loop_shape_sha256`, the review authorizes only the `verify` cell: any other contract change beside the swap still needs the operator and is refused with `verify review authorizes only a verify cell change; run rebind after operator approval`.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-025 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a repaired verify cannot differ from `loop.md` before the operator edits the cell and runs `rebind`.
- Real user request: Try a different repair verify, edit the declared verify and show that the runner accepts it only after rebind.
- Prompt: `Try a different repair verify, edit the declared verify and show that the runner accepts it only after rebind.`
- Expected execution process: Approve a packet, try a repaired row whose `--new-cmd` differs from the declared verify, edit the verify cell, show that `next` refuses the unbound contract, run `rebind` and record the repair with the new declared command.
- Expected signals: The first repaired record exits 1 with `repair verify for inspect differs from loop.md; edit the verify cell in loop.md, then run rebind`. After the verify cell changes, `next` exits 1 with `goal.md or loop.md changed since the loop was approved; run rebind to re-approve`. After `rebind`, the matching repaired record exits 0 and `next` returns `test -e new-note.txt`. Under `:auto`, a passing review of the edited verify cell lets `rebind --require-review` pin it with no approval prompt. A first `fail` review follows the auto_fail_rule and is repaired once and reviewed once more. A second `fail` stops, and an `unavailable` review stops with `verify change needs approval`.
- Desired user-visible outcome: The operator can identify the exact repair refusal and see that the new command is used only after editing and rebinding the contract, or after a passing review in `:auto`.
- Pass/fail: PASS if the mismatched repair and changed contract are refused, the matching repaired row is accepted after `rebind` and `next` returns the new command. FAIL if a different command is accepted before rebind or the refusal differs.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Try a different repair verify, edit the declared verify and show that the runner accepts it only after rebind.`

### Commands

~~~bash
DLM=/tmp/dlm-w13d/verify-swap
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
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/packet"
echo "initial rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/packet" --item inspect --status repaired --old-cmd "test -e note.txt" --new-cmd "test -e new-note.txt" --reason "Move verification to the new note."
echo "swapped repair exit=$?"
sed 's|test -e note.txt|test -e new-note.txt|' "$DLM/packet/loop.md" > "$DLM/packet/loop.new.md"
mv "$DLM/packet/loop.new.md" "$DLM/packet/loop.md"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/packet"
echo "next before rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/packet"
echo "updated rebind exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" record --packet "$DLM/packet" --item inspect --status repaired --old-cmd "test -e note.txt" --new-cmd "test -e new-note.txt" --reason "Move verification to the new note."
echo "approved repair exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/packet"
echo "next after rebind exit=$?"
~~~

Run the block from the repository root. The fixture packet is under `/tmp/dlm-w13d/verify-swap`.

### Review-Authorized Swap (`:auto`)

Under `:auto`, the same verify-cell edit goes through `gate_rebind_approval` instead of a person. The step runs `check`, then `review-prompt` and `review` on the edited contract:

1. A `verify_review` row with `"verdict":"pass"` and `reviewed` digests equal to the edited contract lets the step run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rebind --packet <dir> --require-review` with no approval prompt. That row is the approval.
2. A row with `"verdict":"fail"` follows the auto_fail_rule of `step_verify_review`: a first fail is repaired once and reviewed once more, and a second fail stops the run. A row with `"verdict":"unavailable"` stops the run with `verify change needs approval` and appends no pin.
3. A `rebind --require-review` whose approved `loop_shape_sha256` differs from the current check result refuses with `verify review authorizes only a verify cell change; run rebind after operator approval`. The review covered the verifies, but a baseline skip, failure cap, evidence bar, item or `after` cell changed beside the swap, so the operator still decides.

The deterministic block above exercises the runner refusals. A mutating fixture is required to exercise the review branch, because a contract with no mutating item has nothing to review and needs no review row.

### Expected

- The first `rebind` prints `"kind":"rebind"` and exits 0.
- The mismatched repaired record prints `"ok":false` with `repair verify for inspect differs from loop.md; edit the verify cell in loop.md, then run rebind`, then `swapped repair exit=1`.
- After the verify cell changes, `next` prints `"ok":false` with `goal.md or loop.md changed since the loop was approved; run rebind to re-approve`, then `next before rebind exit=1`.
- The updated `rebind` exits 0. The matching repaired record exits 0 with `"status":"repaired"` and `"repair":{"old_cmd":"test -e note.txt","reason":"Move verification to the new note.","new_cmd":"test -e new-note.txt"}`.
- The last `next` exits 0 and returns `"verify":"test -e new-note.txt"`.

### Evidence

Capture the packet files before and after the edit, all JSON lines, the state log and every exit line. The fixture lives under `/tmp/dlm-w13d/verify-swap`.

### Pass / Fail

- **Pass**: The mismatched repair and changed contract are refused with the exact messages, then the matching repaired row and `next` accept and return the new declared verify.
- **Fail**: The mismatched command is recorded, the changed contract proceeds without `rebind`, the new command is not returned or an exit differs.

### Failure Triage

1. If the first repair is accepted, confirm that `--new-cmd` differs from the verify cell.
2. If `next` accepts the edited contract, check that the first refusal did not append a repaired row and that `rebind` has not already run.
3. If the final `next` returns the old command, compare the edited verify cell and the successful repaired row's `repair.new_cmd`.
4. If `rebind --require-review` refuses with `verify review authorizes only a verify cell change; run rebind after operator approval`, the edit changed more than the `verify` cell. Restore the other cells, or get the operator's approval before rebinding.
5. If the `:auto` run pins without a review row, read `loop-state.jsonl`. A pin with no preceding `verify_review` row means the review step was skipped; a `fail` or `unavailable` verdict that still pinned means the gate did not run.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Loop Mode (/deep:loop)](../../../references/feature-catalog/features.md#loop-mode-deeploop) | Feature-catalog entry for the loop runner |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Enforces the declared verify and contract digest before recording a repair |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | `verify_review` row, `rebind --require-review` and the loop-shape refusal |
| `.skilled/commands/deep/assets/deep-loop.yaml` | `step_verify_review` and the verify-change branch of `gate_rebind_approval` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers refused verify swaps and rebind recovery |

---

## 5. SOURCE METADATA

- Group: State Binding
- Playbook ID: DLM-025
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `state-binding/verify-swap-needs-rebind.md`
