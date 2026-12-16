---
title: "Goal: Phase 11: schedule-and-queue-guards"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "schedule and queue guards goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the three guards and recorded the evidence"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 11: schedule-and-queue-guards

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** End stale fires, double claims and error loops by named, opt-in rules, each settled by a design note first.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Each guard has an ADR before its code. |
| D2 | The misfire policy and the stuck judge are off unless a bot opts in. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `rg -c '^### ADR-00[123]' decision-record.md` in this phase folder prints 3.
- [x] `npx vitest run --no-coverage tests/slot-accounting.vitest.ts -t catch_up` prints 0 failed.
- [x] `npx vitest run --no-coverage tests/race.vitest.ts -t sidecar` prints 0 failed.
- [ ] `npx vitest run --no-coverage` in the bots runtime prints 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991` |
| Suite baseline | Done | Targeted baseline before any change, on `2ddd075fb65`: the nine files slot-accounting, race, runner-hardening, request-queue, definition, run-logic-review, run-control, cli-golden-output and cli-json-error, 157 passed in 9 files. The whole suite is the coordinator's merge gate, per the build brief |
| ADR-001 to ADR-003 | Done | decision-record.md, written before the code |
| Guards built | Done | Nine files after: 170 passed, 0 failed (+13 new cases); `npm run typecheck` exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite not run | The build brief bars the whole vitest suite in a builder worktree; the targeted files and their importers ran instead |
| run-context.ts and run-record.ts changed | Not in Files to Change: the refusal cause `misfire-skipped` and the exit reason `stuck-repeating-error` each need one constant there |
| New module stuck-judge.ts | Keeps the runner edit to a few lines beside the stall watchdog |
<!-- /ANCHOR:log -->
