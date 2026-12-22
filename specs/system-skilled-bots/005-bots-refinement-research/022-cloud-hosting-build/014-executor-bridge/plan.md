---
title: "Implementation Plan: Phase 14: executor-bridge"
description: "A registered machine that claims ready runs from the shared state service over an outbound connection and runs them locally."
trigger_phrases:
  - "executor bridge plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 14: executor-bridge

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, the Node CLI, the 013 service |
| **Framework** | The dispatch path and the 013 lease API |
| **Storage** | The bridge token in the vault; ready runs and records in the 013 service |
| **Testing** | vitest with an in-process service, a simulated second machine and fake executors |

### Overview
A shared-mode fire for a `runOn: any` bot enqueues a ready run. The bridge long-polls, claims with a fenced lease, runs through the existing dispatch and reports the record with its token.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] 013 is merged. Evidence: 013 is on main.
- [x] The baseline vitest count is recorded in `goal.md`. Evidence: goal log row `Baseline`.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
An outbound worker that pulls fenced work from a control plane.

### Key Components
- **`bridge.ts`**: Register, poll, claim, run, report
- **Service queue**: Ready runs and claims
- **`bridge` job**: Kept alive

### Data Flow
Fire to ready queue to bridge claim with fence to local dispatch to record report with fence.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| 013 lease API | Leases and fenced writes | gains a ready queue | The shared-lease suite prints 0 failed |
| 012 owner namespaces | Per-owner credentials | applied on the bridge machine too | The team-roles suite prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds pairing, the queue, the bridge loop and the job. Verification runs the lost-bridge case and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Integration | Pair, claim, run, report, lost bridge | vitest with an in-process service |
| Golden | Bridge units | vitest and the CI systemd job |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 013 merged | Internal | Planned | No service to claim from |
| A second machine | External | Operator action OA12 | Only live use waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An ordinary bot runs somewhere else.
- **Procedure**: Revert with `git revert <sha>`; without `runOn: any` nothing is queued.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 013 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 015-own-run-sandboxes |
<!-- /ANCHOR:phase-deps -->

---
