---
title: "Feature Specification: Phase 13: shared-state-lease"
description: "Leases are reclaimed by local pid and state never syncs, so two hosts cannot coordinate one bot: failover would double-fire or lose questions. This phase adds an optional shared state service with a compare-and-swap lease and fence tokens, off until a failover need is named."
trigger_phrases:
  - "shared state lease"
  - "phase 13 shared state lease"
  - "shared state service lease fencing"
  - "compare and swap run lease"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core + level2-verify + level3-arch | v2.4 -->
# Feature Specification: Phase 13: shared-state-lease

<!-- SPECKIT_LEVEL: 3 -->


---

## EXECUTIVE SUMMARY

Leases are pid-local and state never syncs, so two hosts cannot share a bot. An optional SQLite-backed service holds leases by compare-and-swap with fence tokens, and the runner uses it only in shared mode. A race test with two simulated hosts and a fence test with a lapsed holder show one run at a time and no stale write.

**Key Decisions**: SQLite service on the existing dependency; local mode stays the default

**Critical Dependencies**: A failover need or a remote-first team (OA9)

---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 15 |
| **Predecessor** | 012-team-roles |
| **Successor** | 014-executor-bridge |
| **Handoff Criteria** | Two simulated hosts against the shared state service never run one bot at once, and a stale holder's write is refused by its fence token |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 11 (the shared state half) of the cloud hosting research (wave 4, effort L (3 to 6 weeks for rank 11 as a whole), risk High).

**Scope Boundary**: An optional shared state service with a compare-and-swap lease and fence tokens, and a client in the runner behind a host-level setting. Built default-off: the research starts this recommendation only on a named trigger, so the build ships switched off and the operator's decision (see the parent spec's operator actions) is what turns it on.

**Dependencies**:
- 012-team-roles (the research orders the control plane after team use)
- Turning it on waits for operator action OA9: a failover need or a remote-first team

**Deliverables**:
- A small state service (`runtime/state-service/`) on SQLite with lease acquire, renew and release by compare-and-swap
- A monotonically increasing fence token per lease, checked on every state write
- A runner client behind `state.mode: shared` in the host file, local mode unchanged
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A run lease is reclaimed when its local pid dies, and the state root never syncs between machines, so leases cannot coordinate two hosts. A bot enabled on two hosts fires twice, and failing a bot over from the VM to the Mac would either double-fire or strand the questions the first host holds.

### Purpose
An optional shared state service holds run leases by compare-and-swap with fence tokens, so any registered host can run a bot and a lost attempt is fenced at once.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ sed -n 155,165p .skilled/skills/system-deep-loop/runtime/lib/deep-loop/atomic-state.ts
    return null;
  } catch {
    return null;
  }
}

/** Owner-less (unreadable/corrupt) or dead-pid locks are the only ones eligible for reclaim. */
function isAppendLockReclaimable(owner: AppendLockOwnerToken | null): boolean {
  return owner === null || !processAlive(owner.pid);
}

```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a state service under `runtime/state-service/` on the existing `better-sqlite3` dependency, serving lease acquire, renew and release over HTTP on a configurable address with a per-host bearer token.
- Give each lease a 90 s term and a fence token that only grows; renew extends the term, and a lapsed lease can be taken by another host with a higher token.
- Check the fence token on every run state write through the service, refusing a write from a holder whose token is no longer current with `lease-fenced`.
- Add a runner client behind `state.mode: shared` in the host file under the state root; `local` stays the default and keeps the pid lease.

### Out of Scope
- Running another machine's work - phase 014.
- Syncing the whole state root - eliminated; only leases and run state writes go through the service.
- Turning shared mode on - operator action OA9.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/state-service/server.ts | Create | The lease service |
| .skilled/skills/system-skilled-bots/runtime/state-service/schema.sql | Create | Leases and fence counters |
| .skilled/skills/system-skilled-bots/runtime/lib/shared-lease.ts | Create | The runner client |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Modify | Pick the lease by `state.mode` |
| .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts | Modify | `state.mode` in the host file |
| .skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts | Create | Two simulated hosts, lapse, fence, restart |
| .skilled/skills/system-skilled-bots/ARCHITECTURE.md | Modify | Shared mode and its fence rule |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Two simulated hosts racing to acquire one bot's lease: exactly one wins, and the loser gets `lease-held` with the holder's host name. |
| REQ-002 | When the holder stops renewing, a second host acquires after 90 s with a higher fence token, and a write from the first host is then refused `lease-fenced`. |
| REQ-003 | With `state.mode` absent or `local`, the runner uses the pid lease exactly as today. |
| REQ-004 | A service restart keeps every lease and fence counter. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | A request without a valid host bearer token is refused 401. |
| REQ-006 | In shared mode with the service unreachable, a fire is refused `state-service-unavailable` and nothing runs. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: No interleaving of two simulated hosts runs one bot twice.
- **SC-002**: Local mode is byte-for-byte today's behaviour in the runner suite.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | A named failover need or remote-first team (OA9) | A new distributed system with nothing to coordinate | Built default-off: the research starts this recommendation only on a named trigger, so the build ships switched off and the operator's decision (see the parent spec's operator actions) is what turns it on. |
| Risk | Distributed-state bugs | High | Fence tokens on every write, a race test run 100 times, and local mode as the default |
<!-- /ANCHOR:risks -->

---


## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: Acquire and renew answer in under 50 ms on loopback at the 99th percentile, measured over 1,000 calls.

### Security
- **NFR-S01**: The service authenticates each host by its own bearer token and binds loopback unless the operator sets a tunnel address.

### Reliability
- **NFR-R01**: Leases and counters are in SQLite with WAL, and a restart loses none.

---

## 8. EDGE CASES

- Empty input: No bots registered: the service starts with empty tables.
- Maximum input: A thousand bots: acquire stays one indexed row update.
- Failure path: Clock skew between hosts: terms are counted on the service clock only.

---

## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|-----------|-------|----------|
| Scope | 18/25 | Files: 7, LOC: about 800, Systems: new service, runner, host file |
| Risk | 20/25 | Auth: Y, API: Y, Breaking: N with local default |
| Research | 10/20 | Lease and fence design from OpenMA |
| Multi-Agent | 6/15 | Workstreams: 2 |
| Coordination | 10/15 | Dependencies: 012, OA9 |
| **Total** | **64/100** | **Level 3** |

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---------|-------------|--------|------------|------------|
| R-001 | A stale holder writes after losing its lease | H | M | Fence token checked on every write |
| R-002 | The service becomes a single point of failure | M | M | Shared mode refuses fires when it is down; local mode is the fallback the operator can set back |
| R-003 | A race in acquire | H | L | One SQLite transaction per compare-and-swap; the race test runs 100 times |

---

## 11. USER STORIES

### US-001: Fail a bot over without a double fire (Priority: P0)

**As a** operator with a VM and a Mac, **I want** either machine to run a bot while only one ever runs it at a time, **so that** a dead VM does not stop my bots and a live one never runs them twice.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

### US-002: Fence a lost attempt (Priority: P1)

**As a** operator, **I want** a host that lost its lease to be refused at its next write, **so that** a half-finished run cannot overwrite the run that replaced it.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- Where does the service run: on the VM behind the tunnel, or on a third host? Decision: on the VM, loopback plus the named tunnel for the second host; 014 uses it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
