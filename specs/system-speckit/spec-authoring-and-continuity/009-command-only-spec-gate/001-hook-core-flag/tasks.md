---
title: "Tasks: Phase 1: hook-core-flag"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "hook core flag tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: hook-core-flag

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

`C` is `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs`. `T` is `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline suite result (`$T`). Verify: `node --test $T` exits 0, and its `# pass` count is written into `implementation-summary.md`.
- [x] T002 [P] Rerun the Measured Behavior probe (`spec.md`). Verify: it prints `status=open` for both the unset and the `=1` line.
- [x] T003 [P] Confirm the seams (`$C`). Verify: `rg -n 'DISABLED_ENV|gate3EmissionBlocked' $C` lists lines 86, 414, 431, 456, 479, 2293 and 2502.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Export `COMMAND_ONLY_ENV = 'SYSTEM_SPEC_GATE_COMMAND_ONLY'` beside `DISABLED_ENV` (`$C`). Verify: `rg -n "export const COMMAND_ONLY_ENV" $C` prints one line.
- [x] T005 Add `commandOnlyMode(environment)`: a present env key decides through the resolver's truthy rule, an absent key calls `isFlagOn(COMMAND_ONLY_ENV)` with no env, and any throw reads as off (`$C`). Verify: `node -e` importing the core prints `true` for `{SYSTEM_SPEC_GATE_COMMAND_ONLY:'1'}` and `false` for `{}` with no file set.
- [x] T006 Return closed in `classifyIntent()` and allow in `evaluateMutation()` right after the `DISABLED_ENV` checks (`$C`). Verify: `rg -n 'commandOnlyMode\(environment\)' $C` prints at least two lines.
- [x] T007 Return the no-op value from `shouldDeliverGate3Deferral`, `recordGate3NoticeDelivered` and `rearmGate3NoticeDelivery` when the helper is true, and leave `gate3EmissionBlocked()` unchanged (`$C`). Verify: `rg -c 'commandOnlyMode\(environment\)' $C` prints 5 and `sed -n '414,416p' $C` shows no command-only read.
- [x] T008 Add the matrix cases from `plan.md` to the suite, with file-only activation and env-over-file precedence in child processes that set `HOOK_FLAGS_CONFIG` (`$T`). Verify: `rg -c 'COMMAND_ONLY_ENV' $T` prints at least 6.
- [x] T009 Add binder cases: with the switch on, `bindGate3Answer()` and `bindQuestionToolAnswer()` accept a valid answer (`$T`). Verify: the two new cases pass in `node --test $T`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run the full suite (`$T`). Verify: `node --test $T` exits 0 with the baseline pass count plus the new cases and `# fail 0`.
- [x] T011 Run the module-mock variant (`$T`). Verify: `node --experimental-test-module-mocks --test $T` exits 0.
- [x] T012 Rerun the probe (`spec.md`). Verify: `status=closed` for the `=1` line and `status=open` for the unset line.
- [x] T013 Write `implementation-summary.md` with the baseline and final counts. Verify: `rg -o '\[YOUR_VALUE_HERE:' implementation-summary.md | wc -l` prints 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the probe prints `status=closed` with the switch on
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Research**: `../research/research.md` ranked step 1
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

A blocked task is marked `[B]` with the blocking command output pasted under it.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] `spec.md` lists REQ-001 to REQ-007 and the five sites.
- [x] CHK-002 [P0] `plan.md` names the helper, the five returns and the matrix rows.
- [x] CHK-003 [P1] The baseline `node --test $T` count is recorded.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check $C` exits 0.
- [x] CHK-011 [P0] `node --test $T` prints no warning lines from the core.
- [x] CHK-012 [P1] The helper fails open: a throw reads as off and never blocks a turn.
- [x] CHK-013 [P1] No code comment carries a spec path or task id: `rg -n 'specs/|T0[0-9]{2}|REQ-' $C` adds no line.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every `acceptance-criteria.md` row is `Met` with its observed evidence.
- [x] CHK-021 [P0] The probe prints `status=closed` with the switch on.
- [x] CHK-022 [P1] Edge cases pass: empty file, switch plus child marker, env `0` over file `1`.
- [x] CHK-023 [P1] With the switch unset, every pre-existing case still passes.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] `SYSTEM_SPEC_GATE_ENFORCE` is still read only from the process environment: `rg -n 'ENFORCE_ENV' $C` shows no file read added.
- [x] CHK-031 [P0] No secret or credential is read: the helper reads one named switch.
- [x] CHK-032 [P1] N/A for auth: the change has no auth surface.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same five sites.
- [x] CHK-041 [P1] The helper carries one comment saying why the env key is read before `isFlagOn()`.
- [x] CHK-042 [P2] README and ENV-REFERENCE rows wait for phase 002.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] The probe script and temp flag files live in the session scratchpad, never in the repo.
- [x] CHK-051 [P1] `git status --short` shows only `$C`, `$T` and this phase's docs.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->
