---
title: "Record command"
description: "Records loop outcomes after checking verify, baseline, repair and stop guards."
trigger_phrases:
  - "Record command"
  - "loop.cjs record"
  - "record loop result"
  - "verified record"
version: 1.0.6.0
---

# Record command (loop.cjs record)

## 1. OVERVIEW

Records loop outcomes after checking verify, baseline, repair and stop guards.

`record` is the only command that appends work rows to `loop-state.jsonl`. With `--run` it executes the item's declared verify, decides `verified` or `failed` from the exit it observed, or from the pass counts it observed when the item is on the `trials:` line, and stores the result in the row. It supplies the timestamp and round, and it stamps the run's duration, producer, verify source and tree fingerprint. Then it prints the row it wrote. A refusal leaves the state file unchanged.

---

## 2. HOW IT WORKS

### Required And Optional Flags

The command takes `--packet`, `--item` and one of `--run`, `--status failed` or `--status repaired`. It accepts `--area` for a repeat item, `--p0`, `--p1` and `--fixed` for finding counts, `--old-cmd`, `--reason` and `--new-cmd` for a repair and `--note` for an operator note. `--verify-cmd` and `--exit` belong to a `--status failed` or `--status repaired` record. With `--run`, the runner executes the item's verify itself and refuses a different `--verify-cmd`. Integer flags must be integers and finding counts cannot be negative.

### Baseline Before Work

Before `next` offers the first ready mutating item, it runs that item's verify and appends a baseline row. If `record --run` finds no baseline row, it captures one before running the completion verify. The baseline row has `kind: "baseline"`, `status: "baseline"` and a `verify` object with `cmd`, `exit`, `timed_out` and `output_tail`. A baseline row for an item on the `trials:` line also holds `verify.trials` with the n runs it took, and those pass counts are what a later record is compared against.

If the baseline has `verify.exit` 0 and `verify.timed_out` is false, a later verified record is refused with `verified is refused because the baseline already passed for <item>`. A failed or timed-out baseline permits a later verify run to record `verified`. A trials item is decided by its pass counts instead, so that refusal never applies to it. A packet can opt an item out with `baseline: skip <id> because <reason>` in `loop.md`; the item id must exist and the reason must be non-empty. A skipped item has no baseline row.

### Verified And Repaired Records

`record --run` runs the declared verify, or the latest repaired row's `repair.new_cmd`, in the project root, or in the item's throwaway copy when the item is on the `isolate:` line, under a 120-second timeout per run. An isolated item with no open `started` row, or whose copy no longer exists, is refused with `isolated item <id> has no open workspace; run start first`, so its verify never runs in the live tree in the copy's place. That repaired command must match the item's declared `verify`. Exit zero writes `verified` for an item that runs once. A nonzero exit, timeout or signal kill writes `failed` with the observed exit, `timed_out` and an `output_tail` of at most 2000 characters. An item on the `trials:` line runs the verify n times instead and is `verified` only when the Wilson lower bound of its passes is strictly above the Wilson upper bound of the baseline's passes at z 1.96, so one lucky run cannot record a pass and one unlucky run cannot lose one; a timed-out run counts as a failure. `LOOP_VERIFY_TIMEOUT_MS` can lower the 120-second timeout for a test run, or raise it up to 30 minutes for a verify that runs a whole suite. The time a verify waits for the `heavy-run` slot counts toward the timeout. The command exits 0 when it appends a row, so a failed verify is recorded output rather than a command failure. Read the row's `status` for the outcome.

A failed run row also stores `verify.failure_signature`, a 16-character SHA-256 prefix of the whole normalized output tail. Lowercasing, replacing hex and integer runs and collapsing whitespace makes a repeat failure with only changed addresses or counts hash the same, while a timeout is hashed apart from a plain failure. `status` reports two consecutive failures with the same signature in `stalls`; the signature refuses nothing and changes no stop. A failed row recorded without a tail gets no signature.

`--status verified` is refused with `verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item <id> --run`. A caller-supplied `--exit` cannot create a verified row. A verified row for a rotation repeat item also requires `--p0`, `--p1` and `--fixed`.

`--status repaired` requires `--old-cmd`, `--reason` and `--new-cmd`. The new command must be non-empty, cannot be recognized as always true and must match the item's declared `verify`. The refusal for an always-true repair is `repaired verify command "<command>" is always true and could not fail`. A mismatch is refused with `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`.

The check and repair paths also reject an empty verify. `check` returns `loop.md item "<id>" has an empty verify value ""`, and a repaired record returns `repaired verify command must not be empty`. An always-true declared verify is refused with `loop.md item "<id>" has an always-true verify command "<command>"`. The detector recognizes forms such as `true`, `:`, `exit 0`, `echo done` and `false || true`.

### Stopping A Verify

