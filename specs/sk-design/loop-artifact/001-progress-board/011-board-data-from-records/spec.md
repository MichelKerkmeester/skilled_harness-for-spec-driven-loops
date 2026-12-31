---
title: "Feature Specification: Phase 11: board-data-from-records"
description: "The board cannot read many real phases and asks for a hand-written note per item. This phase lets the records speak, so an agent writes nothing to get a right board."
trigger_phrases:
  - "board data from records"
  - "phase 11 board data from records"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: board-data-from-records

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
| **Phase** | 11 of 15 |
| **Predecessor** | 010-board-redesign |
| **Successor** | 012-board-design-system |
| **Handoff Criteria** | The reader gives the right state for every phase of the test packet and needs no note |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the progress board specification.

**Scope Boundary**: `records.cjs`, the note rule in `board.cjs` and their tests. The look stays as it is.

**Dependencies**:
- 010-board-redesign, for the fields the page shows

**Deliverables**:
- One data object with state, reason, order, agents, parts, dates and paths, all from the records
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
On a packet of 159 phases the reader finds 495 items, calls 248 of them unknown and stops the build until 123 notes are written by hand. That is where the tokens go, because an agent must open each phase to write its note.

### Purpose
Any packet gives a right and complete board without a single hand-written note.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
readBoard() on a packet of 159 phases, 2026-12-31
495 items { unknown: 248, review: 14, done: 33, open: 124, running: 76 } need a note: 123
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read the status texts that real specs use, such as `Done: closed on ...`, `Landed in ...`, `Superseded: ...` and `Withdrawn ...`
- Take the note of an item from its own records when nobody wrote one, and make a written note optional
- Show a child phase of a phase as a part of it, so 159 phases stay 159 cards
- Read what an item waits for, from the loop table and the phase table
- Read the agents with model, effort and command line from the loop table and the run records, and name nothing the records do not hold

### Out of Scope
- Guessing a state - a record that says nothing stays unknown and says why
- A change to the records of any packet - the board only reads

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Modify | States, reasons, order, parts and agents |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Modify | A missing note no longer stops a build |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/records.test.cjs` | Modify | One case per cause |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | A status text that names an outcome gives that state | On the test packet at most 5 of 159 phases are unknown, and each one says why |
| REQ-002 | A packet without notes builds | `board.cjs build` exits 0 with an empty notes file |
| REQ-003 | The board never says more than the record | Every existing case that guards a false `done` still passes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-004 | An item carries what it waits for, its parts and its agents when a record holds them | One case per field in `records.test.cjs` |
| REQ-005 | Reading stays quick | The test packet reads in under 2 seconds |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The count of phases that need a hand-written note is 0, down from 123
- **SC-002**: The unknown count on the test packet is at most 5, down from 248 items
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A looser reading of a status calls open work done | High | A done phase still needs its ticked boxes or a verdict, else it is in review |
| Dependency | Agents are named in free text in many packets | Low | Only a table or a run record counts, free text is left out |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---


