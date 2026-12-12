---
title: "Implementation Plan: Phase 11: schedule-and-queue-guards"
description: "Writes one ADR per guard, then adds an opt-in misfire policy, a claim race fix and an opt-in stuck-loop judge, each test-first."
trigger_phrases:
  - "schedule and queue guards plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 11: schedule-and-queue-guards

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22+ |
| **Framework** | The bots slot accounting, request queue and runner |
| **Storage** | Claim sidecars and run records in the state root |
| **Testing** | vitest with fake clocks and planted sidecars |

### Overview
Each guard starts with its ADR. The misfire policy reads lateness the runner already records. The claim fix changes who deletes a sidecar and what ages a bare claim. The judge counts identical tool errors in the child's output and ends the run past its threshold.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The wave 3 merges are in this worktree's base
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0
- [ ] ADR-001 to ADR-003 are Accepted
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Opt-in guards behind named refusal reasons

### Key Components
- **`slot-accounting.ts`**: Knows how late a fire is
- **`request-queue.ts`**: Owns claims and sidecars
- **`runner.ts`**: Watches the child's output

### Data Flow
A fire is classed by lateness and refused when the policy says so; a claim writes and removes only its own sidecar; the runner counts repeated errors and ends the run past the threshold.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and writes the three ADRs. Implementation adds each guard behind a failing test. Verification runs the whole runtime suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Lateness policy; error repeat counting | vitest with fake clocks |
| Integration | Two claimers on a planted dead sidecar | vitest |
| Manual | None needed | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The wave 3 merges | Internal | Yellow until merged | The judge reason has no routing row |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A fire that should run is refused, or a healthy run is ended.
- **Procedure**: Revert the phase merge commit; each guard is off without its key.
<!-- /ANCHOR:rollback -->
