---
title: "Tasks: Phase 4: runner-signal-handler"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "runner signal handler tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: runner-signal-handler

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/004-runner-signal-handler`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The stop verb already signals a group, so setup reads it before the handler copies or reuses it.

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: the runtime, deep-loop and spec-kit `node_modules` were already present. Per the builder brief the baseline is the targeted set, not the whole suite: 14 files 297 passed (297) before any edit, and the 55-file set 1120 passed (1120) on the base library and test files. `npm run typecheck` exit 0. Recorded in `goal.md`.
- [x] T002 Note how the stop verb signals a process group and how the lease is released, in `$P/scratch/stop-path.md` (`$L/run-control.ts`, `$L/runner.ts`). Verify: `rg -c 'run-control.ts:[0-9]+' $P/scratch/stop-path.md` prints a number above 0. Evidence: `rg -c` prints 3 (lines naming `run-control.ts:142`, `:153`, `:262`, `:270`, `:310`, `:369`).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the spawn-and-signal test and change line 89 to expect runner-killed (`$R/tests/runner-kill.vitest.ts`). Verify: `npx vitest run --no-coverage tests/runner-kill.vitest.ts` fails on both before the next task. Evidence: with the base library files the new cases failed, 5 failed | 55 passed (60) across runner-kill and request-queue. Deviation: line 89 keeps `unknown` because that test sends SIGKILL, which stays out of scope. The SIGTERM and SIGHUP cases carry the `runner-killed` expectation.
- [x] T004 Add the runner-killed reason to the record schema (`$L/run-record.ts`). Verify: `npx vitest run --no-coverage tests/run-record.vitest.ts` prints 0 failed. Evidence: `RUNNER_KILLED` exported; run-record.vitest.ts is in the targeted set, 0 failed.
- [x] T005 Add the scoped SIGTERM and SIGHUP handlers with the group kill, the guarded record and the lease release (`$L/runner.ts`, `$L/run-control.ts`). Verify: `npx vitest run --no-coverage tests/runner-kill.vitest.ts` prints 0 failed. Evidence: 5 passed (5), 0 failed at the first build; 6 passed (6) after the review fixes.
- [x] T006 Quarantine runner-killed in the drain (`$L/request-drain.ts`, `$R/tests/request-queue.vitest.ts`). Verify: `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` prints 0 failed with a runner-killed row. Evidence: `-t routeOutcome` printed 35 passed | 20 skipped (55), 0 failed, with the `runner-killed` quarantine row.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Check the chat and channel SIGTERM paths still behave (`$R/tests/cli-chat.vitest.ts`, `$R/tests/cli-channel.vitest.ts`). Verify: `npx vitest run --no-coverage tests/cli-chat.vitest.ts tests/cli-channel.vitest.ts` prints 0 failed. Evidence: both are in the targeted set, 0 failed. The own-listener case in runner-kill.vitest.ts shows a run leaves a signal to a listener the process added.
- [x] T008 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: the 55 test files that import runner.ts, run-control.ts, request-drain.ts or github-app.ts, plus cli-chat, cli-channel, run-record, orphan-recovery, import-closure and suite-shape: 55 passed (55), 1126 passed (1126), 0 failed, exit 0. The baseline on the base files was 1120 passed (1120), so the delta is +6 tests, all passing. After the review fixes, the set with `repo-config` and `routine-state` added printed 57 passed (57), 1168 passed (1168), 0 failed. `npm run typecheck` exit 0. Deviation: the builder did not run the whole suite, which the brief left to the coordinator. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] T009 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: every row is Met.
- [x] T010 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-2/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: `implementation-summary.md` written.
- [x] T011 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED`.
- [x] T012 Fix the review findings R-01 to R-08 of `$P/review/review.md` (`$L/runner.ts`, `$L/process-stop.ts`, `$L/request-drain.ts`, `$L/github-app.ts`, `$L/run-context.ts`, `$L/run-record.ts`, `$R/tests/runner-kill.vitest.ts`, `$R/tests/github-app.vitest.ts`). Verify: `npx vitest run --no-coverage tests/runner-kill.vitest.ts tests/github-app.vitest.ts -t "drain at the signal|told to end"` prints 0 failed, and fails on the first commit's library files. Evidence: 2 failed with the library files of `5ba2c627a8a` put back; 0 failed after the fix, within the 57-file targeted run (1168 passed).
- [x] T013 Fix the re-check findings R-09 to R-11 of `$P/review/review.md` (`$L/installer.ts`, `$L/request-drain.ts`, `.skilled/bin/bots.cjs`, `$R/tests/runner-kill.vitest.ts`, `$R/tests/request-queue.vitest.ts`). Verify: `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'ends a drain'` and `tests/request-queue.vitest.ts -t 'puts a chat request back'` print 0 failed and fail without the fix. Evidence: with `installer.ts` put back the `--scheduled` case failed on its back-off assertion, and with `request-drain.ts` put back the chat case failed. After the fix both pass, within the 61-file targeted run: 1285 passed (1285), 0 failed.
- [x] T014 Fix the second re-check findings R-12 and R-13 of `$P/review/review.md` (`.skilled/bin/bots.cjs`, `$R/tests/runner-kill.vitest.ts`). Verify: `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'channel listener'` prints 0 failed, and each case fails on the listener it guards against. Evidence: 2 passed. With the `process.once` listener put back the first-SIGTERM case failed; with the listener lacking a forced quit the two-SIGINT case failed. 12-file targeted run 483 passed (483), 0 failed; typecheck exit 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (the optional live macOS reinstall is an operator check, not run)
- [x] A signalled runner leaves a runner-killed record, no live child group and a free lease
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' $P/spec.md` prints the requirement count. Evidence: 5.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' $P/plan.md` prints one line. Evidence: one line, `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The predecessor merges have landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' $P/goal.md` prints at least one line. Evidence: the routing table with a row per reason is on `f8cef094476`; the baselines are in `goal.md`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Typecheck and lint pass. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n '^\+.*(020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no output, exit 1.
- [x] CHK-012 [P1] Error handling follows the existing `Result` and refusal-reason patterns. Verify: every new refusal reason has a test that names it. Evidence: no new refusal cause; the one new failed reason `runner-killed` is named by the routing row and the runner-kill cases.
- [x] CHK-013 [P1] Code follows project patterns. Verify: `npx vitest run --no-coverage tests/import-closure.vitest.ts tests/suite-shape.vitest.ts` prints 0 failed. Evidence: both in the targeted set, 0 failed.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: six rows Met.
- [x] CHK-021 [P0] The whole suites pass. Verify: `npx vitest run --no-coverage` prints 0 failed. Evidence: the 55 test files that import runner.ts, run-control.ts, request-drain.ts or github-app.ts, plus cli-chat, cli-channel, run-record, orphan-recovery, import-closure and suite-shape: 55 passed (55), 1126 passed (1126), 0 failed, exit 0. The baseline on the base files was 1120 passed (1120), so the delta is +6 tests, all passing. After the review fixes, the set with `repo-config` and `routine-state` added printed 57 passed (57), 1168 passed (1168), 0 failed. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] CHK-022 [P1] The spawn test leaves no stray process. Verify: after `npx vitest run --no-coverage tests/runner-kill.vitest.ts`, `pgrep -f runner-kill-fixture` prints nothing. Evidence: the stub runs as `codex-stub.cjs`, so the check was `pgrep -f codex-stub.cjs`: no output, exit 1.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

This phase fixes the research's rank 4 finding. The class is "a terminal state written late by another run": the same class covers a run that crashes before its terminal write, which orphan recovery already closes as unknown and which stays out of scope. Producers of terminal records: `rg -n "writeTerminal|terminalRecord" $L` lists them, and only the runner path changes.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n -i '^\+.*(token|secret|password)'` shows no added literal value on review. Evidence: the matches are the token-listener marker and `startToken` fields, no literal value.
- [x] CHK-031 [P1] The handler signals only its own child group. Verify: code review of the diff shows the group id comes from the spawned child, not from disk. Evidence: `watch.child` is called only from `onSpawn(pid)` and `runPrecheck`'s own `child.pid`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: runner.ts, run-control.ts, run-record.ts, request-drain.ts and both test files appear in tasks.md T004 to T006.
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: no output.
- [x] CHK-042 [P2] The runtime README names the runner-killed reason. Verify: `rg -n 'runner-killed' $R/README.md` prints one line. Evidence: it prints the `lib/runner.ts` row, added on 2026-12-21. It was deferred at build time, because Files to Change names no README.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: the only new files are `scratch/stop-path.md` and `implementation-summary.md`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find $P/scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `.gitkeep` and `stop-path.md`, which the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 9 | 9/9 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
