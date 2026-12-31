---
title: "Goal: Mode and mini design system"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "progress board mode and mini design system goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/002-mode-and-design-system"
    last_updated_at: "2026-12-30T20:20:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the goal of this phase"
    next_safe_action: "Start with the first open task"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-002"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Mode and mini design system

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A mode `sk-design-loop-artifact` with a short design system, so an AI makes a board without reading the page.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The split changes no picture. A part is at most 7 kB, `DESIGN.md` 8 kB and `SKILL.md` 6 kB. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] Given the shipped mode, When the size case runs, Then `SKILL.md` is at most 6 kB, `DESIGN.md` at most 8 kB and each part at most 7 kB, and every token in `DESIGN.md` equals `tokens.css`.
- [x] Given the parts, When the generator joins them with the sample data, Then each picture equals the one of page Q in light, dark, phone and desktop width.
- [x] `validate.sh --strict` prints `RESULT: PASSED` for this phase.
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

