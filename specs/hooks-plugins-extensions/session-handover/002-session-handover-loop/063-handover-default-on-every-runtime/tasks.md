---
title: "Tasks: Phase 63: handover-default-on-every-runtime"
description: "Ordered tasks with their checks for the new handover defaults and the Vibe nudge point."
trigger_phrases:
  - "handover default on every runtime tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 63: handover-default-on-every-runtime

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

- [x] T001 Read the hop history and earlier packets for Vibe evidence (`.skilled/skills/.state/session-handover/hop-history.log`). Verify: the log holds no Vibe line, and packets 045, 046 and 047 record live Vibe hops.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add Codex and Vibe to the default-on runtimes (`.skilled/hooks/shared/hook-flags.cjs`, `hook-flags.sh`). Verify: `node --test .skilled/hooks/shared/hook-flags.test.cjs` prints pass 41 and fail 0.
- [x] T003 Measure Vibe against the model window (`.skilled/hooks/session-handover/lib/context-usage.cjs`, `lib/nudge.cjs`, `vibe/handover-parts.mjs`). Verify: the three nudge test files print pass 160 and fail 0.
- [x] T004 Bring the docs in line (hook, runtime, skill, catalog and playbook files). Verify: a search for "Claude Code, OpenCode and Pi" finds no line about the handover default.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Run the remaining handover, Vibe lifecycle, OpenCode and Pi suites. Verify: every run prints fail 0.
- [x] T006 Run live hops on Pi and OpenCode with no switch set (`scratch/harness/live-hop.sh`). Verify: OpenCode scores 5/5. Pi scores 4/5, because the scorer cannot match a process that renames itself, and `relaunch.log` holds its stop signal.
- [x] T009 Read OpenCode part rows in the session reader and the decision sweep. Verify: the OpenCode reader and sweep tests print fail 0.
- [x] T007 Try a live hop on Codex. Verify: the run stopped on the account's usage limit before the first turn, so no hop is claimed.
- [x] T008 Refresh the metadata, then validate this packet. Verify: `validate.sh` with `--strict` prints RESULT: PASSED.
- [x] T010 Keep the Codex adapters quiet for a payload with an `agent_id`. Verify: `node --test .skilled/hooks/session-handover/tests/codex-adapters.test.cjs` prints pass 35 and fail 0.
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
