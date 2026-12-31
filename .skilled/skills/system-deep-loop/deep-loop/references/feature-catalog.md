---
title: "deep-loop: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the deep-loop system."
last_updated: "2026-12-24"
version: 1.0.10.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "deep-loop feature catalog"
  - "dynamic loop mode"
  - "bounded verified loop"
  - "loop contract and runner"
  - "Detached run command"
  - "detached.cjs start"
  - "detached loop run"
  - "run a loop detached"
---

# deep-loop: Feature Catalog

This document combines the current feature inventory for the `deep-loop` system into a single reference. The root catalog acts as the system-level directory: it summarizes the command surface, loop contract, runner commands, safety guards and routing surfaces, and points to the category files that carry the deeper implementation and validation anchors.

## OVERVIEW

Use this catalog as the canonical inventory for the live `deep-loop` feature surface. The numbered sections below group the mode by the surface that owns each behavior, so readers can move from a top-level summary into category files without losing the contract behind each command.

| Category | What it groups | Primary surfaces |
|---|---|---|
| Command surface | The `/deep:loop` entry point, its execution modes and its visible setup and result lines | [loop.md command router](../../../../commands/deep/loop.md), [deep-loop workflow](../../../../commands/deep/assets/deep-loop.yaml), [presentation contract](../../../../commands/deep/assets/deep-loop-presentation.txt) |
| Loop contract | The goal decision, work table and shape rules that define a loop before work starts | [loop contract](loop-contract.md), [loop runner](../scripts/loop.cjs) |
| Runner commands | The nine subcommands that check, select, mark in flight, record, report, reopen, re-approve and review loop work | [loop runner](../scripts/loop.cjs), [runner tests](../scripts/tests/loop.test.cjs) |
| Safety guards | The dispatch, verification, verify-review, repeated-trial, pinned-file, isolated-workspace, detached-stop and failure-cap rules that keep closure tied to evidence and location | [mode skill](../SKILL.md), [loop runner](../scripts/loop.cjs) |
| Routing | Advisor and hub routing that reaches the loop mode through the single deep-loop identity | [hub skill](../../SKILL.md), [mode registry](../../mode-registry.json), [hub router](../../hub-router.json) |
| Detached runs | The command that starts, reads, stops and hands over a loop led by a process of its own | [detached runs reference](detached-runs.md), [detached CLI](../scripts/detached.cjs) |

## COMMAND SURFACE

These entries cover the `/deep:loop` entry point, the difference between autonomous and approval-gated execution, and the lines an operator sees during setup and close.

### Deep loop command

Routes a bounded loop request from /deep:loop into the packet that owns the work.
The command binds the situation through a mandatory input gate, resolves the owning spec folder and keeps `goal.md`, `loop.md` and `loop-state.jsonl` in that packet. A recorded loop whose state still matches its contract resumes at `next` instead of being drafted again. The command loads the mode skill, the packet router and the loop contract before it runs the workflow, and it never uses the runner as an executor.

