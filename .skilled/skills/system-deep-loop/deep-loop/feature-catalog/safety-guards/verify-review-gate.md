---
title: "Verify review gate"
description: "Requires a passing second-executor review of every mutating verify before an :auto pin or verify swap."
trigger_phrases:
  - "Verify review gate"
  - "verify review before auto pin"
  - "require review rebind"
  - "review opt-out"
version: 1.0.0.0
---

# Verify review gate

## 1. OVERVIEW

Requires a passing second-executor review of every mutating verify before an `:auto` pin or verify swap.

A verify can exit zero and still prove nothing, and the always-true detector and the baseline cannot see a verify that checks the wrong thing. The gate puts a reviewer that did not draft the verify in front of the pin, and the runner enforces the verdict rather than prose. In `:confirm` the same verdict is shown to the operator, who remains the judge.

---

## 2. HOW IT WORKS

### Where It Blocks

- **The first `:auto` pin**: `step_verify_review` runs after `check` exits 0 and before the pin. `step_auto_ready` proceeds only on `verdict: pass`, and the pin is `rebind --require-review`. A `fail` or `unavailable` verdict stops the run before round one with the reviewer's flaws named, or with `--review-executor`, `--no-review` and `:confirm` named when no reviewer was given.
- **A verify swap in `:auto`**: `gate_rebind_approval` runs `check` and then `step_verify_review` on the edited contract. A passing review authorizes `rebind --require-review` without a person; a `fail` or `unavailable` verdict stops with `verify change needs approval`.
- **`:confirm`**: the verdict and the reviewer's flaws join the approval display and the operator decides. The pin is plain `rebind`, so the gate informs rather than blocks.
- **No mutating item**: no reviewer is dispatched and no review row is written, and the pin needs no review row.

A rerun after a review that stopped before the first pin is not a resume: the state file holds only `verify_review` rows and no row carrying `contract`, so the run returns to the contract check, the review and the pin.

### What The Runner Checks

`rebind --require-review` accepts only the latest `verify_review` row with `verdict: pass` and `reviewed` digests equal to the current contract. With an approved contract it also refuses a changed `goal.md` or protected file, and a missing or changed `loop_shape_sha256` with `verify review authorizes only a verify cell change; run rebind after operator approval`. `loop_shape_sha256` is the sha256 of the check result with every item's `verify` removed, and every `rebind` row stores it, so a review can authorize only a `verify` cell change. The first pin has no approved contract and skips the loop-shape check. A contract with no mutating item needs no review row.

### The Explicit Opt-Out

`/deep:loop --no-review` in `:auto` skips `step_verify_review`, writes no review row and pins and rebinds with `rebind --no-review`, whose row carries `review_opt_out: true`. A verify swap under the opt-out still stops with `verify change needs approval`. `--no-review` with `--review-executor` is a usage error, and `rebind --no-review --require-review` exits 2, so an opt-out and a gate cannot be claimed together.

### What It Cannot Prove

The runner launches no reviewer. It reads the answer file the workflow passes and cannot prove who wrote it, so a forged answer file records a pass. The row keeps `output_sha256`, the reviewer identity and the answer tail, so the claim is auditable after the fact; it is not prevented. This is why `goal.md`, protected-file and loop-shape changes stay operator-only, and why a review can authorize only a verify cell. The gate also says nothing about whether the reviewer ran read-only. It scores the verify and never runs it, so the always-true refusal, the baseline and the failure cap stay in force after a swap.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements `parseVerifyReview`, `rebind --require-review`, `loop_shape_sha256` and the `review_opt_out` pin field. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the gate, its refusals and the forged-answer limit. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines `step_verify_review`, the `:auto` pin rule and the verify-change branch of `gate_rebind_approval`. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers verdict parsing, the native refusal, the rebind gate with no review, a stale review, a changed protected file, the loop-shape refusal and the opt-out. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md` | Manual playbook | Checks a failing and an unavailable review stopping an `:auto` run before round one. |

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/verify-review-gate.md`

Related references:
- [review-command.md](../runner-commands/review-command.md) - The command pair that writes the row.
- [rebind-command.md](../runner-commands/rebind-command.md) - The pin flag that enforces the gate.
- [verified-record-guard.md](verified-record-guard.md) - The guard that keeps closure tied to a runner-observed exit.
