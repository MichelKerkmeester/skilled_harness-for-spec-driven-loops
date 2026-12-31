---
title: "Feature Specification: Build loop"
description: "One bounded deep loop carries phases 002 to 007 to their proof."
trigger_phrases:
  - "progress board build loop"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Build loop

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
| **Phase** | 8 of 8 |
| **Predecessor** | 007-proof |
| **Successor** | None |
| **Handoff Criteria** | `loop.cjs status` prints done |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the optional progress board for deep loops and nested goals.

**Scope Boundary**: At most 3 rounds. A failed item is repaired, and after the third failure the operator hears about it.

**Dependencies**:
- Phase 007-proof

**Deliverables**:
- Hold the loop table and its state
- Hold the checks the loop runs
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Seven phases of work by several models need one list that says what is ready, what failed and what is proven.

### Purpose
One bounded deep loop carries phases 002 to 007 to their proof.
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
- Hold the loop table and its state
- Hold the checks the loop runs

### Out of Scope
- Work items of the phases themselves

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `loop.md` | Create | The work table |
| `check.cjs` | Create | The checks behind the table |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

The ids are the ones of the whole feature, so each requirement stands in one phase only.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-025 | The build runs as a recorded deep loop with at most 3 rounds, and only its runner writes the state |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Given the loop table, When every item is recorded, Then `loop.cjs status` prints `"stop":"done"`
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 007-proof | This phase cannot start | Finish it first |
| Risk | The rule of this phase is broken: At most 3 rounds. A failed item is repaired, and after the third failure the operator hears about it. | High | The acceptance rows test it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

