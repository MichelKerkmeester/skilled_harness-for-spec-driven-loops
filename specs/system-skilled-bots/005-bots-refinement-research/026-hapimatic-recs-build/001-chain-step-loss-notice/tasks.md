---
title: "Tasks: Phase 1: chain-step-loss-notice"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "chain step loss notice tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: chain-step-loss-notice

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No case calls a real executor, a real provider or the network, and every case uses a temp `botWorld`, a fake `completed` runner and a `chmodSync` mode restored in `finally`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline before any edit (`$T/chain.vitest.ts`). Verify: `(cd $R && npx vitest run tests/chain.vitest.ts)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`.
- [x] T002 Write the four new cases in `$T/chain.vitest.ts`: `reports one chain step lost notice when step two rename fails`, `keeps a normal chain enqueue quiet`, `keeps a real chain duplicate quiet` and `lists every lost step in one chain step lost notice line`. Each uses `botWorld`, an approved pair or small fan workflow, a fake `completed` runner and `chmodSync` on the temp inbox restored in `finally`. Verify: `(cd $R && npx vitest run tests/chain.vitest.ts)` against the unchanged code prints the new cases failed, and the count is written in `goal.md` section 4 as `Failing first`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the `ChainStepLoss` type, add `'chain-step-lost'` to `DrainOutcome`, document the notice on `DrainLine.reason` and in the module header, and render it in `formatDrainLine` as `chain step lost: ${line.reason ?? 'unknown'}` (`$L/request-drain.ts`). Verify: `rg -n "chain-step-lost|ChainStepLoss" $L/request-drain.ts` prints at least four lines.
- [x] T004 Change `queueReadySteps` to return `{ queued, lost }` and push `{ workflowId, stepId, reason }` for each ready step whose `enqueueRequest` result is not ok, and add the optional `lost` collector to `followChain` while keeping its `string[]` return and its three-argument behavior (`$L/request-drain.ts`). Verify: `(cd $R && npx vitest run tests/chain.vitest.ts -t 'keeps a real chain duplicate quiet')` prints 0 failed and `rg -n "function queueReadySteps|export function followChain" $L/request-drain.ts` prints two lines.
- [x] T005 Change the drain done branch to pass a local `lost` array to `followChain` and push one `chain-step-lost` line after the unchanged `ran` line only when `lost` is non-empty (`$L/request-drain.ts`). Verify: `(cd $R && npx vitest run tests/chain.vitest.ts -t 'chain step lost')` prints 0 failed.
- [x] T006 [P] Update the drain output paragraph and the Recipe 7 sentence in `$S/USER-GUIDE.md` to state the `chain step lost:` notice and that queueing adds no line except that notice on a failed enqueue. Verify: `rg -n 'chain step lost' $S/USER-GUIDE.md` prints two lines and `rg -n 'nothing for the step it queues' $S/USER-GUIDE.md` prints nothing.
- [x] T007 [P] Update the `request-drain.ts` row in `$L/README.md` to name the lost-step notice line. Verify: `rg -n 'chain step lost' $L/README.md` prints one line.
- [x] T008 [P] Update the `chain.vitest.ts` row in `$T/README.md` to describe the lost-queue cases and the notice line. Verify: `rg -n 'chain step lost' $T/README.md` prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the changed chain file (`$T/chain.vitest.ts`). Verify: `(cd $R && npx vitest run tests/chain.vitest.ts)` prints 0 failed and its existing-case count is not below the T001 baseline, with the four new cases passing.
- [x] T010 Run the whole bots vitest suite (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed and exits 0. The builder did not run it: the operator restricted verification to the chain file, typecheck and single test files that import the changed module. Observed 2026-12-18 on the integration branch with all four phases merged (`d6bbd981635`): 148 files, 3521 passed, 1 skipped, 0 failed, exit 0.
- [x] T011 Run the typecheck (`$R`). Verify: `npm --prefix $R run typecheck` exits 0 with no diagnostic.
- [x] T012 Check the diff stays inside the five named files, the seam `plan.md` names and the line budget (all changed files). Verify: `git diff --stat` lists only the files in `spec.md` section 3, and `git diff --numstat $L/request-drain.ts` shows under 50 added and 10 removed lines. Verify separately that `git diff --name-only -- $S/runtime/bots-tui` prints nothing, so `cargo test` and `cargo clippy` are N/A for this child and remain parent handoff gates. Actual: `request-drain.ts` is 38 added / 13 removed, and the packet docs were also edited per the build instruction; no `bots-tui` changes. Accepted 2026-12-18: the 13 removed lines against a budget of 10 were reviewed and kept, recorded in `../005-open-ends`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] A failed chain step enqueue prints one `chain step lost: <workflowId>/<stepId> (<reason>)` line beside the unchanged `ran` line in a passing case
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 7.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n 'The exact seam' plan.md` prints one line.
- [x] CHK-003 [P1] The baseline and the failing-first counts are in goal.md section 4. Verify: `rg -n 'Baseline|Failing first' goal.md` prints at least two lines.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [x] CHK-011 [P0] No code comment carries a spec path, phase number or task id. Verify: `git diff -U0 -- .skilled | rg -n '^\+.*(026-|001-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [x] CHK-012 [P1] No change lands in `chain.ts` or `request-queue.ts`. Verify: `git diff --name-only -- $L/chain.ts $L/request-queue.ts` prints nothing.
- [x] CHK-013 [P1] No new dependency or environment variable is added. Verify: `git diff -- $R/package.json | rg -n '^\+'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [x] CHK-021 [P0] The changed chain file and the whole bots suite pass. Verify: the T009 and T010 commands print 0 failed. T009 passed (30 passed, 0 failed); T010 ran at the integration gate. Extra direct-importer single-file suites passed: request-queue 70, race 6, gateway 27, host-deploy 22. Observed 2026-12-18 on the integration branch with all four phases merged (`d6bbd981635`): 148 files, 3521 passed, 1 skipped, 0 failed, exit 0.
- [x] CHK-022 [P1] The edge cases in spec.md each have evidence: zero losses (normal enqueue, duplicate and existing plan or run refusal cases), several losses in one notice line, and the failed enqueue reasons on the one `!sent.ok` branch. Verify: `rg -n "chain step lost|normal chain enqueue quiet|real chain duplicate quiet" $T/chain.vitest.ts` prints four lines and T009 passes. Observed grep printed 6 lines (the four case names plus two expected notice strings); T009 passed.
- [x] CHK-023 [P1] The new cases reach no real executor, network or existing checkout state. Verify: `git diff -U0 $T/chain.vitest.ts | rg -n '^\+.*(fetch\(|https://|spawnSync|spawn\()'` prints nothing, and the new cases use `botWorld`, a fake `completed` runner and `chmodSync` restored in `finally`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies. The same-class producer inventory is in plan.md's affected-surfaces table.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing.
- [x] CHK-031 [P0] The notice holds only the workflow id, step id and enqueue refusal reason, with no prompt, secret, token or path. Verify: the REQ-005 case asserts the exact notice text and T009 passes.
- [x] CHK-032 [P1] No new log line and no new environment read. Verify: `git diff -U0 $L/request-drain.ts | rg -n '^\+.*(console\.|process\.env)'` prints nothing.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same five files. Verify: each path in spec.md's Files to Change appears in tasks.md through the `$R`, `$L`, `$T` and `$S` notation its Task Notation declares.
- [x] CHK-041 [P1] The user guide states the notice and corrects the recipe sentence. Verify: the T006 command prints two lines and the stale `nothing for the step it queues` search prints nothing.
- [x] CHK-042 [P2] The module and tests README rows name the notice. Verify: the T007 and T008 commands each print one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the five named paths and `scratch/`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17 for the build, 2026-12-18 for CHK-021, the whole bots suite, which the coordinator ran
<!-- /ANCHOR:summary -->

---
