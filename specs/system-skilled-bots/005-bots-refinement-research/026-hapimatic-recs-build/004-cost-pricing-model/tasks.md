---
title: "Tasks: Phase 4: cost-pricing-model"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "cost pricing model tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: cost-pricing-model

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task calls a real provider, a real credential or a paid API: every cost case uses the recorded fixtures under `$T/fixtures/run-cost/` or the stub runner.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline before any edit (`$T/run-cost.vitest.ts`, `$T/runner.vitest.ts`). Verify: `(cd $R && npx vitest run tests/run-cost.vitest.ts tests/runner.vitest.ts)` prints 0 failed, and both passed counts are written in `goal.md` section 4 as `Baseline`.
- [x] T002 Update the assertions before the code: add `pricingModel` to the two token-priced `toEqual` expectations and a suffix or usage-model case in `$T/run-cost.vitest.ts`, and assert `pricingModel: 'gpt-6-luna'` on the codex record plus no `pricingModel` on the Claude record in `$T/runner.vitest.ts`. Verify: `(cd $R && npx vitest run tests/run-cost.vitest.ts tests/runner.vitest.ts)` against the unchanged code prints failed assertions for the missing field, and the count is written in `goal.md` section 4 as `Failing first`. The absence assertion on Claude passes before and after and is not counted as a failing-first case.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add `pricingModel?: string` to `RunCost` and set `pricingModel: modelName(given)` in the successful token branch of `costFor` (`$L/run-cost.ts`). Verify: `(cd $R && npx vitest run tests/run-cost.vitest.ts)` prints 0 failed, so the REQ-001 and REQ-002 cases pass. Observed: run-cost.vitest.ts 0 failed.
- [x] T004 Add `pricingModel?: string` to `BudgetRecord.measured` (`$L/run-record.ts`). Verify: `rg -n 'pricingModel\?: string' $L/run-cost.ts $L/run-record.ts` prints two lines. Observed: two lines, one in each file.
- [x] T005 Copy `extra.cost?.pricingModel` into `budget.measured` only when defined, with a conditional spread in `buildRecord` (`$L/runner.ts`). Verify: `(cd $R && npx vitest run tests/runner.vitest.ts)` prints 0 failed, so the REQ-003 codex and Claude cases pass. Observed: runner.vitest.ts 0 failed.
- [x] T006 [P] Add one sentence about `budget.measured.pricingModel` to the run record cost paragraph, stating it is present only on a token-priced cost and not printed by the `--json` reads (`$S/USER-GUIDE.md`). Verify: `rg -n 'pricingModel' $S/USER-GUIDE.md` prints one line. Observed: one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the two changed test files and confirm the baseline counts did not drop (`$T`). Verify: `(cd $R && npx vitest run tests/run-cost.vitest.ts tests/runner.vitest.ts)` prints 0 failed, and both passed counts are at least the T001 baseline. Observed: 134 passed, 0 failed, above the 133 baseline.
- [x] T008 Run the whole bots runtime suite (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed. Observed 2026-12-18 on the integration branch with all four phases merged (`d6bbd981635`): 148 files, 3521 passed, 1 skipped, 0 failed, exit 0.
- [x] T009 Run the runtime typecheck (`$R`). Verify: `npm --prefix $R run typecheck` exits 0 with no diagnostic. Observed: `npm run -s typecheck` exit 0, no output.
- [x] T010 Confirm no Rust file changed, so the bots-tui cargo gates are not part of this phase. Verify: `git diff --name-only -- $R/bots-tui` prints nothing and the finding is recorded in `goal.md` section 4. Observed: no Rust file in the diff.
- [x] T011 Check the diff stays inside the six named files and the packet docs. Verify: `git status --short` lists only the files in `spec.md` section 3, the packet docs and `scratch/`. Observed: `git status --short` lists the six named files plus packet docs.
- [x] T012 Validate this packet (`specs/system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/004-cost-pricing-model`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/004-cost-pricing-model --strict` prints `RESULT: PASSED`. Observed: `RESULT: PASSED`, Errors 0, Warnings 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] An unpinned codex record carries `budget.measured.pricingModel: 'gpt-6-luna'` beside a null posture model, and an executor-reported Claude record carries no `pricingModel`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A `[B]` task names its blocker, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 6. Observed: 6.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n 'The exact seam' plan.md` prints one line. Observed: one line.
- [x] CHK-003 [P1] The baseline and failing-first counts are in `goal.md` section 4. Verify: `rg -n 'Baseline|Failing first' goal.md` prints at least two lines. Observed: both rows in goal.md section 4.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0. Observed: exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 -- .skilled | rg -n '^\+.*(026-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Observed: only the `2026-12-12` price-table date in test expectations matches, no packet label.
- [x] CHK-012 [P1] `pricingModel` is set in exactly one return of `costFor` and declared once on each type. Verify: `rg -n 'pricingModel' $L/run-cost.ts` prints two lines and `rg -n 'pricingModel' $L/runner.ts` prints one line. Observed: run-cost.ts two lines, runner.ts one line.
- [x] CHK-013 [P1] No cost consumer outside the seam changes. Verify: `git diff --name-only -- $L/gateway.ts $L/spend-window.ts $L/run-history.ts $L/dispatch.ts` prints nothing. Observed: nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Observed: all six rows read `Met`.
- [x] CHK-021 [P0] The two changed test files pass. Verify: `(cd $R && npx vitest run tests/run-cost.vitest.ts tests/runner.vitest.ts)` prints 0 failed. Observed: 134 passed, 0 failed.
- [x] CHK-022 [P0] The whole bots runtime suite passes. Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed. Observed 2026-12-18 on the integration branch with all four phases merged (`d6bbd981635`): 148 files, 3521 passed, 1 skipped, 0 failed, exit 0.
- [x] CHK-023 [P1] Each edge case in spec.md has a case: unpriced or blank model has no field, suffix or prefix keeps the trimmed id, a parser-named model wins, and old records read without the field. Verify: the updated `tests/run-cost.vitest.ts`, `tests/run-record.vitest.ts` and `tests/runner.vitest.ts` print 0 failed. Observed: run-cost and runner 134 passed, gateway and run-record 50 passed.
- [x] CHK-024 [P1] Rust gates are not skipped silently. Verify: `git diff --name-only -- $R/bots-tui` prints nothing and T010 records the parent handoff note. Observed: nothing under bots-tui.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase builds a research recommendation and fixes no reported finding, so no finding class applies. The same-class producer and consumer inventories are in `plan.md` section 3.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Observed: nothing.
- [x] CHK-031 [P0] The new field holds only a model id already read for pricing, never prompt or answer text, credentials or a URL. Verify: the diff of `$L/run-cost.ts` adds only `modelName(given)` to the return and `rg -n 'pricingModel' $L/run-cost.ts` prints two lines. Observed: the return adds only `modelName(given)`.
- [x] CHK-032 [P1] No new log line, environment variable or network call. Verify: `git diff -U0 $L | rg -n '^\+.*(console\.|process\.env|fetch\()'` prints nothing. Observed: nothing.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same six files. Verify: each path in `spec.md` Files to Change appears in `tasks.md` through the notation at line 26, where `$L` is `$R/lib`, `$T` is `$R/tests` and `$S` is `.skilled/skills/system-skilled-bots`. Observed: all six paths appear.
- [x] CHK-041 [P1] The guide states the new record field. Verify: `rg -c 'pricingModel' $S/USER-GUIDE.md` prints 1. Observed: 1.
- [x] CHK-042 [P2] No new test file needs a tests README row. Verify: `git status --short -- $T/README.md` prints nothing. Observed: nothing.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the six named paths and `scratch/`. Observed: no new file.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Observed: only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 0/9 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
