---
title: "Feature Specification: Plan for several questions at once"
description: "A bot can ask one question at a time, so an operator answers, waits and answers again. This phase plans several questions in one go with a review at the end."
trigger_phrases:
  - "plan many questions"
  - "plan many questions spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Plan for several questions at once

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 7 |
| **Predecessor** | 004-old-open-boxes |
| **Successor** | 006-plan-message-to-running-bot |
| **Handoff Criteria** | The operator can say yes or no to the plan and to each open choice in it |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Bots open items specification.

**Scope Boundary**: A plan. No code changes here.

**Dependencies**:
- None

**Deliverables**:
- `plan-questions.md`, ready to build from
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The research on other terminal chats showed that several questions in one screen, with one review before sending, save an operator many waits. The app and the bot protocol only know one question per stop.

### Purpose
The operator can decide on this feature from a plan that rests on the code of today.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls specs/system-skilled-bots/015-bots-open-items/005-plan-many-questions/plan-questions.md
No such file or directory
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Name the data fields and their exact place.
- Say what old records do.
- Name each file to change, the order of work and the tests.
- List the open choices with a recommendation.

### Out of Scope
- Building it - it needs its own yes
- A run with a model - the plan rests on code

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/system-skilled-bots/015-bots-open-items/005-plan-many-questions/plan-questions.md` | Create | The plan |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Every claim about the code cites a file and line that exists | The checker opens each cited line |
| REQ-002 | The plan covers data, old records, files, order, tests and choices | The checker finds the six headings |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | Work packages share no file | The table of packages lists each file once |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A second worker finds no P0 or P1 fault in the plan.
- **SC-002**: The six headings are there.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The code moves before the build | Low | The plan names the commit it read |
| Dependency | The research of packet 010 | The need is unclear | It is in the repository |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- The plan itself lists the choices for the operator.
<!-- /ANCHOR:questions -->
