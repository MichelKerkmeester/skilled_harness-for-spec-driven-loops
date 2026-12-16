---
title: "Check command"
description: "Validates goal.md, loop.md, verify commands and protected file declarations before work starts."
trigger_phrases:
  - "Check command"
  - "loop.cjs check"
  - "validate loop contract"
  - "loop check JSON"
version: 1.0.3.0
---

# Check command (loop.cjs check)

## 1. OVERVIEW

Validates goal.md, loop.md, verify commands and protected file declarations before work starts.

`check` is the read-only gate at the start of a loop. It reads `goal.md` and `loop.md`, applies the shape rules, checks each verify command and checks that every optional protected path resolves to a readable file. After the contract passes, it reads `loop-state.jsonl` for the superseded-line hash check only: no row changes the contract result, but a line that is not valid JSON or a rollback row whose target no longer matches refuses the command.

---

## 2. HOW IT WORKS

### Valid Output

A valid packet prints `ok: true` with `shape`, `cap`, `items` and `repeat`. Each item carries `id`, `after`, `executor`, `mutates` as a boolean, `evidenceBar` and `verify`. A rotation includes a repeat object with the repeated item ids and ordered areas. A packet without a repeat line prints `repeat: null`. When configured, the result also includes `protectedFiles` and `baselineSkips`. A `trials:` line appears as a `trials` object keyed by item id, such as `{"inspect":8}`, an `isolate:` line appears as an `isolate` array holding its item ids, and `verify from: pinned` appears as `"verifyFrom":"pinned"`. None of those three keys is printed when its line is absent. It includes `failureCap` only when `loop.md` sets a value other than the default of 3. A declared `final verify:` line appears as `finalVerify`, and `scope:` lines appear as a `scopes` object keyed by item id, such as `{"inspect":["src/a.cjs","docs"]}`. Neither key is printed when its line is absent.

### Invalid Output

A contract failure prints `ok: false` with an `errors` array and exits 1. An empty or whitespace-only verify produces `loop.md item "<id>" has an empty verify value ""`. A command the runner recognizes as always true produces `loop.md item "<id>" has an always-true verify command "<command>"`. A missing or unreadable protected file produces `protected file "<path>" is missing or unreadable`, while a directory produces `protected path "<path>" is not a file`. The parser also rejects empty, duplicate or absolute protected paths, a protected line with a pipe, an invalid `failure cap`, a `baseline: skip` with no known item or reason, and the existing table, dependency, repeat and shape errors.

A bad `trials:` line is refused with `loop.md trials line must use "trials: <id> <n>" with a run count`, an id named twice with `loop.md trials line names item id "<id>" more than once`, an unknown id with `loop.md trials line names unknown item id "<id>"`, a missing count with `loop.md trials line for "<id>" must include a run count`, a count outside 4 to 20 with `loop.md trials line for "<id>" must use a run count from 4 to 20`, a read-only item with `loop.md trials line names read-only item "<id>"`, and an item its `baseline: skip` line excludes with `loop.md trials line names item "<id>" that its baseline skip excludes`. A second `isolate:` line is refused with `loop.md may contain only one isolate line`, an empty id list with `loop.md isolate line must use "isolate: <id>, <id>" with at least one item id`, an unknown id with `loop.md isolate line names unknown item id "<id>"`, an id named twice with `loop.md isolate line names item id "<id>" more than once`, and a read-only item with `loop.md isolate line names read-only item "<id>"`. A second `verify from:` line is refused with `loop.md may contain only one verify from line`, a value other than `pinned` with `loop.md verify from must be "verify from: pinned"`, pinned mode with no `protected:` line with `loop.md verify from: pinned requires a protected line`, and a mutating verify that does not read the store with `loop.md item "<id>" verify must reference $LOOP_PINNED_DIR in pinned mode`.

A state log failure prints the same `ok: false` shape and exits 1. `check` refuses a line that is not valid JSON with `loop-state.jsonl contains invalid JSON on line <n>`, a symlinked state file with `loop-state.jsonl must be a regular file, not a symlink`, and any other non-regular path with `loop-state.jsonl must be a regular file`. A rollback row whose target line changed is refused with `loop-state.jsonl line <n> rolls back line <m>, whose text no longer matches its recorded sha256`, and a target line that is gone is refused with `loop-state.jsonl line <n> rolls back line <m>, which is missing`. The hash check runs only once the contract itself is valid.

### Exit Codes

The command exits 0 for a valid contract, 1 when a contract rule fails and 2 for a usage error. Usage errors include an unknown subcommand, a missing `--packet` value, a packet path that is not a directory, a packet without `goal.md` or `loop.md`, and an unknown flag. The check reads no state rows for progress, readiness or findings, so a state row never changes the contract result. The superseded-line hash check still runs after a valid contract and refuses the command when the log fails it.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements contract parsing, error collection and the check exit codes. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the check output and the exit code contract. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers valid output, every contract refusal and every usage exit code. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/check-contract-shapes.md` | Manual playbook | Checks valid and invalid loop contract shapes end to end. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/check-command.md`

Related references:
- [next-command.md](next-command.md) - The first command after a passing check.
- [goal-loop-decision.md](../loop-contract/goal-loop-decision.md) - The goal row the check validates.
