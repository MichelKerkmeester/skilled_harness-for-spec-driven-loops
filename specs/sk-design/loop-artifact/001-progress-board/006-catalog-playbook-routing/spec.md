---
title: "Feature Specification: Catalog, playbook and routing"
description: "The mode follows the sk-doc standards in full, and a plain request leads to it."
trigger_phrases:
  - "progress board catalog, playbook and routing"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Catalog, playbook and routing

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 8 |
| **Predecessor** | 005-commands-and-skills |
| **Successor** | 007-proof |
| **Handoff Criteria** | Every validator of `sk-doc` exits 0 on the mode and the hub |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the optional progress board for deep loops and nested goals.

**Scope Boundary**: The standards of `sk-create-skill`, `sk-create-feature-catalog` and `sk-create-manual-testing-playbook` decide the form.

**Dependencies**:
- Phase 005-commands-and-skills

**Deliverables**:
- Write the feature catalog of the mode
- Write its testing playbook
- Name the mode in the hub playbook and routing
- Update the catalogs, playbooks and changelogs of the skills that changed
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A mode without a catalog, a playbook and routing words is not found and cannot be tested by hand.

### Purpose
The mode follows the `sk-doc` standards in full, and a plain request leads to it.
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
- Write the feature catalog of the mode
- Write its testing playbook
- Name the mode in the hub playbook and routing
- Update the catalogs, playbooks and changelogs of the skills that changed

### Out of Scope
- New rules for the standards themselves

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/` | Create | One page per feature |
| `.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/` | Create | One scenario per behaviour |
| `.skilled/skills/sk-design/manual-testing-playbook/` | Modify | Scenarios that route to the mode |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

The ids are the ones of the whole feature, so each requirement stands in one phase only.

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-021 | The mode passes the checks for skills, routers, feature catalogs and testing playbooks of `sk-doc`, and the hub routes a plain request for a board to it |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Given the finished mode, When the package, catalog, playbook, leaf manifest and router checks run on it and on the hub, Then each exits 0, and a request for a progress board of a loop or a goal routes to the mode
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 005-commands-and-skills | This phase cannot start | Finish it first |
| Risk | The rule of this phase is broken: The standards of `sk-create-skill`, `sk-create-feature-catalog` and `sk-create-manual-testing-playbook` decide the form. | High | The acceptance rows test it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

