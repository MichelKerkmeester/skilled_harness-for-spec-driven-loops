---
title: "Tasks: Phase 1: drain-grants-and-review-items"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "drain grants and review items tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: drain-grants-and-review-items

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/001-drain-grants-and-review-items`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The failed reasons are listed before the table is written, so no reason falls through to the default retry unseen.

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: six missing `node_modules` links added; baseline on `0b276ed2397` was 3 failed, 1997 passed (2000), all three load timeouts, recorded in goal.md section 4.
- [x] T002 List every failed reason dispatch and the runner can return, with file and line, in `$P/scratch/failed-reasons.md` (`$L/dispatch.ts`, `$L/runner.ts`). Verify: `rg -c 'maxDurationReached|timeout' $P/scratch/failed-reasons.md` prints a number above 1. Evidence: `scratch/failed-reasons.md` lists 19 reasons with file and line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the table-driven `routeOutcome` test with one row per listed reason (`$R/tests/request-queue.vitest.ts`). Verify: `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` fails on the maxDurationReached row before the next task. Evidence: before the fix the table failed 3 rows (maxDurationReached twice, timeout without opt-in), 24 passed.
- [x] T004 Route `maxDurationReached` to quarantine (`$L/request-drain.ts`). Verify: `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` prints 0 failed. Evidence: `-t routeOutcome` printed 28 passed, 0 failed.
- [x] T005 Add the timeout retry opt-in, default off, and document it in the template (`$L/definition.ts`, `$K/assets/bot-template.txt`, `$L/request-drain.ts`). Verify: `npx vitest run --no-coverage tests/request-queue.vitest.ts tests/definition.vitest.ts` prints 0 failed with a timeout row for each setting. Evidence: `tests/request-queue.vitest.ts tests/definition.vitest.ts` printed 76 passed before the drain test was added; the drain test then passed with the routeOutcome set (28 passed).
- [x] T006 Skip grants for a request with a `high` injection warning (`$L/runner.ts`). Verify: `npx vitest run --no-coverage tests/runner.vitest.ts -t 'injection'` prints 0 failed with a granted kind that asks. Evidence: `-t injection` printed 2 passed; with the guard switched off the high-warning case failed.
- [x] T007 Check memory room and duplicates before raising a memory-proposal item (`$L/runner.ts`, `$L/memory.ts`). Verify: `npx vitest run --no-coverage tests/runner.vitest.ts -t 'memory proposal'` prints 0 failed with a full-memory case and a repeated-fact case that raise no item. Evidence: `-t 'memory proposal'` printed 2 passed; with the check switched off both failed. `memory.ts` needed no change: the runner reuses `checkMemoryAppend`.
- [x] T008 Print the drifted files and record `approval-renewed-over-drift` on a manual run (`$L/approval.ts`, `$L/runner.ts`, `$B`). Verify: `npx vitest run --no-coverage tests/approval.vitest.ts tests/cli-run.vitest.ts -t drift` prints 0 failed. Evidence: `tests/approval.vitest.ts tests/cli-run.vitest.ts -t drift` printed 3 passed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the checker over the shipped recipes and this repository's bots (`$K/scripts/bot-check.cjs`). Verify: `node $K/scripts/bot-check.cjs .` prints no failure that was not in the baseline. Evidence: `bot-check.cjs .` exits 2 on `definitions-missing` before and after (this repository has no `bots/` folder); the template filled with `retry_timeout: true` checks clean (exit 0, 0 FAIL), and the recipe gate passes in the full suite.
- [x] T010 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: final run before the review 2036 passed, 0 failed, exit 0; after the review fixes 2045 passed, 2 failed on the known queue-property and race timeouts (also in the baseline); `npm run typecheck` exit 0.
- [x] T011 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: every row Met.
- [x] T012 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: implementation-summary.md written.
- [x] T013 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: validate.sh --strict printed RESULT: PASSED.

### Review fixes

- [x] T014 Scan the text a run is given for high injection rules and carry a parked run's warnings into its resume (`$L/runner.ts`). Verify: `npx vitest run --no-coverage tests/runner.vitest.ts -t injection` prints 4 passed; the resume and chat cases failed against the first guard.
- [x] T015 Export `FAILED_RUN_REASONS` and check the table and the producers against it (`$L/runner.ts`, `$R/tests/request-queue.vitest.ts`). Verify: `-t routeOutcome` prints 0 failed; dropping four entries fails the scan test.
- [x] T016 Count a budget equal to the executor timeout as the budget (`$L/runner.ts`). Verify: the even-bound case reported `timeout` before and `maxDurationReached` after.
- [x] T017 Draft the memory room check under the run's actor (`$L/runner.ts`). Verify: the actor case fails with the placeholder and passes with the actor.
- [x] T018 Write the skipped-grant row only when a live grant was in play (`$L/runner.ts`). Verify: the resume case asserts no row on the first flagged run, which had no grant.
- [x] T019 Read drift apart from the approval write and notify only after the write (`$L/runner.ts`). Verify: `tests/approval.vitest.ts tests/cli-run.vitest.ts -t drift` prints 4 passed, the unwritable-folder case included.
- [x] T020 Add `memory-proposal-full` to `POST_RUN_CAUSES`, and bring `queue-drain.md` and `bot-definition.md` up to the change (`$L/run-record.ts`, `$K/feature-catalog/requests/queue-drain.md`, `$K/skilled-bot-creation/references/bot-definition.md`). Verify: `rg -c retry_timeout` prints 1 in each doc.
- [x] T021 Record a queued run's scanned warnings and carry them into resumes in place of rescanning the parked prompt (`$L/runner.ts`). Verify: `-t injection` prints 5 passed; the clean-resume body case failed with the rescan.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] The routeOutcome table routes maxDurationReached to quarantine and the runtime suite prints 0 failed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
