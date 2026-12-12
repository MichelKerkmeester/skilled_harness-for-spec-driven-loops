---
title: "Tasks: Phase 7: advisor-routing-and-recipes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "advisor routing and recipes tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: advisor-routing-and-recipes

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The live probe output is the before picture; the same probe after the change is the after picture.

- [ ] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count.
- [ ] T002 Record the advisor baseline for the drift guard and golden prompts (`$A`). Verify: `npx vitest run tests/command-bridges-drift-guard.vitest.ts tests/routing-golden-prompts.vitest.ts` prints its pass count, recorded in `$P/goal.md`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add the three probe prompts to the golden fixture (`$A/scripts/fixtures/gate2-golden-prompts.jsonl`). Verify: `npx vitest run tests/routing-golden-prompts.vitest.ts` in `$A` fails on at least two of them before the next task.
- [ ] T004 Retire the four /bots:* hand rows (`$A/lib/scorer/projection.ts`, `$A/tests/command-bridges-drift-guard.vitest.ts`). Verify: `rg -c "name: '/bots:" $A/lib/scorer/projection.ts` prints nothing and the drift guard prints 0 failed.
- [ ] T005 Widen the bots command signals (`$K/command-metadata.json`). Verify: `npx vitest run tests/routing-golden-prompts.vitest.ts` in `$A` prints 0 failed.
- [ ] T006 Move the two recipes to worktree isolation (`$K/assets/recipes/clickup-code-review/bot.txt`, `$K/assets/recipes/review-then-fix/bot.txt`, `$K/assets/recipes/README.md`). Verify: `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed.
- [ ] T007 Add the scheduled-deep-review recipe and the deep-loop pointer (`$K/assets/recipes/scheduled-deep-review/`, `.skilled/skills/system-deep-loop/deep-review/`). Verify: `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed and `rg -n '/bots:create' .skilled/skills/system-deep-loop/deep-review` prints at least one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Rebuild the advisor in the worktree and rerun the three live probes (`.skilled/bin/skill-advisor.cjs`). Verify: each probe prints system-skilled-bots as its first skill.
- [ ] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0.
- [ ] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing.
- [ ] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0.
- [ ] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The three probes route to bots and both recipes run in a worktree
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
