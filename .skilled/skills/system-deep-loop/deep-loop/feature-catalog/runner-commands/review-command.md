---
title: "Review command"
description: "Asks a second executor whether each mutating verify can fail, and records the verdict as a verify_review row."
trigger_phrases:
  - "Review command"
  - "loop.cjs review"
  - "verify review row"
  - "second executor verify review"
version: 1.0.1.0
---

# Review command (loop.cjs review-prompt and review)

## 1. OVERVIEW

Asks a second executor whether each mutating verify can fail, and records the verdict as a `verify_review` row.

`review-prompt` builds the rubric from the packet and prints the answer format the parser reads. `review` reads the reviewer's own answer file, parses it fail-closed and appends one row. Neither subcommand launches an executor or runs a verify, and the runner chooses no reviewer itself: the workflow passes `--executor` and, when one is named, `--model`.

---

## 2. HOW IT WORKS

### The Prompt

`review-prompt --packet <dir>` prints the `Loop:` row from `goal.md`, every mutating item's id, evidence bar and verify, the protected paths and the three questions. Each question has one answer key: `independent` asks whether the reviewer is independent of the work, `covers` whether the verify checks the contract's evidence bar, and `fails_on_wrong` whether it fails for a plausible wrong answer. The prompt names protected paths without embedding their contents, and it reads no state file, so it works on an edited contract that is not yet pinned.

### The Answer Format

The reviewer answers one line per mutating item in this exact form:

```text
ITEM <id> independent=yes|no covers=yes|no fails_on_wrong=yes|no
FLAW <id>: <text>
```

A `FLAW` line names what is wrong with that item; a `no` answer without one still fails because the answer itself fails the item. The parser accepts at most one `FLAW` line per item. A missing item, an unknown item, a duplicate line, an unreadable line or an echoed template line makes the verdict `fail`, and so does an empty answer. A value that is not a bare `yes` or `no` is not an answer.

### The Verdict Row

`review --packet <dir> --executor <kind> [--model <name>] --output <file>` appends one row with `ts`, `packet_path`, `worktree`, `kind: "verify_review"`, `reviewer: {executor, model}`, `reviewed`, `items`, `verdict`, `output_sha256` and `output_tail`. `items` carries `independent`, `covers`, `fails_on_wrong` and `flaw` per mutating item. `reviewed` holds the current `goal_sha256`, `loop_sha256` and any `protected_sha256` the contract declares. The row never carries a `contract` field, so it cannot approve an edited contract; the pin gate compares the `reviewed` digests instead. A missing `--model` stores `reviewer.model: null`.

`--unavailable --reason <text>` records `verdict: "unavailable"` with the `reason` text and no answer digest, so a failed dispatch is visible instead of becoming a pass. The verdict is `pass` only when every mutating item appears once with three `yes` answers. A `FLAW` line is recorded on its item but does not fail an item that answered `yes` three times.

### Verdicts And Refusals

`--executor native` is refused because the executor that drafted the loop cannot judge it, and an unknown executor kind is refused because it has no dispatch path. Both exit 1 and append no row. A contract failure exits 1 without a row. A usage error exits 2, including a missing `--output` without `--unavailable` and `--unavailable` without `--reason`. A recorded verdict exits 0 and prints the row, so read `verdict` for the outcome.

### What It Cannot Prove

The runner reads a file, not a process. An orchestrator that writes the answer file itself can record a pass. The row keeps `output_sha256`, the reviewer identity and the answer tail, so a later reader can audit which file produced the verdict, but the runner cannot prove who wrote it. Neither subcommand checks that the reviewer ran read-only; that capability is measured elsewhere.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements `review-prompt`, `parseVerifyReview`, the executor refusals and the `verify_review` row. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the row kind, the answer format and the refusals. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Runs the prompt and the review before the `:auto` pin and on every verify swap. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers the verdict parser, the native refusal, the prompt round trip and the row shape. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md` | Manual playbook | Runs a failing and an unavailable review in `:auto`. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/review-command.md`

Related references:
- [rebind-command.md](rebind-command.md) - The pin flag that consumes the verdict.
- [verify-review-gate.md](../safety-guards/verify-review-gate.md) - Where the verdict blocks a run.
