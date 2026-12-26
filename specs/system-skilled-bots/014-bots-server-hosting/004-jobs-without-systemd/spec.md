---
title: "Feature Specification: Jobs without systemd"
description: "On Linux every schedule, listener and queue needs the systemd user manager, which a container does not have. This phase adds one small process that runs the same jobs, for hosts without systemd."
trigger_phrases:
  - "jobs without systemd"
  - "jobs without systemd spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Jobs without systemd

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-25 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 9 |
| **Predecessor** | 003-backup-and-restore |
| **Successor** | 005-docker-image |
| **Handoff Criteria** | All job kinds run under `bots host serve` in a plain container, and the systemd and launchd suites are unchanged and green |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Bots server hosting specification.

**Scope Boundary**: How installed jobs are started and kept running, with the locks a killed job leaves behind. What a job does, and every approval around it, stays as it is.

**Dependencies**:
- Phase 001, for the host check in a container

**Deliverables**:
- `bots host serve`, one process that runs the installed jobs
- Host check rows that give right advice without systemd
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A schedule on Linux becomes a systemd unit. A container has no systemd, so nobody can install a schedule or a chat listener there, and the host check gives a command that cannot work. Systemd inside a container needs wide rights that we do not want to give.

### Purpose
The same bots, installed with the same commands, run in a container that has no systemd and no extra rights.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ docker run node:22-bookworm sh -c 'which systemctl || echo no-systemctl'
no-systemctl

$ hostCheckSteps(...) in that container
host:linger failed: loginctl show-user did not answer (spawnSync loginctl ENOENT); fix: sudo loginctl enable-linger 'bots'
host:unit-env failed: the user manager's environment does not read; fix: turn linger on, then check systemctl --user show-environment answers
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a third answer to the calls the installer already makes for launchd and systemd, so install, enable, disable and remove stay one piece of code.
- Add `bots host serve`: read the installed jobs and run them by calendar, by interval, by waiting requests or all the time.
- Switch it on only by a setting in the environment, `SKILLED_BOTS_SCHEDULER=serve`, never by guessing.
- Replace the two host check rows that need systemd with one that asks whether this process lives.
- Give jobs one place for host settings such as a provider key, as `environment.d` does on a systemd server.
- Free the lock of a listener or a chain when its process is gone, also when another process got the same number.

### Out of Scope
- Replacing systemd or launchd on normal hosts - both work, start at boot and need no process of ours
- cron, s6 or systemd in the container - cron cannot keep a listener alive or watch the queue, s6 has no calendar and systemd needs wide rights
- New job kinds or new schedule words - the job document stays the one contract

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/serve-seams.ts` | Create | The installer's scheduler calls, answered through files |
| `.skilled/skills/system-skilled-bots/runtime/lib/serve.ts` | Create | The process: when to start, restart and stop each job |
| `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts` | Modify | `defaultSeams` picks the third form when the setting is on |
| `.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts` | Modify | The host check rows for this form |
| `.skilled/bin/bots.cjs` | Modify | `bots host serve` with `--check` |
| `.skilled/skills/system-skilled-bots/runtime/tests/serve.vitest.ts` | Create | Timing, restart, stop and job state with a fixed clock |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Modify | The third scheduler and why it exists |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel.ts` | Modify | The listener lock compares the start of the process, not its number alone |
| `.skilled/skills/system-skilled-bots/runtime/lib/chain.ts` | Modify | The same rule for the chain lock |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | All ten job kinds of the installer install, start, stop, hold and remove under this form |
| REQ-002 | A calendar job runs at the same minutes as its systemd timer, over a clock change of summer time included |
| REQ-003 | Fires missed while the process was down lead to one run per job, as `Persistent=true` gives on systemd |
| REQ-004 | A job starts with its document's environment, the time zone and one owner-only host settings file, and nothing else from the process. The metered key check reads that file too, so an unwanted key still refuses the install and the run |
| REQ-005 | Two of these processes on one account cannot run together, and one job never runs twice at once |
| REQ-006 | On SIGTERM every job is asked to stop and has ended before the process ends |
| REQ-009 | After a hard kill every listener, run and chain starts again without a hand, also when a new process has the number of the old one |
| REQ-010 | A calendar job follows the time zone set for the host, `bots host serve` prints that zone at the start and a zone that does not exist is refused |
| REQ-011 | When the process can no longer keep its time it ends with an error, so whatever started it can start it again |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | `bots host serve --check` exits 0 only while the process lives, keeps its time and can write its state. Otherwise it names which of the three failed |
| REQ-008 | Without the setting nothing changes on macOS or on a server with systemd |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: In a plain container a bot with a five minute schedule and the stub executor runs on time for one hour.
- **SC-002**: Killing a listener brings it back after its wait, and `bots status` shows the truth meanwhile.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | Our own scheduler has timing faults that systemd solved long ago | High | One table of cases feeds both forms, and the expected times come from `systemd-analyze calendar` |
| Risk | The process dies and all bots stop in silence | High | It ends with an error, the restart rule of phase 005 starts it again and `bots status` names it. A failed health check alone restarts nothing in plain Docker |
| Dependency | The job document holds all a job needs | A field would need a second source | The systemd form already lives from it alone |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: With no job installed the process waits and stays healthy.
- Maximum input: Many jobs due in one minute all start, each bounded by its own lease as today.
- Failure path: A job document that does not read is skipped, named in `bots status` and does not stop the others.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks. Decided here: a setting in the environment picks this form, because a guess could move a real server away from systemd.
<!-- /ANCHOR:questions -->
