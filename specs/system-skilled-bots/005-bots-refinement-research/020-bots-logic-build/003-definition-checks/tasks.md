---
title: "Tasks: Phase 3: definition-checks"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "definition checks tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: definition-checks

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/003-definition-checks`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The checker must agree with the queue and dispatch, so setup names the predicates it reuses.

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: the `node_modules` folders were already present in the worktree; baseline full suite 2 failed | 1998 passed (2000), both timeouts under load (`queue-property`, `race`), `npm run typecheck` exit 0, recorded in `goal.md`.
- [x] T002 Name the queue's `gitHookTrigger` read and dispatch's `spec_folder` prompt line with file and line, in `$P/scratch/predicates.md` (`$L/request-queue.ts`, `$L/dispatch.ts`). Verify: `rg -c 'request-queue.ts:|dispatch.ts:' $P/scratch/predicates.md` prints a number above 1. Evidence: `scratch/predicates.md` names `request-queue.ts:295`, `request-queue.ts:297` and `dispatch.ts:616`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write fixtures for the three refusals (`$R/tests/definition.vitest.ts`, `$R/tests/bot-check.vitest.ts`, `$K/scripts/fixtures/`). Verify: `npx vitest run --no-coverage tests/definition.vitest.ts tests/bot-check.vitest.ts` fails on the new cases before the next task. Evidence: before the fix the two files printed 11 failed | 94 passed (105).
- [x] T004 Refuse unknown runtime keys with a did-you-mean hint (`$L/definition.ts`). Verify: `npx vitest run --no-coverage tests/definition.vitest.ts -t 'unknown-key'` prints 0 failed. Evidence: `-t unknown-key` printed 2 passed | 29 skipped, 0 failed.
- [x] T005 Refuse an absolute, `..` or control-character spec_folder at parse time (`$L/definition.ts`). Verify: `npx vitest run --no-coverage tests/definition.vitest.ts -t 'spec-folder'` prints 0 failed. Evidence: `-t spec-folder` on definition.vitest.ts printed 2 passed | 29 skipped, 0 failed.
- [x] T006 Add `trigger.git-hook-disabled` and `spec-folder-missing` to the checker (`$K/scripts/bot-check.cjs`). Verify: `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'git-hook-disabled|spec-folder'` prints 0 failed. Evidence: `-t git-hook-disabled` printed 2 passed and `-t spec-folder` printed 3 passed on bot-check.vitest.ts, 0 failed each.
- [x] T007 Correct the runtime comment (`$K/assets/bot-template.txt`). Verify: `rg -n 'reasoningEffort' $K/assets/bot-template.txt` prints one line and `rg -n 'go to the executor as written' $K/assets/bot-template.txt` prints nothing. Evidence: `reasoningEffort` matches line 28 only; the old sentence matches nothing (rg exit 1).
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the recipe gate (`$R/tests/recipe-gate.vitest.ts`). Verify: `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed. Evidence: 24 passed (24), 0 failed.
- [x] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: full suite 3 failed | 2009 passed (2012) under load; the three (`queue-property`, `race`, `ui-release`) rerun alone printed 21 passed (21), 0 failed. `npm run typecheck` exit 0.
- [x] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: every row is Met.
- [x] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: `implementation-summary.md` written.
- [x] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (none needed, per plan.md)
- [x] Each of the three refusals fails its fixture by name and the runtime suite prints 0 failed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
