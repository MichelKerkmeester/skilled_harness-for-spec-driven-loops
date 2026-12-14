---
title: "Tasks: Phase 6: skill-proposal-hygiene"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "skill proposal hygiene tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: skill-proposal-hygiene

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/006-skill-proposal-hygiene`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The research orders the location decision before any metadata work, so the ADR task sits between the two small fixes and the build.

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: the `node_modules` folders were already present in this worktree, so none was linked. The coordinator's brief bars the whole suite in a build worktree, so the baseline is the nine affected files on `bf660fbff54`: 9 files, 489 passed (489), and typecheck exit 0, recorded in goal.md section 4.
- [x] T002 List the draft lines that write the run folder or the placeholder in `$P/scratch/draft-lines.md` (`$L/skill-proposal.ts`). Verify: `rg -c 'skill-proposal.ts:[0-9]+' $P/scratch/draft-lines.md` prints a number above 2. Evidence: `scratch/draft-lines.md` lists lines 129, 131, 138 and 165 plus the three install lines (104, 571, 731).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Refuse confirm while the placeholder remains (`$L/skill-proposal.ts`, `$L/answer.ts`). Verify: `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'placeholder'` prints 0 failed. Evidence: `-t 'placeholder'` printed 3 passed, 22 skipped, 0 failed. The refusal case and the leading-blank-line and no-opener cases failed on the old code. `answer.ts` needed only its comments: its confirm precheck already returns the draft check's refusal, so `bots answer` prints `bots: proposal-placeholder: report` and exits 4 (answer.vitest).
- [x] T004 Write the run reference instead of the absolute folder (`$L/skill-proposal.ts`). Verify: `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'run reference'` prints 0 failed and the draft fixture matches no `^/` path. Evidence: `-t 'run reference'` printed 2 passed, 23 skipped, 0 failed. One test checks a draft with steps and one without for the run id and `bots show <botId>` (the current command, since `bots runs show` is a deprecated alias), the absent run folder and no absolute path after a line start, space, backtick, parenthesis or colon. The other refuses `proposal-run-folder` at confirm for an older draft that still names the folder. Both failed on the old code.
- [x] T005 Write ADR-001 on the install location with both options and the reason (`$P/decision-record.md`). Verify: `rg -n '^### ADR-001' $P/decision-record.md` prints one line and the ADR names the rejected option. Evidence: ADR-001 is Accepted. It chooses `.skilled/bot-skills/` and rejects the skills tree with generated `graph-metadata.json`, because that file is a routing CI input. `rg -n '^### ADR-001'` printed one line.
- [x] T006 Build the chosen location and its check (`$L/skill-proposal.ts`, `$K/skilled-bot-execution/`). Verify: `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'install'` prints 0 failed. Evidence: `-t 'install'` printed 7 passed, 18 skipped, 0 failed. The loader fallback is in `$L/skills.ts`, a file the scope table does not list, because the bots loader has to read the folder an install writes. The docs naming the install path changed too.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the answer tests that confirm proposals (`$R/tests/answer.vitest.ts`). Verify: `npx vitest run --no-coverage tests/answer.vitest.ts` prints 0 failed. Evidence: 63 passed (63), up from 61 at baseline.
- [x] T008 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: the coordinator's brief bars the whole suite in a build worktree and runs it at merge. The ten affected files (skill-proposal, answer, skills, dispatch, runner, cli-run, bot-check, needs-you, installer, capability-report) printed 10 passed, 502 passed (502), and `npm run typecheck` exited 0.
- [x] T009 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: four rows Met, none Unmet.
- [x] T010 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: written with the changed files and every command run.
- [x] T011 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: see implementation-summary.md, Verification.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (none needed, per plan.md)
- [x] A placeholder is refused, a draft holds no absolute path and ADR-001 is built
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
