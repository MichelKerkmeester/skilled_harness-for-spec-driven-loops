---
title: "deep-loop: Safety guards"
description: "Feature catalog for the safety guards category of the deep-loop skill."
version: 1.1.7.0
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

# deep-loop: Safety guards

[All features](feature-catalog.md) · [Single-writer rule](#single-writer-rule) · [Verified record guard](#verified-record-guard) · [Verify review gate](#verify-review-gate) · [Protected files guard](#protected-files-guard) · [Noisy verify trials guard](#noisy-verify-trials-guard) · [Isolated workspace guard](#isolated-workspace-guard) · [State binding and refusals](#state-binding-and-refusals) · [Detached stop guard](#detached-stop-guard)

---

## Single-writer rule

Use this rule when you dispatch loop work in one worktree. Read-only inspection items and mutating repair items can share one table, and only one item changes the worktree at a time. That protects the diff an operator or reviewer reads and keeps one verification result tied to one change set.

### How it works

#### Runner side

- A loop table can hold read-only inspection items and mutating repair items together.
- When a ready set contains a mutating item, `next` returns only the first such item in table order.
- Read-only ready items can still be returned together when no writer is ready.
- `record` applies the same rule from the write side. A mutating unit is refused while another ready mutating unit is still open, and the refusal names the open writer.
- The log holds no dispatch row, so a dispatched writer is a ready unit with no row. Readiness is the signal the writer guard reads.

#### Workflow side

- The dispatch step walks the ready list in the returned order.
- It dispatches each item's executor with the item's evidence bar and records the item with `loop.cjs record --run`, so the runner runs the declared verify itself and stores the exit code it observed.
- The step then reads the printed row and the resulting diff.
- A mutating item is finished through that record before another mutating item is dispatched.
- A refusal from `record` stops the run as `BLOCKED`, because the refused row left the item unfinished and re-dispatching it would repeat the same failure.

#### Operating rules

- Keep one mutating writer active per worktree.
- Do not dispatch another mutating item until the current item is verified and recorded.
- Never run concurrent mutating dispatches against one worktree.
- The workflow repeats the constraint for each dispatch, so a manual run and an automated run follow the same rule.

### Limits

- The runner never dispatches an executor.
- It runs an item's verify only when it records that item with `--run`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Document | States the one-writer rule and the concurrent-dispatch prohibition. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Filters the ready list to the first mutating item and refuses a second open writer at record time. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Enforces one mutating dispatch at a time and a record before the next writer. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers the first-writer filter, the ready list order and the record refusal for a second open writer. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/next-single-writer.md` | Playbook | Checks that two independent writers produce one ready item. |

### Related

- [Next command](features--runner-items.md#next-command)
- [Verified record guard](#verified-record-guard)

---

## Verified record guard

Use this guard when you close a loop item. A verified row exists only when the runner ran the item's declared verify itself and saw the exit it observed. Mutating work also needs a baseline that failed, or a reasoned skip in `loop.md`.

### How it works

#### Verified status and verify commands

- A verified row is written only by `record --run`.
- The runner reads the item's declared `verify` command, runs it from the project root under a 120-second timeout and appends `verified` only when that run exits 0.
- The row stores `verify.cmd`, the exit code in `verify.exit`, `verify.timed_out` and `verify.output_tail`, the last 2000 characters of combined output.
- A timeout stops the whole process group of the verify.
- A nonzero exit, timeout or signal kill appends a `failed` row with `verify.exit` set to the observed code or `null`.
- `check` rejects an empty or whitespace-only verify with `loop.md item "<id>" has an empty verify value ""`.
- It rejects a command the runner recognizes as always true with `loop.md item "<id>" has an always-true verify command "<command>"`.
- `record --status repaired` rejects an empty `--new-cmd` with `repaired verify command must not be empty` and an always-true command with `repaired verify command "<command>" is always true and could not fail`.

#### Baseline and repair rules

- Before `next` offers the first ready mutating unit, the runner executes its verify and appends a row with `kind: "baseline"`, `status: "baseline"` and a `verify` object containing `cmd`, `exit`, `timed_out` and `output_tail`.
- If the baseline exits 0 without timing out, a later verified record is refused with `verified is refused because the baseline already passed for <item>`.
- `record --run` captures a missing baseline before its completion run, so a passing baseline leaves the baseline row and no verified row.
- `loop.md` can opt an item out with `baseline: skip <id> because <reason>`. The id must name a loop item and the reason cannot be empty. A skipped item has no baseline row.
- For a new repaired record, `--new-cmd` must match the item's declared `verify`. A mismatch is refused with `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`.
- If a mismatched repaired row already exists after the latest rebind, `next`, `status` and `record` refuse with that message until the verify cell is edited and `rebind` pins the change.
- A repeat rotation item also requires `--p0`, `--p1` and `--fixed` on a verified record.

#### Failure cap

- `failure cap: <n>` sets the maximum number of `failed` rows for one unit and defaults to 3.
- Rotation repeats count separately by item and area.
- When the count reaches the cap, `stop` becomes `no_progress` before the `blocked` check, with a reason such as `inspect failed 3 times, reaching the failure cap of 3`.
- The resulting stop refuses another record with `record is refused while the loop stop is no_progress (inspect failed 3 times, reaching the failure cap of 3)`.
- Repaired rows do not count toward the cap.

#### Repaired and failed status

- A repaired row requires the old command, the reason and the new command. The new command must match the declared `verify` and becomes the command `--run` executes for that unit next.
- A failed row is written by the runner from its own run when that run exits nonzero, times out or is killed. The row keeps the observed exit and the output tail, and `status` reports `blocked` for that item.

#### Workflow evidence

- The dispatch step runs the item's executor, reads the resulting diff, then records the item with `--run` so the runner observes the verification itself.
- A refusal writes no row, so the workflow reports Contract refused and stops as `BLOCKED`.
- A failed row is reported as Item failed with the exit and output tail the runner stored.
- Recovery is to fix what the verify checks and record the same item with `--run` again. The runner accepts it while that item's latest row is `failed` or `repaired` and the failure cap has not been reached.

### Limits

- A caller-supplied exit code cannot satisfy the guard. `--status verified` is refused with `verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item <id> --run`.
- A repaired row is not completion.
- The workflow records `failed` without a run only when the defect is a missing output line such as a COUNTS line, and then it omits `--exit` rather than claiming a code nothing observed.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements verify validation, baseline capture, repair checks, observed exits and the per-unit failure cap. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the run requirement, the observed exit and the finding counts. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Defines the record --run command and the Contract refused and Item failed displays. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers empty and always-true verify refusals, baseline pass and skip behavior, verify swaps, failure caps, caller-supplied exit refusal and unchanged state after a refusal. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-verified-guard.md` | Playbook | Checks refusal behavior and the unchanged state file. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/passing-baseline-refused.md` | Playbook | Scenario that names this feature |

### Related

- [Record command](features--runner-items.md#record-command)
- [Single-writer rule](#single-writer-rule)

---

## Verify review gate

Use this gate before an unattended pin. A reviewer that did not draft the verify judges every mutating verify first, and the runner enforces the verdict rather than prose. In `:confirm` the operator sees the same verdict and remains the judge.

### How it works

#### Where it blocks

- A verify can exit zero and still prove nothing. The always-true detector and the baseline cannot see a verify that checks the wrong thing.
- The first `:auto` pin: `step_verify_review` runs after `check` exits 0 and before the pin. `step_auto_ready` proceeds on `verdict: pass` and on an operator yes after a second failed review, and the pin is `rebind --require-review`, or a plain rebind on that yes.
- In `:auto` a first `fail` is repaired once and reviewed once more, a second `fail` stops the run before round one with the reviewer's flaws named and asks the operator once whether to start after the real gaps are fixed, and an `unavailable` verdict stops with `--review-executor`, `--no-review` and `:confirm` named when no reviewer was given.
- A verify swap in `:auto`: `gate_rebind_approval` runs `check` and then `step_verify_review` on the edited contract. A passing review authorizes `rebind --require-review` without a person. A `fail` verdict follows the same two-review limit, and a second fail or an `unavailable` verdict stops with `verify change needs approval`.
- `:confirm`: the verdict and the reviewer's flaws join the approval display and the operator decides. The pin is plain `rebind`, so the gate informs rather than blocks.
- No mutating item: no reviewer is dispatched and no review row is written, and the pin needs no review row.
- A rerun after a review that stopped before the first pin is not a resume. The state file holds only `verify_review` rows and no row carrying `contract`, so the run returns to the contract check and the review step, which refuses a third review once two rows failed and leaves the pin to the operator.

#### What the runner checks

- `rebind --require-review` accepts only the latest `verify_review` row with `verdict: pass` and `reviewed` digests equal to the current contract.
- With an approved contract it also refuses a changed `goal.md` or protected file, and a missing or changed `loop_shape_sha256` with `verify review authorizes only a verify cell change; run rebind after operator approval`.
- `loop_shape_sha256` is the sha256 of the check result with every item's `verify` removed, and every `rebind` row stores it, so a review can authorize only a `verify` cell change.
- The first pin has no approved contract and skips the loop-shape check. A contract with no mutating item needs no review row.

#### The explicit opt-out

- `/deep:loop --no-review` in `:auto` skips `step_verify_review`, writes no review row and pins and rebinds with `rebind --no-review`, whose row carries `review_opt_out: true`.
- A verify swap under the opt-out still stops with `verify change needs approval`.
- `--no-review` with `--review-executor` is a usage error, and `rebind --no-review --require-review` exits 2, so an opt-out and a gate cannot be claimed together.

### Limits

- The runner launches no reviewer. It reads the answer file the workflow passes and cannot prove who wrote it, so a forged answer file records a pass.
- The row keeps `output_sha256`, the reviewer identity and the answer tail, so the claim is auditable after the fact. It is not prevented.
- This is why `goal.md`, protected-file and loop-shape changes stay operator-only, and why a review can authorize only a verify cell.
- The gate also says nothing about whether the reviewer ran read-only. It scores the verify and never runs it, so the always-true refusal, the baseline and the failure cap stay in force after a swap.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements `parseVerifyReview`, `rebind --require-review`, `loop_shape_sha256` and the `review_opt_out` pin field. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the gate, its refusals and the forged-answer limit. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Defines `step_verify_review`, the `:auto` pin rule and the verify-change branch of `gate_rebind_approval`. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers verdict parsing, the native refusal, the rebind gate with no review, a stale review, a changed protected file, the loop-shape refusal and the opt-out. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md` | Playbook | Checks one repair and a second review after a first fail, an unavailable stop and the refusal of a third review. |

### Related

- [Review command](features--runner-contract-and-recovery.md#review-command)
- [Rebind command](features--runner-contract-and-recovery.md#rebind-command)
- [Verified record guard](#verified-record-guard)

---

## Protected files guard

Use this guard when a verify depends on project files such as a verifier or scorer. It pins those files to the same approval as `goal.md` and `loop.md`, so a changed file stops the loop until a `rebind` re-approves it. In pinned mode the same digests prove that the bytes a verify loads are the approved ones.

### How it works

#### The protected line

- An optional `protected: <path>, <path>` line in `loop.md` lists files resolved from the project root.
- The parser accepts one line and rejects absolute or duplicate paths, empty path entries and pipes.
- `check` requires each path to exist, resolve to a file and be readable.
- A missing file produces `protected file "<path>" is missing or unreadable`.
- A file that cannot be read produces `protected file "<path>" is unreadable`.
- A directory produces `protected path "<path>" is not a file`.

#### Digests in the contract

- When present, `check` returns the listed paths in `protectedFiles`.
- A baseline, `rebind` or work row stores a SHA-256 digest for every listed file in `contract.protected_sha256`, keyed by path, alongside `goal_sha256` and `loop_sha256`.
- `next`, `status` and `record` compare those digests with the approved contract.
- A changed file produces `protected file "<path>" changed since the loop was approved; run rebind to re-approve` and leaves the state file unchanged.
- `rebind` appends a row with the current digests after the operator approves the file change. The new row authorizes later stateful commands against those file contents.
- `check` still validates file presence and readability without reading the state log.

#### Pinned mode

- An optional `verify from: pinned` line runs every verify from a copy of the protected files instead of the live tree.
- It needs a `protected:` line and a `$LOOP_PINNED_DIR` or `${LOOP_PINNED_DIR}` reference in every mutating verify, else `check` refuses with `loop.md verify from: pinned requires a protected line` or `loop.md item "<id>" verify must reference $LOOP_PINNED_DIR in pinned mode`.
- Once the approved-contract check passes, `next`, `record` and `start` copy each protected file to the same relative path under `<packet>/.loop-pinned/`, and `rebind` refills the store after its row is appended.
- Before every pinned verify run the runner rehashes each stored copy against `contract.protected_sha256`.
- A stored copy that differs refuses the run with `pinned copy "<path>" differs from the approved digest; run rebind to re-approve`, writes no row and keeps the copy for inspection.
- The verify runs with `LOOP_PINNED_DIR` set to the store, and the row carries `verify.scorer: "pinned"`.
- Live mode removes the variable and creates no store, so `verify.scorer` is absent and stays distinct from `verify.source.from`.

### Limits

- `check`, `status`, `rollback`, `review` and `review-prompt` never write the store.
- The store sits inside the packet and shows in `git status`. The repository ignore file is the operator's to edit.
- The `protected:` line has to name the scorer's import closure file by file. A helper outside that list is not in the store, so a verify that loads it fails closed instead of grading live bytes.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Parses `protected`, checks the listed files, adds `protected_sha256`, refuses changed digests and fills and rehashes the pinned store. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents protected paths, the approval and rebind behavior and pinned mode. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers digest creation, matching records, missing files, invalid entries, changed-file refusals until rebind, and the pinned store's copy, tamper refusal and absence in live mode. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/pinned-verify-copy.md` | Playbook | Scenario that names this feature |

### Related

- [Check command](features--runner-contract-and-recovery.md#check-command)
- [Verified record guard](#verified-record-guard)

---

## Noisy verify trials guard

Use this guard when one exit code cannot separate a real improvement from a scorer that passes by luck. It runs the same verify many times on the untouched tree and again on the changed tree, then compares the two pass rates instead of two single exits.

### How it works

#### The trials line

- An optional `trials: <id> <n>` line names one mutating item and a run count.
- The item id must exist and appear on one trials line only, `n` must be an integer from 4 to 20, and the item must not carry a `baseline: skip` line.
- `check` refuses a wrong form with `loop.md trials line must use "trials: <id> <n>" with a run count`.
- It refuses an unknown id with `loop.md trials line names unknown item id "<id>"`.
- It refuses a repeated id with `loop.md trials line names item id "<id>" more than once`.
- It refuses a read-only item with `loop.md trials line names read-only item "<id>"`.
- It refuses a skipped item with `loop.md trials line names item "<id>" that its baseline skip excludes`.
- It refuses a count outside the range with `loop.md trials line for "<id>" must use a run count from 4 to 20`.

#### Baseline and record runs

- For an item on the line, `next` runs the verify n times before the writer is offered and appends one baseline row.
- Every `record --run` row for that item runs it n times too.
- Each row stores `verify.trials` with `runs`, `passes` and `exits`. A timed-out run counts as a failure and records `null` in `exits`.
- The row keeps `verify.cmd`, `verify.exit` as the last run's exit, `verify.timed_out`, `verify.output_tail` and `verify.duration_ms`, so a reader that knows only the single-run fields still parses it.

#### The Wilson decision

- `trial-stats.cjs` owns the statistics.
- `wilsonInterval(successes, runs, z)` returns the `{ lower, upper }` band for a pass count, with the whole 0 to 1 interval at 0 runs.
- `compareTrials(candidate, baseline)` returns `passed` plus both bounds.
- A record is `verified` only when the Wilson lower bound of its runs is strictly above the Wilson upper bound of the baseline runs at z 1.96.
- The single-run baseline refusal does not apply to a trials item, because the baseline pass rate is part of the comparison rather than a veto.
- A verify that passes on alternate runs fails the comparison, while a verify that fails before the change and passes after it clears the bound.

### Limits

- It is opt-in per item, so a deterministic verify keeps its one run.
- The floor of 4 is the smallest count at which a clean flip from no passes to every pass clears the band, and 20 caps the cost at one verify ceiling per run.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Parses the `trials:` line, runs the baseline and record trials and stores `verify.trials`. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs` | Code | Exports `wilsonInterval` and `compareTrials` with no module imports. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the line, its refusals, the row fields and the cost. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers trials-line refusals, a flaky verify that records failed, a real change that records verified, a plain item that still runs once and a timed-out run that counts as a failure. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/trial-stats.test.cjs` | Test | Covers the known Wilson values, the 0-run interval and the compare rule. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/noisy-verify-trials.md` | Playbook | Scenario that names this feature |

### Related

- [Check command](features--runner-contract-and-recovery.md#check-command)
- [Record command](features--runner-items.md#record-command)
- [Verified record guard](#verified-record-guard)

---

## Isolated workspace guard

Use this guard when a mutating executor writes the files it owns. Without isolation a failed item leaves its partial edits in the live tree for the next reader to trip over. The guard moves that work into a copy made at `start`, verifies it there and lets only a passing diff reach the live tree.

### How it works

#### The isolate line

- An optional `isolate: <id>, <id>` line names the mutating items that run in a copy, and one id is enough.
- Every id must exist, appear once and mutate files.
- `check` refuses an empty id list with `loop.md isolate line must use "isolate: <id>, <id>" with at least one item id`.
- It refuses an unknown id with `loop.md isolate line names unknown item id "<id>"`.
- It refuses a repeated id with `loop.md isolate line names item id "<id>" more than once`.
- It refuses a read-only item with `loop.md isolate line names read-only item "<id>"`.
- It refuses a second line with `loop.md may contain only one isolate line`.

#### The copy at start

- `start` removes any earlier copy still on disk for that unit, then lists the live tree's tracked and untracked files and copies them into a directory made with the `loop-workspace-` prefix under the system temp directory.
- The copy leaves out the packet's `loop-state.jsonl` and `.loop-pinned/`, so runner-owned state never lands in the diff.
- It runs one private commit inside the copy so later changes diff against the tree it received.
- The `started` row stores `workspace.path` and `workspace.live_fingerprint`, and `start` prints the path for the executor to work in.

#### Verify, apply or discard

- `record --run` reads the open workspace from the latest `started` row for the unit and refuses with `isolated item <id> has no open workspace; run start first` when there is none, when a work row already closed it, or when its path is gone.
- The verify runs with the copy as its working directory.
- On a failure the live tree is untouched, the row stores `workspace` with `applied: false`, and the runner removes the copy after the row is written.
- On a pass the runner stages the copy's changes, reads a binary diff and compares the live fingerprint with the one taken at `start`.
- A changed live tree refuses the pass with `isolated item <id> is refused: the live tree changed since start`, keeps the copy and prints its path for inspection.
- A diff the live tree will not take refuses with `isolated item <id> is refused: its diff does not apply to the live tree`.
- Otherwise the runner applies the binary diff, stores `workspace` with `path`, `diff_sha256`, `files` and `applied: true`, and removes the copy.
- The row's `tree` fingerprint is read from the live tree after the apply, so an applied pass is not reported stale.
- A refusal writes no row.

### Limits

- The copy holds tracked and untracked files only. An ignored dependency tree such as `node_modules` is not copied, so only an item whose verify runs from the copied files belongs on the line.
- No branch and no git worktree is created.
- It is opt-in per item, so a packet without the line keeps the in-place behavior.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Parses the `isolate:` line, creates and fingerprints the copy at `start`, and verifies, applies or discards it at `record --run`. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the line, the copy rules, the row fields and the refusals. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Passes the workspace path to the executor as its working directory. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers isolate-line refusals, the copy of uncommitted files, an applied pass, a discarded failure, a live write that refuses the pass and a record without an open workspace. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/isolated-workspace-apply.md` | Playbook | Scenario that names this feature |

### Related

- [Start command](features--runner-items.md#start-command)
- [Record command](features--runner-items.md#record-command)
- [Protected files guard](#protected-files-guard)

---

## State binding and refusals

Use this guard to trust the state log. `loop-state.jsonl` is an append-only log beside the goal, and a row is only useful when later commands can trust where it came from. The runner records the packet and worktree on every row, checks them on every read and refuses a state file that could redirect a write outside the packet.

### How it works

#### Packet and worktree binding

- Each row carries `packet_path` relative to the Git top level and `worktree` as that absolute top level.
- When Git cannot provide a top level, both values use the real packet directory with symlinks resolved. A symlinked packet directory therefore binds the same as its target.
- On each read, the runner starts at the latest rebind row. Rows from that point must match the current packet and worktree.
- Rows written before the latest rebind may carry an older binding.
- A mismatch is refused with the message that the state file is bound to a different packet or worktree, and the repair is a rebind after the operator approves the move.

#### Contract digests

- Every record and rebind row carries the SHA-256 digest of `goal.md` and `loop.md` in a `contract` object.
- Before `next`, `record` or `status` reads state, it compares the stored digest with the current files.
- A changed contract is refused with the message that the goal or loop changed since the loop was approved. The repair is a rebind after the operator approves the edit.
- The workflow pins the approved contract with a `rebind` row straight after the operator approves the loop, or straight after an `:auto` check, and before the first record.
- Until a row carries a digest, the first record stamps whatever `goal.md` and `loop.md` hold at that moment, so an edit made between the check and the first record would become the approved contract.
- A packet whose rows still carry the current digest is also what the resume check reads to decide that a loop may continue at `next`.

#### Regular-file guard

- The runner accepts only a regular file at `loop-state.jsonl`.
- A symlink is refused with the message that the state file must be a regular file, not a symlink.
- A directory, FIFO, socket or device is refused as a non-regular file.
- The guard exists because a symlink could redirect reads and writes outside the packet, and a dangling link would be created as its target on append.

#### Other refusals

- The runner refuses a state file whose line is not valid JSON and names the line.
- A hand-edited or copied file that lacks a final newline gets the newline added before the append, so two JSON objects cannot merge into one invalid line.

### Limits

- A missing state file is allowed, because the first record creates it.
- Every refusal exits 1, prints an `ok: false` errors array and leaves the state file unchanged. A usage error exits 2.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements binding resolution, digest checks, the regular-file guard and refusal exits. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the state fields, binding rule and rebind requirement. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers binding mismatch, edited contracts, the pin that refuses an edit made before the first record, symlink refusals, non-regular files, invalid JSON and non-Git real-path binding. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/rollback-superseded-line.md` | Playbook | Scenario that names this feature |

### Related

- [Record command](features--runner-items.md#record-command)
- [Rebind command](features--runner-contract-and-recovery.md#rebind-command)

---

## Detached stop guard

Use this guard to stop a detached run without hitting the wrong process. A pid alone does not prove identity, because the operating system hands a dead process's pid to a later one. The `stop` command of `detached.cjs` asks the driver to end by a file first and signals the process group only when the start time of the process under the recorded pid still matches the recorded start time.

### How it works

#### Stop by file first

- `stop --packet <dir>` writes `STOP` under `<packet>/.detached/` and waits up to the grace, 60 seconds by default and `--grace-seconds <n>` when given.
- The driver reads the file at each check and ends its own child group on the way out.
- When the process is gone within the grace, the stop prints that the driver saw STOP and ended. It exits 0.

#### Signal only on a matching start time

- When the grace passes, the guard reads the start time of the process under the recorded pid and compares it with the recorded start time, from `driver.json` or, when no record may live, from `driver.claim`.
- A mismatch means the pid was reused, so the guard signals nothing, prints that the pid was reused and exits 0.
- A record with a missing or unreadable start time or a pgid that is not the pid is never signalled either. The guard writes `STOP` so a real driver ends by itself, says it cannot verify the process, names the file to remove when no run is alive and exits 1.
- Only a verified match sends TERM to the process group.

#### States a reader acts on

- `status` reads `alive`, `dead`, `reused`, `unverified` or `none`.
- An `unverified` record lives but its identity cannot be proven, so nothing may be signalled and a start refuses while it lives.
- A receiver of a handoff note treats a start time mismatch as dead and starts a dead run again only when its status names no end phase.
- `start` refuses while a run is alive already and while `STOP` exists, so a second lead never starts beside a living one and a stopped run stays stopped until the file is removed.

#### Workers in a session of their own

- The driver ends its own child group on TERM or STOP.
- A worker that the lead started in a session of its own is not in that group, so the signal never reaches it.
- Such a worker watches `DEEP_LOOP_STOP_FILE`. The driver sets it to the path of `STOP` on every wake. The worker ends its own work when the file exists.

### Limits

- The guard never searches for a process by name, so an unrelated process that happens to share a name is never hit.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | Code | Implements `stop`: the STOP file, the grace wait and the TERM that follows only a matching start time. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Code | Implements `processStartToken`, `classifyRecordedProcess`, `classifyRecordedGroup` and the status computation that name `alive`, `dead`, `reused` and `unverified`. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/loop-lock.ts` | Code | Owns the `processStartToken` rule the start time comparison follows. |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Document | Documents the stop guard, the end phases and the stop file watch. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/stop-detached-run.md` | Playbook | Stops a detached run by file and by signal and reads how each ended. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/reused-pid-reads-reused.md` | Playbook | Shows that a reused pid reads `reused` and is never signalled. |

### Related

- [Detached run command](features--runner-contract-and-recovery.md#detached-run-command)
- [State binding and refusals](#state-binding-and-refusals)
