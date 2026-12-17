---
title: "Implementation Plan: Phase 2: recovery-decider-and-retry-ladder"
description: "Add a pure quota recovery decider with a delay ladder and a bounded wait-until-reset, and wire it into the fan-out pool's retry path and the wait checkpoint, proven by decision-table tests and a fake-clock pool test."
trigger_phrases:
  - "recovery decider and retry ladder plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: recovery-decider-and-retry-ladder

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS |
| **Framework** | None |
| **Storage** | The existing wait checkpoint JSON file |
| **Testing** | Vitest with fake timers |

### Overview
A new `quota-recovery.cjs` holds `decideQuotaAction` and the ladder constants. The pool asks it before requeueing a quota-family failure and delays the requeue by its verdict, and `fanout-run.cjs` runs the wait branch through the existing wait checkpoint. Decision-table tests and a fake-clock pool test prove it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Phase 001's handoff check passed

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npx vitest run tests/unit/quota-recovery.vitest.ts tests/unit/fanout-pool.vitest.ts tests/unit/fanout-run.vitest.ts` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pure decision table

### Key Components
- **`decideQuotaAction`**: maps class, reset time and registry to one verdict; without it the pool has no way to tell a later retry from a final failure.
- **Pool delay**: a per-lineage not-before time checked before the dequeue, so a waiting lineage frees its slot.

### Data Flow
A failed lineage's classification goes to `decideQuotaAction`. `retry_after_delay` sets a not-before time and requeues. `wait_until_reset` writes a wait checkpoint and requeues after it expires. `reroute` hands the target to phase 003's caller. `fail` settles the lineage with the reason.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `fanout-pool.cjs` retry path | Requeues retryable failures at once | update | Fake-clock test in `fanout-pool.vitest.ts` |
| `buildWaitCheckpoint` / `waitUntilCheckpointExpires` | Run-level wait | reused, unchanged | `rg -n 'buildWaitCheckpoint' scripts/fanout-run.cjs` shows the new caller |
| `retry_scheduled` ledger event | Records each retry | update, two new fields | Event shape test |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the pool retry path and the wait checkpoint helpers and records the pool suite baseline. Implementation adds `quota-recovery.cjs`, delays the requeue in `fanout-pool.cjs` and routes the wait branch through `fanout-run.cjs`. Verification runs one test per decision row, the fake-clock pool test and the existing fan-out suites. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Every row of the decision table | Vitest table test |
| Integration | Delayed requeue in the pool | Vitest fake timers in `fanout-pool.vitest.ts` |
| Manual | One scripted 429 lineage and its ledger | Terminal and `rg retry_scheduled` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 001 class and `reset_at` | Internal | Yellow | No quota failure becomes retryable |
| Wait checkpoint helpers in `fanout-run.cjs` | Internal | Green | The wait branch needs its own timer |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A run stalls on a delayed requeue, or the fan-out suites fail.
- **Procedure**: Revert the phase commit; the pool returns to its immediate requeue and phase 001's class still classifies.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 001 verification | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 003 |
<!-- /ANCHOR:phase-deps -->

---
