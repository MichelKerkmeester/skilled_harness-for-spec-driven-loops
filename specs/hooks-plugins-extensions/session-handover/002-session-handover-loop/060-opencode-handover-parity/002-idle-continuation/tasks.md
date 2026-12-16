---
title: "Tasks: Phase 2: idle-continuation"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "idle continuation tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: idle-continuation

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

`T` is `.opencode/plugins/tests`. `PROBE` is `scratch/probe-idle-continuation.mjs` in this folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the phase 001 test counts (`.opencode/plugins/tests`). Verify: `node --test` on `session-handover.test.cjs`, `v2-bridge.test.cjs` and `opencode-goal-handover.test.cjs` prints `pass 82`, `pass 56` and `pass 11` with `fail 0`. Evidence: 82, 56 and 11 with `fail 0`.
- [x] T002 Measure today's behavior (`PROBE`). Verify: `node PROBE` prints `idle hook: absent` and `0 continuations`. Evidence: `idle hook: absent`, 0 continuations.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the shared `applyStoredUsage` helper (`.opencode/plugins/session-handover.js`). Verify: `node --check .opencode/plugins/session-handover.js` exits 0. Evidence: helper at `session-handover.js:162`, check exit 0.
- [x] T004 Switch the transform to the helper (`.opencode/plugins/session-handover.js`). Verify: `node --test T/session-handover.test.cjs` prints `pass 82` and `fail 0`. Evidence: 82/0 after brief 02.
- [x] T005 Add the `experimental.session.idle` handler (`.opencode/plugins/session-handover.js`). Verify: `node PROBE` prints `1 continuations` after both idles. Evidence: probe prints `1 continuations`, handler at `session-handover.js:667`.
- [x] T006 Map `experimental.idle` in the bridge (`.opencode/plugins/lib/v2-bridge.js`). Verify: `node --test T/v2-bridge.test.cjs` prints `fail 0`. Evidence: 56/0 after briefs 04 and 05, registration at `v2-bridge.js:591`.
- [x] T007 Add bridge tests for the mapping, the synthetic arguments, a plugin without the hook and a refused registration (`T/v2-bridge.test.cjs`). Verify: `node --test T/v2-bridge.test.cjs` prints `fail 0` with more than 56 passing. Evidence: 59/0, tests from `v2-bridge.test.cjs:1787`.
- [x] T008 Add plugin tests for admission, once per nudge, the skip cases, a pending record and fail-open (`T/session-handover.test.cjs`). Verify: `node --test T/session-handover.test.cjs` prints `fail 0` with more than 82 passing. Evidence: 91/0 after briefs 07 to 09, tests from `session-handover.test.cjs:2328`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Rerun the three test files (`.opencode/plugins/tests`). Verify: each prints `fail 0` with pass counts above 82, 56 and 11. Evidence: 91/0, 59/0 and 11/0, all exit 0.
- [x] T010 Run one live turn with the plugin enabled (`opencode run`). Verify: the run prints a model answer and exits 0. Evidence: plain and forced-crossing runs exit 0.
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

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: REQ-001 to REQ-007 in spec.md.
- [x] CHK-002 [P0] Technical approach defined in plan.md Evidence: plan.md.
- [x] CHK-003 [P1] The live probe order and the phase 001 counts are recorded (T001, T002) Evidence: spec.md measured behavior and T001.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` exits 0 on both changed source files Evidence: exit 0 on both.
- [x] CHK-011 [P0] No new code comment carries a spec path or task id (`git diff` read by the conductor) Evidence: conductor read every diff, comments carry only the why.
- [x] CHK-012 [P1] The handler swallows every error and the bridge registration fails open Evidence: try/catch in the handler and around the registration, fail-open tests pass.
- [x] CHK-013 [P1] One continuation per nudge object, tracked in `continuedNudge` Evidence: `session-handover.js:694`, mutation fails two tests.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met Evidence: acceptance-criteria.md all Met.
- [x] CHK-021 [P0] Live `opencode run` turn completed Evidence: two live runs exit 0.
- [x] CHK-022 [P1] Skip cases tested: below threshold, child, background, disabled Evidence: `session-handover.test.cjs:2368`, `:2378`, `:2391`.
- [x] CHK-023 [P1] Rejected `continueSession` and rejected registration tested Evidence: `session-handover.test.cjs:2424`, `v2-bridge.test.cjs:1838`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets in the diff Evidence: diff holds no secrets.
- [x] CHK-031 [P0] The continuation text is a fixed string with no session content Evidence: fixed template text with only the concern name.
- [x] CHK-032 [P1] N/A: no auth surface changes Evidence: no auth surface.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized Evidence: synchronized at close.
- [x] CHK-041 [P1] Code comments state the durable why Evidence: comments above the handler and the registration.
- [x] CHK-042 [P2] N/A: no README describes the bridge hook list Evidence: no README lists bridged hooks.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only Evidence: probes, live evidence and briefs only.
- [x] CHK-051 [P1] scratch/ holds only the probes, the live evidence and the dispatch briefs Evidence: two probes, the live probe plugin and logs, ten brief files.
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
