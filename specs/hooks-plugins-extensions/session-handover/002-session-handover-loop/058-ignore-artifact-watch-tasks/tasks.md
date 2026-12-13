---
title: "Tasks: Stop the Claude handover Stop hook from waiting on artifact comment watches"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "ignore artifact watch tasks tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Stop the Claude handover Stop hook from waiting on artifact comment watches

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Trace the stall (`relaunch.log`, session transcripts). Verify: every prepare of session 4b281574 from 2026-12-12T16:34 logs `deferred-background-tasks tasks=1`, and its transcript carries `<task-type>artifact-auto-react</task-type>`.
- [x] T002 Capture real Stop payloads with a capture hook, first from a nested `claude -p` session and then from the live session that holds the watch (`scratch/` of the session). Verify: a background `sleep 90` shows as `{"type":"shell","status":"running"}`, and the live watch shows as `{"type":"monitor","status":"running","description":"live updates for artifact ... (auto-armed on publish)"}` with no `command`, `server` or `tool`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Skip the artifact watch, a `monitor` with no command, server or tool whose description starts with `live updates for artifact `, and name task types in the notice and log (`.skilled/hooks/session-handover/claude/handover-stop-arm.mjs`). Verify: `node --check` exits 0. The first version matched three artifact type names that the Stop payload never carries, and the live hop deferred with `types=monitor`.
- [x] T004 Add the Stop-arm tests, the watch cases built on the captured entry (`.skilled/hooks/session-handover/tests/claude-adapters.test.cjs`). Verify: on the hook before the matcher fix, `node --test --test-name-pattern=stop-arm` fails 2 of 23, `arms past an artifact comment watch` and `still defers running work beside an artifact watch`.
- [x] T005 Update the protocol and troubleshooting docs (`.skilled/hooks/session-handover/handoff-protocol.md`, `troubleshooting.md`). Verify: `rg -n 'subscription-tasks' .skilled/hooks/session-handover/handoff-protocol.md` prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the Claude adapter tests (`.skilled/hooks/session-handover/tests/claude-adapters.test.cjs`). Verify: `node --test` prints `fail 0`. Result: 78 of 78 pass.
- [x] T007 Run the full session-handover Node suite (`.skilled/hooks/session-handover/tests/*.test.cjs`). Verify: no failure beyond the baseline's. Result: 1094 of 1095. The one failure is a killer timing test, `leaves a takeover directory a contender replaced`, that passes alone twice. The change touches no killer code, and the failing test varies between runs among the killer timing tests.
- [x] T008 Review the change with a fresh reviewer until a round finds nothing new (`scratch/`). Verify: the last round reports no P0 or P1. Result: first fix, round 1 five P2, all fixed, round 2 none. Corrected matcher, round 1 one P2 (server and tool checks not pinned apart), round 2 two P2 (type and description checks not pinned). All three closed by tests that fail when that one check is removed. The count rose in round 2, so the loop stopped there.
- [x] T009 Hand over a Claude session that holds a running comment watch, after the merge to main (`relaunch.log`). Verify: the log shows `subscription-tasks` and `relaunch` for that loop. The 2026-12-13T07:39:01Z relaunch does not count: the transcript records that session's watch as stopped from 07:14:26Z, and the log has no `subscription-tasks` line before it. Result: session 7a32176a held the armed watch `bb3a7f21` and a background shell. Its Stop at `2026-12-13T08:11:20.194Z` logged `deferred-background-tasks loopId=49046 ... tasks=1 types=shell`, so the watch did not count. After the shell ended, the Stop at `08:12:03.337Z` logged `subscription-tasks loopId=49046 ... tasks=1 types=monitor`, then `08:12:07.816Z relaunch loopId=49046 reason=ready`. The transcript's last `artifact-comment-monitor` record still shows the watch `armed`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
