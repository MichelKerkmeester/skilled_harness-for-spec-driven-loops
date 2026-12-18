---
title: "Tasks: Phase 29: test-suite-slimming-pass-2"
description: "Ordered tasks for the second bots test-suite slimming pass: baselines, one task per review finding with its measurement or mutation check, then the full-suite and stress verification."
trigger_phrases:
  - "test suite slimming pass 2 tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 29: test-suite-slimming-pass-2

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at.

`R` is `.skilled/skills/system-skilled-bots/runtime/`, where every command runs. `T` is `R/tests/`. `VR` is `npx vitest run --no-coverage`. Each finding is one commit. A speed task records its files' summed test time before and after in `implementation-summary.md`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the per-file baseline durations of every file this packet touches, on main (`T`). Verify: `VR` over those files prints each file's time, and the times are written into `scratch/baseline-files.log`. Evidence: `scratch/baseline-files.log` written on main `4baa60bb013`.
- [x] T002 Record each Vitest project's duration on main for finding 15 (`R/vitest.config.ts`). Verify: `VR --project <name>` for each of the three projects prints a Duration, written into `scratch/baseline-projects.log`. Evidence: `scratch/baseline-projects.log`: light 4.45 s, process 515.73 s, timing 370 ms.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Finding 8: end the heartbeat tests on the third observed heartbeat and the lost-lease line, with the child stopped by a file instead of `sleep 3` (`T/lease-heartbeat.vitest.ts`). Verify: `VR tests/lease-heartbeat.vitest.ts` passes faster than its T001 time, and fails when `leaseHeartbeatMs` is raised past the deadline. Evidence: `c1633cdbd15`: 10.38 s to 4.00 s; `leaseHeartbeatMs` 30_000 failed, reverted.
- [x] T004 Finding 8: wait for the intended log size and a later ceiling poll instead of 600 ms in the output-control tests (`T/run-control.vitest.ts`). Verify: `VR tests/run-control.vitest.ts` passes faster than its T001 time. Evidence: `005284bc968`: 38.94 s to 37.65 s.
- [x] T005 Finding 11: assert a fake-provider creation receipt for the approved-config sandbox case and the exact refusal reason with zero spawns for the unreadable case (`T/sandbox.vitest.ts`). Verify: `VR tests/sandbox.vitest.ts -t "approved"` passes, and fails when the run is forced onto the host path. Evidence: `c279592ccf0`: host path failed on `expected -1 to be 1`, reverted.
- [x] T006 Findings 13 and 21: generate the 65 conformance cases with `it.each(conformanceCases())` from the independent capability matrix and drop timeouts equal to the project default (`T/channel-conformance.vitest.ts`). Verify: `VR tests/channel-conformance.vitest.ts` still reports 65 conformance cases passing. Evidence: `e55f65d7d84`: all 101 names identical to baseline.
- [x] T007 Finding 12: build one immutable denial fixture for the six Darwin worktree cases and loop the protected targets over it (`T/seatbelt.vitest.ts`). Verify: `VR tests/seatbelt.vitest.ts` passes faster than its T001 time with all six targets still named in the output. Evidence: `37c409bb14c`: 11337 ms to 6639 ms; six named rows; a writable row failed by name.
- [x] T008 Finding 6: give `tempRepo()` and `tempSkilledTree()` a once-per-file `git init` template copied per call, and add origin after the copy (`T/support.ts`). Verify: `VR` over the callers of those helpers passes faster than their T001 times. Evidence: `45b1cc371ee`: 26 callers 151.33 s to 117.76 s, 935/935 passed.
- [x] T009 Finding 6: route `statusWorld()` and `statusCheckout()` through the template-backed helpers (`T/status-support.ts`). Verify: `VR tests/installer.vitest.ts tests/first-run-setup.vitest.ts` passes faster than their T001 times. Evidence: No edit needed, helpers already call `tempRepo()`: installer 120679 to 58368 ms, first-run-setup 38144 to 35793 ms.
- [x] T010 Finding 16: remove the duplicate retry/recovery dispatch (`T/gateway.vitest.ts`). Verify: `VR tests/gateway.vitest.ts` passes with one fewer dispatch. Evidence: `2248a998442`: test 369 ms to 211 ms.
- [x] T011 Finding 17: reuse the local under-cap fixture for the shared-spend case and split the pure parsing and replacement checks from the filesystem path (`T/spend-window.vitest.ts`). Verify: `VR tests/spend-window.vitest.ts` passes with shared summation, old-entry exclusion and malformed-list refusal still asserted. Evidence: `f3ddaa14fcf`: 3548 ms to 3149 ms; summation, old-entry exclusion and unreadable refusal still asserted.
- [x] T012 Finding 14: replace the glob mirror with a check that every test file is collected exactly once by Vitest itself (`T/suite-shape.vitest.ts`). Verify: `VR tests/suite-shape.vitest.ts` passes, and fails when a test file is moved outside every project include. Evidence: `272724d51ac`: excluding gateway.vitest.ts failed by name, reverted.
- [x] T013 Finding 18: table-drive the CLI JSON refusal cases, one row per verb (`T/cli-json-error.vitest.ts`). Verify: `VR tests/cli-json-error.vitest.ts` passes with the activity, channel-list and transcript verbs all present. Evidence: `71555c9ee04`: three verb titles unchanged; wrong class failed its row.
- [x] T014 Finding 23: check the test marker on the environment `botWorld()` builds without building a whole world for it (`T/channel-imessage.vitest.ts`). Verify: `VR tests/channel-imessage.vitest.ts -t "marker"` passes. Evidence: `6ff007703de`: 1354 ms to 909 ms; marker check passes in run-control.
- [x] T015 Finding 22: compare settled spend with the hold observed before the call ends, not a recomputed price (`T/gateway.vitest.ts`). Verify: `VR tests/gateway.vitest.ts` passes, and the settlement case fails when settlement charges a different amount from the hold. Evidence: `68e9ba97271`: doubled charge failed both tests; lib clean.
- [x] T016 Finding 15: reclassify mixed light-project files only if T002 shows a saving, and record the decision either way (`R/vitest.config.ts`). Verify: `VR --project <changed>` beats its T002 Duration, or `implementation-summary.md` records why nothing changed. Evidence: No change: light is under 1% of the suite, recorded in `implementation-summary.md`.
- [x] T017 Finding 19: give canonicalization, digests and nonce state to the narrower approval suite and child start and authorization outcome to the runner suite (`T/approval-narrowing.vitest.ts`, `T/approval-run-path.vitest.ts`). Verify: `VR tests/approval-narrowing.vitest.ts tests/approval-run-path.vitest.ts` passes with every refusal reason still asserted in one of them. Evidence: `ca5bbd7b34b`: 43 passed; sha1 digest and base64 nonce failed the narrowing suite.
- [x] T018 Finding 20: assert codes, values and streams instead of full prose outside the golden contracts (`T/cli-verb-aliases.vitest.ts`, `T/gateway.vitest.ts`, `T/run-control.vitest.ts`). Verify: `VR` over those files passes and `tests/cli-golden-output.vitest.ts` still passes unchanged. Evidence: `6439ad910c9`: 49 passed with cli-golden-output unchanged.
- [x] T019 Finding 21: drop per-test timeouts equal to the project default in the remaining files (`T/shared-lease.vitest.ts`, `T/race.vitest.ts`). Verify: `rg -n '120_000' tests/shared-lease.vitest.ts tests/race.vitest.ts` prints only hook limits, and `VR` over both passes. Evidence: `9365a1054b6`: `rg 120_000` prints only the afterEach line.
- [x] T020 Finding 3 remainder: move the nine timing assertions behind `stressIt`, keeping a functional large-input check in the scan tests (`T/action-kind`, `channel-imessage`, `channel-sms`, `conversation`, `cron-translator`, `fixture-candidate`, `run-cost`, `seatbelt`, `slot-lister` `.vitest.ts`). Verify: `VR` over those files passes with the timing cases skipped, and `SKILLED_BOTS_STRESS=1 VR` over them passes. Evidence: `723802bf1fa`, `61e3a37576a`: default skips 3 of 65; stress passes 65 and 161.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T021 Run the full bots suite on the final tree (`R`). Verify: `npm test` prints 0 failed and a Duration below 413.24 s. Evidence: 394.11 s, 147 files passed, 0 failed, exit 0.
- [x] T022 Run the stress run on every changed file (`R`). Verify: `SKILLED_BOTS_STRESS=1 VR <changed files>` exits 0. Evidence: 21 files, 482 passed, exit 0.
- [x] T023 Write the before and after figures and decisions (`implementation-summary.md`). Verify: `rg -n 'before' implementation-summary.md` prints the per-finding table. Evidence: Per-finding before and after table written.
- [x] T024 Validate this packet (`specs/system-skilled-bots/005-bots-refinement-research/029-test-suite-slimming-pass-2`). Verify: `validate.sh --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED`, Errors 0, Warnings 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: every mutation check in T003, T005, T012 and T015 failed on the fault and passed after the revert
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
- **Review**: `../027-safety-layer-fixes/review/astra-test-architecture.md`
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

