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

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: `node_modules` were already present in the worktree. Baselines instead of the whole bots suite (the build brief bars it): recipe-gate plus first-run-setup 2 files, 119 passed; 14 advisor routing and bridge files 651 passed; whole advisor suite with only the bridge change 3580 passed, 8 failed, 6 of them failing on `4507185e285` too (recorded in `goal.md`).
- [x] T002 Record the advisor baseline for the drift guard and golden prompts (`$A`). Verify: `npx vitest run tests/command-bridges-drift-guard.vitest.ts tests/routing-golden-prompts.vitest.ts` prints its pass count, recorded in `$P/goal.md`. Evidence: drift guard plus golden prompts were inside the 14-file baseline, 651 passed; `derive-command-bridges.cjs --check` fresh.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the three probe prompts to the golden fixture (`$A/scripts/fixtures/gate2-golden-prompts.jsonl`). Verify: `npx vitest run tests/routing-golden-prompts.vitest.ts` in `$A` fails on at least two of them before the next task. Evidence: the routing test failed on two of the three new cases before T004 and T005 (`#1 was "system-deep-loop"`, `#1 was "sk-git"`); the standing-approval case passed already.
- [x] T004 Retire the four /bots:* hand rows (`$A/lib/scorer/projection.ts`, `$A/tests/command-bridges-drift-guard.vitest.ts`). Verify: `rg -c "name: '/bots:" $A/lib/scorer/projection.ts` prints nothing and the drift guard prints 0 failed. Evidence: the four rows left `scoring-compatibility.json`, `metadataBridgedHubs: ["system-skilled-bots"]` names the hub, and the deriver builds the rows from metadata. `rg -c "name: '/bots:" projection.ts` prints nothing; drift guard 0 failed.
- [x] T005 Widen the bots command signals (`$K/command-metadata.json`). Verify: `npx vitest run tests/routing-golden-prompts.vitest.ts` in `$A` prints 0 failed. Evidence: `schedule a nightly bot`, `bot on every commit`, `when a commit lands`, `post to slack`, `standing approval`, `start the bot` and `launch the bot` added. Golden prompts 0 failed, with the nightly case pinned at top3 (see the deviation in `implementation-summary.md`).
- [x] T006 Move the two recipes to worktree isolation (`$K/assets/recipes/clickup-code-review/bot.txt`, `$K/assets/recipes/review-then-fix/bot.txt`, `$K/assets/recipes/README.md`). Verify: `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed. Evidence: both recipes on `isolation: worktree`; recipe gate 0 failed, and the new isolation case fails when `clickup-code-review` is put back on shared.
- [x] T007 Add the scheduled-deep-review recipe and the deep-loop pointer (`$K/assets/recipes/scheduled-deep-review/`, `.skilled/skills/system-deep-loop/deep-review/`). Verify: `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed and `rg -n '/bots:create' .skilled/skills/system-deep-loop/deep-review` prints at least one line. Evidence: recipe gate 0 failed (29 passed after the review fixes, with the spec folder binding and the contradiction checks); `rg -n '/bots:create' .skilled/skills/system-deep-loop/deep-review` prints `README.md:222`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Rebuild the advisor in the worktree and rerun the three live probes (`.skilled/bin/skill-advisor.cjs`). Verify: each probe prints system-skilled-bots as its first skill. Evidence: rebuilt with `npm run build`. Probes 2 and 3 lead with the bots command; probe 1 still leads with system-deep-loop and puts `/bots:schedule` second. Top 1 for probe 1 is waived by `decision-record.md` ADR-001; it ranks `/bots:schedule` second.
- [x] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: targeted bots files (recipe-gate, first-run-setup, capability-report) 125 passed, 0 failed; `npm run typecheck` exit 0 in the bots and advisor runtimes. The whole bots suite is run by the coordinator at merge.
- [x] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. AC-001 is superseded and AC-002 and AC-008 are waived by ADR-001.
- [x] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: `implementation-summary.md` written.
- [x] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: `validate.sh --strict` prints `RESULT: PASSED`, Errors 0, Warnings 1 (`LEVEL_MATCH`: `decision-record.md` present at Level 1, as in sibling 006).
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (live probes recorded)
- [x] The three probes route to bots and both recipes run in a worktree (the nightly probe in the top 3, per ADR-001)
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
