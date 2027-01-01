---
title: "Feature Specification: Phase 20: one-question-in-the-same-words"
description: "A request for a board in plain words got a live page without a question, and a command reworded the agreed question."
trigger_phrases:
  - "one question in the same words"
  - "phase 20 one question in the same words"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 20: one-question-in-the-same-words

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `worktrees/834-loop-unstable-test` |
| **Parent Spec** | ../spec.md |
| **Phase** | 20 of 21 |
| **Predecessor** | 019-pages-in-the-packet |
| **Successor** | 021-board-and-list-in-one |
| **Handoff Criteria** | The changed scenarios pass in real sessions, and the two red tests are green |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 20** of the progress board specification.

**Scope Boundary**: when a board question is asked, in which words, and the tests that prove it.

**Dependencies**:
- 019-pages-in-the-packet

**Deliverables**:
- `board.cjs ask` prints the question and its choices
- `/design:board` asks first when the person did not type it
- Scenarios that run in a project like a real one
- Two repaired tests
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A rerun of the 13 scenarios of the mode passed 6. A request in plain words was taken for the typed command, so a live page was built without a question. One of three `/speckit:plan :auto` runs asked the agreed question in its own words. Two tests were red: one still looked for the page in `specs`, one failed whenever the suite started from a folder without `.git`.

### Purpose
A person who asks in plain words decides where the page goes, and every session asks in the same words.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs ask --packet specs/board-loop
ask: true
reason: the packet holds a loop.md
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The output of `ask` and its value `--starting request`
- The step in `/design:board` for a request in plain words
- The scenarios of the mode and the two red tests

### Out of Scope
- A second full-auto save of a packet directly under `specs` - a fault of the save tool, reported to the operator
- The words of the question - they stay as agreed

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Modify | The output and the value of `ask` |
| `.skilled/commands/design/board.md` | Modify | Ask first after plain words |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/` | Modify | Rule, command reference and catalog |
| `.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/` | Modify | A project with `AGENTS.md`, a numbered folder for the save |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modify | A verify that holds from any folder |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/generate-context-board-refresh.vitest.ts` | Modify | Look for the page in the packet |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | A request in plain words asks once | `normal-words` passes in three real sessions of three |
| REQ-002 | The question comes in the agreed words | `auto-without-flag` passes in four real sessions of four |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-003 | A typed `/design:board` asks nothing | The `[show]` tests pass and step 1 of the command names plain words only |
| REQ-004 | The two red tests are green | `loop.test.cjs` passes from a folder without `.git`, `generate-context-board-refresh.vitest.ts` passes |
| REQ-005 | The way to a board stays short | `check.cjs docs` of 015-design-system-build-loop prints no fault |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: No page goes online after a plain request without the answer of the person
- **SC-002**: All board tests pass
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A session takes plain words for the typed command again | Medium | The command, the skill and the rule file all name the difference, and `normal-words` tests it |
| Risk | The scenarios depend on one model | Low | They ran on Mistral 5 Flash high only, which the summary says |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---


