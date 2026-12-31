---
title: "deep-loop: SAFETY GUARDS"
description: "Feature catalog for the SAFETY GUARDS category of the deep-loop skill."
version: 1.1.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Single-writer rule"
  - "one mutating writer"
  - "loop dispatch safety"
  - "worktree writer"
  - "Verified record guard"
  - "verified status requirement"
  - "verification command"
  - "exit 0 guard"
  - "Verify review gate"
  - "verify review before auto pin"
  - "require review rebind"
  - "review opt-out"
  - "Protected files guard"
  - "protected file contract digest"
  - "protected_sha256"
  - "protected loop files"
  - "Noisy verify trials guard"
  - "trials line"
  - "Wilson interval verify"
  - "repeated verify runs"
  - "Isolated workspace guard"
  - "isolate line"
  - "throwaway loop workspace"
  - "loop diff apply"
  - "State binding and refusals"
  - "loop state binding"
  - "loop-state.jsonl guard"
  - "regular file guard"
  - "Detached stop guard"
  - "detached run stop"
  - "STOP file detached run"
  - "reused pid guard"
---

# deep-loop: SAFETY GUARDS

These entries cover the rules that keep one writer active, tie verified closure to a meaningful command and runner-observed exit, require a baseline for mutating work, require an independent review of a mutating verify before an unattended pin, grade a noisy verify over repeated runs, pin protected files into the approved contract, run an isolated item in a throwaway copy, stop a detached run without signalling a reused pid, limit repeated failures and bind state to one packet and checkout.

## Single-writer rule

Keeps one mutating writer active per worktree during dispatch.

A loop can hold read-only inspection items and mutating repair items in the same table. The runner and the workflow cooperate so that only one item changes the worktree at a time. This rule protects the diff an operator or reviewer reads and keeps one verification result tied to one change set.

### How It Works

#### Runner Side

When a ready set contains a mutating item, `next` returns only the first such item in table order. Read-only ready items can still be returned together when no writer is ready. `record` applies the same rule from the write side: a mutating unit is refused while another ready mutating unit is still open, and the refusal names the open writer. The log holds no dispatch row, so a dispatched writer is a ready unit with no row, and readiness is the signal the writer guard reads. The runner never dispatches an executor. It runs an item's verify only when it records that item with `--run`.

#### Workflow Side

The dispatch step walks the ready list in the returned order. It dispatches each item's executor with the item's evidence bar and records the item with `loop.cjs record --run`, so the runner runs the declared verify itself and stores the exit code it observed. The step then reads the printed row and the resulting diff. A mutating item is finished through that record before another mutating item is dispatched. A refusal from `record` stops the run as `BLOCKED`, because the refused row left the item unfinished and re-dispatching it would repeat the same failure.

#### Operating Rules

