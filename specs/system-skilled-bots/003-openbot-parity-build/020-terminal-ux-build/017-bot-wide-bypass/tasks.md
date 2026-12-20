---
title: "Tasks: Approve all from one bot for a few hours"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "bot wide bypass tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Approve all from one bot for a few hours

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]`.

Every command runs from the worktree root. `R` is `.skilled/skills/system-skilled-bots/runtime`. `V` is `(cd $R && npx vitest run --no-coverage)`. `G` is `specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the runtime vitest baseline. Verify: `V` prints `Tests  N passed` with no failed file.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Store a bypass grant per bot: write, live read, list and revoke under `<bot>.bypass` with the 1 to 24 hour rule and history lines (`$R/lib/state-root.ts`). Verify: `V` passes new store tests for issue, replace, revoke, a future-dated file and a 25-hour file.
- [ ] T003 Let a live bypass answer an option-free question with no ungated kind classified, named or declared, after the injection skip (`$R/lib/runner.ts`). Verify: `V` passes runner tests where `other` and `write` questions are answered, `send`, `Deploy the build?` and an `[ACTION: merge]` token park, and an injection-flagged run parks.
- [ ] T004 Add the `bypass` scope to the answer path with its refusals (`$R/lib/answer.ts`). Verify: `V` passes answer tests for the accepted case and each refusal in REQ-004.
- [ ] T005 Add `--scope bypass` to `bots answer`, the usage text and bypass rows in `bots grants list` (`.skilled/bin/bots.cjs`). Verify: `bots answer <item> approve --scope bypass --expires 4` exits 0 on a fixture item, and `bots grants list` prints a `bypass` row.
- [ ] T006 Add the card row with a 1, 4, 8 or 24 hour choice, the BYPASS mark on the panel row and bot page while live, and its revoke from the grants list (`$R/bots-tui/src/`). Verify: `bash $G` prints `failed 0` and a golden frame holds `Approve all from` and `BYPASS`.
- [ ] T007 Describe the bypass in USER-GUIDE.md: the scope, its reach, its refusals and revoke (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: `rg -n "scope bypass" USER-GUIDE.md` prints rows.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Run the runtime vitest and the crate gate from the final state. Verify: both print no failed test with at least their baseline counts.
- [ ] T009 Validate the packet. Verify: `validate.sh <017> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` is Met
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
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

A blocked task is marked `[B]` with the reason beside it, and after three failed fixes for the same symptom it goes to the operator with options.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md: REQ-001 to REQ-008 exist
- [x] CHK-002 [P0] Technical approach defined in plan.md: the architecture names each changed component
- [x] CHK-003 [P1] Dependencies identified and available: the grant store and the screen's grants read exist
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The runtime typecheck and the crate's fmt and clippy exit 0
- [ ] CHK-011 [P0] No test target prints a failed test
- [ ] CHK-012 [P1] Kind grant tests pass unchanged
- [ ] CHK-013 [P1] No code comment names a spec path, packet number or task id
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] An ungated question under a live bypass parks with its nonce
- [ ] CHK-022 [P1] Edge cases tested: 0, 24 and 25 hours, a bypass that ends mid-run
- [ ] CHK-023 [P1] Error scenarios validated: every REQ-004 refusal writes nothing
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each requirement maps to a task and an AC row.
- [ ] CHK-FIX-002 [P0] Same-class producers: every place that reads a grant (runner, list, screen) handles the bypass record.
- [ ] CHK-FIX-003 [P0] Consumer inventory: CLI golden usage, screen goldens and USER-GUIDE re-read.
- [ ] CHK-FIX-004 [P0] Security: the ungated four, the injection skip and the chat refusal each have a failing-without-the-guard test.
- [ ] CHK-FIX-005 [P1] Matrix axes: terminal and chat surfaces, option-free and choice questions, each kind family.
- [ ] CHK-FIX-006 [P1] N/A: no process-wide state read.
- [ ] CHK-FIX-007 [P1] Evidence pinned to commits.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets
- [ ] CHK-031 [P0] Input validation: hours are whole numbers 1 to 24, bot ids pass the safe-segment check
- [ ] CHK-032 [P1] A bot child is refused the grants verb and cannot write a bypass
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same eight requirements
- [ ] CHK-041 [P1] USER-GUIDE.md describes the bypass
- [ ] CHK-042 [P2] The approval ladder reference names the bypass
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in the session scratchpad only
- [ ] CHK-051 [P1] `scratch/` holds only the briefs and reports
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 2/11 |
| P1 Items | 13 | 1/13 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-20
<!-- /ANCHOR:summary -->
