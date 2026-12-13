---
title: "Check command"
description: "Validates goal.md, loop.md, verify commands and protected file declarations before work starts."
trigger_phrases:
  - "Check command"
  - "loop.cjs check"
  - "validate loop contract"
  - "loop check JSON"
version: 1.0.1.0
---

# Check command (loop.cjs check)

## 1. OVERVIEW

Validates goal.md, loop.md, verify commands and protected file declarations before work starts.

`check` is the read-only gate at the start of a loop. It reads `goal.md` and `loop.md`, applies the shape rules, checks each verify command and checks that every optional protected path resolves to a readable file. It does not read `loop-state.jsonl`.

---

## 2. HOW IT WORKS

### Valid Output

A valid packet prints `ok: true` with `shape`, `cap`, `items` and `repeat`. Each item carries `id`, `after`, `executor`, `mutates` as a boolean, `evidenceBar` and `verify`. A rotation includes a repeat object with the repeated item ids and ordered areas. A packet without a repeat line prints `repeat: null`. When configured, the result also includes `protectedFiles` and `baselineSkips`. It includes `failureCap` only when `loop.md` sets a value other than the default of 3.

### Invalid Output

A contract failure prints `ok: false` with an `errors` array and exits 1. An empty or whitespace-only verify produces `loop.md item "<id>" has an empty verify value ""`. A command the runner recognizes as always true produces `loop.md item "<id>" has an always-true verify command "<command>"`. A missing or unreadable protected file produces `protected file "<path>" is missing or unreadable`, while a directory produces `protected path "<path>" is not a file`. The parser also rejects empty, duplicate or absolute protected paths, a protected line with a pipe, an invalid `failure cap`, a `baseline: skip` with no known item or reason, and the existing table, dependency, repeat and shape errors.

### Exit Codes

The command exits 0 for a valid contract, 1 when a contract rule fails and 2 for a usage error. Usage errors include an unknown subcommand, a missing `--packet` value, a packet path that is not a directory, a packet without `goal.md` or `loop.md`, and an unknown flag. The check reads no state rows, so a state problem cannot block the initial contract check.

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
