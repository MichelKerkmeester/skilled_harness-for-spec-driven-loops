---
title: "Implementation Plan: Phase 4: runner-signal-handler"
description: "Adds a scoped SIGTERM and SIGHUP handler to the runner that ends the child group, writes a runner-killed record and releases the lease, with a spawn-and-signal test."
trigger_phrases:
  - "runner signal handler plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: runner-signal-handler

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22+ |
| **Framework** | The bots runner and run control |
| **Storage** | Run records and the lease file in the state root |
| **Testing** | vitest with a spawned runner |

### Overview
The runner registers two handlers when a run starts. A signal ends the child group with a bounded grace, writes one terminal record and releases the lease, then exits. The drain treats the new reason as no-retry.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The 001 merge is in this worktree's base
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0
- [ ] The chosen grace is recorded in implementation-summary.md
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Scoped signal handler with one guarded terminal write

### Key Components
- **`runner.ts`**: Owns the handler for the life of one run
- **`run-control.ts`**: Signals a process group, already used by the stop verb

### Data Flow
The OS signals the runner, the handler signals the child group, waits the grace, writes the record under the record lock, releases the lease and exits.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes a reported finding (rank 4 of the research), so the addendum lists every surface that reads a terminal reason or the lease.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `runner.ts` terminal write | Writes the one terminal record of a run | update | `npx vitest run --no-coverage tests/runner-kill.vitest.ts` |
| `request-drain.ts` routeOutcome | Routes a failed reason | update | `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` |
| Status and the screen | Show a run's reason as text | unchanged | They print the reason string; no enum to extend |
| Orphan recovery | Reclaims a lease a dead run left | unchanged | `npx vitest run --no-coverage tests/orphan-recovery.vitest.ts` still passes |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and reads how the stop verb signals a group. Implementation writes the failing spawn test, adds the handler and the reason, then the routing row. Verification runs the whole runtime suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The terminal write guard and the routing row | vitest |
| Integration | A spawned runner with a slow child, signalled mid-run | vitest with child_process |
| Manual | A live schedule reinstall mid-run on macOS, optional | The bots CLI |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 001 merged | Internal | Yellow until merged | The routing row has no table |
| POSIX signals in Node | External | Green | None on macOS and Linux |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A run that ends normally records runner-killed, or the chat CLI stops differently.
- **Procedure**: Revert the phase merge commit; line 89 then expects unknown again.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 001, 002 and 003 merged | Implementation |
| Implementation | Setup's baselines and failing tests | Verification |
| Verification | Implementation | The review item of this phase |
<!-- /ANCHOR:phase-deps -->
