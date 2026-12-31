---
title: "Feature Specification: Proof"
description: "A real loop, real conversations and the existing suites show that the feature works and breaks nothing."
trigger_phrases:
  - "progress board proof"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Proof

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
| **Phase** | 7 of 8 |
| **Predecessor** | 006-catalog-playbook-routing |
| **Successor** | 008-loop-board-build |
| **Handoff Criteria** | Every acceptance row in every phase is Met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the optional progress board for deep loops and nested goals.

**Scope Boundary**: Nothing counts without the output that shows it.

**Dependencies**:
- Phase 006-catalog-playbook-routing

**Deliverables**:
- Run a real loop of three items with a board
- Run the conversation scenarios
- Let a small model make a board from `SKILL.md` and the files it points to
- Run the existing suites once
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Passing cases do not show that the feature works for an operator in a real session.

### Purpose
A real loop, real conversations and the existing suites show that the feature works and breaks nothing.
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
- Run a real loop of three items with a board
- Run the conversation scenarios
- Let a small model make a board from `SKILL.md` and the files it points to
- Run the existing suites once

### Out of Scope
- New features, which go back to their own phase

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `implementation-summary.md` | Modify | The evidence |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

The ids are the ones of the whole feature, so each requirement stands in one phase only.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Each of the four entry cases asks the question once, inside the setup prompt the command already shows |
| REQ-002 | `--board=live`, `--board=local` and `--board=none` answer it in advance, and `:auto` without the flag asks only this question |
| REQ-011 | Loops and goals without a board behave exactly as before |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-014 | A live board keeps one address, and every update goes to that address |
| REQ-015 | A runtime without an artifact tool uses the local files and says so in one sentence |
| REQ-016 | The page works in light and dark, at 390 pixels wide, with the keyboard and with 301 items |
| REQ-018 | An AI makes and updates a board without reading or writing HTML, CSS or the design system. It gives short notes and runs one command |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Given a new loop, a phase parent goal, a spec command on such a parent and a request in normal words, When setup runs, Then the question appears once inside the setup prompt
- **SC-002**: Given `:auto`, When `--board=local` is given, Then nothing is asked, and without the flag only this question is asked
- **SC-003**: Given packets without a board, When the existing suites run, Then their counts equal the baseline
- **SC-004**: Given a live board, When it is published twice, Then the address stays the same
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 006-catalog-playbook-routing | This phase cannot start | Finish it first |
| Risk | The rule of this phase is broken: Nothing counts without the output that shows it. | High | The acceptance rows test it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

