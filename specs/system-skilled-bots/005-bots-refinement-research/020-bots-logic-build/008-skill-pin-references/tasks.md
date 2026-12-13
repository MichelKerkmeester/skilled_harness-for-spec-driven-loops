---
title: "Tasks: Phase 8: skill-pin-references"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "skill pin references tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: skill-pin-references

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/008-skill-pin-references`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The digest is what makes a reference safe, so setup names its inputs first.

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: node_modules were already present in the worktree. Per the builder brief the whole suite is the coordinator's gate at merge, so the baseline is the ten affected files: 488 passed (488), typecheck exit 0, recorded in goal.md section 4.
- [x] T002 List the inputs of the approval digest in `$P/scratch/digest-inputs.md` (`$L/approval.ts`). Verify: `rg -c 'approval.ts:[0-9]+' $P/scratch/digest-inputs.md` prints a number above 0. Evidence: `scratch/digest-inputs.md` cites approval.ts:121 to approval.ts:173 for the three existing inputs and names the fourth this phase adds.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write reference, bound and digest tests (`$R/tests/skills.vitest.ts`, `$R/tests/approval.vitest.ts`). Verify: they fail before the next task. Evidence: before the code, the skills, dispatch and definition files ran 10 failed, 85 passed (95).
- [x] T004 Parse and resolve the reference form (`$L/skills.ts`, `$L/definition.ts`). Verify: `npx vitest run --no-coverage tests/skills.vitest.ts -t 'reference|outside'` prints 0 failed. Evidence: `-t 'reference'` 7 passed, 12 skipped; `-t 'outside'` 2 passed, 17 skipped; 0 failed (vitest prints no failed count at zero).
- [x] T005 Fold referenced bytes into the approval digest (`$L/approval.ts`). Verify: `npx vitest run --no-coverage tests/approval.vitest.ts -t 'reference'` prints 0 failed. Evidence: `tests/approval.vitest.ts -t 'reference'` 3 passed, 6 skipped, 0 failed.
- [x] T006 List references by path in the prompt (`$L/dispatch.ts`). Verify: `npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'reference'` prints 0 failed. Evidence: `tests/dispatch.vitest.ts -t 'reference'` 2 passed, 35 skipped, 0 failed.
- [x] T007 Document the form and pin sk-code-review by reference in the review recipes (`$K/assets/bot-template.txt`, `$K/assets/recipes/commit-reviewer/bot.txt`, `$K/assets/recipes/review-then-fix/bot.txt`). Verify: `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed. Evidence: `tests/recipe-gate.vitest.ts` passed inside the six-file run of 204 passed (204), 0 failed, including the new review-recipe pin case.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Confirm the inline form is unchanged (`$R/tests/skills.vitest.ts`). Verify: `npx vitest run --no-coverage tests/skills.vitest.ts -t 'inline'` prints 0 failed with the old caps. Evidence: `tests/skills.vitest.ts -t 'inline'` 2 passed, 17 skipped, 0 failed, with SKILL_MAX_BYTES 16384 and SKILLS_TOTAL_MAX_BYTES 20480 asserted.
- [x] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: the ten affected files 503 passed (503), 0 failed, up from 488; `npm run typecheck` exit 0. The whole suite is the coordinator's merge gate under the builder brief, so it was not run here.
- [x] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: all five rows Met in acceptance-criteria.md.
- [x] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: implementation-summary.md written with every changed file and the commands above.
- [x] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: validate.sh --strict printed RESULT: PASSED.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (none needed, per plan.md section 5)
- [x] A hub mode pins by reference and a changed reference refuses the run
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
