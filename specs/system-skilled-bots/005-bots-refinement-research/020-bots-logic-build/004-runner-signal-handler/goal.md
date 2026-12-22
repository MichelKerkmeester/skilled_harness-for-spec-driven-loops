---
title: "Goal: Phase 4: runner-signal-handler"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "runner signal handler goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/004-runner-signal-handler"
    last_updated_at: "2026-12-13T02:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Fixed the review findings and reran the targeted gates"
    next_safe_action: "Review and merge; the coordinator runs the whole runtime suite at merge"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: runner-signal-handler

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Record a run ended by SIGTERM or SIGHUP as runner-killed at once, with its executor group ended and its lease released.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The handler lives only for the life of one run. |
| D2 | A runner-killed run is quarantined, never retried. |
| D3 | Job files keep their kill settings; the handler alone fixes the record. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/runner-kill.vitest.ts` prints 0 failed with the SIGTERM and SIGHUP cases expecting runner-killed. Amended on 2026-12-22, see Line 89 in section 4. Evidence: the file passed inside the whole run of 2026-12-21.
- [x] `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t group` prints 0 failed with no child group process alive after the grace.
- [x] `npx vitest run --no-coverage tests/request-queue.vitest.ts -t routeOutcome` prints 0 failed with runner-killed routed to quarantine.
- [x] `npx vitest run --no-coverage` in the bots runtime prints 0 failed. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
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
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991`; nothing built yet |
| Suite baseline | Done | On `f8cef094476` before any change, targeted per the builder brief: 14 files 297 passed (297); the 55 files that import the changed modules 1120 passed (1120); `npm run typecheck` exit 0 |
| Build | Done | Run signal watch, `runner-killed` reason, drain no-retry row, token-listener marker, spawn-and-signal tests |
| Final gates | Done | the 55 test files that import runner.ts, run-control.ts, request-drain.ts or github-app.ts, plus cli-chat, cli-channel, run-record, orphan-recovery, import-closure and suite-shape: 55 passed (55), 1126 passed (1126), 0 failed, exit 0. The baseline on the base files was 1120 passed (1120), so the delta is +6 tests, all passing; typecheck exit 0. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files. |
| Review fixes | Done | R-01 to R-08 of `review/review.md` fixed: process-wide stopping state, pass-on while only run and hold listeners remain, hold refused once stopping, `watch.close()` in a `finally`, a signalled throw recorded as killed, dropped notices documented, streak-exempt, AC-001 reworded. 57-file targeted set 1168 passed (1168), 0 failed; typecheck exit 0 |
| Re-check fixes | Done | R-09 to R-11: no drain back-off for a pass a signal stopped, the channel listener holds its signals with `process.on`, a chat request refused `process-stopping` goes back. 61-file targeted set 1285 passed (1285), 0 failed; typecheck exit 0 |
| Second re-check fixes | Done | R-12: a second signal force-quits `channel listen`. R-13: spawn tests pin the listener's first SIGTERM and the two-SIGINT quit. 12-file targeted set 483 passed (483), 0 failed; typecheck exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Line 89 | The existing test sends SIGKILL, which cannot be caught, so it still expects `unknown`. The new SIGTERM and SIGHUP cases in the same file expect `runner-killed` and pass, 0 failed. Criterion 1 named line 89 and could not be met as written, so on 2026-12-22 it was reworded to the two signals a process can catch |
| Grace | 5 s, the dispatch's own grace, not the proposed 10 s; the aborted dispatch already sends SIGKILL at 5 s |
| Whole suite | The builder brief reserved the whole runtime suite for the coordinator. Criterion 4 closed on the whole run of 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files |
| Token handler | `withRunToken`'s listeners keep working beside the run handler; `github-app.ts` marks them so the run handler does not take them for a process listener |
<!-- /ANCHOR:log -->
