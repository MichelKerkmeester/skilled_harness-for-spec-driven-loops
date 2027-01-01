---
title: "Feature Specification: Phase 18: cheap-updates"
description: "An update of a board costs an AI more calls and words than it needs. This phase cuts both and brings every caller to the same setup."
trigger_phrases:
  - "cheap updates"
  - "phase 18 cheap updates"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 18: cheap-updates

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
| **Phase** | 18 of 19 |
| **Predecessor** | 017-before-and-after-page |
| **Successor** | 019-pages-in-the-packet |
| **Handoff Criteria** | An unchanged board ends after one call, and every caller follows the new setup |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 18** of the progress board specification.

**Scope Boundary**: the commands `show`, `published` and `note`, the new command `story`, and the texts of every command and skill that uses the board.

**Dependencies**:
- 017-before-and-after-page

**Deliverables**:
- An update that needs no lookup, and no second call when nothing changed
- Notes and the before and after in one call
- Loops and spec commands without a note per item
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
An agent could not see from `show` whether the live page was current or which version stood online. A before and after of seven topics took seven calls and the reading of many specs. The loop driver and the spec commands still asked for a note before and after every item, although the records fill the board since phase 011.

### Purpose
Making and updating a board costs an AI almost nothing.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs show --packet <folder of an unchanged live board>
next: Update the artifact at <address> with the page.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- `show` says when the live page is current and names version and next command
- `published` without an address for an update
- `note --file` for many notes and `story` for what a before and after needs
- `--out` keeps notes, address and version beside the page
- The callers: loop driver, spec commands, goal command, `/design:board` and the docs of the mode

### Out of Scope
- Before and after texts written by the generator - a spec tells a builder what was made, and the page needs plain words for its user
- A publish without an agent - only the runtime of the agent has an artifact tool

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Modify | The commands |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Modify | One case per rule |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/` | Modify | The rules and the command reference |
| `.skilled/commands/design/board.md` | Modify | The steps |
| `.skilled/commands/speckit/assets/speckit-lifecycle-shared.yaml` | Modify | One show at the end of a run |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Modify | No note per item |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | An unchanged live board ends after one call | The test `without --out the answer becomes live` reads `The live page is current` |
| REQ-002 | An update needs no lookup and no address | The same test runs `published --version` alone |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-003 | One call writes the whole story, and a fault stores nothing | The test `one file writes the whole story` passes |
| REQ-004 | A board with `--out` leaves its packet untouched | The test `a board with --out keeps its notes` passes |
| REQ-005 | No caller asks for a note per item | The test `the wake prompt carries the board note rule` passes |
| REQ-006 | A typed `/design:board` stays under 3,000 tokens | `scratch/token-count.md` holds the counts of four fresh agents |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A fresh agent needs fewer tokens for an update than for a new board
- **SC-002**: All board tests pass
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A board reads as current although its look changed | Medium | The hash covers the whole page and not only its data |
| Risk | The stored hash of an older version matches nothing | Low | The first `show` asks for one update, and the changelog says so |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---


