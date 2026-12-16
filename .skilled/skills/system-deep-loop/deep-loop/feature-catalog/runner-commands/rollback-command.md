---
title: "Rollback command"
description: "Takes back one verified row so a loop can reopen without editing its state log."
trigger_phrases:
  - "Rollback command"
  - "loop.cjs rollback"
  - "supersede a verified row"
  - "reopen a done loop"
version: 1.0.1.0
---

# Rollback command (loop.cjs rollback)

## 1. OVERVIEW

Takes back one verified row so a loop can reopen without editing its state log.

`rollback` appends one `kind: "rollback"` row that supersedes a verified work row or a passed final row. It changes how the log reads, never the worktree, so the files the verify approved are left as they are. Every runner command treats the superseded line as no work: the unit returns to open, the loop returns to `continue`, and `next` offers the unit again. Run it when a verified row turns out wrong, including after a failed final verify.

---

## 2. HOW IT WORKS

### When To Run It

Run `rollback --packet <dir> --line <n> --reason <text>`, where `--line` is the 1-based physical line of `loop-state.jsonl` that holds the row to take back. The command accepts a rollback at any stop, including `done`, because reopening a finished loop is its purpose.

Only a verified work row or a passed final row may be superseded, and never one that another rollback already names. A failed, repaired, baseline, rebind, started or rollback row is refused, because the failure cap and the baseline guard count those rows and a rollback would erase the evidence they carry.

### What It Writes

The command appends one row with `ts`, `packet_path`, `worktree`, `kind` set to `rollback`, `supersedes_line`, `supersedes_sha256`, `item`, `area`, `reason` and `contract`. A rollback of a final row names no unit, so its `item` and `area` are `null`. `supersedes_sha256` is the SHA-256 of the target line's physical text, so a later reader can prove the line it takes back has not changed. For the readers that follow a unit's latest row, the rollback row stands as that unit's latest row. Rows of the unit before the rollback no longer make it verified or failed, while its failed rows still count toward the failure cap.

### Effect On The Loop

After a verified work row is rolled back, `status` reports `continue`, the unit appears in `open_items`, and `next` offers it again. An item whose history holds an earlier failed row is still offered, so a wrong pass can be retried rather than capped. Rolling back a passed final row reopens only the final gate: `status` reports `continue` with the reason that the final verify has not passed, and the next `next` reruns the declared command.

### Refusals

A successful rollback exits 0 and prints the row. A target refusal exits 1 with an `ok: false` errors array that begins `rollback refuses line <n>:`. The reasons name a line past the end of the log, a blank line, an already superseded line, a row kind that cannot be taken back and a final row that is not passed. A usage error exits 2: a missing or non-positive `--line`, and a missing or empty `--reason`.

If a hand edit changes a superseded line so it no longer hashes to its recorded value, every runner command that reads the log refuses it with `loop-state.jsonl line <n> rolls back line <m>, whose text no longer matches its recorded sha256`, or names the line as missing. Each refusal leaves the state file unchanged.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the rollback target rules, the superseded line set and the written row. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the rollback row, the superseded line hash and the reading rules. |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Skill | Names `rollback` at the close as the way to reopen a verified row that turns out wrong, including after a failed final verify. |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Presentation | Names `rollback` in the Final Verify Failed repair line. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers reopening a done list loop, an item with an earlier failure, a passed final row, every refused target and a hand-edited superseded line. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Manual playbook | Checks the stop a reopened loop reports after a rollback. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/rollback-command.md`

Related references:
- [status-command.md](status-command.md) - The command that reports the reopened stop.
- [stop-values.md](stop-values.md) - The stop order a rollback moves back to `continue`.
- [record-command.md](record-command.md) - The verified row a rollback takes back.
- [rebind-command.md](rebind-command.md) - The other log row that changes how existing rows read.
