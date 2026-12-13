---
title: "Tasks: Phase 10: cross-run-spend-window"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "cross run spend window tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 10: cross-run-spend-window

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task calls a paid API, a real credential, a real message or a real host: run records are fixtures, the gateway ledger is a fake file, and the clock is injected.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the gate and record the baselines before any edit (`$R`). Verify: `grep -q -F '"item":"merge-010","area":null,"status":"verified"' specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/loop-state.jsonl` exits 0, `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`.
- [ ] T002 Read the merged ledger and pin its read (`$L/gateway.ts`). Verify: `rg -n 'export function' $L/gateway.ts` prints a read that returns bot id, request id, dollars and a time per entry, and its name is written in `goal.md` section 4. If none exists, add one read export and nothing else.
- [ ] T003 Build the fixtures: run records with metered, subscription, unknown, null and gateway sources, and a fake ledger (`$T/spend-window.vitest.ts`). Verify: a smoke case reads them back and prints 0 failed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add `maxWindowCostUsd` and `windowHours` with their three refusals (`$L/definition.ts`, `$T/definition.vitest.ts`). Verify: `(cd $R && npx vitest run tests/definition.vitest.ts -t 'spend window')` prints 0 failed.
- [ ] T005 [P] Add the basis reader beside the `costSource` producer (`$L/run-cost.ts`, `$T/run-cost.vitest.ts`). Verify: `(cd $R && npx vitest run tests/run-cost.vitest.ts -t 'basis of a cost source')` prints 0 failed.
- [ ] T006 [P] Add the `spendWindows` identity folder, made owner-only by its writer (`$L/state-root.ts`). Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] T007 Add `windowSpend` with the dedupe by request id and the floor (`$L/spend-window.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'sums')` prints 0 failed.
- [ ] T008 Add `evaluateSpendWindow`: notice, then state record, then switch, each safe to repeat, failing closed on an unreadable read (`$L/spend-window.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'pauses')` prints 0 failed.
- [ ] T009 Call it after `writeTerminal`, outside the failed-run block (`$L/runner.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'runner')` prints 0 failed.
- [ ] T010 Add `recordSpendResume` and call it from `bots resume` before the switch clears (`$L/spend-window.ts`, `$B`, `$T/cli-run.vitest.ts`). Verify: `(cd $R && npx vitest run tests/cli-run.vitest.ts -t 'resume after a spend window')` prints 0 failed.
- [ ] T011 Add the `spend-paused` and `paused` row states ahead of `held` (`$L/status.ts`, `$T/status.vitest.ts`). Verify: `(cd $R && npx vitest run tests/status.vitest.ts -t 'paused')` prints 0 failed.
- [ ] T012 Document the window (`$S/USER-GUIDE.md`). Verify: `rg -n 'maxWindowCostUsd' $S/USER-GUIDE.md` prints at least one line and `rg -n 'spend-paused' $S/USER-GUIDE.md` prints at least one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T013 Grep every file the window wrote for the fake key and the fake run token (`$T/spend-window.vitest.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'secret')` prints 0 failed.
- [ ] T014 Run the timing case (`$T/spend-window.vitest.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'timing')` prints 0 failed with the 200 ms bound asserted.
- [ ] T015 Run the targeted suites and the typecheck (`$R`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts tests/status.vitest.ts tests/cli-run.vitest.ts tests/definition.vitest.ts tests/run-cost.vitest.ts tests/request-queue.vitest.ts tests/routine-state.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0.
- [ ] T016 Check the diff for ephemeral labels and for a second ledger (all changed files). Verify: the CHK-011 and CHK-014 commands print nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` reads `Met`
- [ ] A subscription-billed bot is never paused by its window, pinned by a passing case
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 10.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3' plan.md` prints one line.
- [ ] CHK-003 [P0] gate-022-010 is verified and the baseline is in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [ ] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: `rg -n 'windowHours-without-window|maxWindowCostUsd-invalid|windowHours-invalid' $T` prints at least three lines.
- [ ] CHK-013 [P1] The switch module is unchanged. Verify: `git diff --stat -- $L/switches.ts` prints nothing.
- [ ] CHK-014 [P0] No second spend ledger. Verify: `git diff -U0 -- $L/spend-window.ts | rg -n '^\+.*(costUsd|usd)\s*:' ` prints no line that writes a dollar figure to the state record.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The targeted suites pass. Verify: T015's command prints 0 failed.
- [ ] CHK-022 [P1] Each edge case in spec.md has a case. Verify: `rg -c "it\(" $T/spend-window.vitest.ts` prints at least 12.
- [ ] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.anthropic.com' -e 'api.openai.com' $T/spend-window.vitest.ts` prints nothing.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing.
- [ ] CHK-031 [P0] No key, token or prompt in any file the window writes. Verify: T013's case prints 0 failed.
- [ ] CHK-032 [P1] The state record and its folder are owner-only. Verify: the mode case in `$T/spend-window.vitest.ts` asserts 0600 and 0700 and prints 0 failed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] The guide describes the window and resume. Verify: T012's command prints its lines.
- [ ] CHK-042 [P2] The troubleshooting table names the `spend-paused` refusal. Verify: `rg -n 'spend-paused' $S/USER-GUIDE.md` prints a table row.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 0/10 |
| P1 Items | 9 | 0/9 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified
<!-- /ANCHOR:summary -->
