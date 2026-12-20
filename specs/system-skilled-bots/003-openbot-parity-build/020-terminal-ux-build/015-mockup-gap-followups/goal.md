---
title: "Goal: Close the four mockup gaps the review redesign left open: the right pane row, the composer chip, the stale open-tab mark and the design note drift"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "mockup gap followups goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/015-mockup-gap-followups"
    last_updated_at: "2026-12-20T07:10:00Z"
    last_updated_by: "claude"
    recent_action: "Recorded the completed criteria"
    next_safe_action: "Merge 785 into main"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "015-mockup-gap-followups-goal"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Close the four mockup gaps the review redesign left open: the right pane row, the composer chip, the stale open-tab mark and the design note drift

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the bots screen match the mockups on the divider and composer rows, never show a running bot as done, and keep the docs true to the shipped screen.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The outer border, event wording, earlier count and fold caret stay out of scope. |
| D2 | The divider row draws only on titled frames of 24 rows or more, so short-frame goldens do not move. |
| D3 | The fixes build on branch `worktrees/785-bots-tui-review-redesign` and merge into main again when done. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `sed -n '6p' .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt` prints a rule with `┼`.
- [x] `014/scratch/verify/crate-gate.sh` exits 0 with at least 1,238 passed and 0 failed.
- [x] `014/scratch/verify/retake.sh` prints `0 older than the last crate commit`.
- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/015-mockup-gap-followups/acceptance-criteria.md` prints nothing.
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
| Code and goldens | Done | `87c28aa7fc5`, crate gate `passed 1241 failed 0` |
| Pictures | Done | `a740dd6161e`, retake check 0 older |
| Packet docs | Done | Every acceptance criterion Met |

### Deviations and findings

| Item | Note |
|------|------|
| Divider row fallout | Four body-row bugs and the palette and help bleed were fixed in the same change as in-scope fallout |
| ui_06 and io_01 | Operator chose "Keep layout, restate (Recommended)" on 2026-12-20 |
| Shots 116 and 117 | A capture race present on main too, fixed in the shot script |
<!-- /ANCHOR:log -->
