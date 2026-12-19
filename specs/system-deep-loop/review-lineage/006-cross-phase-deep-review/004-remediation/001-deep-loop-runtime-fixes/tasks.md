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

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task stays `[B]` with its reason, and the packet does not close while one is left.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: REQ-001 to REQ-007 in `spec.md` §4, one per finding in scope. [VERIFIED_AT:ef410499029:975b5a2c50f2]
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: the affected-surface table in `plan.md` names each site and its test. [VERIFIED_AT:ef410499029:223a7fa10932]
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: the worker route change to DeepSeek is recorded in `decision-record.md`. [VERIFIED_AT:ef410499029:334a59e5eaa6]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` passes on the five changed scripts and the fixture (`implementation-summary.md` Verification). [VERIFIED_AT:ef410499029:ff33d34ce184]
- [x] CHK-011 [P0] The six suites plus `vibe-account-home.vitest.ts` print no failure: 331 passed, exit 0. [VERIFIED_AT:ef410499029:53817e1328b4]
- [x] CHK-012 [P1] Each new failure path logs and carries on to the failover check or returns non-zero, never exits silently. Evidence: T004 and T006. [VERIFIED_AT:ef410499029:b5f25be4a3d2]
- [x] CHK-013 [P1] The copy-back guard matches the fan-out call site's existing guard (REQ-004). [VERIFIED_AT:ef410499029:73bf60f6aca3]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of `acceptance-criteria.md` is Met. [VERIFIED_AT:ef410499029:b918cadcaa03]
- [x] CHK-021 [P0] Each new case failed with its fix reverted (T003 to T009, plus the two review fixes). [VERIFIED_AT:ef410499029:8ef54b192a0d]
- [x] CHK-022 [P1] Edge cases tested: a spelled-out unit such as "resets in 5 minutes" (T007), a held lock and a removed pool home (T005, T012). [VERIFIED_AT:ef410499029:7cf2f11f744e]
- [x] CHK-023 [P1] Error scenarios validated: an unfinished and a missing export return non-zero (T004), a read-only pool reaches the failover check (T006). [VERIFIED_AT:ef410499029:aa4cf8013d9a]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Finding classes: the lineage sign-in (REQ-001) and the copy-back guard (REQ-004) are `cross-consumer`, matching fixes already in the sibling call site; the export check (REQ-002), the lock (REQ-003), the reset parser (REQ-005), the hash chain (REQ-006) and the specs root (REQ-007) are `instance-only`. [VERIFIED_AT:ef410499029:4fd90de0bf84]
- [x] CHK-FIX-002 [P0] Same-class inventory: `copyBackIfNewer` has two callers and both are guarded; `phased-folder.cjs` holds no other `specs` root assumption (T009). [VERIFIED_AT:ef410499029:c6dedaafa86e]
- [x] CHK-FIX-003 [P0] Consumer inventory: the shared fixture `tests/helpers/completed-lineage-state.cjs` writes chained frames for `fanout-run.vitest.ts` (T008). [VERIFIED_AT:ef410499029:f15967e6038d]
- [x] CHK-FIX-004 [P0] Parser input: the reset parser has a milliseconds case, a spelled-out case and the `2h 5m` case; the ledger reader has a tampered `record_hash` case and a skipped-sequence case (`fanout-record-admission.vitest.ts:172`, `:182`). [VERIFIED_AT:ef410499029:817600915754]
- [x] CHK-FIX-005 [P1] Matrix: seven fixes by two states (fix in, fix reverted), fourteen observed runs, plus the two review fixes. [VERIFIED_AT:ef410499029:34d60a99f8b9]
- [x] CHK-FIX-006 [P1] The pooled cases run against temporary pool homes, never the real `~/.local/share/vibe-pools`. [VERIFIED_AT:ef410499029:cca80b82c0da]
- [x] CHK-FIX-007 [P1] Evidence is pinned by the `VERIFIED_AT` stamps at `ef410499029`. [VERIFIED_AT:ef410499029:0122a0e90b1b]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret appears in the diff; the token files in the tests are fixtures in temporary homes. [VERIFIED_AT:ef410499029:9c054f1eb511]
- [x] CHK-031 [P0] The ledger reader rejects a frame whose hash chain breaks, and every later frame (AC-006). [VERIFIED_AT:ef410499029:570411bcbf4f]
- [x] CHK-032 [P1] A lineage attempt leaves no copied sign-in in the cloud-synced checkout (AC-001). [VERIFIED_AT:ef410499029:91dd4ab72ce1]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and this file name the same worker route and the same frame source. [VERIFIED_AT:ef410499029:9a904f335c35]
- [x] CHK-041 [P1] The comment hygiene scan of the diff found no spec path, task, requirement or finding id. [VERIFIED_AT:ef410499029:f81580743b55]
- [x] CHK-042 [P2] N/A: no README describes the changed internals. [VERIFIED_AT:ef410499029:f4ddb58853cd]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Revert copies lived in the session scratchpad, outside the repository. [VERIFIED_AT:ef410499029:61cd165342b4]
- [x] CHK-051 [P1] The packet `scratch/` folder holds only `.gitkeep`. [VERIFIED_AT:ef410499029:d6fa7e696028]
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
