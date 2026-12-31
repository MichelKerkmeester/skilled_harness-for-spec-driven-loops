---
title: "Goal: Design system build loop"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "design system build loop goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/015-design-system-build-loop"
    last_updated_at: "2026-12-31T16:45:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the goal of this phase"
    next_safe_action: "Start with the first open task"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-015"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Design system build loop

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One bounded deep loop carries phases 011 to 014 to their proof.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Round cap: at most 3 rounds. No-progress exit: stop when an item failed 3 times, keep its findings as follow-ups and tell the operator. |
| D2 | Mistral 5 Flash through Vibe builds and reviews, always at high. When the allowance runs out the loop waits, and no other model takes over without a word of the operator. |
| D3 | The lead asks nothing between start and end, takes the recommended choice and notes it in the log. Commits are allowed, a push needs a yes. |
| D4 | Efficient architecture, no over-engineering and no slow test bloat. One case per cause, one trimming round at the end. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `loop.cjs status` prints `"stop":"done"`.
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
| Phase | Complete | Eleven of eleven items verified on 2026-12-31 |
| Checks | Passed | Each one failed on the code from before the build, `suites` aside |

### Deviations and findings

| Item | Note |
|------|------|
| Late measurement | The lead started `read-states` without `next`, so the runner measured after the work. The check was run again on the old code and shows 18 faults, on the new code 0. The loop table names this in a `baseline: skip` line. The check did not change |
| Loops inside phases | The check of `read-states` holds no phase with its own loop. On a real packet each loop row became a card. `read-details` repairs that and proves it with its own case |
| Rule for done | On a real packet 77 phases said done and stood in review, because old boxes were open. The operator chose on 2026-12-31: "Done, with open count (Recommended)". Contract and check follow that |
| Dark mode | The check of `five-views` did not see that the page stayed light. The operator allowed a stricter check: "Yes, stricter (Recommended)". It now measures the ground in both themes, against the setting of the machine |
| Bar on a card | The operator on 2026-12-31: "lets bot make them 100% height but cut them off atlike where the caption sit". The bar stands beside the caption line only. The drawing in phase 010 still shows the long bar, the figures on top keep theirs |
| Bars, second word | The operator on 2026-12-31: "Give all indicators rounded bordees and slightly thinner". Every bar is 2 px with round ends |
| Review of the checks | Four Mistral reviews found eight gaps, and all are closed. The last two repairs were small, so the contract is pinned without a fifth review to save the weekly allowance |
<!-- /ANCHOR:log -->

