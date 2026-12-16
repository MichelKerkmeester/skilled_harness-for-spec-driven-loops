---
title: "Tasks: Phase 1: same-request-nudge"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "same request nudge tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: same-request-nudge

<!-- SPECKIT_LEVEL: 2 -->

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

`T` is `.opencode/plugins/tests`. `PROBE` is `scratch/probe-request-order.mjs` in this folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the 2.5.1 assistant message shape from `@opencode/schema@2.5.1` (`spec.md`). Verify: `rg -n 'cache: \{ read, write \}' spec.md` prints one line. Evidence: `spec.md` records the shape.
- [x] T002 Record the test baseline (`.opencode/plugins/tests`). Verify: `node --test` on `session-handover.test.cjs`, `v2-bridge.test.cjs` and `opencode-goal-handover.test.cjs` prints `pass 76`, `pass 53` and `pass 11` with `fail 0`. Evidence: baseline 76, 53 and 11 with `fail 0`.
- [x] T003 Measure today's lag (`PROBE`). Verify: `node PROBE` prints `0 system entries` for request 1. Evidence: request 1 gave 0 system entries.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add a lazy, fail-open `readLatestUsage()` to the `context` hook's transform input (`.opencode/plugins/lib/v2-bridge.js`). Verify: `node --check .opencode/plugins/lib/v2-bridge.js` exits 0. Evidence: `node --check` exit 0, helper at `v2-bridge.js:187`.
- [x] T005 Await `readLatestUsage()`, create state and apply the usage before output in the transform (`.opencode/plugins/session-handover.js`). Verify: `node --check .opencode/plugins/session-handover.js` exits 0. Evidence: `node --check` exit 0, transform read at `session-handover.js:597`.
- [x] T006 Add bridge tests for selection after compaction, no qualifying message and a failing read (`T/v2-bridge.test.cjs`). Verify: `node --test T/v2-bridge.test.cjs` prints `fail 0`. Evidence: 56/0, three new tests from `v2-bridge.test.cjs:1709`.
- [x] T007 Add plugin tests for transform-first, event-first, duplicate event, restart with no state and compaction (`T/session-handover.test.cjs`). Verify: `node --test T/session-handover.test.cjs` prints `fail 0`. Evidence: 82/0, six new tests from `session-handover.test.cjs:2232`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Rerun the probe with `readLatestUsage()` passed (`PROBE`). Verify: `node PROBE --latest-usage` prints `1 system entries` for request 1. Evidence: request 1 gave 1 system entry.
- [x] T009 Rerun the three test files (`.opencode/plugins/tests`). Verify: each prints `fail 0` with pass counts above 76, 53 and 11. Evidence: 82/0, 56/0 and 11/0, all exit 0.
- [x] T010 Run one live turn with the plugin enabled (`opencode run`). Verify: the run prints a model answer and exits 0. Evidence: two live runs exited 0 and answered OK.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Live `opencode run` passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task stays `[B]` with its reason on the line, and a P0 `[B]` blocks close.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: REQ-001 to REQ-006 in spec.md.
- [x] CHK-002 [P0] Technical approach defined in plan.md Evidence: plan.md.
- [x] CHK-003 [P1] The 2.5.1 typings and the test baseline are recorded (T001, T002) Evidence: T001 and T002.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` exits 0 on both changed source files Evidence: exit 0 on both.
- [x] CHK-011 [P0] No new code comment carries a spec path or task id (`git diff` read by the conductor) Evidence: conductor read the diff, comments carry only the why.
- [x] CHK-012 [P1] The bridge read is wrapped so any error resolves `readLatestUsage()` to `null` Evidence: try/catch returns null, failing-read test passes.
- [x] CHK-013 [P1] The dedup key stays `lastAssistantMessageId` for both paths Evidence: `session-handover.js:172`, inside the shared helper.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met Evidence: acceptance-criteria.md all Met.
- [x] CHK-021 [P0] Live `opencode run` turn completed Evidence: two live runs exit 0.
- [x] CHK-022 [P1] Compaction and no-usage cases tested Evidence: `v2-bridge.test.cjs:1738`, `session-handover.test.cjs:2303`.
- [x] CHK-023 [P1] Failing context read tested Evidence: `v2-bridge.test.cjs:1765`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets in the diff Evidence: diff holds no secrets.
- [x] CHK-031 [P0] Only message id and token counts cross from bridge to plugin Evidence: the helper returns only `messageId` and `tokens`.
- [x] CHK-032 [P1] N/A: no auth surface changes Evidence: no auth surface.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized Evidence: synchronized at close.
- [x] CHK-041 [P1] Code comments state the durable why Evidence: comments at `v2-bridge.js:185` and `session-handover.js:593`.
- [x] CHK-042 [P2] N/A: no README describes the transform input Evidence: no README covers it.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only Evidence: probe and briefs only.
- [x] CHK-051 [P1] scratch/ holds only the probe the spec quotes and the dispatch briefs Evidence: scratch/ holds the probe and five brief files.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
