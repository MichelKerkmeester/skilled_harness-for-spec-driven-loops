---
title: "deep-loop: Runner commands, runner contract and recovery"
description: "Feature catalog for the runner commands category of the deep-loop skill."
version: 1.0.9.0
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

# deep-loop: Runner commands, runner contract and recovery

[All features](feature-catalog.md) · [Check command](#check-command) · [Rollback command](#rollback-command) · [Rebind command](#rebind-command) · [Review command](#review-command) · [Detached run command](#detached-run-command)

---

## Check command

Use `check` as the read-only gate at the start of a loop. No work is dispatched until the packet passes it.

**Example:** `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/my-track/001-my-loop`

### How it works

`check` reads `goal.md` and `loop.md`, applies the shape rules, checks each verify command and checks that every optional protected path resolves to a readable file. After the contract passes it reads `loop-state.jsonl` for the superseded-line hash check only. A line that is not valid JSON or a rollback row whose target no longer matches refuses the command.

#### Valid output

- A valid packet prints `ok: true` with `shape`, `cap`, `items` and `repeat`.
- Each item carries `id`, `after`, `executor`, `mutates` as a boolean, `evidenceBar` and `verify`.
- A rotation includes a repeat object with the repeated item ids and ordered areas. A packet without a repeat line prints `repeat: null`.
- When configured, the result also includes `protectedFiles` and `baselineSkips`.
- A `trials:` line appears as a `trials` object keyed by item id, such as `{"inspect":8}`. An `isolate:` line appears as an `isolate` array holding its item ids. `verify from: pinned` appears as `"verifyFrom":"pinned"`. None of those three keys is printed when its line is absent.
- The result includes `failureCap` only when `loop.md` sets a value other than the default of 3.
- A declared `final verify:` line appears as `finalVerify`. `scope:` lines appear as a `scopes` object keyed by item id, such as `{"inspect":["src/a.cjs","docs"]}`. Neither key is printed when its line is absent.

#### Invalid output

- A contract failure prints `ok: false` with an `errors` array and exits 1.
- An empty or whitespace-only verify produces `loop.md item "<id>" has an empty verify value ""`.
- A command the runner recognizes as always true produces `loop.md item "<id>" has an always-true verify command "<command>"`.
- A missing or unreadable protected file produces `protected file "<path>" is missing or unreadable`. A directory produces `protected path "<path>" is not a file`.
- The parser also rejects empty, duplicate or absolute protected paths, a protected line with a pipe, an invalid `failure cap`, a `baseline: skip` with no known item or reason and the existing table, dependency, repeat and shape errors.
- A bad `trials:` line is refused with one of these messages:
  - The line shape: `loop.md trials line must use "trials: <id> <n>" with a run count`
  - An id named twice: `loop.md trials line names item id "<id>" more than once`
  - An unknown id: `loop.md trials line names unknown item id "<id>"`
  - A missing count: `loop.md trials line for "<id>" must include a run count`
  - A count outside 4 to 20: `loop.md trials line for "<id>" must use a run count from 4 to 20`
  - A read-only item: `loop.md trials line names read-only item "<id>"`
  - An item its `baseline: skip` line excludes: `loop.md trials line names item "<id>" that its baseline skip excludes`
- A bad `isolate:` line is refused with one of these messages:
  - A second line: `loop.md may contain only one isolate line`
  - An empty id list: `loop.md isolate line must use "isolate: <id>, <id>" with at least one item id`
  - An unknown id: `loop.md isolate line names unknown item id "<id>"`
  - An id named twice: `loop.md isolate line names item id "<id>" more than once`
  - A read-only item: `loop.md isolate line names read-only item "<id>"`
- A bad `verify from:` line is refused with one of these messages:
  - A second line: `loop.md may contain only one verify from line`
  - A value other than `pinned`: `loop.md verify from must be "verify from: pinned"`
  - Pinned mode with no `protected:` line: `loop.md verify from: pinned requires a protected line`
  - A mutating verify that does not read the store: `loop.md item "<id>" verify must reference $LOOP_PINNED_DIR in pinned mode`

#### State log failures

- A state log failure prints the same `ok: false` shape and exits 1.
- A line that is not valid JSON is refused with `loop-state.jsonl contains invalid JSON on line <n>`.
- A symlinked state file is refused with `loop-state.jsonl must be a regular file, not a symlink`. Any other non-regular path is refused with `loop-state.jsonl must be a regular file`.
- A rollback row whose target line changed is refused with `loop-state.jsonl line <n> rolls back line <m>, whose text no longer matches its recorded sha256`. A target line that is gone is refused with `loop-state.jsonl line <n> rolls back line <m>, which is missing`.
- The hash check runs only once the contract itself is valid.

#### Exit codes

- The command exits 0 for a valid contract, 1 when a contract rule fails and 2 for a usage error.
- Usage errors include an unknown subcommand, a missing `--packet` value, a packet path that is not a directory, a packet without `goal.md` or `loop.md` and an unknown flag.

### Limits

- The check reads no state rows for progress, readiness or findings, so a state row never changes the contract result.
- The superseded-line hash check still runs after a valid contract and refuses the command when the log fails it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements contract parsing, error collection and the check exit codes. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the check output and the exit code contract. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers valid output, every contract refusal and every usage exit code. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/check-contract-shapes.md` | Playbook | Checks valid and invalid loop contract shapes end to end. |

### Related

- [Next command](features--runner-items.md#next-command) - The first command after a passing check.
- [Goal Loop decision](features--commands-contract-and-routing.md#goal-loop-decision) - The goal row the check validates.

---

## Rollback command

Run this when a verified row turns out to be wrong, including after a failed final verify. It reopens the loop without editing the state log by hand.

**Example:** `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rollback --packet specs/my-track/001-my-loop --line 2 --reason "The note changed after the verify."`

### How it works

`rollback` appends one `kind: "rollback"` row that supersedes a verified work row or a passed final row.

#### When to run it

- Run `loop.cjs rollback --packet <dir> --line <n> --reason <text>`, where `--line` is the 1-based physical line of `loop-state.jsonl` that holds the row to take back.
- The command accepts a rollback at any stop, including `done`, because reopening a finished loop is its purpose.
- Only a verified work row or a passed final row may be superseded, and never one that another rollback already names.
- A failed, repaired, baseline, rebind, started or rollback row is refused, because the failure cap and the baseline guard count those rows and a rollback would erase the evidence they carry.

#### What it writes

- The command appends one row with `ts`, `packet_path`, `worktree`, `kind` set to `rollback`, `supersedes_line`, `supersedes_sha256`, `item`, `area`, `reason` and `contract`.
- A rollback of a final row names no unit, so its `item` and `area` are `null`.
- `supersedes_sha256` is the SHA-256 of the target line's physical text, so a later reader can prove the line it takes back has not changed.
- For the readers that follow a unit's latest row, the rollback row stands as that unit's latest row. Rows of the unit before the rollback no longer make it verified or failed, while its failed rows still count toward the failure cap.

#### Effect on the loop

- After a verified work row is rolled back, every runner command treats the superseded line as no work. The unit returns to open and appears in `open_items`, the loop returns to `continue` and `next` offers the unit again. `status` reports `continue`.
- An item whose history holds an earlier failed row is still offered, so a wrong pass can be retried rather than capped.
- Rolling back a passed final row reopens only the final gate. `status` reports `continue` with the reason that the final verify has not passed, and the next `next` reruns the declared command.

#### Refusals

- A successful rollback exits 0 and prints the row. A target refusal exits 1 with an `ok: false` errors array that begins `rollback refuses line <n>:`.
- The reasons name a line past the end of the log, a blank line, an already superseded line, a row kind that cannot be taken back and a final row that is not passed.
- A usage error exits 2 for a missing or non-positive `--line` and for a missing or empty `--reason`.
- If a hand edit changes a superseded line so it no longer hashes to its recorded value, every runner command that reads the log refuses it with `loop-state.jsonl line <n> rolls back line <m>, whose text no longer matches its recorded sha256` or names the line as missing. Each refusal leaves the state file unchanged.

### Limits

- The command changes how the log reads, never the worktree. The files the verify approved are left as they are.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements the rollback target rules, the superseded line set and the written row. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the rollback row, the superseded line hash and the reading rules. |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Document | Names `rollback` at the close as the way to reopen a verified row that turns out wrong, including after a failed final verify. |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Code | Names `rollback` in the Final Verify Failed repair line. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers reopening a done list loop, an item with an earlier failure, a passed final row, every refused target and a hand-edited superseded line. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/rollback-superseded-line.md` | Playbook | Rolls back a verified row, shows the unit reopen, then refuses a hand-edited superseded line. |

### Related

- [Status command](features--runner-items.md#status-command) - The command that reports the reopened stop.
- [Stop values](features--runner-items.md#stop-values) - The stop order a rollback moves back to `continue`.
- [Record command](features--runner-items.md#record-command) - The verified row a rollback takes back.
- [Rebind command](#rebind-command) - The other log row that changes how existing rows read.

---

## Rebind command

The runner detects a changed contract or a changed packet binding and refuses further work until an operator approves the change. Use `rebind` to record that approval.

**Example:** `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rebind --packet specs/my-track/001-my-loop`

### How it works

- `rebind` appends one marker row with the current binding, the current digests of `goal.md` and `loop.md` and a loop-shape digest.
- `--require-review` refuses that pin unless a passing review covers the same contract. `--no-review` records an explicit operator opt-out.

#### When to run it

- Run `rebind` once straight after the operator approves the loop, or straight after a passing check in `:auto`, and before the first record. That row pins the contract the operator approved.
- Run it again after the operator approves an edited `goal.md` or `loop.md`, or after the packet moves to a new path or checkout.
- Without the marker row, the first record stamps whatever the two files hold at that moment. `next`, `record` and `status` refuse a changed contract with the message that the contract changed since the loop was approved. Those commands also refuse a state row bound to another packet or worktree.

#### What it writes

- The command appends one row with `kind` set to `rebind`, the current `packet_path` and `worktree`, a `contract` object with the current SHA-256 digest of `goal.md` and `loop.md` and `loop_shape_sha256`, the SHA-256 of the check result with every item's `verify` removed. It prints the row it wrote.
- The command validates the contract before it appends, so a broken contract cannot be re-approved.

#### Review gate

- `rebind --require-review` accepts only the latest `verify_review` row whose `verdict` is `pass` and whose `reviewed` digests equal the current contract. With no such row it refuses with exit 1 and appends nothing.
- When an approved contract exists, the flag also refuses a changed `goal.md` or protected file and a missing or changed `loop_shape_sha256` with `verify review authorizes only a verify cell change; run rebind after operator approval`, so a review can authorize only a `verify` cell change.
- The first pin has no approved contract and skips the loop-shape check. A contract with no mutating item needs no review row.
- `rebind --no-review` appends the pin row with `review_opt_out: true`, an explicit operator opt-out that an `:auto` run can record. It takes no review and writes no review row.
- The two flags together exit 2. `/deep:loop` refuses `--no-review` beside `--review-executor` as a usage error.

#### Binding reset

- The latest rebind row resets the binding check floor. Rows written before it may carry an older binding, and rows from the rebind onward must match the current packet and worktree.
- This is how a moved packet or a repaired checkout becomes usable again without editing the state log by hand.

#### Exit codes

- A successful rebind exits 0. A contract failure, a state refusal or a review that does not cover the current contract exits 1 with an `ok: false` errors array.
- A usage error exits 2, and `--no-review` beside `--require-review` is one.

### Limits

- The state log stays append-only in every case.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements the rebind row, digest capture, the review gate and binding reset. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents when rebind is required and what it records, including the review gate and the loop-shape digest. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Names rebind as the repair for a refused contract or binding, and runs the review before an `:auto` pin. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers edited-contract refusal, rebind approval, the review gate and repairing rows bound to another worktree. |

### Related

- [Review command](#review-command) - The command pair that writes the review the gate reads.
- [Verify review gate](features--safety-guards.md#verify-review-gate) - Where a refused pin stops a run.
- [Record command](features--runner-items.md#record-command) - The work rows that carry the contract digest.
- [State binding and refusals](features--safety-guards.md#state-binding-and-refusals) - The packet and worktree binding rules.

---

## Review command

Use this to have a second executor judge the verifies before an unattended run.

### How it works

The review asks a second executor whether each mutating verify can fail and records the verdict as a `verify_review` row.

- `review-prompt` builds the rubric from the packet and prints the answer format the parser reads.
- `review` reads the reviewer's own answer file, parses it fail-closed and appends one row.

#### The prompt

- `review-prompt --packet <dir>` prints the `Loop:` row from `goal.md`, every mutating item's id, evidence bar and verify, the protected paths and the three questions.
- Each question has one answer key. `independent` asks whether the reviewer is independent of the work. `covers` asks whether the verify checks the contract's evidence bar. `fails_on_wrong` asks whether it fails for a plausible wrong answer.
- The prompt names protected paths without embedding their contents. It reads the state log only to enforce the two-review limit, so it still works on an edited contract that is not yet pinned.

#### The answer format

The reviewer answers one line per mutating item in this exact form:

```text
ITEM <id> independent=yes|no covers=yes|no fails_on_wrong=yes|no
FLAW <id>: <text>
```

- A `FLAW` line names what is wrong with that item. A `no` answer without one still fails because the answer itself fails the item.
- The parser accepts at most one `FLAW` line per item.
- A missing item, an unknown item, a duplicate line, an unreadable line or an echoed template line makes the verdict `fail`. An empty answer does too. A value that is not a bare `yes` or `no` is not an answer.

#### The verdict row

- `review --packet <dir> --executor <kind> [--model <name>] --output <file>` appends one row with `ts`, `packet_path`, `worktree`, `kind: "verify_review"`, `reviewer: {executor, model}`, `reviewed`, `items`, `verdict`, `output_sha256` and `output_tail`.
- `items` carries `independent`, `covers`, `fails_on_wrong` and `flaw` per mutating item. `reviewed` holds the current `goal_sha256`, `loop_sha256` and any `protected_sha256` the contract declares.
- The row never carries a `contract` field, so it cannot approve an edited contract. The pin gate compares the `reviewed` digests instead. A missing `--model` stores `reviewer.model: null`.
- `--unavailable --reason <text>` records `verdict: "unavailable"` with the `reason` text and no answer digest, so a failed dispatch is visible instead of becoming a pass.
- The verdict is `pass` only when every mutating item appears once with three `yes` answers. A `FLAW` line is recorded on its item but does not fail an item that answered `yes` three times.

#### Verdicts and refusals

- `--executor native` is refused because the executor that drafted the loop cannot judge it. An unknown executor kind is refused because it has no dispatch path. Both exit 1 and append no row.
- A contract failure exits 1 without a row. A usage error exits 2, including a missing `--output` without `--unavailable` and `--unavailable` without `--reason`.
- A recorded verdict exits 0 and prints the row, so read `verdict` for the outcome.

#### What it cannot prove

- The runner reads a file, not a process. An orchestrator that writes the answer file itself can record a pass.
- The row keeps `output_sha256`, the reviewer identity and the answer tail, so a later reader can audit which file produced the verdict. The runner cannot prove who wrote it.
- Neither subcommand checks that the reviewer ran read-only. That capability is measured elsewhere.

### Limits

- Neither subcommand launches an executor or runs a verify.
- The runner chooses no reviewer itself. The workflow passes `--executor` and, when one is named, `--model`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements `review-prompt`, `parseVerifyReview`, the executor refusals and the `verify_review` row. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the row kind, the answer format and the refusals. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Runs the prompt and the review before the `:auto` pin and on every verify swap. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers the verdict parser, the native refusal, the prompt round trip and the row shape. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md` | Playbook | Runs a failing and an unavailable review in `:auto`. |

### Related

- [Rebind command](#rebind-command) - The pin flag that consumes the verdict.
- [Verify review gate](features--safety-guards.md#verify-review-gate) - Where the verdict blocks a run.

---

## Detached run command

Use `detached.cjs` when a loop must keep running beside the chat that started it and past a handover.

### How it works

`detached.cjs` is the command line of a detached run. It starts the driver that leads the loop beside the chat, reads the run state, stops the run and prints the note line a later session uses to find it again.

#### Start

- `detached.cjs start --packet <dir> --model <id> --allow-unattended "<the operator's words>"` takes `--lead one|fresh`, `--effort <level>` and `--max-hours <n>` as options.
- It refuses with exit 1 when `loop.cjs status` does not exit 0 for the packet, when the stop is not `continue`, when the state log has no `rebind` row, when a detached run for the packet is alive already or when `STOP` exists.
- `--allow-unattended` is required and a missing value exits 2, because the lead runs without permission prompts and the operator has to say yes to that in their own words.
- `--max-hours` defaults to 48 and the round cap stays the one the loop recorded.
- A start spawns the driver with its own session and group, passes only `HOME USER LOGNAME PATH SHELL TMPDIR LANG` from the parent and returns at once. It prints `{ok, pid, startToken, packet, lead, model, statusFile, noteLine}`.
- The command writes a provisional `driver.json` at once after the spawn and the driver completes that record. The driver takes `driver.claim` as its first action, so a reader right after a start never sees a gap, even when the starter dies before the record is written.

#### Status

- `status --packet <dir>` prints `{state, pid, phase, wake, heartbeatAgeSeconds, loopStop, reason, startedAt, lead, model, session, wakeGroup}` and exits 0 for every state.
- `state` is `alive` when the recorded process still leads the run, `dead` when it is gone, `reused` when the pid now belongs to a process that started at another time, `unverified` when the pid lives but the start token or pgid does not verify so nothing may be signalled and `none` when no run was recorded.
- `wakeGroup` names a recorded wake group that may still run after the driver is gone.
- A pid alone does not prove identity, so every read compares the start time of the process under the recorded pid with the recorded start time.

#### Stop and note line

- `stop --packet <dir>` takes the start lock first, makes `STOP`, waits up to the grace and then signals the process group only when the start time still matches.
- A record that cannot be verified is never signalled. `STOP` is written so a real driver ends by itself and the stop exits 1 with the reason.
- A recorded wake group that still runs after the driver is gone is ended after the same identity check.
- `note-line --packet <dir>` prints the one plain line that enters a handoff note under `Running workers:` and exits 1 when no run is recorded.

#### Lead forms

- `--lead one` wakes one conversation by id for the whole loop, because the work needs a memory of what was tried.
- `--lead fresh` starts a new conversation each round, because all it knows stands in the packet.
- The lead kinds are `one` and `fresh`. Another kind is refused with exit 2. The items of the loop keep their own executors from `loop.md`.

### Limits

- The command never dispatches loop items itself. The driver leads the loop and records only through `loop.cjs`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | Code | Implements `start`, `status`, `stop` and `note-line` with their refusals and exit codes. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Code | Holds the shared reads: the run file paths, the start token rule and the status computation. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Code | The driver that wakes the lead, writes the run files and takes the end phases. |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Document | Documents the command line, the run files, the end phases and the handover. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/loop-lock.ts` | Code | Owns the `processStartToken` rule the start time comparison follows. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/start-detached-and-hand-over.md` | Playbook | Starts a detached run on a fixture packet and hands the parent over. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/find-detached-run-again.md` | Playbook | Finds a running detached run again from its note line. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/stop-detached-run.md` | Playbook | Stops a detached run and reads how it ended. |

### Related

- [Detached stop guard](features--safety-guards.md#detached-stop-guard) - The guard that stops the run without signalling a reused pid.
- [Status command](features--runner-items.md#status-command) - The loop status read a start refusal leans on.