The mode skill states the rule three ways. Keep one mutating writer active per worktree. Do not dispatch another mutating item until the current item is verified and recorded. Never run concurrent mutating dispatches against one worktree. The workflow repeats the constraint for each dispatch, so a manual run and an automated run follow the same rule.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Skill contract | States the one-writer rule and the concurrent-dispatch prohibition. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Filters the ready list to the first mutating item and refuses a second open writer at record time. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Enforces one mutating dispatch at a time and a record before the next writer. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers the first-writer filter, the ready list order and the record refusal for a second open writer. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/next-single-writer.md` | Manual playbook | Checks that two independent writers produce one ready item. |

### Related

- [Next command](feature-catalog-runner-commands-running-items.md#next-command) - The command that applies the filter.
- [Verified record guard](#verified-record-guard) - The record rule that closes the writer.

## Verified record guard

Requires a meaningful declared verify and runner-observed exit, plus a failed baseline or reasoned skip for mutating items.

The guard ties closure to a command that can fail and whose exit the runner observed. For mutating work, `next` runs the baseline before offering the item. If a baseline is missing, `record --run` captures it before the completion verify and rejects a pass when that baseline also passes.

### How It Works

#### Verified Status And Verify Commands

A verified row is written only by `record --run`. The runner reads the item's declared `verify` command, runs it from the project root under a 120-second timeout and appends `verified` only when that run exits 0. The row stores `verify.cmd`, the exit code in `verify.exit`, `verify.timed_out` and `verify.output_tail`, the last 2000 characters of combined output.

A caller-supplied exit code cannot satisfy the guard. `--status verified` is refused with `verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item <id> --run`. A timeout stops the whole process group of the verify. A nonzero exit, timeout or signal kill appends a `failed` row with `verify.exit` set to the observed code or `null`.

`check` rejects an empty or whitespace-only verify with `loop.md item "<id>" has an empty verify value ""`. It rejects a command the runner recognizes as always true with `loop.md item "<id>" has an always-true verify command "<command>"`. `record --status repaired` rejects an empty `--new-cmd` with `repaired verify command must not be empty` and rejects an always-true command with `repaired verify command "<command>" is always true and could not fail`.

#### Baseline And Repair Rules

Before `next` offers the first ready mutating unit, the runner executes its verify and appends a row with `kind: "baseline"`, `status: "baseline"` and a `verify` object containing `cmd`, `exit`, `timed_out` and `output_tail`. If the baseline exits 0 without timing out, a later verified record is refused with `verified is refused because the baseline already passed for <item>`. `record --run` captures a missing baseline before its completion run, so a passing baseline leaves the baseline row and no verified row.

`loop.md` can opt an item out with `baseline: skip <id> because <reason>`. The id must name a loop item and the reason cannot be empty. A skipped item has no baseline row. For a new repaired record, `--new-cmd` must match the item's declared `verify`. A mismatch is refused with `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`. If a mismatched repaired row already exists after the latest rebind, `next`, `status` and `record` refuse with that message until the verify cell is edited and `rebind` pins the change. A repeat rotation item also requires `--p0`, `--p1` and `--fixed` on a verified record.

#### Failure Cap

`failure cap: <n>` sets the maximum number of `failed` rows for one unit and defaults to 3. Rotation repeats count separately by item and area. When the count reaches the cap, `stop` becomes `no_progress` before the `blocked` check, with a reason such as `inspect failed 3 times, reaching the failure cap of 3`. The resulting stop refuses another record with `record is refused while the loop stop is no_progress (inspect failed 3 times, reaching the failure cap of 3)`. Repaired rows do not count toward the cap.

#### Repaired And Failed Status

A repaired row requires the old command, the reason and the new command. The new command must match the declared `verify`, and becomes the command `--run` executes for that unit next. It is not completion.

A failed row is written by the runner from its own run when that run exits nonzero, times out or is killed. The row keeps the observed exit and the output tail, and `status` reports `blocked` for that item. The workflow records `failed` without a run only when the defect is a missing output line such as a COUNTS line, and then it omits `--exit` rather than claiming a code nothing observed.

#### Workflow Evidence

The dispatch step runs the item's executor, reads the resulting diff, then records the item with `--run` so the runner observes the verification itself. A refusal writes no row, so the workflow reports Contract refused and stops as `BLOCKED`. A failed row is reported as Item failed with the exit and output tail the runner stored. Recovery is to fix what the verify checks and record the same item with `--run` again, which the runner accepts while that item's latest row is `failed` or `repaired` and the failure cap has not been reached.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements verify validation, baseline capture, repair checks, observed exits and the per-unit failure cap. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the run requirement, the observed exit and the finding counts. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the record --run command and the Contract refused and Item failed displays. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers empty and always-true verify refusals, baseline pass and skip behavior, verify swaps, failure caps, caller-supplied exit refusal and unchanged state after a refusal. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-verified-guard.md` | Manual playbook | Checks refusal behavior and the unchanged state file. |

### Related

