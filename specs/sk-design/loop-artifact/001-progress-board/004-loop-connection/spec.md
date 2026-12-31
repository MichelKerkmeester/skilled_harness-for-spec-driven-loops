---
title: "Feature Specification: Loop connection"
description: "The loop runner refreshes the board itself and can never be harmed by it."
trigger_phrases:
  - "progress board loop connection"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Loop connection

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
| **Phase** | 4 of 8 |
| **Predecessor** | 003-generator |
| **Successor** | 005-commands-and-skills |
| **Handoff Criteria** | A crashing board leaves a loop unchanged and Astra found no open P0 or P1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the optional progress board for deep loops and nested goals.

**Scope Boundary**: A board error goes to stderr only. Without a board the loop does one file lookup more.

**Dependencies**:
- Phase 003-generator

**Deliverables**:
- Refresh the board after each start, record, rollback and final verify
- Tell a detached lead to write notes
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
An instruction to refresh a page is forgotten, and a detached lead has no chat to be reminded in.

### Purpose
The loop runner refreshes the board itself and can never be harmed by it.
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
- Refresh the board after each start, record, rollback and final verify
- Tell a detached lead to write notes

### Out of Scope
- A change to the state file or the pinned contract of a loop

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modify | Refresh after a write |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Modify | The note rule for the lead |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

The ids are the ones of the whole feature, so each requirement stands in one phase only.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-008 | A failing board never changes the exit code, the output line or the state file of the loop |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Given a board that crashes, When `loop.cjs record --run` runs, Then the exit code, the output line and the state row equal a run without a board
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 003-generator | This phase cannot start | Finish it first |
| Risk | The rule of this phase is broken: A board error goes to stderr only. Without a board the loop does one file lookup more. | High | The acceptance rows test it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

