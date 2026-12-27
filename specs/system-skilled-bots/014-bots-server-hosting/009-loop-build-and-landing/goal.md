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
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing"
    last_updated_at: "2026-12-27T06:09:15Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed with 35 of 35 verified steps"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-009-014"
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
| D2 | The order on shared files is disk, access, backup, serve, image-rt and image. |
| D3 | The lead lands and closes. A worker ticks no box and writes in no spec document. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `loop.cjs status --packet specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing` prints `"stop":"done"`. Evidence: `scratch/loop-status.txt` prints `"stop":"done"` with 35 of 35 steps and no open item, saved on 2026-12-27 before these boxes were ticked.
- [x] `node --test specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/check-item.test.cjs` exits 0. Evidence: 17 of 17 passed, exit 0, on 2026-12-27.
- [x] `loop-state.jsonl` holds a `verify_review` row with verdict `pass` before its first work row. Evidence: line 2 has the verdict `pass`, the first work row is line 4.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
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