The verify runs in its own process group. A timeout stops that whole group: it sends TERM, waits up to 15 seconds and then sends KILL. When the loop itself is stopped or killed, a watcher in the group notices within about a second and stops the group the same way. A process that the verify moved to its own group or session has to be stopped by the verify itself. On Windows there is no watcher, so only a timeout stops the verify there.

### Run Provenance

`record --run` times the verify and stores `verify.duration_ms`, which a trials row totals across its runs. Every work row carries `producer` with the item's `executor` cell and `model` null, because the runner knows the declared executor but not the model a caller used. `verify.source` records where the command came from: `from` is `loop.md` for a declared verify and `repair` for a repaired one, and `approved_line` is the line of the latest rebind row, or null before the first pin.

A run row also carries `tree` with the git `head` and `scope_sha256`. When `loop.md` has a `scope: <id> <path>, <path>` line for the item, the digest covers the sorted tracked and untracked files under those paths, including a file the verify created. An item without a scope line stores the current `head` and `scope_sha256: null`. `status` reports `stale` when the current scope content no longer matches the digest; staleness is advisory and changes no stop. The fingerprint is taken after the verify, so it describes the content the observed result covered. A `--status failed` or `--status repaired` row carries no `tree` and no `duration_ms`, because no command ran.

An item on the `isolate:` line carries `workspace` on the run row. A pass applies the copy's binary diff to the live tree once `git apply --check` accepts it, stores `applied: true` and removes the copy. A failed verify leaves the live tree untouched, stores `applied: false` and removes the copy after the row is written. A live tree that changed since `start`, or a diff the live tree will not take, refuses the pass and keeps the copy, printing its path for inspection.

### Finding Counts And Stops

`failure cap: <n>` in `loop.md` sets the number of failed rows one unit may accumulate. It defaults to 3 and must be a positive integer. The runner counts `failed` rows per item, or per item and area for a repeat unit. `repaired` rows do not count. At the cap, `status` returns `stop: "no_progress"` before the `blocked` check, and `record` refuses with a message such as `record is refused while the loop stop is no_progress (inspect failed 3 times, reaching the failure cap of 3)`.

Every record is refused while the stop is `done`, `capped` or `no_progress`, including a `failed` or `repaired` row. A `blocked` stop still accepts a record for the failed or repaired unit while it remains below the failure cap. A new record is otherwise accepted only for a unit the runner offers now. A mutating unit is refused while another ready mutating unit is still open.

### Row Shape

Work rows carry `ts`, `packet_path`, `worktree`, `round`, `item`, `area`, `status`, `verify`, `producer`, `findings`, `repair`, `note` and `contract`. A run's `verify` object holds `cmd`, `exit`, `timed_out`, `output_tail`, `duration_ms` and `source`, plus `failure_signature` on a failed run. A trials row also holds `trials` with `runs`, `passes` and `exits`, and keeps `exit` as the last run's exit so a reader that knows only `exit` still parses the row. A pinned row holds `scorer` set to `pinned`, which is absent in live mode and distinct from `source.from`. `producer` holds `executor` and `model`. A run row also carries `tree`, which holds `head` and `scope_sha256`, and an isolated run row carries `workspace` with `path`, `live_fingerprint`, `diff_sha256`, `files` and `applied`. The `contract` object carries `goal_sha256`, `loop_sha256` and, when `protected` files are listed, a `protected_sha256` map keyed by path. Baseline rows also carry `kind: "baseline"` and `status: "baseline"`. A normal work row has no `kind` field.

### Refusals

A refusal exits 1 and prints an `ok: false` errors array. A usage error exits 2. If a repair row stored after the latest `rebind` has a `repair.new_cmd` that differs from `loop.md`, stateful runner commands refuse with the verify-swap message above until the verify cell is edited and `rebind` pins the change. The state file must end with a newline before the append, so the command adds one when a hand-edited file lacks it. It also refuses a symlinked or non-regular state file, invalid JSON, a row bound to another packet or worktree and a changed contract.

The workflow reports a refusal as Contract refused, and reports Item failed only when a row exists with status `failed`. It stops as `BLOCKED` on a refusal and does not call `next` again, because the refused row left the item unfinished.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the run, the record guards, the state row shape and append behavior. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the run behavior, the record flags, the status rules and the state fields. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the record --run command and the recovery path after a failed row. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers baseline capture and refusal, verify swaps, empty and always-true commands, failure-cap stops, observed exits, run provenance and scope staleness, failure signatures, stopping a verify after a timeout or a killed loop, writer guards and unchanged state after refusals. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-verified-guard.md` | Manual playbook | Checks the verified guard and the unchanged state after a refusal. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/stopped-verify-leaves-nothing.md` | Manual playbook | Checks that a timeout and a killed loop both stop what the verify started. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/record-command.md`

Related references:
- [next-command.md](next-command.md) - The command that returns the item to record.
- [verified-record-guard.md](../safety-guards/verified-record-guard.md) - The guard behind the verified status.
