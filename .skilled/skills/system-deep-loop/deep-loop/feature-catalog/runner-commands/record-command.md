---
title: "Record command"
description: "Records loop outcomes after checking verify, baseline, repair and stop guards."
trigger_phrases:
  - "Record command"
  - "loop.cjs record"
  - "record loop result"
  - "verified record"
version: 1.0.2.0
---

# Record command (loop.cjs record)

## 1. OVERVIEW

Records loop outcomes after checking verify, baseline, repair and stop guards.

`record` is the only command that appends work rows to `loop-state.jsonl`. With `--run` it executes the item's declared verify, decides `verified` or `failed` from the exit it observed and stores the result in the row. It supplies the timestamp and round, then prints the row it wrote. A refusal leaves the state file unchanged.

---

## 2. HOW IT WORKS

### Required And Optional Flags

The command takes `--packet`, `--item` and one of `--run`, `--status failed` or `--status repaired`. It accepts `--area` for a repeat item, `--p0`, `--p1` and `--fixed` for finding counts, `--old-cmd`, `--reason` and `--new-cmd` for a repair and `--note` for an operator note. `--verify-cmd` and `--exit` belong to a `--status failed` or `--status repaired` record. With `--run`, the runner executes the item's verify itself and refuses a different `--verify-cmd`. Integer flags must be integers and finding counts cannot be negative.

### Baseline Before Work

Before `next` offers the first ready mutating item, it runs that item's verify and appends a baseline row. If `record --run` finds no baseline row, it captures one before running the completion verify. The baseline row has `kind: "baseline"`, `status: "baseline"` and a `verify` object with `cmd`, `exit`, `timed_out` and `output_tail`.

If the baseline has `verify.exit` 0 and `verify.timed_out` is false, a later verified record is refused with `verified is refused because the baseline already passed for <item>`. A failed or timed-out baseline permits a later verify run to record `verified`. A packet can opt an item out with `baseline: skip <id> because <reason>` in `loop.md`; the item id must exist and the reason must be non-empty. A skipped item has no baseline row.

### Verified And Repaired Records

`record --run` runs the declared verify, or the latest repaired row's `repair.new_cmd`, from the project root under a 120-second timeout. That repaired command must match the item's declared `verify`. Exit zero writes `verified`. A nonzero exit, timeout or signal kill writes `failed` with the observed exit, `timed_out` and an `output_tail` of at most 2000 characters. `LOOP_VERIFY_TIMEOUT_MS` can lower the 120-second timeout for a test run but cannot raise it. The command exits 0 when it appends a row, so a failed verify is recorded output rather than a command failure. Read the row's `status` for the outcome.

`--status verified` is refused with `verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item <id> --run`. A caller-supplied `--exit` cannot create a verified row. A verified row for a rotation repeat item also requires `--p0`, `--p1` and `--fixed`.

`--status repaired` requires `--old-cmd`, `--reason` and `--new-cmd`. The new command must be non-empty, cannot be recognized as always true and must match the item's declared `verify`. The refusal for an always-true repair is `repaired verify command "<command>" is always true and could not fail`. A mismatch is refused with `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`.

The check and repair paths also reject an empty verify. `check` returns `loop.md item "<id>" has an empty verify value ""`, and a repaired record returns `repaired verify command must not be empty`. An always-true declared verify is refused with `loop.md item "<id>" has an always-true verify command "<command>"`. The detector recognizes forms such as `true`, `:`, `exit 0`, `echo done` and `false || true`.

### Finding Counts And Stops

`failure cap: <n>` in `loop.md` sets the number of failed rows one unit may accumulate. It defaults to 3 and must be a positive integer. The runner counts `failed` rows per item, or per item and area for a repeat unit. `repaired` rows do not count. At the cap, `status` returns `stop: "no_progress"` before the `blocked` check, and `record` refuses with a message such as `record is refused while the loop stop is no_progress (inspect failed 3 times, reaching the failure cap of 3)`.

Every record is refused while the stop is `done`, `capped` or `no_progress`, including a `failed` or `repaired` row. A `blocked` stop still accepts a record for the failed or repaired unit while it remains below the failure cap. A new record is otherwise accepted only for a unit the runner offers now. A mutating unit is refused while another ready mutating unit is still open.

### Row Shape

Work rows carry `ts`, `packet_path`, `worktree`, `round`, `item`, `area`, `status`, `verify`, `findings`, `repair`, `note` and `contract`. A run's `verify` object holds `cmd`, `exit`, `timed_out` and `output_tail`. The `contract` object carries `goal_sha256`, `loop_sha256` and, when `protected` files are listed, a `protected_sha256` map keyed by path. Baseline rows also carry `kind: "baseline"` and `status: "baseline"`. A normal work row has no `kind` field.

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
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers baseline capture and refusal, verify swaps, empty and always-true commands, failure-cap stops, observed exits, writer guards and unchanged state after refusals. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-verified-guard.md` | Manual playbook | Checks the verified guard and the unchanged state after a refusal. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/record-command.md`

Related references:
- [next-command.md](next-command.md) - The command that returns the item to record.
- [verified-record-guard.md](../safety-guards/verified-record-guard.md) - The guard behind the verified status.
