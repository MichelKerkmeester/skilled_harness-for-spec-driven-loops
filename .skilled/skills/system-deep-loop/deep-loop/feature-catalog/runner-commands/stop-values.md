---
title: "Stop values"
description: "Resolves loop stops from failure caps, failed items, completion and rotation progress."
trigger_phrases:
  - "Stop values"
  - "loop stop condition"
  - "no_progress stop"
  - "capped loop"
version: 1.0.5.0
---

# Stop values

## 1. OVERVIEW

Resolves loop stops from failure caps, failed items, completion and rotation progress.

The runner returns one stop value from `next` and `status`. Only `continue` allows another dispatch. The other four values close the loop, and the close reports the printed stop, reason, open items and findings.

---

## 2. HOW IT WORKS

### Stop Order

The runner checks a per-unit failure cap first. `loop.md` may set `failure cap: <n>`, which must be a positive integer and defaults to 3. The cap counts `failed` rows only. A `baseline` row, a `rebind` row or a `repaired` row does not increase the count. Rotation repeat units are counted separately for each item and area. Reaching the cap sets `no_progress` and names the unit and count in `reason`.

If no unit has reached its failure cap, the runner evaluates the other stop conditions in this order.

1. `capped` for a list or graph when an item that is not verified has as many work rows as the round cap.
2. `blocked` when the latest row for a non-repeat item is `failed`, or when the latest row for any area of a repeat item is `failed`.
3. `done` when every list or graph item is verified, or when the last completed rotation has no P0 or P1 findings and every non-repeat item is verified.
4. `no_progress` for a completed rotation that fixed nothing while P0 or P1 findings remain.
5. `capped` when unresolved findings remain and completed rotations reach the goal's rotation cap.
6. `continue` in every other case.

The `no_progress` value therefore covers both a failure-cap stop and the existing rotation no-progress stop. Its `reason` distinguishes them. The failure-cap check precedes `blocked`, so a unit at the cap cannot be recorded again even when its latest row is `failed`.

A clean completed rotation outranks the rotation cap because `done` is checked first. A rotation with a goal cap of zero reports `capped` before any round runs. A list or graph counts the cap as attempts per item, so an item that verifies on its last allowed attempt still lets the loop end `done`, and only an item left unverified at the cap stops it. A list or graph with a cap of zero also reports `capped` before any record. When the failure cap and the round cap are both reached, the failure cap is checked first and the stop stays `no_progress`.

A declared `final verify: <command>` gates every `done` branch. The runner applies that gate only where `done` fires today: a list or graph loop with every item verified, and a rotation loop whose last completed round is clean. With no non-superseded final row after the latest work row, the stop becomes `continue` with `the final verify has not passed`. When the latest such final row failed, it becomes `blocked` with `final verify failed`. When the non-superseded failed final rows reach the failure cap, it becomes `no_progress` with `the final verify failed <n> times, reaching the failure cap of <cap>`. A passed final row leaves `done` in place, and a rollback of a passed final row returns the loop to `continue` so the next `next` reruns the command.

A unit that fails twice with the same `verify.failure_signature` appears in `stalls`, but that list changes no stop. Only a cap may end a unit, so a repeat failure stays `blocked` until it reaches the failure cap or, in a list or graph, the round cap.

### Reasons And Ready Work

Each stop carries a reason. A failure-cap reason has the form `<item> failed <count> times, reaching the failure cap of <cap>`. The blocked reason names the failed item. The rotation-done reason states that the last completed round has no open findings. The list and graph done reason states that every item is verified. A rotation no-progress reason states that the last completed round left findings and fixed none. The rotation-capped reason states that the completed round count reached the cap. A list or graph capped reason has the form `<item> used <count> attempts without verifying, reaching the round cap of <cap>`. The continue reason states that work remains. The final-verify reasons state that the command has not passed, that it failed, or that its failed rows reached the cap.

When the stop is not `continue`, `next` returns an empty ready array. The orchestrator does not dispatch after any close value.

### Records At A Stop

The stop also decides whether a write lands. Every record is refused while the stop is `done`, `capped` or `no_progress`, including a `failed` or `repaired` row. A failure-cap refusal reads `record is refused while the loop stop is no_progress (<item> failed <count> times, reaching the failure cap of <cap>)`. A `blocked` stop still accepts records below the failure cap, because the unit whose latest row is `failed` or `repaired` has to stay recordable for the loop to recover. The cap and rotation no-progress exit therefore hold at the write, not only at dispatch.

A final row is written by `next`, not by `record`, and a failed final row is not a unit failure. A `blocked` stop whose reason is `final verify failed` is not a stop-based record refusal; a unit record still answers to the readiness and cap checks. A `rollback` is accepted at every stop, including `done`, because it changes how the log reads and never the worktree.

### Writes At A Stop

`status` prints a `writes` object only when the stop is not `continue`. It holds `completed` and `uncertain`, and every entry names `item` and `area`, with `area` `null` for a non-repeat item. A read-only item never appears in either list.

`completed` lists a mutating unit whose latest row is `verified` or `failed`, and one whose latest row is a `rollback` row, because a rollback withdraws a verdict and leaves the files where they are. `uncertain` lists a mutating unit the stop may have left half done: one under `in_flight`, whose latest started row has no later work row, and one with a `baseline` row and no work row of its own, which keeps a log written before started rows conservative. An uncertain entry whose open started row carries `workspace.path` also carries `workspace_path`, that throwaway copy, because an isolated unit's writes sit there rather than in the live tree. A unit whose latest row is `repaired` names neither list, because that row records a fixed command rather than a write.

Each stop reports as follows.

- `continue`: no `writes` key at all, because the loop is still running.
- `done`: every unit a verified row closed is `completed`, and a rotation leaves a unit with an open started row under `uncertain` until a work row closes it.
- `blocked`: the unit whose `failed` row caused the block is `completed`, since its writes stay in the tree, and a unit still open is `uncertain`. That pair is what a resume reads to decide what to inspect.
- `no_progress`: a unit at the failure cap is `completed` through its latest `failed` row, and any unit still open is `uncertain`.
- `capped`: every unit a row closed is `completed`, and any unit still open is `uncertain`.

### Close Reporting

At the close, the workflow reports the values `status` printed and never derives or rounds them. When the stop is `no_progress` or `capped` and the findings show open P0 or P1, the workflow carries out the no-progress exit the goal row declares and reports the open findings as follow-ups instead of reporting the loop as finished. A `blocked` stop prints the refusal and the repair path.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the failure-cap count, stop order, reasons and the empty ready rule. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the five stop values and their order. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the close report and the no-progress exit rule. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers default and configured failure caps, list, graph and rotation stops, the final-verify gate and its cap, the empty ready list after a stop and record refusals at terminal stops. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Manual playbook | Checks the done and no_progress stops for completed rotations. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/stop-values.md`

Related references:
- [status-command.md](status-command.md) - The command that prints the stop.
- [goal-loop-decision.md](../loop-contract/goal-loop-decision.md) - The cap and no-progress exit the stop uses.
