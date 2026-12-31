---
title: "Tasks: Quiet hours and repeat window for delivery"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "quiet hours tasks"
  - "quiet hours plan"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours"
    last_updated_at: "2026-12-30T09:35:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-003-quiet-hours"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Quiet hours and repeat window for delivery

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

Shell variables: `B` is `.skilled/skills/system-skilled-bots/backend`. `S` is `.skilled/skills/system-skilled-bots`. `C` is `node .skilled/bin/bots.cjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the parser and delivery anchors in `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` and `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts`. Verify: `rg -n "function parseDelivery|export function deliverRecord" .skilled/skills/system-skilled-bots/backend/lib/definition.ts .skilled/skills/system-skilled-bots/backend/lib/delivery.ts` prints two lines.
- [x] T002 Confirm the current delivery and definition tests pass before any edit. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/definition.vitest.ts tests/delivery.vitest.ts` exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Extend the `Delivery` type and `parseDelivery` in `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` with `quietHours` (`from`, `to` and optional `timeZone`) and `repeatWindow`. Share the duration parse with `parseEscalateAfter`. Refuse bad values with `delivery.quietHours-invalid`, `delivery.timeZone-invalid` and `delivery.repeatWindow-invalid`. Verify: `rg -n "quietHours|repeatWindow|delivery.timeZone-invalid" .skilled/skills/system-skilled-bots/backend/lib/definition.ts` prints each term.
- [x] T004 Add `deliveryHoldFolder` and `deliveryRecentFile` to `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` beside `deliveryClaimFolder`. Verify: `rg -n "deliveryHoldFolder|deliveryRecentFile" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` prints both names.
- [x] T005 Add the quiet and repeat gate to `deliverRecord` in `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts`. Pass failed and parked runs. Pass a run whose request carries a reply target with no hold and no repeat check. Hold a completed notice to declared targets inside the quiet window as `queued` entries with a hold file. Fingerprint the same news from bot id, outcome word, exit reason and pull request, without the kept-worktree line. Record `not-attempted` with evidence `repeat-window` for a duplicate. Note that the notice carries no text of the answer, so two completed runs with different answers count as the same news (`backend/lib/delivery.ts:272`). Add optional `now` to `DeliverInput`. Verify: `rg -n "repeat-window|replyTarget|deliveryHoldFolder|deliveryRecentFile" .skilled/skills/system-skilled-bots/backend/lib/delivery.ts` prints each name.
- [x] T006 Add `releaseHeldNotices` to `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts`. It reads hold files for one identity, calls `deliverRecord` after each window end, holds again if still inside a window and removes a hold file only after the pass. No new periodic job is added. Verify: `rg -n "export function releaseHeldNotices" .skilled/skills/system-skilled-bots/backend/lib/delivery.ts` prints one line.
- [x] T007 Pass the parsed delivery settings and call `releaseHeldNotices` in `deliverTerminal` in `.skilled/skills/system-skilled-bots/backend/lib/runner.ts`. Verify: `rg -n "releaseHeldNotices|quietHours" .skilled/skills/system-skilled-bots/backend/lib/runner.ts` prints both terms.
- [x] T008 Call `releaseHeldNotices` in the `bots drain` pass and in the listener tick `drainOwn` in `.skilled/bin/bots.cjs`. Verify: `rg -n "releaseHeldNotices" .skilled/bin/bots.cjs` prints both call sites.
- [x] T009 Add parse, refusal and off-default tests to `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts`. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/definition.vitest.ts` exits 0.
- [x] T010 Add tests to `.skilled/skills/system-skilled-bots/backend/tests/delivery.vitest.ts` for pass-through on questions, approvals and failures, reply-target pass with no hold and no repeat count, hold, release, repeat, midnight, explicit zone, host zone, daylight saving, damaged marker, different answers with no answer text, a kept worktree that does not make two notices different and sleep past the window end. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Run the delivery and definition tests on macOS. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/definition.vitest.ts tests/delivery.vitest.ts` exits 0 on this Mac.
- [x] T012 Run the same tests on Linux through the `bots-runtime` workflow matrix. Verify: `rg -n "os: \\[macos-latest, ubuntu-latest\\]" .github/workflows/bots-runtime.yml` prints one line and the job passes on `ubuntu-latest`.
- [x] T013 Run the backend typecheck. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend run typecheck` exits 0.
- [x] T014 Document `quietHours` and `repeatWindow`, their refusals, the pass-through rule, the reply-target pass, the host-zone default, the kept-worktree exclusion, the notice that carries no text of the answer and the first-pass limit in section 3.5 of `.skilled/skills/system-skilled-bots/USER-GUIDE.md`. Verify: `rg -n "quietHours|repeatWindow" .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints both terms.
- [x] T015 Update `.skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/operator-loop/run-delivery.md` and `.skilled/skills/system-skilled-bots/skilled-bot-creation/feature-catalog/definition/bot-definition-contract.md`. Verify: `rg -n "quietHours|repeatWindow" .skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/operator-loop/run-delivery.md .skilled/skills/system-skilled-bots/skilled-bot-creation/feature-catalog/definition/bot-definition-contract.md` prints both terms in both files.
- [x] T016 Add the scenario with the next free BOT number in `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/worktree-and-delivery/quiet-hours-and-repeat-window.md` and link it in `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/manual-testing-playbook.md`. Verify: `test -f .skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/worktree-and-delivery/quiet-hours-and-repeat-window.md && rg -n "quiet-hours-and-repeat-window" .skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook` prints the scenario and its index line.
- [x] T017 Add the release note in the changelog file of the next version in `.skilled/skills/system-skilled-bots/changelog/`. Verify: `rg -n "quietHours|repeatWindow" .skilled/skills/system-skilled-bots/changelog` prints both terms in one file.
- [x] T018 Run the scenario with the next free BOT number on Linux with the shipped stub executor and record its PASS. Changed from macOS, the backend suites cover macOS, as all tests left the Mac of the operator on 2026-12-30. Verify: the scenario passed on the server on 2026-12-31, recorded in `implementation-summary.md`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours --strict` prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: `spec.md`
- **Plan**: `plan.md`
- **Research**: `../001-research-rupert-upgrades-for-skilled/research/research.md` section 7 rank 4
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

The rule for this packet: P0 blocks close. P1 needs a recorded reason. P2 can defer with a recorded reason.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements are in `spec.md`. Verify: `rg -n "REQ-00" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours/spec.md` prints every requirement row.
- [x] CHK-002 [P0] The technical approach is in `plan.md`. Verify: `rg -n "quietHours|repeatWindow|releaseHeldNotices" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours/plan.md` prints each term.
- [x] CHK-003 [P1] Dependencies are available. Verify: `node -v` prints v22 or newer.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The backend typecheck passes. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend run typecheck` exits 0.
- [x] CHK-011 [P0] The delivery and definition tests pass with no console error. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/definition.vitest.ts tests/delivery.vitest.ts` exits 0.
- [x] CHK-012 [P1] Invalid window, zone and duration values are refused. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/definition.vitest.ts` exits 0 and names the three refusal reasons.
- [x] CHK-013 [P1] The gate follows the module pattern and reuses `deliverRecord` and the state-root helpers. Verify: `rg -n "from './state-root.js'" .skilled/skills/system-skilled-bots/backend/lib/delivery.ts` prints one line and no hand-joined state path appears in the diff.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria are met. Verify: every row of `acceptance-criteria.md` reads Met with observed evidence.
- [x] CHK-021 [P0] Manual scenario with the next free BOT number passes. Verify: the scenario passed on the server on 2026-12-31, recorded in `implementation-summary.md`.
- [x] CHK-022 [P1] Edge cases are tested: midnight wrap, explicit zone, host zone, daylight saving, reply-target pass, different answers with no answer text and sleep past the window end. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0.
- [x] CHK-023 [P1] Error scenarios are validated: a damaged hold marker and a damaged recent file. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this packet plans a feature and fixes no reported finding.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secret is added. Verify: `git diff -U0 | rg -n "sk-|ghp_|AKIA"` prints nothing.
- [x] CHK-031 [P0] Input validation covers both new keys. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/definition.vitest.ts` exits 0.
- [x] CHK-032 [P1] Hold and recent files are written owner-only and hold no notice text. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0 and the hold test checks mode 0600.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name `quietHours` and `repeatWindow`. Verify: `rg -n "quietHours|repeatWindow" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours/spec.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours/plan.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours/tasks.md` prints both terms in all three files.
- [x] CHK-041 [P1] Code comments keep the durable why with no phase or requirement id. Verify: `rg -n "REQ-|phase 3|003-quiet-hours" .skilled/skills/system-skilled-bots/backend/lib/delivery.ts .skilled/skills/system-skilled-bots/backend/lib/definition.ts` prints nothing new.
- [x] CHK-042 [P2] The user guide section 3.5 names both keys and states the first-pass limit, the host zone default, the kept-worktree exclusion and that the notice carries no text of the answer. Verify: `rg -n "quietHours|repeatWindow|first delivery pass" .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints those terms.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files live under `scratch/` only. Verify: `git status --short` lists no temp file outside `scratch/`.
- [x] CHK-051 [P1] `scratch/` is clean before completion. Verify: `ls specs/system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours/scratch` lists no leftover file.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-31
<!-- /ANCHOR:summary -->

---
