---
title: "Goal: Phase 14: executor-bridge"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "executor bridge goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/014-executor-bridge"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 14: executor-bridge

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let a second machine take ready bot runs from the shared state service and run them with its own executors.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The bridge only calls out; it never listens. |
| D2 | Only bots marked `runOn: any` or naming the machine are queued; every other bot runs where it fired. |
| D3 | Every claim and report carries the fence token. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/bridge.vitest.ts)` prints 0 failed. Evidence: 21 passed, 0 failed on 2026-12-21.
- [x] A late report from a lost bridge is refused `lease-fenced`, pinned by a passing test. Evidence: two `lease-fenced` cases passed in that file.
- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/runner.vitest.ts)` prints 0 failed. Evidence: passed in the 2026-12-21 whole suite.
- [x] The whole bots vitest suite reports 0 failed. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | The integration branch at `862f81264da`, which this branch builds on, printed 142 files passed, 3445 passed, 1 skipped, 0 failed; the built branch printed 3462 passed, 0 failed |
| Build | Done | Built in worktree `*-r022-014`, merged. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| None | No deviation was recorded |
<!-- /ANCHOR:log -->
