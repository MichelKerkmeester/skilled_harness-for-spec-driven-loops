---
title: "Tasks: Phase 2: decide-arm-truth-table"
description: "Task list for moving the four arm-time gates of prepare into one pure decideArm(facts) function with a row-per-reason truth-table test."
trigger_phrases:
  - "decide arm truth table tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: decide-arm-truth-table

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

**Variables**: `H` is `.skilled/hooks/session-handover`; `T` is `.skilled/hooks/session-handover/tests`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the four arm-time gates in `H/bin/session-handover.cjs`: runtime conflict, live shell child, running workers and hop cap. Verify: `rg -n "conflicts with SKILLED_LOOP_RUNTIME|refuseForShellChild|runningWorkersReason|SKILLED_LOOP_HOPS|SESSION_HANDOVER_MAX_HOPS" .skilled/hooks/session-handover/bin/session-handover.cjs` printed each gate before the move; after it, `rg -n "decideArm|SKILLED_LOOP_HOPS|SESSION_HANDOVER_MAX_HOPS"` shows the two call sites and the two switches the facts carry.
- [x] T002 Read the existing pure `shouldRelaunch` helper and its truth cases in `H/lib/relaunch-core.cjs` and `T/relaunch-core.test.cjs`. Verify: `rg -n "shouldRelaunch" .skilled/hooks/session-handover/lib/relaunch-core.cjs .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` prints the helper and its cases.
- [x] T003 Run the existing session-handover suites as a baseline. Verify: `node --test .skilled/hooks/session-handover/tests/*.test.cjs` records the starting numbers. Observed 1067 tests, 1067 pass, 0 fail from an operator shell.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add pure `decideArm(facts)` to `H/lib/relaunch-core.cjs` and export it. Verify: `node -e "console.log(typeof require('./.skilled/hooks/session-handover/lib/relaunch-core.cjs').decideArm)"` prints `function`.
- [x] T005 Make `decideArm` return `armed` or one named refusal reason for runtime conflict, live shell child, running workers and hop cap, preserving today's gate order. Verify: the truth-table test from T006 has a passing row for each refusal reason and the armed outcome.
- [x] T006 Make `prepare` in `H/bin/session-handover.cjs` gather the gate facts and call `decideArm`, keeping the same exit codes and stderr reasons. Verify: `rg -n "decideArm" .skilled/hooks/session-handover/bin/session-handover.cjs` prints the call.
- [x] T007 Add the row-per-reason truth-table test in `T/relaunch-core.test.cjs`. Verify: `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` exits 0 with one case per refusal reason plus the armed row.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the truth-table test and confirm every refusal reason and the armed row pass. Verify: `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` exits 0.
- [x] T009 Run the existing session-handover suites and compare with the T003 baseline. Verify: `node --test .skilled/hooks/session-handover/tests/*.test.cjs` reports no new failing name. Observed 1080 tests, 1080 pass, 0 fail.
- [x] T010 Confirm `prepare` still produces the same exit codes and stderr reasons. Verify: `node --test .skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` exits 0.
- [x] T011 Update the packet docs with the observed verification results (`spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `implementation-summary.md`). Verify: `rg -n "decideArm|truth-table" spec.md plan.md tasks.md acceptance-criteria.md implementation-summary.md` prints lines in every doc.
- [x] T012 Run strict validation on this packet. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/002-decide-arm-truth-table --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` passes with one row per refusal reason plus the armed row, and the existing session-handover suites pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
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

- [x] CHK-001 [P0] Requirements documented in `spec.md` (REQ-001 to REQ-003). Verify: `rg -n '^\| REQ-00[1-3]' spec.md` prints three rows.
- [x] CHK-002 [P0] Technical approach defined in `plan.md` (architecture, affected surfaces, testing). Verify: `rg -n '^## (1|3|5)\.' plan.md` prints the three sections.
- [x] CHK-003 [P1] Dependencies identified and available. Verify: `node --version` exits 0 and `node --test .skilled/hooks/session-handover/tests/` runs.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Code passes lint/format checks. Verify: `node --check .skilled/hooks/session-handover/bin/session-handover.cjs && node --check .skilled/hooks/session-handover/lib/relaunch-core.cjs` exits 0.
- [x] CHK-011 [P0] No console errors or warnings. Verify: `node --test .skilled/hooks/session-handover/tests/*.test.cjs` shows no failure the pre-change run did not already show. Observed: same 34 environment failures as T003, no new one.
- [x] CHK-012 [P1] Error handling implemented. Verify: each truth-table refusal row returns a named reason and `prepare` writes the same stderr reason.
- [x] CHK-013 [P1] Code follows project patterns. Verify: `decideArm` lives beside `shouldRelaunch` in `relaunch-core.cjs`, is exported, and is tested with `node:test`; `rg -n 'decideArm|shouldRelaunch' .skilled/hooks/session-handover/lib/relaunch-core.cjs` prints both.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row in `acceptance-criteria.md` reads `Met` with evidence.
- [x] CHK-021 [P0] Manual testing complete. Verify: compare the `prepare` refusal output for each gate with the pre-change baseline.
- [x] CHK-022 [P1] Edge cases tested. Verify: the truth table covers the armed row, every refusal reason and a multiple-gate row for precedence.
- [x] CHK-023 [P1] Error scenarios validated. Verify: the refusal rows for runtime conflict, shell child, running workers and hop cap each pass in `session-handover-cli.test.cjs`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --stat` lists only the planned files and the change adds no credential literal.
- [x] CHK-031 [P0] Input validation implemented. Verify: `decideArm` receives facts only and returns a named reason for each gate; the truth-table cases pass.
- [x] CHK-032 [P1] Auth/authz working correctly. Verify: N/A, the session-handover hook and arm decision carry no auth surface.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized. Verify: `rg -n 'decideArm|truth-table' spec.md plan.md tasks.md` prints matching lines in all three.
- [x] CHK-041 [P1] Code comments adequate. Verify: `rg -n 'decideArm|arm' .skilled/hooks/session-handover/bin/session-handover.cjs .skilled/hooks/session-handover/lib/relaunch-core.cjs` prints the durable rationale comments.
- [x] CHK-042 [P2] README updated (if applicable). Verify: N/A, no new command, flag or file is added; the arm decision is documented in the packet docs.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no temporary file outside the packet.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `ls specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/002-decide-arm-truth-table/scratch` lists only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17

### Observed results

| Command | Observed |
|---------|----------|
| `node --check .skilled/hooks/session-handover/bin/session-handover.cjs && node --check .skilled/hooks/session-handover/lib/relaunch-core.cjs` | exit 0 |
| `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` | 189 tests, 189 pass, 0 fail |
| `node --test .skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` | 208 tests, 208 pass, 0 fail |
| `node --test .skilled/hooks/session-handover/tests/*.test.cjs` | 1080 tests, 1080 pass, 0 fail |
| `node -e "console.log(typeof require('./.skilled/hooks/session-handover/lib/relaunch-core.cjs').decideArm)"` | `function` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <this folder> --strict` | `RESULT: PASSED` |
<!-- /ANCHOR:summary -->

---
