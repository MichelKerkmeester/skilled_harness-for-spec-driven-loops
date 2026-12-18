---
title: "Tasks: Phase 28: test-suite-slimming"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "test suite slimming tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 28: test-suite-slimming

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation
<!-- FILL: Keep the prefix table and add the two shell variables this task list uses. GOOD: `R` is `scripts/rotate-logs.sh`. `A` is `logs/archive/`. WEAK: Variables are defined below. -->

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
<!-- FILL: Replace the sample tasks with the real setup steps. Each task names a file and a verify command. GOOD: T001 Confirm `logs/archive/` holds 10 archives. Verify: `ls logs/archive | wc -l` prints 10. WEAK: T001 Set up the project. -->

- [x] T001 Record the baseline duration of each target test file on main (`runtime/tests/`). Verify: `npx vitest run tests/race.vitest.ts tests/shared-lease.vitest.ts tests/gateway.vitest.ts tests/sandbox.vitest.ts` prints each file's time, written into `implementation-summary.md`. Evidence: Baseline per-file times recorded in implementation-summary.md (race 61.0 s, shared-lease 22.5 s, lease-refresh-window 10.1 s, gateway 12.6 s, sandbox 44.3 s, runner 130.7 s). [VERIFIED_AT:b29e6fb50da]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [x] T002 Lower the default drain race rounds and keep one synchronized competition (`runtime/tests/race.vitest.ts`). Verify: `npx vitest run tests/race.vitest.ts` passes in less time than its T001 baseline. Evidence: race 61.0 s to 12.5 s, 5 of 5 rounds lost a claim. [VERIFIED_AT:b29e6fb50da]
- [x] T003 Move throughput budgets into an opt-in performance project (`runtime/vitest.config.ts`). Verify: `npm test` no longer runs them and the opt-in command runs and passes them. Evidence: Done as an env switch plus `npm run test:stress`, not a Vitest project. The stress run passed 190 of 190. [VERIFIED_AT:640dcddc0eb]
- [x] T004 Cut the default shared-lease load repetitions (`runtime/tests/shared-lease.vitest.ts`). Verify: `npx vitest run tests/shared-lease.vitest.ts` passes in less time than its T001 baseline. Evidence: shared-lease 22.5 s to 14.9 s. [VERIFIED_AT:ad30916f099]
- [x] T005 Replace the lease busy-loop durations with bounded contention (`runtime/tests/shared-lease.vitest.ts`). Verify: both contention-state tests still pass and the file runs faster. Evidence: Done in `lease-refresh-window.vitest.ts`, the review's evidence file. Both states pass, 10.1 s to 3.0 s. [VERIFIED_AT:d8604e05b4d]
- [x] T006 Synchronize the gateway concurrency case without a delay (`runtime/tests/gateway.vitest.ts`). Verify: `npx vitest run tests/gateway.vitest.ts -t "concurren"` passes and fails against the pre-027 gateway. Evidence: Passes, and fails in 80 ms on "expected length 1 but got 2" against the old cap logic. [VERIFIED_AT:c5b665a987d]
- [x] T007 Fold the sandbox start-report assertions into the existing success and refusal cases (`runtime/tests/sandbox.vitest.ts`). Verify: `npx vitest run tests/sandbox.vitest.ts -t "start"` passes with one fewer case. Evidence: One fewer case, 44.3 s to 39.9 s. [VERIFIED_AT:51d7d3c51fe]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [x] T008 Rerun the full bots suite (`runtime/`). Verify: `npm test` prints `0 failed` and a Duration below 465.05s. Evidence: 0 failed, Duration 414.63 s. [VERIFIED_AT:51d7d3c51fe]
- [x] T009 Validate this packet (`specs/system-skilled-bots/005-bots-refinement-research/028-test-suite-slimming`). Verify: `validate.sh --strict` prints `RESULT: PASSED`. Evidence: `validate.sh --strict` RESULT: PASSED. [VERIFIED_AT:51d7d3c51fe]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



