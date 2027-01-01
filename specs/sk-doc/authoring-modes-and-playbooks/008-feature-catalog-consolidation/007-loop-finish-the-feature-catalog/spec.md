---
title: "Feature Specification: Phase 7: loop-finish-the-feature-catalog"
description: "One loop builds, checks and lands phases 1 to 6 in order."
trigger_phrases:
  - "loop finish the feature catalog"
  - "phase 7 loop finish the feature catalog"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: loop-finish-the-feature-catalog

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 7 |
| **Predecessor** | 006-merge-into-create-skill |
| **Successor** | None |
| **Handoff Criteria** | The loop reports done with every step verified |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the Finish the feature catalog consolidation specification.

**Scope Boundary**: [To be defined during planning]

**Dependencies**:
- [To be defined during planning]

**Deliverables**:
- [To be defined during planning]
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Phases 1 to 6 depend on each other and span several sessions, models and repositories. Without one record a later session cannot tell which step is proven and which is only reported.

### Purpose
One pinned loop connects the phases and holds the proof of each step.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py tooling
exit 1, because no step is committed yet
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Order 16 steps over the six phases
- Check each step with a command that reads git and files, not worker reports
- Stop before the batches until Michel approved the pilot

### Out of Scope
- Changing what a phase asks for - the phase documents own that

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/loop.md` | Create | Steps, order and checks |
| `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py` | Create | One independent check per step |
| `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/goal.md` | Create | Loop decision and exit |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | Each step has a check that fails before the work and passes after it |
| REQ-002 | The pilot approval is a step of its own |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-003 | A fresh session can resume from the packet alone |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `loop.cjs status` prints `"stop":"done"`
- **SC-002**: `loop.cjs check` prints `"ok":true`
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Vibe allowance | Worker steps wait | The operator names another model |
| Risk | A check passes without the work | High | A second model reviews every check before the pin |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


