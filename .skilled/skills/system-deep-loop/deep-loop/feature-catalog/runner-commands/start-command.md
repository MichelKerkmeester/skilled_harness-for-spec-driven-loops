---
title: "Start command"
description: "Marks a ready unit as in flight before its executor is dispatched."
trigger_phrases:
  - "Start command"
  - "loop.cjs start"
  - "started row"
  - "in flight loop item"
version: 1.0.1.0
---

# Start command (loop.cjs start)

## 1. OVERVIEW

Marks a ready unit as in flight before its executor is dispatched.

`start` is the dispatch marker. The orchestrator calls it once for each item right before an assistant begins work, so a crash or an interrupted dispatch leaves a `kind: "started"` row instead of an untouched unit. The row carries no work status and moves neither progress nor the stop. `status` and `next` report every started unit that has no later work row as `in_flight`.

---

## 2. HOW IT WORKS

### When To Run It

Run `start` immediately before dispatching an item that `next` returned. Add `--area <name>` for a rotation repeat item. `--owner` names the executor and `--lease-ms` sets an advisory lease, defaulting to 600000.

The command accepts only a unit `record` would accept. The item must exist, a repeat item needs one of its declared areas, a non-repeat item refuses `--area`, and the unit must be ready now or have a latest row that is `failed` or `repaired`. A mutating item is refused while another ready mutating item is the open writer, and every start is refused at a `done`, `capped` or `no_progress` stop.

### What It Writes

The command appends one row with `started_at`, `packet_path`, `worktree`, `kind` set to `started`, `item`, `area`, `owner`, `lease_ms`, `takes_over` and `contract`. `owner` is null when `--owner` is absent. `takes_over` names the line of an earlier start of the same unit that has no work row after it, or null when the start is fresh, so a second start replaces the open one instead of leaving two. An item on the `isolate:` line also carries `workspace` with `path` and `live_fingerprint`. For it the command removes any earlier copy still on disk for the unit, copies the live tree's tracked and untracked files into a throwaway directory under the system temp directory, leaving out the packet's `loop-state.jsonl` and `.loop-pinned/`, and records the copied tree as `live_fingerprint`. The copy is made only after every refusal passes, so a refused start writes no row and leaves no directory behind, and `path` in the printed row is where the executor works instead of the live tree. The command prints the row it wrote, and the state log stays append-only.

### In Flight Reporting

`status` and `next` print `in_flight`, one entry per unit whose latest started row has no later work row. Each entry carries `item`, `area`, `owner`, `started_at`, `lease_ms` and `lease_expired`. The lease is advisory: an expired lease is reported so a resume can take over, and it never blocks the record that closes the unit. A `record` after the start clears the entry because its work row is later than the start. The resume step reports each entry as started, not recorded.

### Exit Codes

A successful start exits 0 and appends exactly one row. A refusal exits 1 with an `ok: false` errors array and leaves the state file unchanged. A usage error exits 2: a missing `--packet` or `--item` value, an unknown flag, or a `--lease-ms` that is not a positive integer.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the start guards, the started row and the in-flight reader. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the started row, its fields and the in-flight list. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Calls `start` in the dispatch step and reads `in_flight` on resume. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers the started row, its refusals, a takeover start and the in-flight list before and after a record. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md` | Manual playbook | Checks that a started unit is reported as started, not recorded, on resume. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/start-command.md`

Related references:
- [next-command.md](next-command.md) - The command that returns the item to start.
- [record-command.md](record-command.md) - The work row that clears the in-flight entry.
- [status-command.md](status-command.md) - The other command that prints `in_flight`.
