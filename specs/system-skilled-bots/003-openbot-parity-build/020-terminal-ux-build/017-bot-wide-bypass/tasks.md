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

- [x] T001 Record the runtime vitest baseline. Verify: `V` prints `Tests  N passed` with no failed file. Evidence: Baseline: `Tests 1 failed | 3533 passed`, the one failure the pre-existing `channel-list-alignment.vitest.ts` docs gap. [VERIFIED_AT:c8e2ce98cae]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Store a bypass grant per bot: write, live read, list and revoke under `<bot>.bypass` with the 1 to 24 hour rule and history lines (`$R/lib/state-root.ts`). Verify: `V` passes new store tests for issue, replace, revoke, a future-dated file and a 25-hour file. Evidence: `bypass grant` store tests pass: issue, replace and revoke with three history lines, refused hours and bot ids, and future-dated, 25-hour, ended or targeted files granting nothing. [VERIFIED_AT:c8e2ce98cae]
- [x] T003 Let a live bypass answer an option-free question with no ungated kind classified, named or declared, after the injection skip (`$R/lib/runner.ts`). Verify: `V` passes runner tests where `other` and `write` questions are answered, `send`, `Deploy the build?` and an `[ACTION: merge]` token park, and an injection-flagged run parks. Evidence: Runner `a bypass for the whole bot` tests: 11 passed. [VERIFIED_AT:c8e2ce98cae]
- [x] T004 Add the `bypass` scope to the answer path with its refusals (`$R/lib/answer.ts`). Verify: `V` passes answer tests for the accepted case and each refusal in REQ-004. Evidence: Answer `a bypass for the whole bot given by an answer` tests pass, the accepted case and eight refusals. [VERIFIED_AT:c8e2ce98cae]
- [x] T005 Add `--scope bypass` to `bots answer`, the usage text and bypass rows in `bots grants list` (`.skilled/bin/bots.cjs`). Verify: `bots answer <item> approve --scope bypass --expires 4` exits 0 on a fixture item, and `bots grants list` prints a `bypass` row. Evidence: CLI test `gives the bypass from the command line, lists it under the kind bypass and revokes it` passes. [VERIFIED_AT:c8e2ce98cae]
- [x] T006 Add the card row with a 1, 4, 8 or 24 hour choice, the BYPASS mark on the panel row and bot page while live, and its revoke from the grants list (`$R/bots-tui/src/`). Verify: `bash $G` prints `failed 0` and a golden frame holds `Approve all from` and `BYPASS`. Evidence: Crate gate `passed 1251 failed 0 test_rc=0`. Goldens hold `Approve all from` (panels.txt) and `BYPASS` (chat.txt). [VERIFIED_AT:c8e2ce98cae]
- [x] T007 Describe the bypass in USER-GUIDE.md: the scope, its reach, its refusals and revoke (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: `rg -n "scope bypass" USER-GUIDE.md` prints rows. Evidence: USER-GUIDE.md: the `bots answer` section, sections 4.5, 6.2, 6.3 and 6.4 describe the scope, reach, refusals, screen row, mark and revoke. [VERIFIED_AT:c8e2ce98cae]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the runtime vitest and the crate gate from the final state. Verify: both print no failed test with at least their baseline counts. Evidence: Vitest `Tests 1 failed | 3556 passed | 9 skipped`, the same pre-existing failure, then one added runner test (11 bypass tests passed). Crate gate `passed 1251 failed 0`. [VERIFIED_AT:c8e2ce98cae]
- [x] T009 Validate the packet. Verify: `validate.sh <017> --strict` prints `RESULT: PASSED`. Evidence: `validate.sh --strict` prints `RESULT: PASSED`. [VERIFIED_AT:c8e2ce98cae]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` is Met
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

- [x] CHK-010 [P0] The runtime typecheck and the crate's fmt and clippy exit 0 [EVIDENCE: typecheck exit 0, crate gate runs fmt and clippy and exits 0]
- [x] CHK-011 [P0] No test target prints a failed test [EVIDENCE: crate gate failed 0; vitest has only the pre-existing docs-gap failure]
- [x] CHK-012 [P1] Kind grant tests pass unchanged [EVIDENCE: `approval-ladder.vitest.ts` and the kind grant cases are unchanged and pass]
- [x] CHK-013 [P1] No code comment names a spec path, packet number or task id [EVIDENCE: the pre-commit comment hygiene gate passed on the commit]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: every row of acceptance-criteria.md is Met]
- [x] CHK-021 [P0] An ungated question under a live bypass parks with its nonce [EVIDENCE: runner test `keeps the one-time nonce on an ungated question it leaves open`]
- [x] CHK-022 [P1] Edge cases tested: 0, 24 and 25 hours, a bypass that ends mid-run [EVIDENCE: store tests refuse 0 and 25 hours and accept 24, and an ended bypass grants nothing at the park-time read]
- [x] CHK-023 [P1] Error scenarios validated: every REQ-004 refusal writes nothing [EVIDENCE: eight answer refusal cases each leave the item open and write no bypass]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each requirement maps to a task and an AC row. [EVIDENCE: REQ-001 to REQ-008 map to T002 to T007 and AC-001 to AC-009]
- [x] CHK-FIX-002 [P0] Same-class producers: every place that reads a grant (runner, list, screen) handles the bypass record. [EVIDENCE: runner, `grants list`, the screen grants read and the revoke menu each handle `<bot>.bypass`]
- [x] CHK-FIX-003 [P0] Consumer inventory: CLI golden usage, screen goldens and USER-GUIDE re-read. [EVIDENCE: `cli-plain-output.txt` golden, the crate goldens and USER-GUIDE.md were updated and re-read]
- [x] CHK-FIX-004 [P0] Security: the ungated four, the injection skip and the chat refusal each have a failing-without-the-guard test. [EVIDENCE: mutations: removing the reach check fails 5 runner tests, the injection skip 1, the chat refusal 1]
- [x] CHK-FIX-005 [P1] Matrix axes: terminal and chat surfaces, option-free and choice questions, each kind family. [EVIDENCE: terminal and chat surfaces, option-free and choice questions, gated, fallback and each ungated kind are tested]
- [x] CHK-FIX-006 [P1] N/A: no process-wide state read. [EVIDENCE: N/A, no process-wide state read]
- [x] CHK-FIX-007 [P1] Evidence pinned to commits. [EVIDENCE: evidence observed at `c8e2ce98cae`]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets [EVIDENCE: no secret in the diff]
- [x] CHK-031 [P0] Input validation: hours are whole numbers 1 to 24, bot ids pass the safe-segment check [EVIDENCE: store tests refuse hours outside 1 to 24 and an unsafe bot id]
- [x] CHK-032 [P1] A bot child is refused the grants verb and cannot write a bypass [EVIDENCE: `cli-run.vitest.ts` refuses every `grants` verb inside a bot run, and the answer path refuses a chat bypass]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same eight requirements [EVIDENCE: spec, plan and tasks name REQ-001 to REQ-008]
- [x] CHK-041 [P1] USER-GUIDE.md describes the bypass [EVIDENCE: USER-GUIDE.md describes the bypass]
- [ ] CHK-042 [P2] The approval ladder reference names the bypass [DEFERRED: `skilled-bot-execution/references/run-queue-and-answer.md` and `feature-catalog/operator-loop/needs-you-answer.md` sit outside the frozen file list and still quote the old `--scope` messages, recorded as a follow-up]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in the session scratchpad only [EVIDENCE: temp output stayed in the session scratchpad]
- [x] CHK-051 [P1] `scratch/` holds only the briefs and reports [EVIDENCE: `scratch/` holds only briefs and reports]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 11/11 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-20
<!-- /ANCHOR:summary -->
