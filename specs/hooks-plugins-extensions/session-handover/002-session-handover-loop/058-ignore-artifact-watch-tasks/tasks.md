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
- [x] T002 Capture real Stop payloads from a nested `claude -p` session with a capture hook (`scratch/` of the session). Verify: a background `sleep 90` shows as `{"type":"shell","status":"running"}`, and the Stop after it ends lists no task.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Skip artifact subscription tasks and name task types in the notice and log (`.skilled/hooks/session-handover/claude/handover-stop-arm.mjs`). Verify: `node --check` exits 0.
- [x] T004 Add the Stop-arm tests (`.skilled/hooks/session-handover/tests/claude-adapters.test.cjs`). Verify: the watch-only and watch-beside-shell tests fail on the old hook with `waiting on 1 background task;` and `waiting on 2 background tasks;`.
- [x] T005 Update the protocol and troubleshooting docs (`.skilled/hooks/session-handover/handoff-protocol.md`, `troubleshooting.md`). Verify: `rg -n 'subscription-tasks' .skilled/hooks/session-handover/handoff-protocol.md` prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the Claude adapter tests (`.skilled/hooks/session-handover/tests/claude-adapters.test.cjs`). Verify: `node --test` prints `fail 0`. Result: 76 of 76 pass.
- [x] T007 Run the full session-handover Node suite (`.skilled/hooks/session-handover/tests/*.test.cjs`). Verify: no failure beyond the baseline's. Result: 1092 of 1093 against a main baseline of 1088 of 1090, and the one failure is a killer timing test that main fails too.
- [x] T008 Review the change with a fresh reviewer until a round finds nothing new (`scratch/`). Verify: the last round reports no P0 or P1. Result: round 1 five P2, all fixed. Round 2 no findings.
- [ ] T009 Hand over the Claude session that holds the comment watch, after the merge to main (`relaunch.log`). Verify: the log shows `subscription-tasks` and `relaunch` for that loop.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
