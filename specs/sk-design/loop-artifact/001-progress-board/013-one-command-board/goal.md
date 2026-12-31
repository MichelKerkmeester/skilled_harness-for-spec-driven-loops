---
title: "Goal: One command board"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "one command board goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/013-one-command-board"
    last_updated_at: "2026-12-31T16:45:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the goal of this phase"
    next_safe_action: "Start with the first open task"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-013"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: One command board

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One command with the packet name puts a right board in front of the operator, and it stays current by itself.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A typed `/design:board` is the yes for that packet. A loop or a goal still asks once. |
| D2 | A board that fails never harms a save or a loop. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs command` exits 0.
- [x] `node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs refresh` exits 0.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase | Pending | Nothing is built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->

