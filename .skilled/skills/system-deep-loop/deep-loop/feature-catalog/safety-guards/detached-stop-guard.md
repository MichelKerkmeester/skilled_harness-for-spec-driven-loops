---
title: "Detached stop guard"
description: "Stops a detached run by file first and signals its process group only when the start time still matches."
trigger_phrases:
  - "Detached stop guard"
  - "detached run stop"
  - "STOP file detached run"
  - "reused pid guard"
version: 1.0.1.0
---

# Detached stop guard (detached.cjs stop)

## 1. OVERVIEW

Stops a detached run by file first and signals its process group only when the start time still matches.

The stop guard keeps a stop from hitting the wrong process. A pid alone does not prove identity, because the operating system hands a dead process's pid to a later one. The guard therefore asks the driver to end by a file first and signals the process group only when the start time of the process under the recorded pid still matches the recorded start time. It never searches for a process by name.

---

## 2. HOW IT WORKS

### Stop by file first

`stop --packet <dir>` writes `STOP` under `<packet>/.detached/` and waits up to the grace, 60 seconds by default and `--grace-seconds <n>` when given. The driver reads the file at each check and ends its own child group on the way out. When the process is gone within the grace, the stop prints that the driver saw STOP and ended. It exits 0.

### Signal only on a matching start time

When the grace passes, the guard reads the start time of the process under the recorded pid and compares it with the recorded start time, from `driver.json` or, when no record may live, from `driver.claim`. A mismatch means the pid was reused, so the guard signals nothing, prints that the pid was reused and exits 0. A record with a missing or unreadable start time or a pgid that is not the pid is never signalled either: the guard writes `STOP` so a real driver ends by itself, says it cannot verify the process, names the file to remove when no run is alive and exits 1. Only a verified match sends TERM to the process group. The guard never searches for a process by name, so an unrelated process that happens to share a name is never hit.

### States a reader acts on

`status` reads `alive`, `dead`, `reused`, `unverified` or `none`. An `unverified` record lives but its identity cannot be proven, so nothing may be signalled and a start refuses while it lives. A receiver of a handoff note treats a start time mismatch as dead and starts a dead run again only when its status names no end phase. `start` refuses while a run is alive already and while `STOP` exists, so a second lead never starts beside a living one and a stopped run stays stopped until the file is removed.

### Workers in a session of their own

The driver ends its own child group on TERM or STOP. A worker that the lead started in a session of its own is not in that group, so the signal never reaches it. Such a worker watches `DEEP_LOOP_STOP_FILE`. The driver sets it to the path of `STOP` on every wake. The worker ends its own work when the file exists.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | Script | Implements `stop`: the STOP file, the grace wait and the TERM that follows only a matching start time. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Script | Implements `processStartToken`, `classifyRecordedProcess`, `classifyRecordedGroup` and the status computation that name `alive`, `dead`, `reused` and `unverified`. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/loop-lock.ts` | Script | Owns the `processStartToken` rule the start time comparison follows. |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Contract | Documents the stop guard, the end phases and the stop file watch. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/stop-detached-run.md` | Manual playbook | Stops a detached run by file and by signal and reads how each ended. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/detached-runs/reused-pid-reads-reused.md` | Manual playbook | Shows that a reused pid reads `reused` and is never signalled. |

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/detached-stop-guard.md`

Related references:
- [detached-run.md](../detached-runs/detached-run.md) - The command the guard belongs to.
- [state-binding.md](state-binding.md) - The binding rule every state row carries.
