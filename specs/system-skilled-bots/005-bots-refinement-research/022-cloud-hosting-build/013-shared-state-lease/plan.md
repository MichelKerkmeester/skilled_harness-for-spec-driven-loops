---
title: "Implementation Plan: Phase 13: shared-state-lease"
description: "An optional shared lease service with compare-and-swap and fence tokens, used by the runner only in shared mode."
trigger_phrases:
  - "shared state lease plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 13: shared-state-lease

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript, `node:http`, `better-sqlite3` (already a runtime dependency) |
| **Framework** | None beyond the runner's lease seam |
| **Storage** | One SQLite file for leases and fence counters |
| **Testing** | vitest with an in-process service, two clients and a fake clock |

### Overview
The service keeps one row per bot lease with holder, term end and fence token. Acquire is a compare-and-swap in one transaction. The runner client acquires, renews on a timer and passes the token on every state write, which the service checks.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] 012 is merged. Evidence: 012 reads Complete and is on main.
- [x] The baseline vitest count is recorded in `goal.md`. Evidence: goal log row `Baseline`: whole suite recorded at `5c64308c0ec`, which lacks this phase: 3,294 passed, 1 skipped, 0 failed. It was not run by this phase's builder.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
- [x] The ADR below is Accepted. Evidence: the ADR reads Accepted.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Leased ownership with fencing tokens.

### Key Components
- **State service**: Acquire, renew, release, fenced write
- **Runner client**: Shared-mode lease and renew timer
- **Host file**: `state.mode`

### Data Flow
Fire to client acquire to compare-and-swap to run with token to fenced writes to release, or lapse and take-over with a higher token.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Pid lease in `atomic-state.ts` | Local lease | unchanged; used in local mode | `(cd $D && npx vitest run --no-coverage)` prints 0 failed |
| 005 host file | Name and role | gains `state.mode` | The host-deploy suite prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the schema, the service, the client and the mode switch. Verification runs the race test 100 times, the restart case and both suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Concurrency | Race, lapse, fence, restart | vitest with two clients and a fake clock |
| Regression | Local mode runner suite | vitest |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 012 merged | Internal | Planned | The research orders this after team use |
| A failover need | External | Operator action OA9 | Shared mode stays off |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Local mode changes, or the race test fails.
- **Procedure**: Revert with `git revert <sha>`; local mode is the default and needs no service.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 012 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 014-executor-bridge |
<!-- /ANCHOR:phase-deps -->

---

<!-- ANCHOR:dependency-graph -->
## L3: DEPENDENCY GRAPH

```
schema.sql ──► server.ts ──► shared-lease.ts ──► runner mode switch
                  │
                  └──► fenced writes
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|-----------|------------|----------|--------|
| schema.sql | None | Tables | server.ts |
| server.ts | schema.sql | Lease API | shared-lease.ts |
| shared-lease.ts | server.ts | Client and renew | Runner switch |
| Runner switch | shared-lease.ts | Shared mode | None |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Schema and compare-and-swap** - 3 days - CRITICAL
2. **Fenced writes** - 3 days - CRITICAL
3. **Client, renew and switch** - 3 days - CRITICAL

**Total Critical Path**: About 9 working days

**Parallel Opportunities**:
- The ARCHITECTURE.md section can be written while the client is built
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|-----------|-------------|------------------|--------|
| M1 | Service answers | Acquire and release work | Race test passes | After the service task |
| M2 | Fencing works | A stale write is refused | Fence test passes | After the fenced-write task |
| M3 | Ready to merge | All criteria Met | Both suites 0 failed | Verification |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

### ADR-001: A SQLite lease service on the existing dependency

**Status**: Accepted

**Context**: Two hosts need one source of truth for leases, with fencing, on a single small VM.

**Decision**: A small HTTP service over SQLite with compare-and-swap in one transaction and a growing fence token, run on the VM.

**Consequences**:
- No new dependency; `better-sqlite3` is already in the runtime
- One service is a single point of failure, so shared mode refuses fires when it is down and local mode stays available

**Alternatives Rejected**:
- Postgres or etcd: another service to run and secure for one or two hosts
- Syncing the state root: eliminated by the research, since it copies per-host trust facts and leaves pid leases local

---

## L3: AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own worktree, `*-r022-013`, never in the coordinator's checkout.
2. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
3. Confirm every phase in the Setup row of L2: PHASE DEPENDENCIES has merged.
4. Confirm no task needs a real account, VM or spend; each external surface has its fake.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change; note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-SAFE | Never add a bypass or skip-permission flag to any executor command |

### Status Reporting Format
One line per task in `goal.md` section 4: the task id, Done or Blocked, and the verify command's observed output.

### Blocked Task Protocol
A task that needs an operator action is marked `[B]` with the action's id from the parent spec (for example OA10), its fake-backed part is finished, and the phase reports the block instead of working around it.

---
