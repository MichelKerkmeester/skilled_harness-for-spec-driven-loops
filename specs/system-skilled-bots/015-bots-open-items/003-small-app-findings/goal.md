---
title: "Goal: Small app findings"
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
    packet_pointer: "system-skilled-bots/015-bots-open-items/003-small-app-findings"
    last_updated_at: "2026-12-27T00:10:06Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase with a strict validation"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-003-015"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Small app findings

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The small faults an operator still sees are gone, and each has a test that keeps it so.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A finding that no longer happens keeps its test and needs no repair. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --test small_findings` in `bots-tui` prints 6 passed. Evidence: `Bots-terminal-screen-crate.log` lines 2635 to 2645 show running 6 tests with 6 passed and 0 failed.
- [x] At least one of the six tests fails on the source of commit `ea4ad581efd`. Evidence: `scratch/red-run.txt` shows 3 of the 6 tests failing on the source of that commit.
- [x] `cargo test` in `bots-tui` prints no failed test. Evidence: `Bots-terminal-screen-crate.log` lines 488 to 489 show the cargo test command and its result lines sum to 2000 passed with 0 failed.
- [x] `validate.sh specs/system-skilled-bots/015-bots-open-items/003-small-app-findings --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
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
| Build | Built and landed with lead checks open | Evidence in `implementation-summary.md` and `Bots-terminal-screen-crate.log` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
