---
title: "Goal: Loop, build and landing"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/007-loop-build-and-landing"
    last_updated_at: "2026-12-27T02:10:16Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed with 18 of 18 verified steps"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-007-015"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Loop, build and landing

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Every work order is built apart, judged by a second worker and landed one at a time, and each step leaves proof that a later session can read.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Round cap: at most 5 rounds. No-progress exit: the loop stops when one step failed 5 times or no step is ready, and the lead reports the open steps with their last output as follow-up work. |
| D2 | The checker is the one of packet 014, phase 009. This phase holds only its own `items.json`. |
| D3 | The whole suites run in the loop of packet 014 after the landings of this one. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `loop.cjs status --packet specs/system-skilled-bots/015-bots-open-items/007-loop-build-and-landing` prints `"stop":"done"`. Evidence: `scratch/loop-status.txt` prints `"stop":"done"` with 18 of 18 steps and no open item, saved on 2026-12-27 before these boxes were ticked.
- [x] `loop-state.jsonl` holds a `verify_review` row with verdict `pass` before its first work row. Evidence: line 3 has the verdict `pass`, the first work row is line 5.
- [x] `implementation-summary.md` names each step that stayed open, or says none. Evidence: the verification table says none.
- [x] `validate.sh specs/system-skilled-bots/015-bots-open-items/007-loop-build-and-landing --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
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
| Approval of the build | Done | The operator approved the build of all open bots work on 2026-12-26 |
| Build | Pending | No work order of this goal has landed |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
