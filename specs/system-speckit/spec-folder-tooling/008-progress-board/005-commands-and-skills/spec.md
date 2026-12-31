---
title: "Feature Specification: Commands and skills"
description: "The question comes once in every command and skill that starts a loop or nested goals."
trigger_phrases:
  - "progress board commands and skills"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Commands and skills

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
| **Phase** | 5 of 8 |
| **Predecessor** | 004-loop-connection |
| **Successor** | 006-catalog-playbook-routing |
| **Handoff Criteria** | Every command holds the same question and the mirrors are fresh |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the optional progress board for deep loops and nested goals.

**Scope Boundary**: The question stands in the setup prompt a command already shows, never in an extra round.

**Dependencies**:
- Phase 004-loop-connection

**Deliverables**:
- Write the one rule file `progress-board.md`
- Add the question and `--board` to `/deep:loop`, `/create:goal` and three `/speckit` commands
- Point the three skills at the rule file
- Name the board in the handover note
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A feature that must be asked for by name is not found, and the operator wants to be asked each time.

### Purpose
The question comes once in every command and skill that starts a loop or nested goals.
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
- Write the one rule file `progress-board.md`
- Add the question and `--board` to `/deep:loop`, `/create:goal` and three `/speckit` commands
- Point the three skills at the rule file
- Name the board in the handover note

### Out of Scope
- A question in `/deep:research` and `/deep:review`, which record iterations and no items

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Create | The rule file |
| `.skilled/commands/deep/loop.md` | Modify | Flag and question |
| `.skilled/commands/create/goal.md` | Modify | Flag and question |
| `.skilled/commands/speckit/plan.md` | Modify | Flag and question, also in complete and implement |
| `.skilled/commands/speckit/handoff.md` | Modify | The `Board:` line |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

The ids are the ones of the whole feature, so each requirement stands in one phase only.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-023 | The five commands take `--board`, and the question has the same words in the rule file and in every presentation file |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-017 | The handover note names the board |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Given a packet with a board, When the handover note is written, Then it holds a `Board:` line
- **SC-002**: Given the five commands, When their files are compared with the rule file, Then each names `--board` and holds the same question
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 004-loop-connection | This phase cannot start | Finish it first |
| Risk | The rule of this phase is broken: The question stands in the setup prompt a command already shows, never in an extra round. | High | The acceptance rows test it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

