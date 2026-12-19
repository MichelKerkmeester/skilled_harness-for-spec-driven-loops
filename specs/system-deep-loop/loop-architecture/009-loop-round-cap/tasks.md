---
title: "Tasks: Enforce the Loop row round cap for list and graph loops in the deep-loop runner"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "loop round cap tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Enforce the Loop row round cap for list and graph loops in the deep-loop runner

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.

`S` is `.skilled/skills/system-deep-loop/deep-loop/scripts`. `D` is `.skilled/skills/system-deep-loop/deep-loop`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Capture the baseline suite run (`$S/tests`). Verify: `node --test tests/*.test.cjs` from `$S` prints tests 223, pass 222, fail 1. [EVIDENCE: baseline printed tests 223, pass 222, fail 1] [VERIFIED_AT:843c879aeea:b1d541085203]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Count work rows per unit and stop a list or graph loop `capped` at the round cap, after the failure cap branch and before the blocked branch (`$S/loop.cjs`). Verify: the Measured Behavior packet prints `"stop":"capped"` after one `record --run`. [EVIDENCE: loop.cjs getStatus capped branch, Measured Behavior rerun printed stop capped] [VERIFIED_AT:843c879aeea:0fa5b65dd6f4]
- [x] T003 Report a list or graph loop's round as the highest work-row count of any unit, at least 1 (`$S/loop.cjs`). Verify: `node --test --test-name-pattern 'round cap' tests/loop.test.cjs` from `$S` passes the round reporting case. [EVIDENCE: round reporting case passes, status and next print 1 then 2] [VERIFIED_AT:843c879aeea:830414b8d97f]
- [x] T004 Add cases for cap reached, verify within cap, failure cap precedence, cap 0, round reporting and record refused after capped (`$S/tests/loop.test.cjs`). Verify: each new case fails with the `capped` branch reverted and passes with it restored. [EVIDENCE: five cases fail with the runner reverted, the precedence case fails with the branch order swapped] [VERIFIED_AT:843c879aeea:bef2aaf9bdff]
- [x] T005 [P] State that the round cap binds attempts per unit for list and graph loops (`$D/references/loop-contract.md`). Verify: `rg -n 'attempts without verifying' $D/references/loop-contract.md` prints a line. [EVIDENCE: rg prints two lines in loop-contract.md] [VERIFIED_AT:843c879aeea:9ebdd2b4d7a3]
- [x] T006 [P] Add the list and graph `capped` stop and its reason (`$D/feature-catalog/runner-commands/stop-values.md`). Verify: `rg -n 'attempts without verifying' $D/feature-catalog/runner-commands/stop-values.md` prints a line. [EVIDENCE: rg prints one line in stop-values.md] [VERIFIED_AT:843c879aeea:8ddb308c4526]
- [x] T007 [P] Say what the cap binds for one-pass shapes (`$D/feature-catalog/loop-contract/loop-shapes.md`). Verify: `rg -n 'attempts without verifying' $D/feature-catalog/loop-contract/loop-shapes.md` prints a line. [EVIDENCE: rg prints one line in loop-shapes.md] [VERIFIED_AT:843c879aeea:3fa0d97856b4]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Rerun the whole suite against the baseline (`$S/tests`). Verify: `node --test tests/*.test.cjs` from `$S` prints only the baseline failure at `tests/loop.test.cjs:2041`. [EVIDENCE: tests 229, pass 228, fail 1, the baseline symlink case] [VERIFIED_AT:843c879aeea:ee1acd41270e]
- [x] T009 Rerun the Measured Behavior packet (`spec.md`). Verify: status prints `capped` and round 1, and the second `record --run` exits 1. [EVIDENCE: record 1 exit 0, records 2 and 3 exit 1, status capped round 1] [VERIFIED_AT:843c879aeea:1b5b30a1292a]
- [x] T010 Validate the packet (`specs/system-deep-loop/loop-architecture/009-loop-round-cap`). Verify: `validate.sh --strict` prints `RESULT: PASSED`. [EVIDENCE: validate.sh --strict RESULT: PASSED] [VERIFIED_AT:843c879aeea:68ef69923a2e]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` [VERIFIED_AT:843c879aeea:48f199ca2b41]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:843c879aeea:dfdf9422c311]
- [x] Manual verification passed: the Measured Behavior packet stops `capped` after one attempt [VERIFIED_AT:843c879aeea:a0fd07029285]
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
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

A blocked task names its blocker inline and keeps the packet open.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md [VERIFIED_AT:843c879aeea:6b81ec863404]
- [x] CHK-002 [P0] Technical approach defined in plan.md [VERIFIED_AT:843c879aeea:d316328cc723]
- [x] CHK-003 [P1] Dependencies identified and available [VERIFIED_AT:843c879aeea:2001165e038e]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check loop.cjs` from `$S` exits 0 [VERIFIED_AT:843c879aeea:a46630a7b3b0]
- [x] CHK-011 [P0] The suite prints no new failure or warning [VERIFIED_AT:843c879aeea:a8b4100ccdeb]
- [x] CHK-012 [P1] A cap of 0 and a unit with no rows are handled without a throw [VERIFIED_AT:843c879aeea:3ec66a0e5be3]
- [x] CHK-013 [P1] The new branch reuses the failure cap's per-unit scan and `isWorkRow` [VERIFIED_AT:843c879aeea:7f09eec5d7b7]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [VERIFIED_AT:843c879aeea:69ada5f7010a]
- [x] CHK-021 [P0] Manual testing complete: the Measured Behavior rerun [VERIFIED_AT:843c879aeea:233db1cec4c1]
- [x] CHK-022 [P1] Edge cases tested: cap 0, verify on the last allowed attempt, both caps reached [VERIFIED_AT:843c879aeea:173f9e9da2c7]
- [x] CHK-023 [P1] Error scenarios validated: record after capped exits 1 with the state log unchanged [VERIFIED_AT:843c879aeea:b084fa828b34]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] The finding class is `instance-only`: one stop branch in `getStatus` ignores the cap for two shapes. [VERIFIED_AT:843c879aeea:9eaf09012007]
- [x] CHK-FIX-002 [P0] `rg -n "stop = 'capped'" loop.cjs` shows no other producer that needs the same change. [VERIFIED_AT:843c879aeea:34ca703c0921]
- [x] CHK-FIX-003 [P0] Consumers of the `capped` stop and the `round` field are listed in `plan.md` Affected Surfaces. [VERIFIED_AT:843c879aeea:b370fd9c04f5]
- [x] CHK-FIX-004 [P0] N/A: the change touches no security, path, parser or redaction surface. [VERIFIED_AT:843c879aeea:6ab66d277a48]
- [x] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`: shape, cap and outcome. [VERIFIED_AT:843c879aeea:9101b7933546]
- [x] CHK-FIX-006 [P1] N/A: the change reads no process-wide state. [VERIFIED_AT:843c879aeea:8a00ed3c2151]
- [x] CHK-FIX-007 [P1] Evidence is pinned to the fix commit. [VERIFIED_AT:843c879aeea:21e30f6d0e95]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets in the changed files [VERIFIED_AT:843c879aeea:a57ac3baef12]
- [x] CHK-031 [P0] The cap comes from the parsed Loop row, which `parseGoal` already checks [VERIFIED_AT:843c879aeea:cfdf2a180a86]
- [x] CHK-032 [P1] N/A: the runner has no auth surface [VERIFIED_AT:843c879aeea:12ce8e9328a0]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks agree on the attempt-per-unit meaning [VERIFIED_AT:843c879aeea:9ae2190ba459]
- [x] CHK-041 [P1] The new branch carries a comment with its durable reason and no packet id [VERIFIED_AT:843c879aeea:97b83749264e]
- [x] CHK-042 [P2] The three docs carry the reason text the runner prints [VERIFIED_AT:843c879aeea:9939fcf3a70b]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ or the session scratchpad only [VERIFIED_AT:843c879aeea:f0a563ceab75]
- [x] CHK-051 [P1] scratch/ cleaned before completion [VERIFIED_AT:843c879aeea:75917800bdaf]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-19
<!-- /ANCHOR:summary -->

---
