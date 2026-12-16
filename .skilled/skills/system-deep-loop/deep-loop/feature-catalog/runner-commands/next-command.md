---
title: "Next command"
description: "Returns the current round, ready items and stop value."
trigger_phrases:
  - "Next command"
  - "loop.cjs next"
  - "ready loop items"
  - "next work selection"
version: 1.0.2.0
---

# Next command (loop.cjs next)

## 1. OVERVIEW

Returns the current round, ready items and stop value.

`next` is the dispatch query. It reads the contract and the state log, works out which items are ready and prints one JSON line with the round, the ready list and the stop. The orchestrator dispatches the ready items and records each one with `record --run`, which runs the item's verify. `next` runs no unit verify; its only execution is the declared final verify once every unit is otherwise finished.

---

## 2. HOW IT WORKS

### Output Shape

The command prints `round`, `ready`, `stop` and `in_flight`. Each ready item carries `id`, `area`, `mutates`, `executor`, `evidence_bar` and `verify`. The `area` value is `null` for a non-repeat item, and `mutates` is a boolean. `in_flight` repeats the status list, one entry per started unit whose latest started row has no later work row, with `item`, `area`, `owner`, `started_at`, `lease_ms` and `lease_expired`.

### Completion And Dependencies

An item is complete when its latest state row is `verified`. A repeat item completes separately for each declared area in the current round. The runner picks the first declared area that still has repeat work and applies the `after` dependencies within that area. A non-repeat item waits for its dependencies. A non-repeat item that remains after a clean completed rotation may run before the next rotation starts.

### Final Verify

When `loop.md` carries `final verify: <command>`, a `done` result is not printed until that command passes. Once every list or graph item is verified, or a rotation round is clean, `next` runs the command under the same 120-second ceiling as a unit verify and appends one `kind: "final"` row. Its `status` is `passed` or `failed`, and its `verify` object holds `cmd`, `exit`, `timed_out`, `output_tail` and `duration_ms`. The command then recomputes the stop, so a pass prints `done` and a failure prints `blocked` with `final verify failed`. Repeated failures reach the same failure cap and print `no_progress`.

A final row written before the latest work row no longer holds the gate, and a rollback of a passed final row makes the next call run the command again. A loop without the line writes no final row and reaches `done` as before.

### Single-Writer Filter

When any ready item mutates, the ready array contains only the first such item in table order. Otherwise it contains every ready item. This filter is what lets read-only work run together while one mutating writer stays active.

### Stop And Refusals

When the stop is not `continue`, the ready array is empty. When every unit is finished and the final verify has not passed, the ready array is empty too and the call is spent on the final command. A contract error or a state refusal prints an `ok: false` errors array and exits 1, and the workflow treats it as a blocked run rather than a stop value. A state refusal includes a hand-edited superseded line, which is named by its rollback line and target line. A usage error exits 2. The command validates the contract and the state binding before it selects work.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements completion tracking, dependency resolution, area order and the single-writer filter. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines how the ready items are dispatched and recorded. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the next output and selection rules. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers area order, dependencies, the first-writer rule, empty ready lists after a stop, the final verify run and its failure cap, and the in-flight list. |
| `.skilled/skills/system-deep-loop/manual-testing-playbook/loop-mode/single-writer-next.md` | Manual playbook | Checks that two ready writers produce one ready item. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/next-command.md`

Related references:
- [check-command.md](check-command.md) - The contract gate before the first next call.
- [record-command.md](record-command.md) - The command that closes a dispatched item.
