---
title: "deep-loop: RUNNER COMMANDS"
description: "Feature catalog for the RUNNER COMMANDS category of the deep-loop skill."
version: 1.0.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Check command"
  - "loop.cjs check"
  - "validate loop contract"
  - "loop check JSON"
  - "Rollback command"
  - "loop.cjs rollback"
  - "supersede a verified row"
  - "reopen a done loop"
  - "Rebind command"
  - "loop.cjs rebind"
  - "re-approve loop contract"
  - "packet moved"
  - "Review command"
  - "loop.cjs review"
  - "verify review row"
  - "second executor verify review"
---

# deep-loop: RUNNER COMMANDS

These entries cover the nine `loop.cjs` subcommands. Every subcommand validates the contract first, and the state-writing commands refuse a changed contract until a rebind approves it.

## Check command

**Check command (loop.cjs check)**

Validates goal.md, loop.md, verify commands and protected file declarations before work starts.

`check` is the read-only gate at the start of a loop. It reads `goal.md` and `loop.md`, applies the shape rules, checks each verify command and checks that every optional protected path resolves to a readable file. After the contract passes, it reads `loop-state.jsonl` for the superseded-line hash check only: no row changes the contract result, but a line that is not valid JSON or a rollback row whose target no longer matches refuses the command.

### How It Works

#### Valid Output

A valid packet prints `ok: true` with `shape`, `cap`, `items` and `repeat`. Each item carries `id`, `after`, `executor`, `mutates` as a boolean, `evidenceBar` and `verify`. A rotation includes a repeat object with the repeated item ids and ordered areas. A packet without a repeat line prints `repeat: null`. When configured, the result also includes `protectedFiles` and `baselineSkips`. A `trials:` line appears as a `trials` object keyed by item id, such as `{"inspect":8}`, an `isolate:` line appears as an `isolate` array holding its item ids, and `verify from: pinned` appears as `"verifyFrom":"pinned"`. None of those three keys is printed when its line is absent. It includes `failureCap` only when `loop.md` sets a value other than the default of 3. A declared `final verify:` line appears as `finalVerify`, and `scope:` lines appear as a `scopes` object keyed by item id, such as `{"inspect":["src/a.cjs","docs"]}`. Neither key is printed when its line is absent.

#### Invalid Output

A contract failure prints `ok: false` with an `errors` array and exits 1. An empty or whitespace-only verify produces `loop.md item "<id>" has an empty verify value ""`. A command the runner recognizes as always true produces `loop.md item "<id>" has an always-true verify command "<command>"`. A missing or unreadable protected file produces `protected file "<path>" is missing or unreadable`, while a directory produces `protected path "<path>" is not a file`. The parser also rejects empty, duplicate or absolute protected paths, a protected line with a pipe, an invalid `failure cap`, a `baseline: skip` with no known item or reason, and the existing table, dependency, repeat and shape errors.

A bad `trials:` line is refused with `loop.md trials line must use "trials: <id> <n>" with a run count`, an id named twice with `loop.md trials line names item id "<id>" more than once`, an unknown id with `loop.md trials line names unknown item id "<id>"`, a missing count with `loop.md trials line for "<id>" must include a run count`, a count outside 4 to 20 with `loop.md trials line for "<id>" must use a run count from 4 to 20`, a read-only item with `loop.md trials line names read-only item "<id>"`, and an item its `baseline: skip` line excludes with `loop.md trials line names item "<id>" that its baseline skip excludes`. A second `isolate:` line is refused with `loop.md may contain only one isolate line`, an empty id list with `loop.md isolate line must use "isolate: <id>, <id>" with at least one item id`, an unknown id with `loop.md isolate line names unknown item id "<id>"`, an id named twice with `loop.md isolate line names item id "<id>" more than once`, and a read-only item with `loop.md isolate line names read-only item "<id>"`. A second `verify from:` line is refused with `loop.md may contain only one verify from line`, a value other than `pinned` with `loop.md verify from must be "verify from: pinned"`, pinned mode with no `protected:` line with `loop.md verify from: pinned requires a protected line`, and a mutating verify that does not read the store with `loop.md item "<id>" verify must reference $LOOP_PINNED_DIR in pinned mode`.

