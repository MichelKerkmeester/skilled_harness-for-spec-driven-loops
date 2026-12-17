---
title: "Tasks: Phase 1: quota-error-classes-and-reset-parse"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "quota error classes and reset parse tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: quota-error-classes-and-reset-parse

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

Commands run from `.skilled/skills/system-deep-loop/runtime`. `G` is `scripts/lib/cli-guards.cjs`. `T` is `tests/unit/cli-guards-quota-classes.vitest.ts`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline of the guard and fan-out suites (`tests/unit/fanout-run.vitest.ts`). Verify: `npx vitest run tests/unit/cli-guards-needs-input.vitest.ts tests/unit/fanout-run.vitest.ts` exits 0 and its pass count is written in this task line. Evidence: exit 0, 2 files, 261 passed (2026-12-17).
- [x] T002 List every reader of the quota class (`scripts/`). Verify: `rg -n "QUOTA|'quota'" scripts tests` output is pasted into `scratch/quota-readers.txt` and each hit is marked keep or update. Evidence: 14 hits written to `scratch/quota-readers.txt`, 8 update, 6 keep; the pool test's class union moves to phase 002 with the pool rollup.
- [x] T003 [P] Collect one real reset line from the OpenCode Go and the DeepSeek CLI (`scratch/reset-lines.txt`). Verify: `wc -l scratch/reset-lines.txt` prints at least 2. Evidence: 3 lines in `scratch/reset-lines.txt`: a real OpenCode Go refusal and a real weekly-quota refusal. No recorded DeepSeek refusal exists, so that line is marked UNKNOWN with how to capture one.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `RATE_LIMIT: 'rate_limit'` to `LINEAGE_FAILURE_CLASSES`, make it retryable and narrow the `QUOTA` comment to hard exhaustion (`scripts/lib/cli-guards.cjs`). Verify: `rg -n "RATE_LIMIT" scripts/lib/cli-guards.cjs` prints the constant and the retryable branch. Evidence: constant at `cli-guards.cjs:42`, retryable branch at `:459`.
- [x] T005 Split the rate-limit wording into its own pattern list checked after the quota list, and return `kind` from `detectQuotaExhaustion` (`scripts/lib/cli-guards.cjs`). Verify: the measured node command prints `"kind":"rate_limit"` for the 429 line. Evidence: `RATE_LIMIT_PATTERNS` at `cli-guards.cjs:266`, checked second at `:303`; the measured command prints `"kind":"rate_limit"`. `rate limit exceeded` moved to the rate-limit list too.
- [x] T006 Add `parseQuotaResetAt(stderr, stdout, nowMs)` for structured, epoch and "resets 12:50pm (TZ)" forms (`scripts/lib/cli-guards.cjs`). Verify: `node -e` with the Hapimatic sample line and a fixed `nowMs` prints the expected epoch ms. Evidence: `parseQuotaResetAt` at `cli-guards.cjs:363`; the Amsterdam row in the test file returns `Date.UTC(2026,11,17,11,50)` for 12:50pm with a fixed `nowMs`.
- [x] T007 Pass `quotaKind` and `quotaResetAt` into the failure at both `quotaExhausted` sites (`scripts/fanout-run.cjs`). Verify: `rg -n 'quotaKind|quotaResetAt' scripts/fanout-run.cjs` prints both sites. Evidence: `fanout-run.cjs:6279-6280` and `:6320-6321` print both fields.
- [x] T008 Return `reset_at` from `classifyLineageFailure` (`scripts/lib/cli-guards.cjs`). Verify: the measured node command output includes `"reset_at":null` when printed with that field. Evidence: `reset_at: resetAt` at `cli-guards.cjs:467`; a failure with no quota signal returns `reset_at: null` (test row at line 66).
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Write the table tests for the class split and the parser (`tests/unit/cli-guards-quota-classes.vitest.ts`). Verify: `npx vitest run tests/unit/cli-guards-quota-classes.vitest.ts` exits 0 with at least 12 cases. Evidence: exit 0, 26 passed.
- [x] T010 Rerun the baseline suites (`tests/unit/fanout-run.vitest.ts`). Verify: the T001 command exits 0 with the T001 pass count or higher. Evidence: exit 0, 2 files, 261 passed, equal to T001.
- [x] T011 Rerun the measured command (`spec.md`). Verify: it prints `"failure_class":"rate_limit","retryable":true`. Evidence: prints `"failure_class":"rate_limit","retryable":true` once the command passes `quotaKind` as the runner does; see implementation-summary.md.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The measured 429 command prints `rate_limit` and every row in `acceptance-criteria.md` is `Met`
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
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: spec.md §4.
- [x] CHK-002 [P0] Technical approach defined in plan.md Evidence: plan.md §3.
- [x] CHK-003 [P1] The operator approved the build Evidence: operator chose "Build all four" on 2026-12-17, recorded in the 004 decision record.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check scripts/lib/cli-guards.cjs` and `node --check scripts/fanout-run.cjs` exit 0 Evidence: both `node --check` runs exit 0.
- [x] CHK-011 [P0] No comment in the change names a spec path or task id Evidence: new comments state reasons only.
- [x] CHK-012 [P1] `parseQuotaResetAt` returns null instead of throwing on bad input Evidence: the whole parser runs inside try/catch; the not-text test row returns null.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met Evidence: acceptance-criteria.md AC-001..AC-005 Met.
- [x] CHK-021 [P0] The measured command prints `rate_limit` Evidence: see T011.
- [x] CHK-022 [P1] Past, far-future and unknown-zone reset lines return null Evidence: test rows at lines 85-93 return null.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The parser applies fixed regexes only and evaluates no provider text Evidence: regexes, Number and Date.UTC only; Intl reads the zone name, never evaluates it.
- [x] CHK-031 [P1] `cause` stays capped at 300 characters Evidence: `line.slice(0, 300)` kept in `detectQuotaExhaustion`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same class string `rate_limit` Evidence: all three name `rate_limit`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Collected lines and reader lists live in `scratch/` only Evidence: `scratch/quota-readers.txt` and `scratch/reset-lines.txt`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 6/6 |
| P1 Items | 6 | 6/6 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
