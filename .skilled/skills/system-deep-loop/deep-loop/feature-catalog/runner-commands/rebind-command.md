---
title: "Rebind command"
description: "Re-approves an edited contract or a moved packet for the existing state log."
trigger_phrases:
  - "Rebind command"
  - "loop.cjs rebind"
  - "re-approve loop contract"
  - "packet moved"
version: 1.0.2.0
---

# Rebind command (loop.cjs rebind)

## 1. OVERVIEW

Re-approves an edited contract or a moved packet for the existing state log.

The runner detects a changed contract or a changed packet binding and refuses further work until an operator approves the change. `rebind` records that approval. It appends one marker row with the current binding, the current digests of `goal.md` and `loop.md`, and a loop-shape digest. `--require-review` refuses that pin unless a passing review covers the same contract, while `--no-review` records an explicit operator opt-out.

---

## 2. HOW IT WORKS

### When To Run It

Run `rebind` once straight after the operator approves the loop, or straight after a passing check in `:auto`, and before the first record. That row pins the contract the operator approved. Run it again after the operator approves an edited `goal.md` or `loop.md`, or after the packet moves to a new path or checkout. Without the marker row, the first record stamps whatever the two files hold at that moment, and `next`, `record` and `status` refuse a changed contract with the message that the contract changed since the loop was approved. Those commands also refuse a state row bound to another packet or worktree.

### What It Writes

The command appends one row with `kind` set to `rebind`, the current `packet_path` and `worktree`, a `contract` object with the current SHA-256 digest of `goal.md` and `loop.md`, and `loop_shape_sha256`, the SHA-256 of the check result with every item's `verify` removed. It prints the row it wrote. The command validates the contract before it appends, so a broken contract cannot be re-approved.

### Review Gate

`rebind --require-review` accepts only the latest `verify_review` row whose `verdict` is `pass` and whose `reviewed` digests equal the current contract. With no such row it refuses with exit 1 and appends nothing. When an approved contract exists, the flag also refuses a changed `goal.md` or protected file, and a missing or changed `loop_shape_sha256` with `verify review authorizes only a verify cell change; run rebind after operator approval`, so a review can authorize only a `verify` cell change. The first pin has no approved contract and skips the loop-shape check. A contract with no mutating item needs no review row.

`rebind --no-review` appends the pin row with `review_opt_out: true`, an explicit operator opt-out that an `:auto` run can record. It takes no review and writes no review row. The two flags together exit 2, and `/deep:loop` refuses `--no-review` beside `--review-executor` as a usage error.

### Binding Reset

The latest rebind row resets the binding check floor. Rows written before it may carry an older binding, and rows from the rebind onward must match the current packet and worktree. This is how a moved packet or a repaired checkout becomes usable again without editing the state log by hand.

### Exit Codes

A successful rebind exits 0. A contract failure, a state refusal or a review that does not cover the current contract exits 1 with an `ok: false` errors array. A usage error exits 2, and `--no-review` beside `--require-review` is one. The state log stays append-only in every case.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the rebind row, digest capture, the review gate and binding reset. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents when rebind is required and what it records, including the review gate and the loop-shape digest. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Names rebind as the repair for a refused contract or binding, and runs the review before an `:auto` pin. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers edited-contract refusal, rebind approval, the review gate and repairing rows bound to another worktree. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/rebind-command.md`

Related references:
- [review-command.md](review-command.md) - The command pair that writes the review the gate reads.
- [verify-review-gate.md](../safety-guards/verify-review-gate.md) - Where a refused pin stops a run.
- [record-command.md](record-command.md) - The work rows that carry the contract digest.
- [state-binding.md](../safety-guards/state-binding.md) - The packet and worktree binding rules.
