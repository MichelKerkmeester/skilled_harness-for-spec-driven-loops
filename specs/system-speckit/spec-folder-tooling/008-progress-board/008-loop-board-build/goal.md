---
title: "Goal: Build loop"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "progress board build loop goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build"
    last_updated_at: "2026-12-30T21:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Loop pinned, one of 14 items verified"
    next_safe_action: "Run loop.cjs status and go on, no questions until 2026-12-31 06:00"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-008"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Build loop

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One bounded deep loop carries phases 002 to 007 to their proof.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | At most 3 rounds. A failed item is repaired, and after the third failure the operator hears about it. |
| D2 | Loop: graph. Round cap: at most 3 rounds. No-progress exit: stop when an item failed 3 times, keep its findings as follow-ups and tell the operator. |
| D3 | Until 2026-12-31 06:00 the lead asks nothing, also after a session handover, and takes the recommended choice. What needs the operator waits in the log below the parent goal and never blocks an item that is ready. |
| D4 | Efficient architecture, no over-engineering and no slow test bloat, as `loop.md` says under "Keep it small". Astra only where a pinned check needs it. A check-in every 15 minutes while workers run. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] Given the loop table, When every item is recorded, Then `loop.cjs status` prints `"stop":"done"`.
- [x] Every task in `tasks.md` is ticked.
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

