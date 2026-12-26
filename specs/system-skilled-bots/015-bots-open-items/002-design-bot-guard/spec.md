---
title: "Feature Specification: Design bot guard"
description: "Only an instruction keeps the design bot out of files that a branch did not change. This phase adds a program check that refuses such an edit."
trigger_phrases:
  - "design bot guard"
  - "design bot guard spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Design bot guard

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 7 |
| **Predecessor** | 001-secret-over-lines |
| **Successor** | 003-small-app-findings |
| **Handoff Criteria** | The criterion AC-033 of the design check reads `Met` with this case as its proof |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Bots open items specification.

**Scope Boundary**: One check in the design check of the factory. The bot, its recipe and the rest of the factory stay as they are.

**Dependencies**:
- None

**Deliverables**:
- A check that refuses an edit in a file the branch did not change
- A case with an older copy in such a file
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The design bot repairs copies of a component on a branch. A copy that is older than the branch must only be reported. Today nothing but the text of the recipe stops the bot from changing it, so AC-033 of that phase is still `Unmet`.

### Purpose
A design run can never change a file that its branch did not touch.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'AC-033' specs/system-skilled-bots/007-software-factory/008-design-parity-bot/acceptance-criteria.md
86: ... is only an instruction to the bot in the recipe, with no program check and no rule case ... Unmet
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Refuse a design change that edits a file outside the files of the branch, and name the file.
- Prove that the older copy keeps its content byte for byte.

### Out of Scope
- Repairing older copies - the report names them and a person decides
- A live factory run - it waits for the operator

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/factory/` | Modify | The one file that already judges a design change |
| `.skilled/skills/system-skilled-bots/runtime/tests/factory-parity-rule.vitest.ts` | Modify | The refusal and the unchanged file |
| `specs/system-skilled-bots/007-software-factory/008-design-parity-bot/acceptance-criteria.md` | Modify | AC-033 with its proof |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | An edit in a file the branch did not change is refused with the name of the file | The case `file the branch did not change` in `factory-parity-rule.vitest.ts` passes and fails on the old code |
| REQ-002 | The older copy has the same content before and after | The same suite compares the git blob of the file |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | AC-033 is `Met` | `rg -c 'AC-033.*Met' ` on that file prints 1 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The refusal case fails on the old code and passes on the new.
- **SC-002**: No other case of the design check changes its result.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A file that the bot must create is refused | Med | New files of the branch count as its own, with a case |
| Dependency | The list of changed files of a branch | The check cannot judge | It refuses and says so |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
