---
title: "Goal: Token proof and docs"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "token proof and docs goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/014-token-proof-and-docs"
    last_updated_at: "2026-12-31T16:45:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the goal of this phase"
    next_safe_action: "Start with the first open task"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-014"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Token proof and docs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Making a board costs an agent at most 3,000 tokens, and a test guards that.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The privacy rules stay in the script and lose nothing when the docs get shorter. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs docs` exits 0.
- [x] `node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs proof` exits 0.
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

