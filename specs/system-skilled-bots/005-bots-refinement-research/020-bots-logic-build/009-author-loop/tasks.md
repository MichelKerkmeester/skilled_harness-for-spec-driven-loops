---
title: "Tasks: Phase 9: author-loop"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "author loop tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: author-loop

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/009-author-loop`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

A fixture with three defects is the yardstick for the whole phase.

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: `node_modules` was already present in the worktree. The whole suite was not run (the build brief bars it in a build worktree); the baseline is the 17 affected files, 571 passed, 0 failed, recorded in `goal.md`.
- [x] T002 Add a fixture bot with three defects (`$K/scripts/fixtures/`). Verify: `node $K/scripts/bot-check.cjs <fixture-root>` prints exactly one refusal before the next task. Evidence: `fixtures/three-defects/`; the old checker printed one FAIL line, `definition.unknown-key`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the collecting parse from the same check list (`$L/definition.ts`). Verify: `npx vitest run --no-coverage tests/definition.vitest.ts -t 'collect'` prints 0 failed with the first collected refusal equal to the runtime's. Evidence: 4 passed, 0 failed.
- [x] T004 Add --bot and --json to the checker (`$K/scripts/bot-check.cjs`). Verify: `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'every refusal|json'` prints 0 failed. Evidence: 1 and 3 passed, 0 failed.
- [x] T005 Run the scoped check from recipe instantiation (`$K/scripts/recipe-instantiate.cjs`). Verify: `npx vitest run --no-coverage tests/recipe-gate.vitest.ts -t 'instantiate'` prints 0 failed. Evidence: 2 passed, 0 failed.
- [x] T006 Name an absent runtime block runtime-undeclared and hint near top-level keys (`$L/definition.ts`). Verify: `npx vitest run --no-coverage tests/definition.vitest.ts -t 'runtime-undeclared|near key'` prints 0 failed. Evidence: 2 and 1 passed, 0 failed. The refusal is raised by the posture check, see implementation-summary.md.
- [x] T007 Pass --bot and --json through /doctor:bots (`.skilled/commands/doctor/bots.md`). Verify: `npx vitest run --no-coverage tests/command-assets.vitest.ts` prints 0 failed. Evidence: 10 passed, 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the scoped JSON check on the three-defect fixture (`$K/scripts/bot-check.cjs`). Verify: the output parses as JSON and holds three refusals. Evidence: `"failed": 3`, exit 1.
- [x] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: the 17 affected files print 585 passed, 0 failed, and typecheck exits 0. The whole suite is the coordinator's gate at merge, per the build brief.
- [x] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing.
- [x] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0.
- [x] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] One scoped checker run reports every refusal of a bot as one JSON document
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
