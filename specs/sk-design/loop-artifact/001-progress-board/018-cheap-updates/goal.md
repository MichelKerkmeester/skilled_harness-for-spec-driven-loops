---
title: "Goal: Cheap updates"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cheap updates goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/018-cheap-updates"
    last_updated_at: "2027-01-01T10:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Cut the calls of an update and brought every caller to the setup"
    next_safe_action: "None in this phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-018"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Cheap updates

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Making and updating a board costs an AI almost nothing, and every command and skill uses the same setup.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | `show` decides what is next and prints the command for it. An agent looks nothing up. |
| D2 | The records fill the board. Nobody writes a note per item. |
| D3 | A person or an agent writes the before and after. The generator only hands over its sources. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` exits 0.
- [x] `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs --check` prints `previews: current`.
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
| Phase | Complete | The commands and the callers stand, 140 board tests pass |

### Deviations and findings

| Item | Note |
|------|------|
| Operator, 2027-01-01 | "Make sure we update assets, screenshots, design system, skill, readme, router, commands and related skills that use it to use this as the new loop artifact setup. And optimize it more so it barely will use tokens for an ai to create the artifact and update it, as automated as posisble best on perfect design systems etc" |
| Operator, 2027-01-01 | "Hide it when empty" for the box of questions on Overview, and "Yes, push to main" for phases 017 and 018 |
| Artifact tool | It takes the address of a page in place of its internal id, so `show` prints no id |
<!-- /ANCHOR:log -->

