---
title: "Feature Specification: Phase 4: runner-signal-handler"
description: "A reinstall, a bootout or a logout ends a running bot with no record until the next run reclaims the lease as unknown, and on macOS the detached executor keeps working unobserved until its deadline. This phase gives the runner a SIGTERM and SIGHUP handler that ends the child group, writes a runner-killed record and releases the lease."
trigger_phrases:
  - "runner signal handler"
  - "phase 4 runner signal handler"
  - "runner killed record"
  - "runner sigterm handler"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: runner-signal-handler

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 14 |
| **Predecessor** | 003-definition-checks |
| **Successor** | 005-listener-health-and-retention |
| **Handoff Criteria** | A SIGTERM to a running runner leaves a runner-killed record, no live child group and a released lease |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research rank 4, in build wave 2; effort M, risk medium.

**Scope Boundary**: The runner process only: its signal handler, the new terminal reason, the lease release and the kill test. The schedule installer and the systemd unit stay as they are.

**Dependencies**:
- Wave 2: builds after the wave 1 merges (001, 002, 003); 001's routing table gains the new reason as a no-retry row.

**Deliverables**:
- A SIGTERM and SIGHUP handler in the runner that signals the executor child group, waits a bounded grace and then kills it
- A `runner-killed` terminal record written before exit, and the lease released
- `runner-kill.vitest.ts` expecting `runner-killed` where it expected `unknown`, plus a spawn-and-signal test
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
No handler exists in `runtime/lib`: the only `process.on('SIG...')` calls are the CLI's chat and channel handlers (bots.cjs lines 1564 and 4188). A killed run is closed later, by whichever run next takes the lease, with reason `unknown`, and `runner-kill.vitest.ts` line 89 pins that value. The executor child runs in a process group of its own, and launchd kills only the job's own group, so on macOS the child keeps working until its deadline. On Linux the unit sets no `KillMode` and the default control-group kills every process, so only the missing record applies there.

### Purpose
A run ended by a signal is recorded as runner-killed at once, with no orphaned executor left working.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "process\.on\('SIG" .skilled/skills/system-skilled-bots/runtime/lib .skilled/skills/system-skilled-bots/scripts .skilled/bin/bots.cjs
.skilled/bin/bots.cjs:1564:  process.on('SIGTERM', onTerm);
.skilled/bin/bots.cjs:4188:  if (parsed.verb === 'chat' && typeof parsed.options.message === 'string') process.on('SIGTERM', onEarlyChatStop);
$ rg -n "'unknown'" .skilled/skills/system-skilled-bots/runtime/tests/runner-kill.vitest.ts
89:    expect(killed.value.record.exit).toMatchObject({ reason: 'unknown', class: 'environment' });
$ rg -n 'KillMode' .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts
(no output, exit 1)
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The empty KillMode search confirms the Linux unit relies on systemd's default control-group kill.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Register SIGTERM and SIGHUP handlers in the runner for the life of a run, and remove them when the run ends.
- On a signal, send SIGTERM to the executor child group, wait a bounded grace (proposed 10 s), then SIGKILL what remains.
- Write a terminal record with reason `runner-killed` and class `environment`, release the lease, and exit with the signal's conventional code.
- Add `runner-killed` to the drain's no-retry set, so a killed run is quarantined, not dispatched again.
- Update `runner-kill.vitest.ts` line 89 and add a test that spawns a runner, signals it and checks the record, the group and the lease.

### Out of Scope
- Changing launchd `AbandonProcessGroup` or the systemd `KillMode` - the handler makes the record right on both platforms without touching the job files
- A live check of a launchd bootout during a scheduled run - covered by the spawn test; a live reinstall is optional and listed as an operator check
- SIGKILL - it cannot be caught; the next run still reclaims the lease as before

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/runner.ts` | Modify | The signal handlers, the group kill and the terminal record |
| `$L/run-record.ts` | Modify | The runner-killed reason in the record schema |
| `$L/run-control.ts` | Modify | The group signal helper the handler calls, if the existing stop path does not fit |
| `$L/request-drain.ts` | Modify | runner-killed joins the no-retry set |
| `$R/tests/runner-kill.vitest.ts`, `$R/tests/request-queue.vitest.ts` | Modify | runner-killed expected; a spawn-and-signal case; a routing row |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A SIGTERM or SIGHUP during a run writes a terminal record with reason `runner-killed` before the process exits. |
| REQ-002 | The handler ends the executor child group: no process of that group is alive after the grace. |
| REQ-003 | The lease is released, so the next run takes it without the stale-lease path. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `routeOutcome` quarantines a `runner-killed` run. |
| REQ-005 | The handlers are removed when a run ends, so a long-lived CLI process does not keep them. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run --no-coverage tests/runner-kill.vitest.ts` prints 0 failed with line 89 expecting runner-killed and a spawn-and-signal case.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Wave 1's routing table in request-drain.ts | The new reason has no row to land in | Build after the 001 merge; the table test fails on an unlisted reason. |
| Risk | The handler races the child's own exit and writes two terminal records | Med | One terminal write guarded by the existing record lock; a test sends the signal while the child exits. |
| Risk | A handler left registered changes how the chat CLI stops | Low | Handlers are added at run start and removed at run end; the chat SIGTERM tests run in the suite. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The handler finishes its record and lease release within the grace plus 2 s.

### Security
- **NFR-S01**: The handler signals only the run's own child group, never a group id read from disk.

### Reliability
- **NFR-R01**: A second signal during the grace does not write a second record.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A signal before the executor child starts writes runner-killed with no group to end.
- Maximum input: A child that ignores SIGTERM is killed with SIGKILL after the grace.
- Failure path: A record write that fails still releases the lease and exits nonzero with one stderr line.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | About 300 LOC over 5 files |
| Risk | 14/25 | Process signals and a shared record write |
| Research | 6/20 | The orphan behavior is confirmed for macOS and refuted for Linux |
| **Total** | **30/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does a launchd bootout during a scheduled run SIGTERM the runner? Settled for the handler by the spawn test; a live reinstall on macOS is an optional operator check.
- How long a grace before SIGKILL? Proposed 10 s; the build records the value it chose in implementation-summary.md.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, rank 4
