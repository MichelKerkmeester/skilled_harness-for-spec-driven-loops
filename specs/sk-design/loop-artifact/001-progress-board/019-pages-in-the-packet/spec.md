---
title: "Feature Specification: Phase 19: pages-in-the-packet"
description: "The pages of a board stand in the specs root under long names, where a runtime without an artifact tool does not find them."
trigger_phrases:
  - "pages in the packet"
  - "phase 19 pages in the packet"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 19: pages-in-the-packet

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
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 19 of 20 |
| **Predecessor** | 018-cheap-updates |
| **Successor** | 020-one-question-in-the-same-words |
| **Handoff Criteria** | Every board has its page in its own spec folder, and no old page of it stays behind |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 19** of the progress board specification.

**Scope Boundary**: where the pages of a board stand, what they are called and who names them.

**Dependencies**:
- 018-cheap-updates

**Deliverables**:
- `board.html` and `board-live.html` in the folder that owns the board
- A build that takes the old pages of its board along
- A loop runner that leaves the new names out
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The pages of every board stood in the root of the `specs` folder, under names that carry the whole packet path. A runtime without an artifact tool had no page to look at, and nothing in the packet told it where one stood.

### Purpose
Every runtime finds the page of a board beside its spec.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs build --packet specs/board-loop
board: 1 of 2 done, page board--board-loop--overview.html in specs
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Place and names of the two pages, the links of the local page and the ignore lines
- Old pages of a board, removed by its next build or by `set --answer none`
- `show`, `status` and the `Board:` line name the local page
- The loop runner leaves the new names out

### Out of Scope
- Pages that git tracks - decision D6 of the parent keeps them out unless the operator says otherwise
- A page in every child phase - one board has one page, in the packet itself or in its parent

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Modify | Build, show, set and status |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Modify | The names, the old pages and the link base |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Modify | The ignore lines |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/` | Modify | Rules, reference and catalog |
| `.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/` | Modify | The place each scenario checks |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modify | The names it leaves out |
| `.skilled/commands/speckit/handoff.md` | Modify | The `Board:` line |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | The pages stand in the folder that owns the board | The test `two packets with the same last name build two different pages` reads `alpha/001-same/board.html` |
| REQ-002 | A rebuild marks no verified work stale | The test `a verified item whose scope holds the board pages stays verified after a refresh` passes |
| REQ-003 | A file that is not a page of this board stays | The test `a foreign target is never touched` passes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-004 | Old pages of a board go, those of another board stay | The test `a build and a none take the page of this board out of the specs root` passes |
| REQ-005 | `show` and `status` name the local page | The tests `without --out the answer becomes live` and `a live page behind the stored hash` pass |
| REQ-006 | The spec validator accepts a packet that holds the pages | `validate.sh --strict` prints `RESULT: PASSED` with both pages in this folder |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A reader who knows the packet knows the path of its page
- **SC-002**: All board tests pass
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | An isolated loop item makes its own `board.html` below `specs`, and the runner leaves it out | Low | The loop contract and the changelog name the two files |
| Risk | A build removes a page somebody else needs | Medium | Only a page with the mark of this board goes |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---


