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

- [ ] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count.
- [ ] T002 List every failed reason dispatch and the runner can return, with file and line, in `$P/scratch/failed-reasons.md` (`$L/dispatch.ts`, `$L/runner.ts`). Verify: `rg -c 'maxDurationReached|timeout' $P/scratch/failed-reasons.md` prints a number above 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the table-driven `routeOutcome` test with one row per listed reason (`$R/tests/request-queue.vitest.ts`). Verify: `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` fails on the maxDurationReached row before the next task.
- [ ] T004 Route `maxDurationReached` to quarantine (`$L/request-drain.ts`). Verify: `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` prints 0 failed.
- [ ] T005 Add the timeout retry opt-in, default off, and document it in the template (`$L/definition.ts`, `$K/assets/bot-template.txt`, `$L/request-drain.ts`). Verify: `npx vitest run --no-coverage tests/request-queue.vitest.ts tests/definition.vitest.ts` prints 0 failed with a timeout row for each setting.
- [ ] T006 Skip grants for a request with a `high` injection warning (`$L/runner.ts`). Verify: `npx vitest run --no-coverage tests/runner.vitest.ts -t 'injection'` prints 0 failed with a granted kind that asks.
- [ ] T007 Check memory room and duplicates before raising a memory-proposal item (`$L/runner.ts`, `$L/memory.ts`). Verify: `npx vitest run --no-coverage tests/runner.vitest.ts -t 'memory proposal'` prints 0 failed with a full-memory case and a repeated-fact case that raise no item.
- [ ] T008 Print the drifted files and record `approval-renewed-over-drift` on a manual run (`$L/approval.ts`, `$L/runner.ts`, `$B`). Verify: `npx vitest run --no-coverage tests/approval.vitest.ts tests/cli-run.vitest.ts -t drift` prints 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Run the checker over the shipped recipes and this repository's bots (`$K/scripts/bot-check.cjs`). Verify: `node $K/scripts/bot-check.cjs .` prints no failure that was not in the baseline.
- [ ] T010 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0.
- [ ] T011 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing.
- [ ] T012 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0.
- [ ] T013 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The routeOutcome table routes maxDurationReached to quarantine and the runtime suite prints 0 failed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
