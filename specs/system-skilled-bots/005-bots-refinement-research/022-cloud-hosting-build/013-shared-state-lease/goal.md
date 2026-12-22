---
title: "Goal: Phase 13: shared-state-lease"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "shared state lease goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/013-shared-state-lease"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-013"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 13: shared-state-lease

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let two hosts share a bot's runs with exactly one active run and no stale write, without changing local mode.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Local mode with the pid lease stays the default; shared mode is opt-in through the host file. |
| D2 | Every run state write in shared mode carries the current fence token. |
| D3 | The service stores only leases and run state writes, never the whole state root. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/shared-lease.vitest.ts)` prints 0 failed, its race case run 100 times. Evidence: with `SKILLED_BOTS_STRESS=1` 26 passed, 0 failed, its race case over 100 races.
- [x] A write from a lapsed holder is refused `lease-fenced`, pinned by a passing test. Evidence: the case passed in the same run.
- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/runner.vitest.ts)` prints 0 failed. Evidence: passed in the 2026-12-21 whole suite.
- [x] The whole bots vitest suite and the deep-loop vitest suite each report 0 failed. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files. Whole deep-loop suite 2026-12-21, same tree: 4,678 passed, 10 skipped, 0 failed, 258 files.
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
| Baseline | Recorded at closeout | Not run by this phase's builder. The whole suite recorded at `5c64308c0ec`, which lacks this phase, printed 3,294 passed, 1 skipped, 0 failed. The builder ran the named runner suite before the edits: 109 passed |
| Build | Done | Built in worktree `*-r022-013`, merged. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0, and the whole deep-loop suite passed on the same tree: 4,678 passed, 10 skipped, 0 failed. `shared-lease.vitest.ts` with `SKILLED_BOTS_STRESS=1` printed 26 passed, its race case over 100 races |

### Deviations and findings

| Item | Note |
|------|------|
| Baseline source | Taken from a recorded earlier commit instead of a run before the first edit |
<!-- /ANCHOR:log -->
