---
title: "Goal: Phase 3: pi-look"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "pi look goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/003-pi-look"
    last_updated_at: "2026-12-23T14:05:00Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "8a63323f-fb08-4c37-a1b0-5d12b07879f1"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Phase 3: pi-look

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Draw a run in the bots terminal app the way Pi draws it: whole thoughts, one coloured box per tool call and the end of its output.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A window under 24 rows keeps the short form it had. |
| D2 | Pi lacks the clock time, the verb and the fact at the right edge. The app keeps them. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The tests `a_thought_stands_whole_in_the_chat`, `step_lines_ground_a_box_to_the_edge` and `the_short_steps_read_as_drawn` pass.
- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/003-pi-look/review.md` holds no open P0 or P1.
- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/003-pi-look/acceptance-criteria.md` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/003-pi-look --strict` prints `RESULT: PASSED`.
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
| T001 to T009 | Done | 1,658 tests passed, 0 failed, clippy and fmt exit 0 |
| T010 | Done | Picture round 3: P0 0, P1 0, P2 4 |
| Frame cost | Done | An edit of eight long pairs takes 0.36 ms where it took 239, a run of 1,900 commands 0.37 ms where it took 34 |

### Deviations and findings

| Item | Note |
|------|------|
| None | None |
<!-- /ANCHOR:log -->
