---
title: "Verified record guard"
description: "Requires a meaningful declared verify and runner-observed exit, plus a failed baseline or reasoned skip for mutating items."
trigger_phrases:
  - "Verified record guard"
  - "verified status requirement"
  - "verification command"
  - "exit 0 guard"
version: 1.0.3.0
---

# Verified record guard

## 1. OVERVIEW

Requires a meaningful declared verify and runner-observed exit, plus a failed baseline or reasoned skip for mutating items.

The guard ties closure to a command that can fail and whose exit the runner observed. For mutating work, `next` runs the baseline before offering the item. If a baseline is missing, `record --run` captures it before the completion verify and rejects a pass when that baseline also passes.

---

## 2. HOW IT WORKS

### Verified Status And Verify Commands

A verified row is written only by `record --run`. The runner reads the item's declared `verify` command, runs it from the project root under a 120-second timeout and appends `verified` only when that run exits 0. The row stores `verify.cmd`, the exit code in `verify.exit`, `verify.timed_out` and `verify.output_tail`, the last 2000 characters of combined output.

A caller-supplied exit code cannot satisfy the guard. `--status verified` is refused with `verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item <id> --run`. A timeout stops the whole process group of the verify. A nonzero exit, timeout or signal kill appends a `failed` row with `verify.exit` set to the observed code or `null`.

`check` rejects an empty or whitespace-only verify with `loop.md item "<id>" has an empty verify value ""`. It rejects a command the runner recognizes as always true with `loop.md item "<id>" has an always-true verify command "<command>"`. `record --status repaired` rejects an empty `--new-cmd` with `repaired verify command must not be empty` and rejects an always-true command with `repaired verify command "<command>" is always true and could not fail`.

### Baseline And Repair Rules

Before `next` offers the first ready mutating unit, the runner executes its verify and appends a row with `kind: "baseline"`, `status: "baseline"` and a `verify` object containing `cmd`, `exit`, `timed_out` and `output_tail`. If the baseline exits 0 without timing out, a later verified record is refused with `verified is refused because the baseline already passed for <item>`. `record --run` captures a missing baseline before its completion run, so a passing baseline leaves the baseline row and no verified row.

`loop.md` can opt an item out with `baseline: skip <id> because <reason>`. The id must name a loop item and the reason cannot be empty. A skipped item has no baseline row. For a new repaired record, `--new-cmd` must match the item's declared `verify`. A mismatch is refused with `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`. If a mismatched repaired row already exists after the latest rebind, `next`, `status` and `record` refuse with that message until the verify cell is edited and `rebind` pins the change. A repeat rotation item also requires `--p0`, `--p1` and `--fixed` on a verified record.

### Failure Cap

`failure cap: <n>` sets the maximum number of `failed` rows for one unit and defaults to 3. Rotation repeats count separately by item and area. When the count reaches the cap, `stop` becomes `no_progress` before the `blocked` check, with a reason such as `inspect failed 3 times, reaching the failure cap of 3`. The resulting stop refuses another record with `record is refused while the loop stop is no_progress (inspect failed 3 times, reaching the failure cap of 3)`. Repaired rows do not count toward the cap.

### Repaired And Failed Status

A repaired row requires the old command, the reason and the new command. The new command must match the declared `verify`, and becomes the command `--run` executes for that unit next. It is not completion.

A failed row is written by the runner from its own run when that run exits nonzero, times out or is killed. The row keeps the observed exit and the output tail, and `status` reports `blocked` for that item. The workflow records `failed` without a run only when the defect is a missing output line such as a COUNTS line, and then it omits `--exit` rather than claiming a code nothing observed.

### Workflow Evidence

The dispatch step runs the item's executor, reads the resulting diff, then records the item with `--run` so the runner observes the verification itself. A refusal writes no row, so the workflow reports Contract refused and stops as `BLOCKED`. A failed row is reported as Item failed with the exit and output tail the runner stored. Recovery is to fix what the verify checks and record the same item with `--run` again, which the runner accepts while that item's latest row is `failed` or `repaired` and the failure cap has not been reached.

---

## 3. SOURCE FILES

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

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/verified-record-guard.md`

Related references:
- [record-command.md](../runner-commands/record-command.md) - The command that applies the guard.
- [single-writer-rule.md](single-writer-rule.md) - The dispatch rule the guard closes.
