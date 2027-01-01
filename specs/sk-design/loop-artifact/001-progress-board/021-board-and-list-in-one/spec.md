---
title: "Feature Specification: Phase 21: board-and-list-in-one"
description: "Board and List become one view, an item shows its spec folder as a file tree, and the graph shows how phases connect."
trigger_phrases:
  - "board and list in one"
  - "phase 21 board and list in one"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 21: board-and-list-in-one

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `worktrees/837-board-and-list-in-one` |
| **Parent Spec** | ../spec.md |
| **Phase** | 21 of 21 |
| **Predecessor** | 020-one-question-in-the-same-words |
| **Successor** | None |
| **Handoff Criteria** | The operator saw the pictures and said yes to the push |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 21** of the progress board specification.

**Scope Boundary**: what a board shows and how it is laid out. How a board is asked for, built and published stays.

**Dependencies**:
- 020-one-question-in-the-same-words

**Deliverables**:
- One view Board with a switch between cards and a list
- The folder name as caption and the description as the larger text, the same in every state
- The file tree of a spec folder, and its documents on the local page
- A graph that draws the phase a spec names before it
- Before and after cards in a grid
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The operator read two boards and named five faults. Cards under Done had grey headings, and the folder name stood where the description belongs. Board and List were two views of the same items. An item named its spec folder but did not show what is in it. Before and after cards stretched over a wide screen. The graph showed loose boxes for a packet of phases, because it drew links from loop tables only.

### Purpose
A reader sees on one page what a phase is about, which files it holds and how it connects to the others.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
readBoard() of records.cjs over the parent packet, items with a link to another phase
before: items 21 linked 0
after:  items 21 linked 20
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Cards, list rows, overview rows, graph nodes and the detail panel
- The fields `from` and `trees` of the board data
- The document texts in the local page

### Out of Scope
- Document texts on a live page - the operator chose "Local pages only"
- A link that decides a state - only a loop table says what an item waits for

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/` | Modify | The views and parts, with the list moved to the organisms and a new part for files |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/` | Modify | The new fields, the document texts and their tests |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/` | Modify | Feature catalog |
| `.skilled/skills/sk-design/` | Modify | The texts that named five views |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | A document text never stands in a live page or an `--out` page | The case in `board.test.cjs` passes |
| REQ-002 | A document that holds a secret stays out of the local page, and no document stops a build | The cases in `board.test.cjs` pass |
| REQ-003 | A link named in a spec never changes a state | The case in `records.test.cjs` passes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-004 | Board shows cards or a list, and the old address `#list` still opens the list | Pictures of both, and a run of the address |
| REQ-005 | Caption and description have the same colours in every state | Pictures in dark and light |
| REQ-006 | A press on a file opens its text in the panel of the local page | A run on a real packet |
| REQ-007 | The graph draws the phases of this packet as one connected picture, and no wire runs through a node | A measurement over the drawn page |
| REQ-008 | A wide screen shows two or more before and after cards beside each other | A picture at 2560 px |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The operator approves the pictures
- **SC-002**: All board tests pass
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A document carries a secret into the page | High | Texts stand in the local page only, and the scan leaves out a document that holds a key, token or password |
| Risk | A large packet makes a heavy page | Medium | Limits per file, per folder and for the whole board |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---


