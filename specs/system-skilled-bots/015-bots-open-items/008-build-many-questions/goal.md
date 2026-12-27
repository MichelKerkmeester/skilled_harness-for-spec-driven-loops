---
title: "Goal: Build several questions in one bot run"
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
    packet_pointer: "system-skilled-bots/015-bots-open-items/008-build-many-questions"
    last_updated_at: "2026-12-27T02:09:05Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed after the final batch"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-008-015"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Build several questions in one bot run

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A bot asks up to 8 questions in one stop and the operator answers them with one reviewed submit.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The batch shape of `../005-plan-many-questions/plan-questions.md` is frozen for the copies. |
| D2 | Stage one refuses every batch block with an approval verdict. |
| D3 | Tests run once at the end on the merged tree by the operator word of 2026-12-26. |
| D4 | No push and no paid live run and no stage two approvals in this phase. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] A child with two blocks parks one item with questions `q1` and `q2`. Evidence: runner.vitest.ts:849 parks two blocks with q1 and q2 at lines 860 to 871 and the file passed in Bots-runtime-vitest-suites--ubuntu-latest--3-.log:762.
- [x] A malformed second block fails the run with nothing parked. Evidence: runner.vitest.ts:915 fails the run for a malformed second block and asserts the needs-you folder empty at 921.
- [x] One batch submit writes once and enqueues one resume request. Evidence: answer.vitest.ts:2023 stores the whole set and queues one resume entry at 2029.
- [x] A secret in any batch part refuses at the five places of the plan. Evidence: answer.vitest.ts:2102 and runner.vitest.ts:962 and delivery.vitest.ts:871 and factory-feeder.vitest.ts:1618 and drain-hold.vitest.ts:159 refuse batch secrets.
- [x] The app shows tabs and a review and a footer for a batch item. Evidence: question_screen_frames.rs:1687 shows tabs and a footer and Bots-terminal-screen-crate.log:2472 shows the test passed.
- [x] The one batch run of tests passes on the merged tree. Evidence: all six shard logs end with passed test files and no failed tests at Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1486 and Bots-runtime-vitest-suites--macos-latest--1-.log:1771.
- [x] `validate.sh specs/system-skilled-bots/015-bots-open-items/008-build-many-questions --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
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
| Approval of the build | Done | The operator approved the build on 2026-12-26 with "Build both (Recommended)" |
| Operator choices | Decided | Cap of 8 and a description line per option and clickable tabs and a footer in `../005-plan-many-questions/plan-questions.md` |
| Build | Merged, not tested | The parts were built in copies side by side and merged in one integration copy, where the type check of TypeScript and Rust exits 0. No test ran and nothing stands on `main` |

### Deviations and findings

| Item | Note |
|------|------|
| Built beside its neighbour | Phases 008 and 009 were built at the same time in separate copies after the operator asked for more builders at once. They land in the order of the plan |
<!-- /ANCHOR:log -->