- [Record command](feature-catalog-runner-commands-running-items.md#record-command) - The command that applies the guard.
- [Single-writer rule](#single-writer-rule) - The dispatch rule the guard closes.

## Verify review gate

Requires a passing second-executor review of every mutating verify before an :auto pin or verify swap.

Requires a passing second-executor review of every mutating verify before an `:auto` pin or verify swap.

A verify can exit zero and still prove nothing, and the always-true detector and the baseline cannot see a verify that checks the wrong thing. The gate puts a reviewer that did not draft the verify in front of the pin, and the runner enforces the verdict rather than prose. In `:confirm` the same verdict is shown to the operator, who remains the judge.

### How It Works

#### Where It Blocks

- **The first `:auto` pin**: `step_verify_review` runs after `check` exits 0 and before the pin. `step_auto_ready` proceeds only on `verdict: pass`, and the pin is `rebind --require-review`. A `fail` or `unavailable` verdict stops the run before round one with the reviewer's flaws named, or with `--review-executor`, `--no-review` and `:confirm` named when no reviewer was given.
- **A verify swap in `:auto`**: `gate_rebind_approval` runs `check` and then `step_verify_review` on the edited contract. A passing review authorizes `rebind --require-review` without a person; a `fail` or `unavailable` verdict stops with `verify change needs approval`.
- **`:confirm`**: the verdict and the reviewer's flaws join the approval display and the operator decides. The pin is plain `rebind`, so the gate informs rather than blocks.
- **No mutating item**: no reviewer is dispatched and no review row is written, and the pin needs no review row.

A rerun after a review that stopped before the first pin is not a resume: the state file holds only `verify_review` rows and no row carrying `contract`, so the run returns to the contract check, the review and the pin.

#### What The Runner Checks

`rebind --require-review` accepts only the latest `verify_review` row with `verdict: pass` and `reviewed` digests equal to the current contract. With an approved contract it also refuses a changed `goal.md` or protected file, and a missing or changed `loop_shape_sha256` with `verify review authorizes only a verify cell change; run rebind after operator approval`. `loop_shape_sha256` is the sha256 of the check result with every item's `verify` removed, and every `rebind` row stores it, so a review can authorize only a `verify` cell change. The first pin has no approved contract and skips the loop-shape check. A contract with no mutating item needs no review row.

#### The Explicit Opt-Out

`/deep:loop --no-review` in `:auto` skips `step_verify_review`, writes no review row and pins and rebinds with `rebind --no-review`, whose row carries `review_opt_out: true`. A verify swap under the opt-out still stops with `verify change needs approval`. `--no-review` with `--review-executor` is a usage error, and `rebind --no-review --require-review` exits 2, so an opt-out and a gate cannot be claimed together.

#### What It Cannot Prove

The runner launches no reviewer. It reads the answer file the workflow passes and cannot prove who wrote it, so a forged answer file records a pass. The row keeps `output_sha256`, the reviewer identity and the answer tail, so the claim is auditable after the fact; it is not prevented. This is why `goal.md`, protected-file and loop-shape changes stay operator-only, and why a review can authorize only a verify cell. The gate also says nothing about whether the reviewer ran read-only. It scores the verify and never runs it, so the always-true refusal, the baseline and the failure cap stay in force after a swap.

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

### Related

- [Review command](feature-catalog-runner-commands-contract-and-recovery.md#review-command) - The command pair that writes the row.
- [Rebind command](feature-catalog-runner-commands-contract-and-recovery.md#rebind-command) - The pin flag that enforces the gate.
- [Verified record guard](#verified-record-guard) - The guard that keeps closure tied to a runner-observed exit.

## Protected files guard

Hashes declared project files into the approved contract and refuses stateful runner commands after changes.

The guard pins inputs such as a verifier or scorer to the same approval as `goal.md` and `loop.md`. A changed protected file needs an explicit `rebind` before the loop can continue. In pinned mode the same digests also prove that the bytes a verify loads are the approved ones.

### How It Works

An optional `protected: <path>, <path>` line in `loop.md` lists files resolved from the project root. The parser accepts one line, rejects absolute or duplicate paths, empty path entries and pipes, and `check` requires each path to exist, resolve to a file and be readable. A missing file produces `protected file "<path>" is missing or unreadable`. A file that cannot be read produces `protected file "<path>" is unreadable`. A directory produces `protected path "<path>" is not a file`.

When present, `check` returns the listed paths in `protectedFiles`. A baseline, `rebind` or work row stores a SHA-256 digest for every listed file in `contract.protected_sha256`, keyed by path, alongside `goal_sha256` and `loop_sha256`. `next`, `status` and `record` compare those digests with the approved contract. A changed file produces `protected file "<path>" changed since the loop was approved; run rebind to re-approve` and leaves the state file unchanged.

`rebind` appends a row with the current digests after the operator approves the file change. The new row authorizes later stateful commands against those file contents. `check` still validates file presence and readability without reading the state log.

#### Pinned Mode

An optional `verify from: pinned` line runs every verify from a copy of the protected files instead of the live tree. It needs a `protected:` line and a `$LOOP_PINNED_DIR` or `${LOOP_PINNED_DIR}` reference in every mutating verify, else `check` refuses with `loop.md verify from: pinned requires a protected line` or `loop.md item "<id>" verify must reference $LOOP_PINNED_DIR in pinned mode`.

Once the approved-contract check passes, `next`, `record` and `start` copy each protected file to the same relative path under `<packet>/.loop-pinned/`, and `rebind` refills the store after its row is appended. `check`, `status`, `rollback`, `review` and `review-prompt` never write it. Before every pinned verify run the runner rehashes each stored copy against `contract.protected_sha256`. A stored copy that differs refuses the run with `pinned copy "<path>" differs from the approved digest; run rebind to re-approve`, writes no row and keeps the copy for inspection.

The verify runs with `LOOP_PINNED_DIR` set to the store, and the row carries `verify.scorer` set to `pinned`. Live mode removes the variable and creates no store, so `verify.scorer` is absent and stays distinct from `verify.source.from`. The store sits inside the packet and shows in `git status`; the repository ignore file is the operator's to edit. The `protected:` line has to name the scorer's import closure file by file: a helper outside that list is not in the store, so a verify that loads it fails closed instead of grading live bytes.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Parses `protected`, checks the listed files, adds `protected_sha256`, refuses changed digests and fills and rehashes the pinned store. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents protected paths, the approval and rebind behavior and pinned mode. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers digest creation, matching records, missing files, invalid entries, changed-file refusals until rebind, and the pinned store's copy, tamper refusal and absence in live mode. |

### Related

- [Check command](feature-catalog-runner-commands-contract-and-recovery.md#check-command) - Validates the protected file declarations.
- [Verified record guard](#verified-record-guard) - Applies the verify, baseline and failure-cap guards.

## Noisy verify trials guard

Grades a noisy mutating item over 4 to 20 runs and requires the record to clear the baseline's Wilson interval.

One exit code cannot separate a real improvement from a scorer that passes by luck. The guard runs the same verify many times on the untouched tree and again on the changed tree, then compares the two pass rates instead of two single exits. It is opt-in per item, so a deterministic verify keeps its one run.

### How It Works

#### The Trials Line

An optional `trials: <id> <n>` line names one mutating item and a run count. The item id must exist and appear on one trials line only, `n` must be an integer from 4 to 20, and the item must not carry a `baseline: skip` line. `check` refuses a wrong form with `loop.md trials line must use "trials: <id> <n>" with a run count`, an unknown id with `loop.md trials line names unknown item id "<id>"`, a repeated id with `loop.md trials line names item id "<id>" more than once`, a read-only item with `loop.md trials line names read-only item "<id>"`, a skipped item with `loop.md trials line names item "<id>" that its baseline skip excludes`, and a count outside the range with `loop.md trials line for "<id>" must use a run count from 4 to 20`.

#### Baseline And Record Runs

For an item on the line, `next` runs the verify n times before the writer is offered and appends one baseline row. Every `record --run` row for that item runs it n times too. Each row stores `verify.trials` with `runs`, `passes` and `exits`; a timed-out run counts as a failure and records `null` in `exits`. The row keeps `verify.cmd`, `verify.exit` as the last run's exit, `verify.timed_out`, `verify.output_tail` and `verify.duration_ms`, so a reader that knows only the single-run fields still parses it.

#### The Wilson Decision

`trial-stats.cjs` owns the statistics. `wilsonInterval(successes, runs, z)` returns the `{ lower, upper }` band for a pass count, with the whole 0 to 1 interval at 0 runs, and `compareTrials(candidate, baseline)` returns `passed` plus both bounds. A record is `verified` only when the Wilson lower bound of its runs is strictly above the Wilson upper bound of the baseline runs at z 1.96. The single-run baseline refusal does not apply to a trials item, because the baseline pass rate is part of the comparison rather than a veto. A verify that passes on alternate runs fails the comparison, while a verify that fails before the change and passes after it clears the bound. The floor of 4 is the smallest count at which a clean flip from no passes to every pass clears the band, and 20 caps the cost at one verify ceiling per run.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Parses the `trials:` line, runs the baseline and record trials and stores `verify.trials`. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs` | Module | Exports `wilsonInterval` and `compareTrials` with no module imports. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the line, its refusals, the row fields and the cost. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers trials-line refusals, a flaky verify that records failed, a real change that records verified, a plain item that still runs once and a timed-out run that counts as a failure. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/trial-stats.test.cjs` | Unit | Covers the known Wilson values, the 0-run interval and the compare rule. |

### Related

- [Check command](feature-catalog-runner-commands-contract-and-recovery.md#check-command) - Validates the trials line.
- [Record command](feature-catalog-runner-commands-running-items.md#record-command) - Runs the trials and writes the row.
- [Verified record guard](#verified-record-guard) - The single-run rule the trials line replaces for one item.

## Isolated workspace guard

Runs a mutating item in a throwaway copy and applies its diff to the live tree only after a pass on an unchanged tree.

A mutating executor writes the files it owns. Without isolation a failed item leaves its partial edits in the live tree for the next reader to trip over. The guard moves that work into a copy made at `start`, verifies it there and lets only a passing diff reach the live tree. It is opt-in per item, so a packet without the line keeps the in-place behavior.

### How It Works

#### The Isolate Line

An optional `isolate: <id>, <id>` line names the mutating items that run in a copy, and one id is enough. Every id must exist, appear once and mutate files. `check` refuses an empty id list with `loop.md isolate line must use "isolate: <id>, <id>" with at least one item id`, an unknown id with `loop.md isolate line names unknown item id "<id>"`, a repeated id with `loop.md isolate line names item id "<id>" more than once`, a read-only item with `loop.md isolate line names read-only item "<id>"`, and a second line with `loop.md may contain only one isolate line`.

#### The Copy At Start

`start` removes any earlier copy still on disk for that unit, then lists the live tree's tracked and untracked files and copies them into a directory made with the `loop-workspace-` prefix under the system temp directory. The copy leaves out the packet's `loop-state.jsonl` and `.loop-pinned/`, so runner-owned state never lands in the diff. It runs one private commit inside the copy so later changes diff against the tree it received. The `started` row stores `workspace.path` and `workspace.live_fingerprint`, and `start` prints the path for the executor to work in. No branch and no git worktree is created.

The copy holds tracked and untracked files only. An ignored dependency tree such as `node_modules` is not copied, so only an item whose verify runs from the copied files belongs on the line.

#### Verify, Apply Or Discard

`record --run` reads the open workspace from the latest `started` row for the unit and refuses with `isolated item <id> has no open workspace; run start first` when there is none, when a work row already closed it, or when its path is gone. The verify runs with the copy as its working directory.

On a failure the live tree is untouched, the row stores `workspace` with `applied: false`, and the runner removes the copy after the row is written. On a pass the runner stages the copy's changes, reads a binary diff and compares the live fingerprint with the one taken at `start`. A changed live tree refuses the pass with `isolated item <id> is refused: the live tree changed since start`, keeps the copy and prints its path for inspection. A diff the live tree will not take refuses with `isolated item <id> is refused: its diff does not apply to the live tree`. Otherwise the runner applies the binary diff, stores `workspace` with `path`, `diff_sha256`, `files` and `applied: true`, and removes the copy. The row's `tree` fingerprint is read from the live tree after the apply, so an applied pass is not reported stale. A refusal writes no row.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Parses the `isolate:` line, creates and fingerprints the copy at `start`, and verifies, applies or discards it at `record --run`. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the line, the copy rules, the row fields and the refusals. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Passes the workspace path to the executor as its working directory. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers isolate-line refusals, the copy of uncommitted files, an applied pass, a discarded failure, a live write that refuses the pass and a record without an open workspace. |

### Related

- [Start command](feature-catalog-runner-commands-running-items.md#start-command) - Creates the copy and the started row.
- [Record command](feature-catalog-runner-commands-running-items.md#record-command) - Runs the verify in the copy and applies the diff.
- [Protected files guard](#protected-files-guard) - Pins the scorer bytes a verify reads.

## State binding and refusals

Binds every state row to one packet and one worktree and refuses unsafe state files.

`loop-state.jsonl` is an append-only log beside the goal. A row is only useful if later commands can trust where it came from. The runner records the packet and worktree on every row, checks them on every read and refuses a state file that could redirect a write outside the packet.

### How It Works

#### Packet And Worktree Binding

Each row carries `packet_path` relative to the Git top level and `worktree` as that absolute top level. When Git cannot provide a top level, both values use the real packet directory with symlinks resolved. A symlinked packet directory therefore binds the same as its target.

On each read, the runner starts at the latest rebind row. Rows from that point must match the current packet and worktree. Rows written before the latest rebind may carry an older binding. A mismatch is refused with the message that the state file is bound to a different packet or worktree, and the repair is a rebind after the operator approves the move.

#### Contract Digests

Every record and rebind row carries the SHA-256 digest of `goal.md` and `loop.md` in a `contract` object. Before `next`, `record` or `status` reads state, it compares the stored digest with the current files. A changed contract is refused with the message that the goal or loop changed since the loop was approved. The repair is a rebind after the operator approves the edit.

The workflow pins the approved contract with a `rebind` row straight after the operator approves the loop, or straight after an `:auto` check, and before the first record. Until a row carries a digest, the first record stamps whatever `goal.md` and `loop.md` hold at that moment, so an edit made between the check and the first record would become the approved contract. A packet whose rows still carry the current digest is also what the resume check reads to decide that a loop may continue at `next`.

#### Regular-File Guard

The runner accepts only a regular file at `loop-state.jsonl`. A symlink is refused with the message that the state file must be a regular file, not a symlink. A directory, FIFO, socket or device is refused as a non-regular file. The guard exists because a symlink could redirect reads and writes outside the packet, and a dangling link would be created as its target on append. A missing state file is allowed, because the first record creates it.

#### Other Refusals

The runner refuses a state file whose line is not valid JSON and names the line. A hand-edited or copied file that lacks a final newline gets the newline added before the append, so two JSON objects cannot merge into one invalid line. Every refusal exits 1, prints an `ok: false` errors array and leaves the state file unchanged. A usage error exits 2.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements binding resolution, digest checks, the regular-file guard and refusal exits. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the state fields, binding rule and rebind requirement. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers binding mismatch, edited contracts, the pin that refuses an edit made before the first record, symlink refusals, non-regular files, invalid JSON and non-Git real-path binding. |

### Related

- [Record command](feature-catalog-runner-commands-running-items.md#record-command) - The command that writes bound rows.
- [Rebind command](feature-catalog-runner-commands-contract-and-recovery.md#rebind-command) - The command that re-approves a changed binding.

## Detached stop guard

**Detached stop guard (detached.cjs stop)**

Stops a detached run by file first and signals its process group only when the start time still matches.

The stop guard keeps a stop from hitting the wrong process. A pid alone does not prove identity, because the operating system hands a dead process's pid to a later one. The guard therefore asks the driver to end by a file first and signals the process group only when the start time of the process under the recorded pid still matches the recorded start time. It never searches for a process by name.

### How It Works

#### Stop by file first

`stop --packet <dir>` writes `STOP` under `<packet>/.detached/` and waits up to the grace, 60 seconds by default and `--grace-seconds <n>` when given. The driver reads the file at each check and ends its own child group on the way out. When the process is gone within the grace, the stop prints that the driver saw STOP and ended. It exits 0.

#### Signal only on a matching start time

When the grace passes, the guard reads the start time of the process under the recorded pid and compares it with the recorded start time, from `driver.json` or, when no record may live, from `driver.claim`. A mismatch means the pid was reused, so the guard signals nothing, prints that the pid was reused and exits 0. A record with a missing or unreadable start time or a pgid that is not the pid is never signalled either: the guard writes `STOP` so a real driver ends by itself, says it cannot verify the process, names the file to remove when no run is alive and exits 1. Only a verified match sends TERM to the process group. The guard never searches for a process by name, so an unrelated process that happens to share a name is never hit.

#### States a reader acts on

`status` reads `alive`, `dead`, `reused`, `unverified` or `none`. An `unverified` record lives but its identity cannot be proven, so nothing may be signalled and a start refuses while it lives. A receiver of a handoff note treats a start time mismatch as dead and starts a dead run again only when its status names no end phase. `start` refuses while a run is alive already and while `STOP` exists, so a second lead never starts beside a living one and a stopped run stays stopped until the file is removed.

#### Workers in a session of their own

The driver ends its own child group on TERM or STOP. A worker that the lead started in a session of its own is not in that group, so the signal never reaches it. Such a worker watches `DEEP_LOOP_STOP_FILE`. The driver sets it to the path of `STOP` on every wake. The worker ends its own work when the file exists.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | Script | Implements `stop`: the STOP file, the grace wait and the TERM that follows only a matching start time. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Script | Implements `processStartToken`, `classifyRecordedProcess`, `classifyRecordedGroup` and the status computation that name `alive`, `dead`, `reused` and `unverified`. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/loop-lock.ts` | Script | Owns the `processStartToken` rule the start time comparison follows. |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Contract | Documents the stop guard, the end phases and the stop file watch. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/stop-detached-run.md` | Manual playbook | Stops a detached run by file and by signal and reads how each ended. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/reused-pid-reads-reused.md` | Manual playbook | Shows that a reused pid reads `reused` and is never signalled. |

### Related

- [Detached run command](feature-catalog.md#detached-run-command) - The command the guard belongs to.
- [State binding and refusals](#state-binding-and-refusals) - The binding rule every state row carries.
