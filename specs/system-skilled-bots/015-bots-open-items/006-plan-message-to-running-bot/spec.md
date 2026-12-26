---
title: "Feature Specification: Plan for a message to a running bot"
description: "An operator cannot say anything to a bot that is at work. This phase plans the smallest way to do that, program by program."
trigger_phrases:
  - "plan message to running bot"
  - "plan message to running bot spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Plan for a message to a running bot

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
| **Phase** | 6 of 7 |
| **Predecessor** | 005-plan-many-questions |
| **Successor** | 007-loop-build-and-landing |
| **Handoff Criteria** | The operator can say yes or no to a first version for one program |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the Bots open items specification.

**Scope Boundary**: A plan. No code changes here.

**Dependencies**:
- None

**Deliverables**:
- `plan-steering.md`, ready to build from
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The runtime writes the prompt and closes the input of the AI program, so a wrong turn can only be stopped, not corrected. Earlier research ranked five programs by cost, but marked several points UNKNOWN.

### Purpose
The operator can decide on a first version from facts about each installed program.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'child.stdin\?.end' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts
2203:child.stdin?.end();
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Check the earlier claims against the installed programs and the code of today.
- Say per program works, does not or UNKNOWN, with proof.
- Plan the smallest first version for one program.
- Say how the audit and the final answer stay right.

### Out of Scope
- Building it - it needs its own yes
- A model call to settle an unknown point - paid runs wait for the operator

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/system-skilled-bots/015-bots-open-items/006-plan-message-to-running-bot/plan-steering.md` | Create | The plan |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Each of the five programs has a verdict with proof | The checker finds five rows |
| REQ-002 | Every claim about the code cites a file and line that exists | The checker opens each cited line |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The first version names its files, its tests with a stand-in program and its open choices | The checker finds the headings |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A second worker finds no P0 or P1 fault in the plan.
- **SC-002**: Five programs, five verdicts.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A program changes its input with the next version | Med | The plan names the version it read |
| Dependency | The installed programs | A point stays UNKNOWN | The plan says what would settle it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- The plan itself lists the choices for the operator.
<!-- /ANCHOR:questions -->