A state log failure prints the same `ok: false` shape and exits 1. `check` refuses a line that is not valid JSON with `loop-state.jsonl contains invalid JSON on line <n>`, a symlinked state file with `loop-state.jsonl must be a regular file, not a symlink`, and any other non-regular path with `loop-state.jsonl must be a regular file`. A rollback row whose target line changed is refused with `loop-state.jsonl line <n> rolls back line <m>, whose text no longer matches its recorded sha256`, and a target line that is gone is refused with `loop-state.jsonl line <n> rolls back line <m>, which is missing`. The hash check runs only once the contract itself is valid.

#### Exit Codes

The command exits 0 for a valid contract, 1 when a contract rule fails and 2 for a usage error. Usage errors include an unknown subcommand, a missing `--packet` value, a packet path that is not a directory, a packet without `goal.md` or `loop.md`, and an unknown flag. The check reads no state rows for progress, readiness or findings, so a state row never changes the contract result. The superseded-line hash check still runs after a valid contract and refuses the command when the log fails it.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements contract parsing, error collection and the check exit codes. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the check output and the exit code contract. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers valid output, every contract refusal and every usage exit code. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/check-contract-shapes.md` | Manual playbook | Checks valid and invalid loop contract shapes end to end. |

### Related

- [Next command](feature-catalog-runner-commands-running-items.md#next-command) - The first command after a passing check.
- [Goal Loop decision](feature-catalog-loop-contract.md#goal-loop-decision) - The goal row the check validates.

## Rollback command

**Rollback command (loop.cjs rollback)**

Takes back one verified row so a loop can reopen without editing its state log.

`rollback` appends one `kind: "rollback"` row that supersedes a verified work row or a passed final row. It changes how the log reads, never the worktree, so the files the verify approved are left as they are. Every runner command treats the superseded line as no work: the unit returns to open, the loop returns to `continue`, and `next` offers the unit again. Run it when a verified row turns out wrong, including after a failed final verify.

### How It Works

#### When To Run It

Run `rollback --packet <dir> --line <n> --reason <text>`, where `--line` is the 1-based physical line of `loop-state.jsonl` that holds the row to take back. The command accepts a rollback at any stop, including `done`, because reopening a finished loop is its purpose.

Only a verified work row or a passed final row may be superseded, and never one that another rollback already names. A failed, repaired, baseline, rebind, started or rollback row is refused, because the failure cap and the baseline guard count those rows and a rollback would erase the evidence they carry.

#### What It Writes

The command appends one row with `ts`, `packet_path`, `worktree`, `kind` set to `rollback`, `supersedes_line`, `supersedes_sha256`, `item`, `area`, `reason` and `contract`. A rollback of a final row names no unit, so its `item` and `area` are `null`. `supersedes_sha256` is the SHA-256 of the target line's physical text, so a later reader can prove the line it takes back has not changed. For the readers that follow a unit's latest row, the rollback row stands as that unit's latest row. Rows of the unit before the rollback no longer make it verified or failed, while its failed rows still count toward the failure cap.

#### Effect On The Loop

After a verified work row is rolled back, `status` reports `continue`, the unit appears in `open_items`, and `next` offers it again. An item whose history holds an earlier failed row is still offered, so a wrong pass can be retried rather than capped. Rolling back a passed final row reopens only the final gate: `status` reports `continue` with the reason that the final verify has not passed, and the next `next` reruns the declared command.

#### Refusals

A successful rollback exits 0 and prints the row. A target refusal exits 1 with an `ok: false` errors array that begins `rollback refuses line <n>:`. The reasons name a line past the end of the log, a blank line, an already superseded line, a row kind that cannot be taken back and a final row that is not passed. A usage error exits 2: a missing or non-positive `--line`, and a missing or empty `--reason`.

If a hand edit changes a superseded line so it no longer hashes to its recorded value, every runner command that reads the log refuses it with `loop-state.jsonl line <n> rolls back line <m>, whose text no longer matches its recorded sha256`, or names the line as missing. Each refusal leaves the state file unchanged.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the rollback target rules, the superseded line set and the written row. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the rollback row, the superseded line hash and the reading rules. |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Skill | Names `rollback` at the close as the way to reopen a verified row that turns out wrong, including after a failed final verify. |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Presentation | Names `rollback` in the Final Verify Failed repair line. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers reopening a done list loop, an item with an earlier failure, a passed final row, every refused target and a hand-edited superseded line. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Manual playbook | Checks the stop a reopened loop reports after a rollback. |

### Related

- [Status command](feature-catalog-runner-commands-running-items.md#status-command) - The command that reports the reopened stop.
- [Stop values](feature-catalog-runner-commands-running-items.md#stop-values) - The stop order a rollback moves back to `continue`.
- [Record command](feature-catalog-runner-commands-running-items.md#record-command) - The verified row a rollback takes back.
- [Rebind command](#rebind-command) - The other log row that changes how existing rows read.

## Rebind command

**Rebind command (loop.cjs rebind)**

Re-approves an edited contract or a moved packet for the existing state log.

The runner detects a changed contract or a changed packet binding and refuses further work until an operator approves the change. `rebind` records that approval. It appends one marker row with the current binding, the current digests of `goal.md` and `loop.md`, and a loop-shape digest. `--require-review` refuses that pin unless a passing review covers the same contract, while `--no-review` records an explicit operator opt-out.

### How It Works

#### When To Run It

Run `rebind` once straight after the operator approves the loop, or straight after a passing check in `:auto`, and before the first record. That row pins the contract the operator approved. Run it again after the operator approves an edited `goal.md` or `loop.md`, or after the packet moves to a new path or checkout. Without the marker row, the first record stamps whatever the two files hold at that moment, and `next`, `record` and `status` refuse a changed contract with the message that the contract changed since the loop was approved. Those commands also refuse a state row bound to another packet or worktree.

#### What It Writes

The command appends one row with `kind` set to `rebind`, the current `packet_path` and `worktree`, a `contract` object with the current SHA-256 digest of `goal.md` and `loop.md`, and `loop_shape_sha256`, the SHA-256 of the check result with every item's `verify` removed. It prints the row it wrote. The command validates the contract before it appends, so a broken contract cannot be re-approved.

#### Review Gate

`rebind --require-review` accepts only the latest `verify_review` row whose `verdict` is `pass` and whose `reviewed` digests equal the current contract. With no such row it refuses with exit 1 and appends nothing. When an approved contract exists, the flag also refuses a changed `goal.md` or protected file, and a missing or changed `loop_shape_sha256` with `verify review authorizes only a verify cell change; run rebind after operator approval`, so a review can authorize only a `verify` cell change. The first pin has no approved contract and skips the loop-shape check. A contract with no mutating item needs no review row.

`rebind --no-review` appends the pin row with `review_opt_out: true`, an explicit operator opt-out that an `:auto` run can record. It takes no review and writes no review row. The two flags together exit 2, and `/deep:loop` refuses `--no-review` beside `--review-executor` as a usage error.

#### Binding Reset

The latest rebind row resets the binding check floor. Rows written before it may carry an older binding, and rows from the rebind onward must match the current packet and worktree. This is how a moved packet or a repaired checkout becomes usable again without editing the state log by hand.

#### Exit Codes

A successful rebind exits 0. A contract failure, a state refusal or a review that does not cover the current contract exits 1 with an `ok: false` errors array. A usage error exits 2, and `--no-review` beside `--require-review` is one. The state log stays append-only in every case.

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

### Related

- [Review command](#review-command) - The command pair that writes the review the gate reads.
- [Verify review gate](feature-catalog-safety-guards.md#verify-review-gate) - Where a refused pin stops a run.
- [Record command](feature-catalog-runner-commands-running-items.md#record-command) - The work rows that carry the contract digest.
- [State binding and refusals](feature-catalog-safety-guards.md#state-binding-and-refusals) - The packet and worktree binding rules.

## Review command

**Review command (loop.cjs review-prompt and review)**

Asks a second executor whether each mutating verify can fail, and records the verdict as a verify_review row.

Asks a second executor whether each mutating verify can fail, and records the verdict as a `verify_review` row.

`review-prompt` builds the rubric from the packet and prints the answer format the parser reads. `review` reads the reviewer's own answer file, parses it fail-closed and appends one row. Neither subcommand launches an executor or runs a verify, and the runner chooses no reviewer itself: the workflow passes `--executor` and, when one is named, `--model`.

### How It Works

#### The Prompt

`review-prompt --packet <dir>` prints the `Loop:` row from `goal.md`, every mutating item's id, evidence bar and verify, the protected paths and the three questions. Each question has one answer key: `independent` asks whether the reviewer is independent of the work, `covers` whether the verify checks the contract's evidence bar, and `fails_on_wrong` whether it fails for a plausible wrong answer. The prompt names protected paths without embedding their contents, and it reads no state file, so it works on an edited contract that is not yet pinned.

#### The Answer Format

The reviewer answers one line per mutating item in this exact form:

```text
ITEM <id> independent=yes|no covers=yes|no fails_on_wrong=yes|no
FLAW <id>: <text>
```

A `FLAW` line names what is wrong with that item; a `no` answer without one still fails because the answer itself fails the item. The parser accepts at most one `FLAW` line per item. A missing item, an unknown item, a duplicate line, an unreadable line or an echoed template line makes the verdict `fail`, and so does an empty answer. A value that is not a bare `yes` or `no` is not an answer.

#### The Verdict Row

`review --packet <dir> --executor <kind> [--model <name>] --output <file>` appends one row with `ts`, `packet_path`, `worktree`, `kind: "verify_review"`, `reviewer: {executor, model}`, `reviewed`, `items`, `verdict`, `output_sha256` and `output_tail`. `items` carries `independent`, `covers`, `fails_on_wrong` and `flaw` per mutating item. `reviewed` holds the current `goal_sha256`, `loop_sha256` and any `protected_sha256` the contract declares. The row never carries a `contract` field, so it cannot approve an edited contract; the pin gate compares the `reviewed` digests instead. A missing `--model` stores `reviewer.model: null`.

`--unavailable --reason <text>` records `verdict: "unavailable"` with the `reason` text and no answer digest, so a failed dispatch is visible instead of becoming a pass. The verdict is `pass` only when every mutating item appears once with three `yes` answers. A `FLAW` line is recorded on its item but does not fail an item that answered `yes` three times.

#### Verdicts And Refusals

`--executor native` is refused because the executor that drafted the loop cannot judge it, and an unknown executor kind is refused because it has no dispatch path. Both exit 1 and append no row. A contract failure exits 1 without a row. A usage error exits 2, including a missing `--output` without `--unavailable` and `--unavailable` without `--reason`. A recorded verdict exits 0 and prints the row, so read `verdict` for the outcome.

#### What It Cannot Prove

The runner reads a file, not a process. An orchestrator that writes the answer file itself can record a pass. The row keeps `output_sha256`, the reviewer identity and the answer tail, so a later reader can audit which file produced the verdict, but the runner cannot prove who wrote it. Neither subcommand checks that the reviewer ran read-only; that capability is measured elsewhere.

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

### Related

- [Rebind command](#rebind-command) - The pin flag that consumes the verdict.
- [Verify review gate](feature-catalog-safety-guards.md#verify-review-gate) - Where the verdict blocks a run.