See [feature-catalog-command-surface.md](feature-catalog-command-surface.md#deep-loop-command)

### Execution modes

Runs the loop setup and dispatch as an autonomous or approval-gated execution.
`:auto` resolves setup without a prompt, fails fast when a required field is missing and proceeds to the first round after the contract check passes, the verify review passes or is explicitly skipped with `--no-review`, and the approved contract is pinned. `:confirm` or no suffix shows the consolidated setup prompt, and the approval gate displays the drafted Loop row, the complete table and the review verdict before round one. Both modes pin the approved contract with `rebind` before that first round, and a packet whose recorded loop still matches its contract resumes at `next`.

See [feature-catalog-command-surface.md](feature-catalog-command-surface.md#execution-modes)

### Setup and result presentation

Defines the setup prompt, approval display and result lines an operator sees.
The presentation contract owns the consolidated setup questions, the round line, the success and stopped-with-findings displays, the Contract refused and Item failed displays, the examples and the next-step suggestions. The Item failed display prints the exit code and output tail the runner observed. The workflow reports the values the runner printed and never derives or rounds them.

See [feature-catalog-command-surface.md](feature-catalog-command-surface.md#setup-and-result-presentation)

## LOOP CONTRACT

These entries define the packet files that declare a loop. The runner validates all three parts before it reads or writes state.

### Goal Loop decision

Declares the loop shape, cap and no-progress exit in the owning goal.md.
One Decisions row contains `Loop:` followed by `list`, `rotation` or `graph`. The same row gives a cap in digits or number words and a no-progress exit phrase. Quoted text is masked before the parser reads the row, so a quoted mention cannot declare a shape.

See [feature-catalog-loop-contract.md](feature-catalog-loop-contract.md#goal-loop-decision)

### Loop table

Defines ordered work in loop.md with six columns, dependencies and one verify command per row.
`loop.md` opens with frontmatter and then one table with `id`, `after`, `executor`, `mutates`, `evidence bar` and `verify` in that order. Item ids are unique kebab-case, `after` edges must resolve without a cycle, `mutates` is `yes` or `no`, and each verify cell holds one command that exits nonzero when the evidence bar is unmet.

See [feature-catalog-loop-contract.md](feature-catalog-loop-contract.md#loop-table)

### Loop shapes

Matches the work table to a list, rotation or graph plan.
A list or graph declares ordered work without a repeat line. A rotation adds one `repeat:` line that names the repeated item ids and the ordered areas. Every shape may use `after` edges, and a repeated cycle that needs its own cap becomes a child loop with its own packet files.

See [feature-catalog-loop-contract.md](feature-catalog-loop-contract.md#loop-shapes)

## RUNNER COMMANDS

These entries cover the nine `loop.cjs` subcommands. Every subcommand validates the contract first, and the state-writing commands refuse a changed contract until a rebind approves it.

### Check command

Validates goal.md, loop.md, verify commands and protected file declarations before work starts.
`check` parses the goal decision and loop table, applies the shape rules, checks every verify command and validates each optional `protected` file. A valid packet prints `ok: true` with `shape`, `cap`, `items` and `repeat`, plus `protectedFiles`, `baselineSkips` or `failureCap` when those values are present. A contract failure prints `ok: false` with an `errors` array and exits 1. A usage error exits 2.

See [feature-catalog-runner-commands-contract-and-recovery.md](feature-catalog-runner-commands-contract-and-recovery.md#check-command)

### Next command

Returns the current round, ready items and stop value.
`next` prints `round`, `ready`, `stop` and `in_flight`. It walks repeat areas in declared order, applies `after` dependencies within the active area and returns at most one ready mutating item. When `stop` is not `continue`, `ready` is empty. With a `final verify:` line, `next` runs that command once the units are finished, appends a `final` row and prints the recomputed stop, so `done` means the whole loop passed.

See [feature-catalog-runner-commands-running-items.md](feature-catalog-runner-commands-running-items.md#next-command)

### Start command

Marks a ready unit as in flight before its executor is dispatched.
`start` appends one row with `kind` set to `started` for a unit `record` would accept, after the same item, area, readiness and single-writer checks. The row carries `owner`, `lease_ms` and `takes_over`, which names an earlier open start the new row replaces. The started row moves neither progress nor the stop, and `status` and `next` report the unit in `in_flight` with its owner, start time and whether the advisory lease has expired. A later work row clears the entry.

See [feature-catalog-runner-commands-running-items.md](feature-catalog-runner-commands-running-items.md#start-command)

### Record command

Records loop outcomes after checking verify, baseline, repair and stop guards.
`record` validates the item, area and guards, then appends one JSON line to `loop-state.jsonl`. `record --run` executes the item's declared verify from the project root under a 120-second timeout and stores the observed exit and output tail. A timeout, or a stop of the loop itself, also stops every process in the verify's own group. The row also stores the run's `duration_ms`, its `producer`, the `verify.source`, a scoped `tree` fingerprint and, on failure, a `failure_signature` that a later `status` reads as `stalls`. A mutating item needs a baseline that failed before it can become verified, unless `loop.md` gives that item a reasoned `baseline: skip` line. A repaired `--new-cmd` must match the item's `verify` cell. Reaching the per-item failure cap sets `stop` to `no_progress` and refuses further records.

See [feature-catalog-runner-commands-running-items.md](feature-catalog-runner-commands-running-items.md#record-command)

### Status command

Reports loop progress, open items, findings and stop reasons, including failure caps.
`status` prints `shape`, `cap`, `round`, item counts, `open_items`, `findings`, `stop`, `reason`, `stalls`, `in_flight` and `stale`. A configured failure cap counts `failed` rows per item, or per item and area for a repeat unit. When the count reaches the cap, `stop` is `no_progress` before the `blocked` and completion checks, and `reason` names the unit and count. A declared final verify replaces a `done` stop with `continue`, `blocked` or `no_progress` until a passed final row follows the latest work row. `stalls` names units whose last two failures share a signature, `in_flight` names started units with no later work row, and `stale` names verified items whose scoped content changed. Rotation findings still come from the last completed round. List and graph findings sum counts from each item's latest row.

See [feature-catalog-runner-commands-running-items.md](feature-catalog-runner-commands-running-items.md#status-command)

### Rollback command

Takes back one verified row so a loop can reopen without editing its state log.
`rollback` appends one row with `kind` set to `rollback` for a verified work row or a passed final row that no other rollback supersedes. The row carries the target's `supersedes_line`, a `supersedes_sha256` of that line's text, the unit and the reason. Every reader then treats the superseded line as no work, so the unit returns to open, the loop returns to `continue` and `next` offers the unit again. Failed, baseline, rebind, started, rollback and already superseded lines are refused, and so is a failed final row. A hand-edited superseded line is refused by every runner command.

See [feature-catalog-runner-commands-contract-and-recovery.md](feature-catalog-runner-commands-contract-and-recovery.md#rollback-command)

### Rebind command

Re-approves an edited contract or a moved packet for the existing state log.
`rebind` appends one row with `kind` set to `rebind`, the current packet and worktree binding, the current digests of `goal.md` and `loop.md` and a loop-shape digest. It runs only after the operator approves an edited contract or a move. Later runner commands accept the new digest and binding from that row. `--require-review` accepts the pin only when a passing review covers the current contract, and `--no-review` records an explicit opt-out on the row.

See [feature-catalog-runner-commands-contract-and-recovery.md](feature-catalog-runner-commands-contract-and-recovery.md#rebind-command)

### Review command

Asks a second executor whether each mutating verify can fail, and records the verdict as a `verify_review` row.
`review-prompt` prints the review rubric and the exact answer lines without launching anything. `review` parses the reviewer's own answer file and appends one row with `kind: "verify_review"`, the reviewer identity, the per-item answers, a `pass`, `fail` or `unavailable` verdict and the answer's `output_sha256`. Missing, unknown, duplicate or unreadable answers fail closed, and the row stores its digests under `reviewed` so it never approves a contract.

See [feature-catalog-runner-commands-contract-and-recovery.md](feature-catalog-runner-commands-contract-and-recovery.md#review-command)

### Stop values

Resolves loop stops from failure caps, failed items, completion and rotation progress.
The runner first checks whether an item has reached the `failure cap`, which defaults to 3 and counts `failed` rows only. A capped item sets `stop` to `no_progress` and names the item and count in `reason`. This check runs before `blocked`, so the cap closes recovery for that item. If no item reached the cap, a latest failed row sets `blocked`. Rotation completion, rotation no-progress and the rotation cap follow, then list or graph completion, with `continue` for remaining work. A declared final verify gates every completion branch: no final row after the latest work row sets `continue`, a failed latest final row sets `blocked` with `final verify failed`, and failed final rows at the cap set `no_progress`. A passed final row allows `done`. Only `continue` allows dispatch. A `done`, `capped` or `no_progress` stop refuses every record. A close with `no_progress` or `capped` and open P0 or P1 findings takes the goal row's no-progress exit and reports the findings as follow-ups.

See [feature-catalog-runner-commands-running-items.md](feature-catalog-runner-commands-running-items.md#stop-values)

## SAFETY GUARDS

These entries cover the rules that keep one writer active, tie verified closure to a meaningful command and runner-observed exit, require a baseline for mutating work, require an independent review of a mutating verify before an unattended pin, grade a noisy verify over repeated runs, pin protected files into the approved contract, run an isolated item in a throwaway copy, stop a detached run without signalling a reused pid, limit repeated failures and bind state to one packet and checkout.

### Single-writer rule

Keeps one mutating writer active per worktree during dispatch.
The runner returns at most one ready item that mutates files, and it refuses a record for a mutating unit while another ready mutating unit is still open. The orchestrator dispatches that item and records it with `record --run`, which runs the verify and stores the observed exit, then reads the diff before it dispatches another mutating item. Read-only ready items may run together, and the runner never dispatches an executor itself.

See [feature-catalog-safety-guards.md](feature-catalog-safety-guards.md#single-writer-rule)

### Verified record guard

Requires a meaningful declared verify and runner-observed exit, plus a failed baseline or reasoned skip for mutating items.
A verified row is written only by `record --run`, which runs the item's declared verify from the project root under a 120-second timeout. A timed-out verify is stopped with its whole process group and records `failed`. The command must be non-empty and cannot be one the runner recognizes as always true. For a mutating item, `next` runs the verify before the first writer is offered. If a baseline is missing, `record --run` captures it before the completion verify and rejects a pass when that baseline also passed. A repaired row cannot replace the declared verify. The failure cap also closes a unit after its allowed failed rows. A rotation repeat item still needs `--p0`, `--p1` and `--fixed` before a verified row is accepted.

See [feature-catalog-safety-guards.md](feature-catalog-safety-guards.md#verified-record-guard)

### Verify review gate

Requires a passing second-executor review of every mutating verify before an `:auto` pin or verify swap.
In `:auto`, `step_verify_review` runs after the contract check and `rebind --require-review` refuses the pin unless the latest review passed and covers the current contract digests. A verify-cell swap is re-reviewed, while a change to the goal, a protected file or the loop shape stays operator-only. `--no-review` opts out and records `review_opt_out: true` on the pin row. A forged answer file remains auditable through `output_sha256` but is not prevented.

See [feature-catalog-safety-guards.md](feature-catalog-safety-guards.md#verify-review-gate)

### Protected files guard

Hashes declared project files into the approved contract and refuses stateful runner commands after changes.
An optional `protected: <path>, <path>` line lists files relative to the project root. `check` requires each path to name a readable file. The approved contract stores one SHA-256 digest per path in `contract.protected_sha256`. If a protected file changes, stateful runner commands refuse with `protected file "<path>" changed since the loop was approved; run rebind to re-approve`. A `rebind` row pins the new digest after the operator approves the change. With `verify from: pinned`, the runner copies each protected file under `<packet>/.loop-pinned/` after the approved-contract check, rehashes the stored copies before every verify run and runs the verify with `LOOP_PINNED_DIR` set to the store. The row carries `verify.scorer: "pinned"`, and a stored copy that differs refuses the run with the path named.

See [feature-catalog-safety-guards.md](feature-catalog-safety-guards.md#protected-files-guard)

### Noisy verify trials guard

Grades a noisy mutating item over 4 to 20 runs and requires the record to clear the baseline's Wilson interval.
An optional `trials: <id> <n>` line names one mutating item and a run count from 4 to 20. The item must exist, appear on one trials line, mutate files and carry no `baseline: skip` line. The baseline row and every `record --run` row for that item run the verify n times and store `verify.trials` with `runs`, `passes` and `exits`; a timed-out run counts as a failure. The record is `verified` only when the Wilson lower bound of the record runs is strictly above the Wilson upper bound of the baseline runs at z 1.96, so the single-run baseline refusal does not apply to that item. `check` refuses an unknown, repeated or read-only item, an item its baseline skip excludes, and a count outside 4 to 20.

See [feature-catalog-safety-guards.md](feature-catalog-safety-guards.md#noisy-verify-trials-guard)

### Isolated workspace guard

Runs a mutating item in a throwaway copy and applies its diff to the live tree only after a pass on an unchanged tree.
An optional `isolate: <id>, <id>` line names mutating items. `start` removes any earlier copy for the unit, copies the live tree's tracked and untracked files into a `loop-workspace-` directory under the system temp directory, leaves out the packet's `loop-state.jsonl` and `.loop-pinned/`, and stores `workspace.path` and `workspace.live_fingerprint` on the `started` row. `record --run` runs the verify in the copy. A pass on an unchanged live fingerprint applies the copy's binary diff, stores `workspace` with `path`, `diff_sha256`, `files` and `applied: true` and removes the copy; a failure leaves the live tree untouched with `applied: false`. A changed live tree or a diff the live tree will not take refuses the pass and names the item. No branch and no git worktree is created.

See [feature-catalog-safety-guards.md](feature-catalog-safety-guards.md#isolated-workspace-guard)

### State binding and refusals

Binds every state row to one packet and one worktree and refuses unsafe state files.
Every row carries `packet_path` relative to the Git top level and `worktree` as that absolute top level. A non-Git packet uses the real directory with symlinks resolved. The workflow pins the approved contract with a `rebind` row after approval or an `:auto` check, before the first record, so an edit made in between is refused. The runner refuses a symlinked or non-regular state file, invalid JSON, a row bound to another packet or worktree, and a contract that changed since approval. Each refusal exits 1 and leaves the state file unchanged.

See [feature-catalog-safety-guards.md](feature-catalog-safety-guards.md#state-binding-and-refusals)

### Detached stop guard

Stops a detached run by file first and signals its process group only when the start time still matches.
`stop` writes `STOP` under the packet's `.detached/` directory and waits up to the grace before it signals anything. The driver ends its own child group when it reads the file. Only when the grace passes does the guard send TERM to the process group. It does so only when the start time of the process under the recorded pid still matches the recorded start time. A mismatch reads `reused` and nothing is signalled. The guard never searches for a process by name. A worker the lead started in a session of its own is not in that group, so it watches `DEEP_LOOP_STOP_FILE` and ends when the file exists.

See [feature-catalog-safety-guards.md](feature-catalog-safety-guards.md#detached-stop-guard)

## ROUTING

These entries describe how the loop mode is discovered and selected. The hub keeps one advisor identity and routes by `workflowMode` through the mode registry.

### Advisor routing

Publishes the loop mode under the single system-deep-loop advisor identity.
The mode registry marks the loop with `advisorRouting.routingClass` set to `metadata`, so the advisor resolves it by skill membership and keeps no loop entry in its lexical projection maps. The hub's single `graph-metadata.json` carries the loop intent signals and the packet has no advisor marker of its own.

See [feature-catalog-routing.md](feature-catalog-routing.md#advisor-routing)

### Hub and mode routing

Routes a loop request through the system-deep-loop hub to the deep-loop packet and its contract.
The hub scores the `loop` workflow mode from its loop aliases, with tie-break order research, review and loop. The mode registry names `deep-loop` as the packet, `/deep:loop` as the command and `custom` as the backend with a null runtime loop type. The packet router then loads `references/loop-contract.md` on every loop invocation.

See [feature-catalog-routing.md](feature-catalog-routing.md#hub-and-mode-routing)

## DETACHED RUNS

These entries cover the command that runs a loop under a process of its own, beside the chat that started it and past a handover.

### Detached run command

Starts, reads, stops and hands over a loop led by a process of its own.
`detached.cjs start` spawns the driver with its own session and group and returns at once, after the same contract checks `loop.cjs` owns. It refuses when the loop status does not exit 0, the stop is not `continue`, the state log has no `rebind` row, a run is alive already or `STOP` exists. `--allow-unattended` is required, because the lead runs without permission prompts and the operator says yes to that in their own words. `status` reads `alive`, `dead`, `reused`, `unverified` or `none` by comparing the start time of the process under the recorded pid with the recorded one. `stop` ends the run by file first. `note-line` prints the one line a handoff note carries under `Running workers:`. The lead form is `one` for a single resumed conversation or `fresh` for a new conversation each round. Another kind is refused with exit 2.

**Detached run command (detached.cjs)**

Starts, reads, stops and hands over a loop led by a process of its own.

`detached.cjs` is the command line of a detached run. It starts the driver that leads the loop beside the chat, reads the run state, stops the run and prints the note line a later session uses to find it again. It never dispatches loop items itself. The driver leads the loop and records only through `loop.cjs`.

#### How It Works

##### Start

`start --packet <dir> --model <id> --allow-unattended "<the operator's words>"` takes `--lead one|fresh`, `--effort <level>` and `--max-hours <n>` as options. It refuses with exit 1 when `loop.cjs status` does not exit 0 for the packet, when the stop is not `continue`, when the state log has no `rebind` row, when a detached run for the packet is alive already or when `STOP` exists. `--allow-unattended` is required and a missing value exits 2, because the lead runs without permission prompts and the operator has to say yes to that in their own words. `--max-hours` defaults to 48 and the round cap stays the one the loop recorded.

A start spawns the driver with its own session and group, passes only `HOME USER LOGNAME PATH SHELL TMPDIR LANG` from the parent and returns at once. It prints `{ok, pid, startToken, packet, lead, model, statusFile, noteLine}`. The command writes a provisional `driver.json` at once after the spawn and the driver completes that record. The driver takes `driver.claim` as its first action, so a reader right after a start never sees a gap, even when the starter dies before the record is written.

##### Status

`status --packet <dir>` prints `{state, pid, phase, wake, heartbeatAgeSeconds, loopStop, reason, startedAt, lead, model, session, wakeGroup}` and exits 0 for every state. `state` is `alive` when the recorded process still leads the run, `dead` when it is gone, `reused` when the pid now belongs to a process that started at another time, `unverified` when the pid lives but the start token or pgid does not verify so nothing may be signalled and `none` when no run was recorded. `wakeGroup` names a recorded wake group that may still run after the driver is gone. A pid alone does not prove identity, so every read compares the start time of the process under the recorded pid with the recorded start time.

##### Stop and note line

`stop --packet <dir>` takes the start lock first, makes `STOP`, waits up to the grace and then signals the process group only when the start time still matches. A record that cannot be verified is never signalled: `STOP` is written so a real driver ends by itself and the stop exits 1 with the reason. A recorded wake group that still runs after the driver is gone is ended after the same identity check. `note-line --packet <dir>` prints the one plain line that enters a handoff note under `Running workers:` and exits 1 when no run is recorded.

##### Lead forms

`--lead one` wakes one conversation by id for the whole loop, because the work needs a memory of what was tried. `--lead fresh` starts a new conversation each round, because all it knows stands in the packet. The lead kinds are `one` and `fresh`. Another kind is refused with exit 2. The items of the loop keep their own executors from `loop.md`.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | Script | Implements `start`, `status`, `stop` and `note-line` with their refusals and exit codes. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Script | Holds the shared reads: the run file paths, the start token rule and the status computation. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Script | The driver that wakes the lead, writes the run files and takes the end phases. |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Contract | Documents the command line, the run files, the end phases and the handover. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/loop-lock.ts` | Script | Owns the `processStartToken` rule the start time comparison follows. |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/start-detached-and-hand-over.md` | Manual playbook | Starts a detached run on a fixture packet and hands the parent over. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/find-detached-run-again.md` | Manual playbook | Finds a running detached run again from its note line. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/stop-detached-run.md` | Manual playbook | Stops a detached run and reads how it ended. |

#### Related

- [Detached stop guard](feature-catalog-safety-guards.md#detached-stop-guard) - The guard that stops the run without signalling a reused pid.
- [Status command](feature-catalog-runner-commands-running-items.md#status-command) - The loop status read a start refusal leans on.
