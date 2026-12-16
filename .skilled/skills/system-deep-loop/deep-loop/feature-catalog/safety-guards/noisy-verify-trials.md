---
title: "Noisy verify trials guard"
description: "Grades a noisy mutating item over 4 to 20 runs and requires the record to clear the baseline's Wilson interval."
trigger_phrases:
  - "Noisy verify trials guard"
  - "trials line"
  - "Wilson interval verify"
  - "repeated verify runs"
version: 1.0.0.0
---

# Noisy verify trials guard

## 1. OVERVIEW

Grades a noisy mutating item over 4 to 20 runs and requires the record to clear the baseline's Wilson interval.

One exit code cannot separate a real improvement from a scorer that passes by luck. The guard runs the same verify many times on the untouched tree and again on the changed tree, then compares the two pass rates instead of two single exits. It is opt-in per item, so a deterministic verify keeps its one run.

---

## 2. HOW IT WORKS

### The Trials Line

An optional `trials: <id> <n>` line names one mutating item and a run count. The item id must exist and appear on one trials line only, `n` must be an integer from 4 to 20, and the item must not carry a `baseline: skip` line. `check` refuses a wrong form with `loop.md trials line must use "trials: <id> <n>" with a run count`, an unknown id with `loop.md trials line names unknown item id "<id>"`, a repeated id with `loop.md trials line names item id "<id>" more than once`, a read-only item with `loop.md trials line names read-only item "<id>"`, a skipped item with `loop.md trials line names item "<id>" that its baseline skip excludes`, and a count outside the range with `loop.md trials line for "<id>" must use a run count from 4 to 20`.

### Baseline And Record Runs

For an item on the line, `next` runs the verify n times before the writer is offered and appends one baseline row. Every `record --run` row for that item runs it n times too. Each row stores `verify.trials` with `runs`, `passes` and `exits`; a timed-out run counts as a failure and records `null` in `exits`. The row keeps `verify.cmd`, `verify.exit` as the last run's exit, `verify.timed_out`, `verify.output_tail` and `verify.duration_ms`, so a reader that knows only the single-run fields still parses it.

### The Wilson Decision

`trial-stats.cjs` owns the statistics. `wilsonInterval(successes, runs, z)` returns the `{ lower, upper }` band for a pass count, with the whole 0 to 1 interval at 0 runs, and `compareTrials(candidate, baseline)` returns `passed` plus both bounds. A record is `verified` only when the Wilson lower bound of its runs is strictly above the Wilson upper bound of the baseline runs at z 1.96. The single-run baseline refusal does not apply to a trials item, because the baseline pass rate is part of the comparison rather than a veto. A verify that passes on alternate runs fails the comparison, while a verify that fails before the change and passes after it clears the bound. The floor of 4 is the smallest count at which a clean flip from no passes to every pass clears the band, and 20 caps the cost at one verify ceiling per run.

---

## 3. SOURCE FILES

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

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/noisy-verify-trials.md`

Related references:
- [check-command.md](../runner-commands/check-command.md) - Validates the trials line.
- [record-command.md](../runner-commands/record-command.md) - Runs the trials and writes the row.
- [verified-record-guard.md](verified-record-guard.md) - The single-run rule the trials line replaces for one item.
