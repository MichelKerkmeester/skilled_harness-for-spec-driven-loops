---
title: "Feature Specification: Generator"
description: "One script board.cjs that turns the records of any packet into a right and safe board."
trigger_phrases:
  - "progress board generator"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Generator

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 8 |
| **Predecessor** | 002-mode-and-design-system |
| **Successor** | 004-loop-connection |
| **Handoff Criteria** | All cases pass and Astra found no open P0 or P1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the optional progress board for deep loops and nested goals.

**Scope Boundary**: A record decides Done, never a claim. A refused build keeps the last good page.

**Dependencies**:
- Phase 002-mode-and-design-system

**Deliverables**:
- Read loops, nested goals and both together
- Store the answer of the operator and the notes
- Build, scan and check the page
- Link each item to its folder
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A loop keeps its state in JSON lines and nested goals keep theirs in many folders. No program brings them together on one page.

### Purpose
One script `board.cjs` that turns the records of any packet into a right and safe board.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls .skilled/skills/sk-design
README.md ROUTER.md SKILL.md sk-design-chart sk-design-diagram sk-design-md-generator (shortened)
$ rg -l -e "--board" .skilled/commands
(no output)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read loops, nested goals and both together
- Store the answer of the operator and the notes
- Build, scan and check the page
- Link each item to its folder

### Out of Scope
- Calls from the loop runner, which are phase 004
- A server or a watcher process

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Create | The generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Create | One case per rule |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json` | Create | The form of the notes |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

The ids are the ones of the whole feature, so each requirement stands in one phase only.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-003 | The answer is stored with the packet, and a resume, a next phase, a new session and a handover do not ask again |
| REQ-004 | No board file appears without a stored `live` or `local` |
| REQ-005 | One generator builds a right board for a loop, for nested goals and for both |
| REQ-006 | An item is Done only when its record says so, and an unreadable state shows as unknown |
| REQ-007 | A finished or running item without a note fails the build and names the item |
| REQ-009 | The build refuses home folder paths, mail addresses, private network addresses and secrets, names the place and writes no page |
| REQ-010 | Text from records reaches the page as text and never as markup |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-012 | The build writes one full page per tab into the root of the specs folder, with names no other packet can overwrite |
| REQ-013 | Local pages and notes are ignored by git unless the operator says otherwise |
| REQ-020 | Each group links to its spec folder and each item to its phase folder. Where no link can work, the page shows the path as text |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Given a stored answer, When `board.cjs ask` runs from a child phase and on a resume, Then it prints `ask: false`
- **SC-002**: Given the answer none or no answer, When a loop runs to its end, Then no board page exists
- **SC-003**: Given a loop, a parent goal with three children and both together, When `build` runs, Then each item stands in the column its record names
- **SC-004**: Given a broken `loop-state.jsonl`, When `build` runs, Then the loop items show as unknown and none as Done
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 002-mode-and-design-system | This phase cannot start | Finish it first |
| Risk | The rule of this phase is broken: A record decides Done, never a claim. A refused build keeps the last good page. | High | The acceptance rows test it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