A blocked finding is marked `[B]` with its reason and left out of the commit series. It does not block the others.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P0] Technical approach defined in plan.md
- [x] CHK-003 [P1] Baselines recorded: `scratch/baseline-files.log` and `scratch/baseline-projects.log` exist
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` in `R` exits 0 Evidence: exit 0 after every change.
- [x] CHK-011 [P0] `git diff --stat main -- R/lib` prints nothing Evidence: empty.
- [x] CHK-012 [P1] Every new event wait carries a deadline Evidence: `until` 10 s, `waitFor` 20 s.
- [x] CHK-013 [P1] No spec path or finding id appears in a code comment: `rg -n 'finding [0-9]|specs/' T` prints nothing new Evidence: no hits in the diff.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met Evidence: AC-001 to AC-008 Met.
- [x] CHK-021 [P0] Mutation checks done for findings 8, 11, 14 and 22 Evidence: T003, T005, T012, T015.
- [x] CHK-022 [P1] Stress run passes on the changed files Evidence: 482 passed.
- [x] CHK-023 [P1] Every speed finding shows a measured saving or is reverted Evidence: per-finding table.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] N/A beyond one check: the Messages-access protection in `T/channel-imessage.vitest.ts` still runs by default after T014 Evidence: guard test still runs, 32 passed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized
- [x] CHK-041 [P1] Each changed helper comment states why it exists Evidence: template comment in support.ts.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only
- [x] CHK-051 [P1] scratch/ holds only the baseline logs at completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-18
<!-- /ANCHOR:summary -->

---
