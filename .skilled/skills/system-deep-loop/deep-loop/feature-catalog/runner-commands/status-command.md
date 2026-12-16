---
title: "Status command"
description: "Reports loop progress, open items, findings and stop reasons, including failure caps."
trigger_phrases:
  - "Status command"
  - "loop.cjs status"
  - "loop progress"
  - "open loop items"
version: 1.0.3.0
---

# Status command (loop.cjs status)

## 1. OVERVIEW

Reports loop progress, open items, findings and stop reasons, including failure caps.

`status` is the read side of the runner. It computes the loop state from the contract and the recorded rows, then prints one JSON line with the stop, its reason and the progress behind it. The workflow calls it once at the close and reports the printed values.

---

## 2. HOW IT WORKS

### Reported Fields

The output carries `shape`, `cap`, `round`, `items_done`, `items_total`, `open_items`, `findings`, `stop`, `reason`, `stalls`, `in_flight` and `stale`. `open_items` lists each unfinished unit as an `id` and an `area`. For a rotation, `findings` holds the last completed round's P0, P1 and fixed counts and reads `null` before any round completes. For a list or graph, `findings` sums the counts on the latest row of every item, so a review verdict shows up in status. Only the latest row of an item counts, so a correcting record replaces the counts an earlier row carried. A row that carries no counts reads as zero.

For a rotation, `round` is the completed round count plus one. For a list or graph, `round` is 1. Progress counts a non-repeat item once and a repeated item once per area.

`stalls` lists each unit whose last two failed rows share a `verify.failure_signature`, as `item`, `area` and `failure_signature`. The list is advisory and changes no stop. `in_flight` lists each unit whose latest started row has no later work row, with `owner`, `started_at`, `lease_ms` and `lease_expired`. `stale` lists each verified item whose scoped files no longer match the `tree.scope_sha256` its row recorded, as the `item` and the `line` of that verified row. An older log reports all three as empty lists, so its stop and progress read exactly as before.

### Stop Selection

The runner reads `failure cap: <n>` from `loop.md`, defaulting to 3. It counts `failed` rows for each list or graph item and for each rotation item and area. `baseline` and `rebind` rows do not count, and `repaired` rows do not add a failure. When the count reaches the cap, `stop` is `no_progress` and `reason` names the unit and count, such as `inspect failed 3 times, reaching the failure cap of 3`.

The cap check runs first, before the `blocked` and completion checks. If no unit reached the cap, `blocked` wins when the latest row for a non-repeat item is `failed`, or when the latest row for any area of a repeat item is `failed`. `done` follows when every list or graph item is verified, or when the last completed rotation has no P0 or P1 findings and every non-repeat item is verified. Rotation `no_progress` follows when the last completed rotation fixed nothing and P0 or P1 findings remain. `capped` follows when unresolved findings remain and completed rotations reach the goal's rotation cap. `continue` covers every other case.

A `done` branch is not final when `loop.md` carries `final verify: <command>`. The runner then applies a final-verify gate: `continue` with `the final verify has not passed` when no non-superseded final row follows the latest work row, `blocked` with `final verify failed` when that final row failed, and `no_progress` with `the final verify failed <n> times, reaching the failure cap of <cap>` when the non-superseded failed final rows reach the cap. A passed final row leaves `done` unchanged. The gate applies only where a `done` branch fires today: a list or graph loop with every item verified, and a rotation loop whose last completed round is clean.

### Close Behavior

At the close, the workflow reports `stop`, `reason`, `open_items` and `findings` exactly as printed. It never derives or rounds them. Every record is refused after a `no_progress` stop, including when the failure cap caused that stop. That refusal reads `record is refused while the loop stop is no_progress (<reason>)`. A `no_progress` or `capped` stop with open P0 or P1 findings takes the no-progress exit from the goal row and reports the findings as follow-ups instead of reporting the loop as finished. A `blocked` stop whose reason is `final verify failed` is reported with the whole-loop reason and the repair path, because the whole-loop command is the only open gate.

### Refusals

A contract failure, an invalid state row or a state binding mismatch prints an `ok: false` errors array and exits 1. A hand-edited superseded line is refused in the same way, naming the rollback line and the line it supersedes, because the recorded `supersedes_sha256` no longer matches. The workflow reports a blocked loop with the runner refusal and does not invent a stop value. A usage error exits 2.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements progress counting, findings rollup and the stop order. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the status fields and the stop order. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the close status call and the reporting rule. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers every stop value, the default and configured failure caps, per-area counting, record refusal at the cap, round math, open items, finding rollups, the final-verify gate, and the stalls, in-flight and stale lists. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Manual playbook | Checks the done and no_progress stops for completed rotations. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/status-command.md`

Related references:
- [stop-values.md](stop-values.md) - The stop order in full.
- [record-command.md](record-command.md) - The rows status reads.
