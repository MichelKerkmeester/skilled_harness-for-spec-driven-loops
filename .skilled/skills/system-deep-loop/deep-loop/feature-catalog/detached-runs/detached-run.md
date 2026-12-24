---
title: "Detached run command"
description: "Starts, reads, stops and hands over a loop led by a process of its own."
trigger_phrases:
  - "Detached run command"
  - "detached.cjs start"
  - "detached loop run"
  - "run a loop detached"
version: 1.0.0.0
---

# Detached run command (detached.cjs)

## 1. OVERVIEW

Starts, reads, stops and hands over a loop led by a process of its own.

`detached.cjs` is the command line of a detached run. It starts the driver that leads the loop beside the chat, reads the run state, stops the run and prints the note line a later session uses to find it again. It never dispatches loop items itself. The driver leads the loop and records only through `loop.cjs`.

---

## 2. HOW IT WORKS

### Start

`start --packet <dir> --model <id> --allow-unattended "<the operator's words>"` takes `--lead one|fresh`, `--effort <level>` and `--max-hours <n>` as options. It refuses with exit 1 when `loop.cjs status` does not exit 0 for the packet, when the stop is not `continue`, when the state log has no `rebind` row, when a detached run for the packet is alive already or when `STOP` exists. `--allow-unattended` is required and a missing value exits 2, because the lead runs without permission prompts and the operator has to say yes to that in their own words. `--max-hours` defaults to 48 and the round cap stays the one the loop recorded.

A start spawns the driver with its own session and group, passes only `HOME USER LOGNAME PATH SHELL TMPDIR LANG` from the parent and returns at once. It prints `{ok, pid, startToken, packet, lead, model, statusFile, noteLine}`. The driver writes `driver.json` before `start` returns, so a reader right after a start never sees a gap.

### Status

`status --packet <dir>` prints `{state, pid, phase, wake, heartbeatAgeSeconds, loopStop, reason, startedAt, lead, model, session}` and exits 0 for every state. `state` is `alive` when the recorded process still leads the run, `dead` when it is gone, `reused` when the pid now belongs to a process that started at another time and `none` when no run was recorded. A pid alone does not prove identity, so every read compares the start time of the process under the recorded pid with the recorded start time.

### Stop and note line

`stop --packet <dir>` makes `STOP`, waits up to the grace and then signals the process group only when the start time still matches. `note-line --packet <dir>` prints the one plain line that enters a handoff note under `Running workers:` and exits 1 when no run is recorded.

### Lead forms

`--lead one` wakes one conversation by id for the whole loop, because the work needs a memory of what was tried. `--lead fresh` starts a new conversation each round, because all it knows stands in the packet. Version one supports the lead `claude-code` only and refuses another kind with exit 2. The items of the loop keep their own executors from `loop.md`.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | Script | Implements `start`, `status`, `stop` and `note-line` with their refusals and exit codes. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Script | Holds the shared reads: the run file paths, the start token rule and the status computation. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Script | The driver that wakes the lead, writes the run files and takes the end phases. |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Contract | Documents the command line, the run files, the end phases and the handover. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/loop-lock.ts` | Script | Owns the `processStartToken` rule the start time comparison follows. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/start-detached-and-hand-over.md` | Manual playbook | Starts a detached run on a fixture packet and hands the parent over. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/find-detached-run-again.md` | Manual playbook | Finds a running detached run again from its note line. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/stop-detached-run.md` | Manual playbook | Stops a detached run and reads how it ended. |

---

## 4. SOURCE METADATA

- Group: Detached runs
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `detached-runs/detached-run.md`

Related references:
- [detached-stop-guard.md](../safety-guards/detached-stop-guard.md) - The guard that stops the run without signalling a reused pid.
- [status-command.md](../runner-commands/status-command.md) - The loop status read a start refusal leans on.
