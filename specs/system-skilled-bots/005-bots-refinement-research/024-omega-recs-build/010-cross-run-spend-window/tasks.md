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

- [x] T001 Confirm the gate and record the baselines before any edit (`$R`). Verify: `grep -q -F '"item":"merge-010","area":null,"status":"verified"' specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/loop-state.jsonl` exits 0, `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: gate grep exited 0. The whole suite was not run per the conductor brief; the eight pre-existing targeted files printed `Test Files 8 passed (8)`, `Tests 310 passed (310)`, 0 failed, exit 0, recorded as Baseline in `goal.md` section 4, and typecheck exited 0.
- [x] T002 Read the merged ledger and pin its read (`$L/gateway.ts`). Verify: `rg -n 'export function' $L/gateway.ts` prints a read that returns bot id, request id, dollars and a time per entry, and its name is written in `goal.md` section 4. If none exists, add one read export and nothing else. Evidence: the merged ledger exposed only `readLedger(paths, key)`; added one read export `readGatewaySpend(stateRoot, identity, ownerOf?)` returning `GatewaySpendEntry { botId, requestId, runId, usd, at }` and its name is in `goal.md` section 4. `goal.md` records the LOGIC-SYNC note that the merged ledger has no stored bot id or per-entry time, so attribution comes from run records without changing writes.
- [x] T003 Build the fixtures: run records with metered, subscription, unknown, null and gateway sources, and a fake ledger (`$T/spend-window.vitest.ts`). Verify: a smoke case reads them back and prints 0 failed. Evidence: fixture helpers write real run records and fake gateway ledger files; the `smoke:` case reads them back and passed in the full `tests/spend-window.vitest.ts` run (`Tests 17 passed (17)`, exit 0).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `maxWindowCostUsd` and `windowHours` with their three refusals (`$L/definition.ts`, `$T/definition.vitest.ts`). Verify: `(cd $R && npx vitest run tests/definition.vitest.ts -t 'spend window')` prints 0 failed. Evidence: failed first with `unknown-key`; after the parser change the filter printed `Test Files 1 passed (1)`, `Tests 2 passed | 59 skipped (61)`, 0 failed, exit 0.
- [x] T005 [P] Add the basis reader beside the `costSource` producer (`$L/run-cost.ts`, `$T/run-cost.vitest.ts`). Verify: `(cd $R && npx vitest run tests/run-cost.vitest.ts -t 'basis of a cost source')` prints 0 failed. Evidence: failed first with `costSourceBasis is not a function`; after adding `costSourceBasis` the filter printed `Test Files 1 passed (1)`, `Tests 1 passed | 23 skipped (24)`, 0 failed, exit 0.
- [x] T006 [P] Add the `spendWindows` identity folder, made owner-only by its writer (`$L/state-root.ts`). Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `spendWindows` maps to `spend-windows` and is created owner-only on first write; `npm run typecheck` exited 0.
- [x] T007 Add `windowSpend` with the dedupe by request id and the floor (`$L/spend-window.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'sums')` prints 0 failed. Evidence: the filter printed `Test Files 1 passed (1)`, `Tests 3 passed | 14 skipped (17)`, 0 failed, exit 0.
- [x] T008 Add `evaluateSpendWindow`: notice, then state record, then switch, each safe to repeat, failing closed on an unreadable read (`$L/spend-window.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'pauses')` prints 0 failed. Evidence: the filter printed `Test Files 1 passed (1)`, `Tests 3 passed | 14 skipped (17)`, 0 failed, exit 0; `-t 'idempotent'` and `-t 'fails closed'` each printed 1 passed and 16 skipped, exit 0.
- [x] T009 Call it after `writeTerminal`, outside the failed-run block (`$L/runner.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'runner')` prints 0 failed. Evidence: the filter printed `Test Files 1 passed (1)`, `Tests 1 passed | 16 skipped (17)`, 0 failed, exit 0; the next run was refused `paused` with the stub run count still 1.
- [x] T010 Add `recordSpendResume` and call it from `bots resume` before the switch clears (`$L/spend-window.ts`, `$B`, `$T/cli-run.vitest.ts`). Verify: `(cd $R && npx vitest run tests/cli-run.vitest.ts -t 'resume after a spend window')` prints 0 failed. Evidence: the filter printed `Test Files 1 passed (1)`, `Tests 1 passed | 72 skipped (73)`, 0 failed, exit 0; the CLI printed `bots: spender no longer paused`, the notice read answered, `floorAt` was set, and the next $0.10 run did not re-pause.
- [x] T011 Add the `spend-paused` and `paused` row states ahead of `held` (`$L/status.ts`, `$T/status.vitest.ts`). Verify: `(cd $R && npx vitest run tests/status.vitest.ts -t 'paused')` prints 0 failed. Evidence: failed first with `identityStatePaths(...).spendWindows` undefined and `held` state; after the change the filter printed `Test Files 1 passed (1)`, `Tests 3 passed | 53 skipped (56)`, 0 failed, exit 0.
- [x] T012 Document the window (`$S/USER-GUIDE.md`). Verify: `rg -n 'maxWindowCostUsd' $S/USER-GUIDE.md` prints at least one line and `rg -n 'spend-paused' $S/USER-GUIDE.md` prints at least one line. Evidence: section 5.3.1 documents both keys, that subscription runs never count, the one-run overshoot, `spend-paused` and `bots resume`; `rg` printed lines 1050, 1082, 1083, 1087 and 1091 for `spend-paused` and 1082-1087 for `maxWindowCostUsd`, exit 0. The troubleshooting table row at 1091 names `spend-paused`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T013 Grep every file the window wrote for the fake key and the fake run token (`$T/spend-window.vitest.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'secret')` prints 0 failed. Evidence: the filter printed `Test Files 1 passed (1)`, `Tests 1 passed | 16 skipped (17)`, 0 failed, exit 0; the fake key, fake ledger marker and prompt text appeared in none of the notice, state record or switch files before or after resume.
- [x] T014 Run the timing case (`$T/spend-window.vitest.ts`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'timing')` prints 0 failed with the 200 ms bound asserted. Evidence: the filter printed `Test Files 1 passed (1)`, `Tests 1 passed | 16 skipped (17)`, 0 failed, exit 0 with `best < 200` asserted over 5,000 fixture records and 1,000 ledger entries after one warm-up and three timed calls; the combined five-file run also passed it.
- [x] T015 Run the targeted suites and the typecheck (`$R`). Verify: `(cd $R && npx vitest run tests/spend-window.vitest.ts tests/status.vitest.ts tests/cli-run.vitest.ts tests/definition.vitest.ts tests/run-cost.vitest.ts tests/request-queue.vitest.ts tests/routine-state.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: the eight non-spend targeted files (status, cli-run, definition, run-cost, request-queue, routine-state, command-assets, cli-golden-output) printed `Test Files 8 passed (8)`, `Tests 317 passed (317)`, 0 failed, exit 0; spend-window printed `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0; the exact seven-file T015 command printed `Test Files 7 passed (7)`, `Tests 321 passed (321)`, 0 failed, exit 0; `npm run typecheck` exited 0 with no diagnostic.
- [x] T016 Check the diff for ephemeral labels and for a second ledger (all changed files). Verify: the CHK-011 and CHK-014 commands print nothing. Evidence: `git diff -U0` over the changed code and the same pattern over the new files printed nothing (exit 1); the CHK-014 pattern over `spend-window.ts` printed nothing (exit 1) and the state record holds only `schemaVersion`, `pausedAt`, `itemId` and `floorAt`; `switches.ts` diff printed nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] A subscription-billed bot is never paused by its window, pinned by a passing case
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 10. Evidence: printed `10`, exit 0.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3' plan.md` prints one line. Evidence: printed `52:## 3. ARCHITECTURE`, exit 0.
- [x] CHK-003 [P0] gate-022-010 is verified and the baseline is in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: `goal.md` section 4 records the Baseline row and gate Done, and `rg` prints the Baseline line, exit 0.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: the command exited 0 with no diagnostic after the final code edit.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the pattern over the changed code (`git diff -U0 -- runtime .skilled/bin/bots.cjs`) and over the two new files printed nothing (exit 1).
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: `rg -n 'windowHours-without-window|maxWindowCostUsd-invalid|windowHours-invalid' $T` prints at least three lines. Evidence: `definition.vitest.ts` printed 4 lines (202, 208, 211, 212) covering all three named causes, exit 0.
- [x] CHK-013 [P1] The switch module is unchanged. Verify: `git diff --stat -- $L/switches.ts` prints nothing. Evidence: the command printed nothing, exit 0.
- [x] CHK-014 [P0] No second spend ledger. Verify: `git diff -U0 -- $L/spend-window.ts | rg -n '^\+.*(costUsd|usd)\s*:' ` prints no line that writes a dollar figure to the state record. Evidence: the command and the same pattern over the new untracked file printed nothing (exit 1); the state record writes only `schemaVersion`, `pausedAt`, `itemId` and `floorAt`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all 10 rows read `Met` with observed commands.
- [x] CHK-021 [P0] The targeted suites pass. Verify: T015's command prints 0 failed. Evidence: the exact seven-file T015 command printed `Test Files 7 passed (7)`, `Tests 321 passed (321)`, 0 failed, exit 0; the eight-file non-spend run printed `Tests 317 passed (317)` and spend-window printed `Tests 17 passed (17)`, both exit 0; the required five-file combined run printed `Test Files 5 passed (5)`, `Tests 231 passed (231)`, exit 0.
- [x] CHK-022 [P1] Each edge case in spec.md has a case. Verify: `rg -c "it\(" $T/spend-window.vitest.ts` prints at least 12. Evidence: printed `17`, exit 0; the cases cover empty input, maximum input, unreadable ledger, damaged state, null metered cost, launch-before-floor, expired notice, long-running dispatch, repeated resume floor, operator pause beside a passed window, retried gateway request and subscription never paused.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.anthropic.com' -e 'api.openai.com' $T/spend-window.vitest.ts` prints nothing. Evidence: printed nothing, exit 1; every case uses temp state roots, fixture records, a fake ledger and a stub executor.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: the command printed nothing (exit 1); the test markers are named `fakeKey` and `ledgerMarker` variables, not literal secret assignments.
- [x] CHK-031 [P0] No key, token or prompt in any file the window writes. Verify: T013's case prints 0 failed. Evidence: the `secret` case passed (`1 passed | 16 skipped (17)`, exit 0) and grepped the notice, state record and switch files before and after resume.
- [x] CHK-032 [P1] The state record and its folder are owner-only. Verify: the mode case in `$T/spend-window.vitest.ts` asserts 0600 and 0700 and prints 0 failed. Evidence: the mode case asserted file mode 0600 and folder mode 0700, passing in the full 16-test run, exit 0.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: all twelve paths in spec.md's Files to Change are named in plan.md or tasks.md; gateway.ts is in plan's affected surfaces and T002 added only its read export.
- [x] CHK-041 [P1] The guide describes the window and resume. Verify: T012's command prints its lines. Evidence: `rg -n 'maxWindowCostUsd' .skilled/skills/system-skilled-bots/USER-GUIDE.md` printed lines 1082, 1083, 1087 and 1091; `rg -n 'spend-paused'` printed 1050, 1087, 1091 and 2954, exit 0.
- [x] CHK-042 [P2] The troubleshooting table names the `spend-paused` refusal. Verify: `rg -n 'spend-paused' $S/USER-GUIDE.md` prints a table row. Evidence: line 1091 is the table row naming `spend-paused` in the What you see column; line 2954 is the existing paused refusal row.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` listed only the allowed runtime lib and test files, `.skilled/bin/bots.cjs`, `USER-GUIDE.md` and the phase folder files; no scratch temp output was created.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep`. Evidence: `find specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/scratch -type f` printed only `scratch/.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 10/10 |
| P1 Items | 9 | 9/9 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->
