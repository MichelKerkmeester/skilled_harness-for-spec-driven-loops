---
title: "Tasks: Phase 64: subagent-handover-trial"
description: "Ordered tasks with their checks for the sub-agent handover trial."
trigger_phrases:
  - "subagent handover trial tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 64: subagent-handover-trial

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read how each runtime reports a sub-agent (`.skilled/hooks/session-handover/claude/handover-context-nudge.mjs`). Verify: a Claude sub-agent log sits under `<session>/subagents/agent-<id>.jsonl`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Build the shared library, both runtime sides and the history search. Verify: `node --test .skilled/hooks/session-handover/tests/subagent-handover.test.cjs` prints fail 0.
- [x] T003 Move the parent instruction from the note into the hook. Verify: the quoted-note cases pass and the later live runs show no forgery warning.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Add Codex and Vibe, the 400000 token default and the separate switch, on the operator's request of 2026-12-26. Verify: `subagent-handover.test.cjs` prints pass 9 and fail 0.
- [x] T004 Run the live rounds on Claude Code and OpenCode. Verify: the last round returned the correct answer in four of four runs with two sub-agents each.
- [x] T007 Give each runtime its own request points. Verify: `nudge.test.cjs` prints fail 0.
- [x] T008 Make the OpenCode main handover fire and arrive in the running turn. Verify: `.opencode/plugins/tests/session-handover.test.cjs` prints fail 0 and three live runs relaunched.
- [x] T010 Run the `/local-alignment` review and work in its findings. Verify: `aggregate-findings.cjs` prints P0=0 and the suites print fail 0.
- [x] T009 Run the benchmark on Codex and record it. Verify: `implementation-summary.md` holds a Codex row.
- [x] T005 Validate this packet. Verify: `validate.sh` with `--strict` prints RESULT: PASSED.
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
