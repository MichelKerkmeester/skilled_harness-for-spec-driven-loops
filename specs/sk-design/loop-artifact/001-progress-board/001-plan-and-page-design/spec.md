---
title: "Feature Specification: Plan and page design"
description: "One approved plan and one frozen page."
trigger_phrases:
  - "progress board plan and page design"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Plan and page design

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
| **Phase** | 1 of 8 |
| **Predecessor** | None |
| **Successor** | 002-mode-and-design-system |
| **Handoff Criteria** | The operator approved plan and page |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the optional progress board for deep loops and nested goals.

**Scope Boundary**: Q is the only source for the look of the board.

**Dependencies**:
- None

**Deliverables**:
- Write the plan for the whole feature
- Draw versions of the page on invented data
- Freeze the version the operator approves
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The feature needed an agreed plan and an agreed look before any code, because a page nobody likes is not opened.

### Purpose
One approved plan and one frozen page.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
N/A: this phase writes a plan and a drawing, and no command existed to measure.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Write the plan for the whole feature
- Draw versions of the page on invented data
- Freeze the version the operator approves

### Out of Scope
- Any generator code, which starts in phase 003

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `scratch/design/q/template.html` | Create | The approved page |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

The ids are the ones of the whole feature, so each requirement stands in one phase only.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-024 | The operator approved the plan and one page design before anything is built |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Given the drawn versions, When the operator chooses, Then one page is approved and frozen
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The operator | This phase cannot start | Show versions in chat |
| Risk | The rule of this phase is broken: Q is the only source for the look of the board. | High | The acceptance rows test it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

