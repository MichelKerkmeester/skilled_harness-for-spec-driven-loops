---
title: "Tasks: Phase 1: deep-loop-runtime-fixes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "deep loop runtime fixes tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: deep-loop-runtime-fixes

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

`S` is `.skilled/skills/system-deep-loop/runtime/scripts`. `U` is `.skilled/skills/system-deep-loop/runtime/tests/unit`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
- [x] T001 Record the six-suite baseline (`U/`). Verify: the six-suite vitest run prints `Tests  318 passed (318)`. Evidence (2026-12-19): 318 is the planning baseline in `spec.md`; the final run of 329 equals 318 plus the 11 new cases, so no existing case was lost. [VERIFIED_AT:ef410499029:9dd097011416]
- [x] T002 Confirm each finding still sits at its cited line (`S/`). Verify: `rg -n 'copyBackIfNewer|readVibeExport|locateCandidate|parseResetInMs' S` lists the cited sites. Evidence (2026-12-19): each worker and the orchestrator found every cited site before editing (`copyBackIfNewer` in `lib/vibe-account-home.cjs`, the success return in `quota-failover-run.cjs`, `parseResetInMs`, `readLineageLedgerEvents`, `locateCandidate`). [VERIFIED_AT:ef410499029:fd5cc884a249]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
- [x] T003 Add `clearVibeSignIn` and call it after copy-back in the lineage attempt (`S/lib/vibe-account-home.cjs`, `S/fanout-run.cjs`). Verify: the new REQ-001 case passes and fails with the call removed. Evidence (2026-12-19): `fanout-run.vitest.ts` 256/256 passed with the fix; with the call commented out, 1 failed (`fanout-run.vitest.ts:6438`, lineage vibe-home still held `oidc_tokens.json`), 255 passed; file restored. [VERIFIED_AT:ef410499029:99b4b6c8956d]
- [x] T004 Read the Vibe export before a success return (`S/quota-failover-run.cjs`). Verify: the new REQ-002 cases in `U/quota-failover-run.vitest.ts` pass. Evidence (2026-12-19): `quota-failover-run.vitest.ts` 12/12 passed; against the HEAD script the two new cases (unfinished export, no export) failed, 10 passed; fix restored. [VERIFIED_AT:ef410499029:1d96463fb886]
- [x] T005 Take a lock around the read, compare and write of `copyBackIfNewer` (`S/lib/vibe-account-home.cjs`). Verify: the new REQ-003 case passes. Evidence (2026-12-19): new `vibe-account-home.vitest.ts` plus `quota-failover-run.vitest.ts` 15/15 passed; with the lock removed the held-lock case failed, 2 passed; `seedVibeHome` copies only the token and auth files, so the lock file never reaches a run home. [VERIFIED_AT:ef410499029:9ec12a7eb00d]
- [x] T006 Guard the copy-back call in the single-dispatch loop (`S/quota-failover-run.cjs`). Verify: the new REQ-004 case passes. Evidence (2026-12-19): `quota-failover-run.vitest.ts` 13/13 passed; with the bare call restored the new read-only-pool case failed, 12 passed. [VERIFIED_AT:ef410499029:ded774463b77]
- [x] T007 Read `ms` as milliseconds in the reset parser (`S/lib/quota-account-state.cjs`). Verify: the new REQ-005 case passes. Evidence (2026-12-19): the worker's lookahead dropped spelled-out units ("resets in 5 minutes" read null, HEAD read 300000); the orchestrator changed the unit to `ms(?![a-z])|[dhms]` followed by `[a-z]*` and added a spelled-out case. `quota-account-state.vitest.ts` 8/8 passed; against HEAD 2 failed (500ms, spelled-out), 6 passed. [VERIFIED_AT:ef410499029:7ede8b01bfd6]
- [x] T008 Check the hash chain in `readLineageLedgerEvents` (`S/fanout-run.cjs`). Verify: the new REQ-006 case and `U/fanout-record-admission.vitest.ts` pass. Evidence (2026-12-19): `fanout-record-admission.vitest.ts` 8/8 passed; with the chain gate removed both new cases failed, 6 passed. The worker also made the shared fixture `tests/helpers/completed-lineage-state.cjs` write chained frames, needed by `fanout-run.vitest.ts`. Real-writer check: the new reader accepts every frame of all 765 non-quarantine ledgers under `specs/`, the same as the HEAD reader. [VERIFIED_AT:ef410499029:e4eece3bb1cc]
- [x] T009 Accept `.opencode/specs/` in `locateCandidate` (`S/phased-folder.cjs`). Verify: the new REQ-007 case passes. Evidence (2026-12-19): `phased-folder.vitest.ts` 15/15 passed; against HEAD the new case failed, 14 passed; no other `specs` root assumption in the file. [VERIFIED_AT:ef410499029:8ae2ed417021]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
- [x] T010 Run the six suites after every fix (`U/`). Verify: no failure and at least 318 passed. Evidence (2026-12-19): the six suites plus the new `vibe-account-home.vitest.ts`: Test Files 7 passed, Tests 329 passed (329), exit 0. [VERIFIED_AT:ef410499029:b20040eb3c4e]
- [x] T011 Revert each fix once and rerun its case (`S/`). Verify: each new case fails with its fix reverted. Evidence (2026-12-19): each fix was reverted once and its new case failed (recorded on T003 to T009); every fix was restored and the 329-case run passed after. [VERIFIED_AT:ef410499029:52242ded1e25]
- [x] T012 Run the step 11 review on the changed files (`S/`). Verify: the review returns no P0 and no open P1. Evidence (2026-12-19): DeepSeek Flash max review (CODE-REVIEW marker) of the full diff: P0 none, P1 spelled-out milliseconds read as minutes, P2 the lock helper recreated a removed pool home. Both fixed with a new case each; both cases failed on the previous version; full run 331/331. [VERIFIED_AT:ef410499029:6d3945a7563c]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
- [x] All tasks marked `[x]` [VERIFIED_AT:ef410499029:48f199ca2b41]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:ef410499029:dfdf9422c311]
- [x] Manual verification passed: the revert check of T011 printed a failure for each new case [VERIFIED_AT:ef410499029:9a571d39ec5b]
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Findings**: See `../../review-synthesis.md` §3
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist
<!-- FILL: Fill each checklist section below. GOOD: Each CHK line names the command that answers it. WEAK: The checklist is done. -->

