---
title: "Tasks: Phase 13: spec-kit-and-git-integration"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "spec kit and git integration tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 13: spec-kit-and-git-integration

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/013-spec-kit-and-git-integration`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The research asks for a short design note before each wave 4 item, and the trailer must follow sk-git's rules, so both come first.

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: node_modules already present in the worktree; baselines on the base: 16 targeted files 500 passed, typecheck exit 0, post-commit-leg 34 passed (recorded in goal.md). Deviation: the builder brief forbids the whole suite on a worker, so the targeted files stand in; the coordinator's integration run is the whole-suite gate.
- [x] T002 Write ADR-001 (goal slice and postcheck), ADR-002 (rewrite supersede, with the rebase answer) and ADR-003 (trailer, after reading `.skilled/skills/sk-git/references/commit-workflows.md`) (`$P/decision-record.md`). Verify: `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3. Evidence: `rg -c '^### ADR-00[123]'` prints 3.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the goal slice to spec-bound prompts under the budget (`$L/dispatch.ts`). Verify: `npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'goal slice'` prints 0 failed with a no-goal case. Evidence: 4 passed, 0 failed, a no-goal case included.
- [x] T004 Add the opt-in validate postcheck (`$L/definition.ts`, `$L/runner.ts`). Verify: `npx vitest run --no-coverage tests/postcheck.vitest.ts -t 'validate'` prints 0 failed. Evidence: 4 passed, 0 failed.
- [x] T005 Write the scratch repository test for amend, rebase and cherry-pick (`$R/tests/post-rewrite-leg.test.sh`). Verify: it fails on the amend case before the next task, and its rebase output is quoted in ADR-002. Evidence: 29 passed, 9 failed, exit 1 on the base hook; ADR-002 quotes the rebase trace.
- [x] T006 Add the post-rewrite bots leg and supersede by old SHA (`.skilled/scripts/git-hooks/post-rewrite`, `$L/request-queue.ts`, `$B`). Verify: `bash $R/tests/post-rewrite-leg.test.sh` exits 0. Evidence: 38 passed, 0 failed, exit 0.
- [x] T007 Add the bot commit trailer (`$L/runner.ts`). Verify: `npx vitest run --no-coverage tests/runner.vitest.ts -t 'trailer'` prints 0 failed and the trailer passes the real commit-msg hook in the scratch repository. Evidence: 2 passed, 0 failed; prepare-commit-msg.test.sh row 18c commits through the real commit-msg hook, PASS=100.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Rerun the post-commit leg test (`$R/tests/post-commit-leg.test.sh`). Verify: `bash $R/tests/post-commit-leg.test.sh` exits 0. Evidence: 34 passed, 0 failed, exit 0.
- [x] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: 20 targeted files 601 passed after the three expected-shape updates (rerun of those 3 files 79 passed), typecheck exit 0. Whole suite left to the coordinator per the builder brief.
- [x] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: five rows Met, no Unmet row.
- [x] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: implementation-summary.md written with its verification table.
- [x] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: validate.sh --strict prints RESULT: PASSED.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] The goal slice, the postcheck, the rewrite leg and the trailer each pass their tests
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
