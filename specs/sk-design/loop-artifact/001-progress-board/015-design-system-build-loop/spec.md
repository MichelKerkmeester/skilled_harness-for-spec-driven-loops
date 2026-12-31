---
title: "Feature Specification: Phase 15: design-system-build-loop"
description: "Phases 011 to 014 hang together and need many worker runs. This phase holds one bounded loop with outside checks, so the build runs by itself and stops when it is proven."
trigger_phrases:
  - "design system build loop"
  - "phase 15 design system build loop"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 15: design-system-build-loop

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 15 of 15 |
| **Predecessor** | 014-token-proof-and-docs |
| **Successor** | 016-readable-design-system |
| **Handoff Criteria** | `loop.cjs status` prints `"stop":"done"` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 15** of the progress board specification.

**Scope Boundary**: the loop table, its contract and its outside checks. The work itself belongs to phases 011 to 014.

**Dependencies**:
- The yes of the operator on this plan and on the page of 010-board-redesign
- The Vibe allowance, for Mistral 5 Flash

**Deliverables**:
- `loop.md`, `contract.md`, `check.cjs` and the loop log
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Four phases build on each other. Without one table a session would ask at each step, and a worker would judge its own work.

### Purpose
One start builds phases 011 to 014 to their proof without a question in between.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
node check.cjs states, on the code of 2026-12-31
7 passed, 17 faults
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Keep one table with order, worker and check per item
- Fix the data, the output of the one command and the limits in `contract.md`
- Check from outside with 160 invented phases, a real browser and the real loop runner

### Out of Scope
- A push - it needs the yes of the operator
- A change to a check during the build - only the operator can approve that

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/loop.md` | Create | The work table |
| `specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/contract.md` | Create | What the workers build |
| `specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs` | Create | The outside checks |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | Every check fails on the code from before the build | The baseline row of each item shows exit 1 |
| REQ-002 | Every item ends verified by the runner | `loop.cjs status` prints `"stop":"done"` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-003 | The lead asks nothing between start and end | The log of `goal.md` holds each choice the lead made |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: All items are verified within three rounds
- **SC-002**: Nothing left this machine without a yes
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | The Vibe allowance runs out | Med | The loop waits and goes on where it stopped. No other model takes over without a word of the operator |
| Risk | A worker builds more than the contract asks | Med | The size limits and one trimming round |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---