<!-- ANCHOR:protocol -->
## Verification Protocol
<!-- FILL: Keep the three rows and add the rule this packet uses for a blocked task. GOOD: P0 blocks close. P1 needs a recorded reason. WEAK: Follow the priorities. -->

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation
<!-- FILL: Write one check per setup fact, each with a command. GOOD: CHK-001 [P0] The start commit is in `goal.md` section 4. WEAK: Setup is ready. -->

- [ ] CHK-001 [P0] Requirements documented in spec.md
- [ ] CHK-002 [P0] Technical approach defined in plan.md
- [ ] CHK-003 [P1] Dependencies identified and available
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality
<!-- FILL: Write one check per file rule. A command must answer it. GOOD: CHK-010 [P0] `bash -n scripts/rotate-logs.sh` exits 0. WEAK: Code is clean. -->

- [ ] CHK-010 [P0] Code passes lint/format checks
- [ ] CHK-011 [P0] No console errors or warnings
- [ ] CHK-012 [P1] Error handling implemented
- [ ] CHK-013 [P1] Code follows project patterns
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist
<!-- FILL: Write one check per acceptance criterion. GOOD: CHK-020 [P0] `--keep 3` leaves 3 archives. WEAK: Tests pass. -->

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] Manual testing complete
- [ ] CHK-022 [P1] Edge cases tested
- [ ] CHK-023 [P1] Error scenarios validated
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS
<!-- FILL: Write this section when the packet fixes a reported finding. Delete it otherwise. GOOD: CHK-FIX-001 [P0] Every finding names one class. WEAK: All findings handled. -->

- [ ] CHK-FIX-001 [P0] Each actionable finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation`.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory completed, or instance-only status proven by grep.
- [ ] CHK-FIX-003 [P0] Consumer inventory completed for changed helpers, policies, schema fields, response fields, docs, and tests.
- [ ] CHK-FIX-004 [P0] Security/path/parser/redaction fixes include adversarial table tests for delimiter, joined-input, outside-root, no-op, and fallback cases.
- [ ] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed.
- [ ] CHK-FIX-006 [P1] Hostile env/global-state variant executed when tests or code read process-wide state.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to a fix SHA or explicit diff range, not a moving branch-relative range.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security
<!-- FILL: Write one check per security surface. Write `N/A` with a reason when none applies. GOOD: CHK-030 [P0] `scripts/rotate-logs.sh` reads no credential. WEAK: Security is fine. -->

- [ ] CHK-030 [P0] No hardcoded secrets
- [ ] CHK-031 [P0] Input validation implemented
- [ ] CHK-032 [P1] Auth/authz working correctly
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation
<!-- FILL: Write one check per document that must agree. GOOD: CHK-040 [P1] `spec.md` and `tasks.md` both name `--keep <n>`. WEAK: Docs are updated. -->

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized
- [ ] CHK-041 [P1] Code comments adequate
- [ ] CHK-042 [P2] README updated (if applicable)
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization
<!-- FILL: Write one check per file location rule. GOOD: CHK-050 [P1] Test copies live under `scratch/test/`. WEAK: Files are organized. -->

- [ ] CHK-050 [P1] Temp files in scratch/ only
- [ ] CHK-051 [P1] scratch/ cleaned before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary
<!-- FILL: Count the boxes by priority and write the three totals. GOOD: P0 12, P1 13, P2 1. WEAK: Most items done. -->

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | [X] | [ ]/[X] |
| P1 Items | [Y] | [ ]/[Y] |
| P2 Items | [Z] | [ ]/[Z] |

**Verification Date**: 2026-12-19
<!-- /ANCHOR:summary -->

---



