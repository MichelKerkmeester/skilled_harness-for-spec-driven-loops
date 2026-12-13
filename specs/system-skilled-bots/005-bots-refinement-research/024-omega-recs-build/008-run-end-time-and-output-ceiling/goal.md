---
title: "Goal: Phase 8: run-end-time-and-output-ceiling"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "run end time and output ceiling goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/008-run-end-time-and-output-ceiling"
    last_updated_at: "2026-12-13T08:27:37Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 8: run-end-time-and-output-ceiling

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Tell every bot run its absolute end time up front, and let a bot cap its run's output so a run past the cap ends by name and is never retried.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The end time is one prompt line in ISO UTC, taken from the prompt build time plus the run's bound, so it is never later than the kill. A resumed run swaps the line by its prefix and never carries two. |
| D2 | The output ceiling is opt-in through `max_output_mib`, a whole number from 1 to 1024, refused for the kinds `stall_minutes` refuses. |
| D3 | A run at its ceiling ends `output-capped`, class `budget`, through the abort signal, and the drain quarantines it at once. |
| D4 | The ceiling reads only the stdout log's size. No output text reaches a detail, a record or a log. |
| D5 | The build waits for the 020/011 merge, runs in its own numbered worktree on fakes only, and leaves the full suite to the coordinator's merge gate. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/dispatch.vitest.ts tests/runner.vitest.ts tests/resume.vitest.ts tests/definition.vitest.ts tests/run-control.vitest.ts tests/request-queue.vitest.ts)` prints 0 failed.
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [ ] Every new case named in `acceptance-criteria.md` failed on the code before the change, recorded below.
- [ ] Every row of `acceptance-criteria.md` reads `Met`.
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
| Phase planned | Done | Spec docs written 2026-12-13 against HEAD `3dde91c9091` |
| 020/011 merged | Pending | T001's `rg` for `STUCK_REPEATING_ERROR` in `runner.ts` |
| Baseline | Pending | Recorded by T002 before any edit |
| Build | Pending | Built in this phase's own numbered worktree |

### Deviations and findings

| Item | Note |
|------|------|
| Research build home | The research placed ranks 8 and 9 in 020/011. That phase is built, so they land here on top of it. |
| Research stall seam | The research cites `run-control.ts:167-172` as the stall check. That is `readRunProgress`, a status read. The live stall check is the runner's control timer at `runner.ts:2208-2230`. |
| Research partial-answer path | No partial-answer path exists in the code. The end line asks for the partial answer itself and points at the existing `[NEEDS-DECISION]` line. |
<!-- /ANCHOR:log -->
