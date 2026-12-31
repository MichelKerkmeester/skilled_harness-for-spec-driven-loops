---
title: "Goal: Readable design system"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "readable design system goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/016-readable-design-system"
    last_updated_at: "2026-12-31T22:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Built and checked the readable design system"
    next_safe_action: "None in this phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-016"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Readable design system

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Every folder of the board design system shows itself by picture, and its code follows the Skilled style.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | README and picture are real files in each folder, in the form of the Transcriber and of Skilled bots. |
| D2 | The look does not change. A picture from before proves it. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs` exits 0.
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
| Phase | Complete | 27 READMEs, 34 pictures and all sources in the Skilled style |

### Deviations and findings

| Item | Note |
|------|------|
| Source size | The source grew to 127,358 bytes. The check `parts` of phase 015 allows 90,000 of source. The operator chose "Count the page (Recommended)", so it now measures the joined page |
| Colour check | The same check reads the property `white-space` as the colour white once it stands on its own line, in ten files. No part holds a named colour. The same answer covers this repair |
| Part count | Every card said 0 finished parts. The card read a field the data no longer has |
| Phone figures | The state bar touched its words on a phone. The figure has 4 px more room now |
<!-- /ANCHOR:log -->

