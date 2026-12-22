---
title: "Tasks: Phase 2: provider-reset-delay"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "provider reset delay tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: provider-reset-delay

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, `L` is `$R/lib`, `T` is `$R/tests`, `S` is `.skilled/skills/system-skilled-bots`, `D` is `.skilled/skills/system-deep-loop/runtime`, `DL` is `$D/lib/deep-loop`, `DS` is `$D/lib/deep-research-ledger-schema`, `DP` is `$D/lib/legacy-projections`, `DU` is `$D/tests/unit` and `TUI` is `$R/bots-tui`. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R` or `$D` as named. No task calls a real provider, model, credential or network. Every executor test uses a stub node child process and every queue test uses a temp state root.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline before any edit. Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, `(cd $D && npx vitest run tests/unit/executor-audit.vitest.ts tests/unit/executor-audit-async-parity.vitest.ts tests/unit/executor-audit-ledger-projection.vitest.ts tests/unit/deep-research-ledger-schema.vitest.ts tests/unit/dispatch-failure.vitest.ts)` prints 0 failed, and both pass counts are written in `goal.md` section 4 as `Baseline`. Observed: the integration branch before this merge, with 001, 003 and 004 in, ran 147 files, 3510 passed, 1 skipped, 0 failed. Single-file baselines are in goal.md section 4.
- [x] T002 Record the usage-limit output shapes in `goal.md` section 4 as `Usage-limit shapes` from the repository fixtures and research: codex prose `try again at 11:26 AM`, Claude Code stream-json `resets at 5pm` at `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-claude-stream-json.vitest.ts:158`, and OpenCode's monthly-limit line with no reset time at `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts:7568`. Verify: `rg -n 'Usage-limit shapes' goal.md` prints one line with all three shapes.
- [x] T003 Write the new bots test file with one case per REQ-001 to REQ-009 behavior and the planned case names in `acceptance-criteria.md` (`$T/provider-reset-delay.vitest.ts`). Verify: `(cd $R && npx vitest run tests/provider-reset-delay.vitest.ts)` against unchanged code prints every case failed, and the failed count is written in `goal.md` section 4 as `Failing first`.
- [x] T004 [P] Write the new deep-loop test file with parser, sync and async row emission, and schema upcast and projection cases (`$DU/executor-audit-provider-reset.vitest.ts`). Verify: `(cd $D && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts)` against unchanged code prints every case failed, and the failed count is written in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Add `PROVIDER_RESET_MAX_MS = 7 * 24 * 60 * 60_000` with a doc comment after `PROVIDER_WAIT_MIN_MS` (`$L/request-queue.ts`). Verify: `rg -n 'PROVIDER_RESET_MAX_MS = 7 \* 24 \* 60 \* 60_000' $L/request-queue.ts` prints one line.
- [x] T006 Add optional `resetAt` to `FailureRow`, `readFailureRows` and `DispatchOutcome`, accept only a safe positive integer from the row, and set it on the provider-unavailable return only (`$L/dispatch.ts`). Verify: the new case `dispatch carries resetAt from the row to the provider-unavailable outcome` prints 0 failed.
- [x] T007 Add optional `resetAt?: number` to the failed variant of `RunOutcome` and copy it from `DispatchOutcome` only when the reason is `provider-unavailable` (`$L/runner.ts`). Verify: the new case `runBot carries resetAt only on provider-unavailable failed outcomes` prints 0 failed.
- [x] T008 Add `now?: Date` to `RouteOptions`, validate `resetAt` as a safe integer after now and within `PROVIDER_RESET_MAX_MS`, compute `minDelayMs = Math.max(PROVIDER_WAIT_MIN_MS, resetAt - now)` in the provider-unavailable branch, and pass `now: now()` from the drain call (`$L/request-drain.ts`). Verify: the new reset wait, floor, past, far and cap cases print 0 failed.
- [x] T009 Factor the filtered outage lines out of `classifyExecutorUnavailable` and add exported `extractProviderResetAt(stdout, stderr, nowMs)` that prefers JSON `resetsAt` or `resets_at` and falls back to strict same-day prose, returning null for missing, past or unparseable values (`$DL/executor-audit.ts`). Verify: the new parser cases print 0 failed.
- [x] T010 Extend `emitDispatchFailure` with optional trailing `resetAt`, write it only with a matched outage marker and a valid safe positive integer, compare it in the duplicate check, compute it once beside `unavailableMarker` in both runners and pass it on every provider failure call (`$DL/executor-audit.ts`). Verify: the new sync and async row cases print 0 failed.
- [x] T011 Add optional numeric `resetAt` to the `dispatch_failure` schema rules, `DispatchFailureData`, the legacy upcaster optional list and the projection contract field list (`$DS/deep-research-ledger-schema.ts`, `$DS/deep-research-ledger-types.ts`, `$DS/legacy-compatibility.ts`, `$DP/deep-research-contract.ts`). Verify: `(cd $D && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts tests/unit/executor-audit-ledger-projection.vitest.ts tests/unit/deep-research-ledger-schema.vitest.ts tests/unit/check-projection-coverage.vitest.ts)` prints 0 failed.
- [x] T012 [P] Update the provider-wait prose to state that a provider-stated reset later than the floor is honored up to seven days and otherwise the ten-minute floor stands (`$S/USER-GUIDE.md`, `$S/ARCHITECTURE.md`, `$S/feature-catalog/runs/run-control-and-recovery.md`, `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/executor-audit.md`). Verify: `rg -n -i 'reset time|resetAt|seven days' $S/USER-GUIDE.md $S/ARCHITECTURE.md $S/feature-catalog/runs/run-control-and-recovery.md .skilled/skills/system-deep-loop/runtime/feature-catalog/executor/executor-audit.md` prints a line in each file.
- [x] T013 [P] Add one row for the new test file and the per-case coverage (`$T/README.md`, `$DU/README.md`) and add the new bots test row to the validation table in `$S/feature-catalog/runs/run-control-and-recovery.md`. Verify: `rg -n 'provider-reset-delay.vitest.ts|executor-audit-provider-reset.vitest.ts' $T/README.md $DU/README.md $S/feature-catalog/runs/run-control-and-recovery.md` prints a line in each file.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 Run the new bots file and the neighbors it could break (`$T`). Verify: `(cd $R && npx vitest run tests/provider-reset-delay.vitest.ts tests/provider-wait.vitest.ts tests/request-queue.vitest.ts tests/run-logic-review.vitest.ts tests/runner.vitest.ts)` prints 0 failed, and the pass counts of the existing files meet or exceed the T001 baseline.
- [x] T015 Run the whole bots vitest suite (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed and its pass count meets or exceeds the T001 baseline. Observed 2026-12-18 on the integration branch with all four phases merged (`d6bbd981635`): 148 files, 3521 passed, 1 skipped, 0 failed, exit 0. That is the 3510 baseline plus the 11 new cases.
- [x] T016 Run every typecheck (`$R`, `$D`). Verify: `npm --prefix $R run typecheck` exits 0, and `npm --prefix $D run typecheck` and `npm --prefix $D run typecheck:tests` exit 0. Closed in `../005-open-ends`, which fixed the `fanout-pool.vitest.ts` `pool` type errors, after which `typecheck:tests` exits 0.
- [x] T017 Run the affected deep-loop tests (`$D`). Verify: `(cd $D && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts tests/unit/executor-audit.vitest.ts tests/unit/executor-audit-async-parity.vitest.ts tests/unit/executor-audit-ledger-projection.vitest.ts tests/unit/deep-research-ledger-schema.vitest.ts tests/unit/dispatch-failure.vitest.ts tests/unit/check-projection-coverage.vitest.ts)` prints 0 failed.
- [x] T018 Run the bots-tui Rust regression checks (`$TUI`). Verify: `cargo test --locked --manifest-path $TUI/Cargo.toml` exits 0 and `cargo clippy --locked --manifest-path $TUI/Cargo.toml --all-targets -- -D warnings` exits 0. No Rust file changes in this phase. Observed 2026-12-18 on the integration branch: `cargo test --locked` 1198 passed, 0 failed, and `cargo clippy --locked --all-targets -- -D warnings` exit 0.
- [x] T019 Check the diff stays inside the named files and carries no ephemeral comment labels. Verify: `git diff --stat` lists only files in `spec.md` section 3 plus the packet docs and `scratch/`, and `git diff -U0 -- $L $DL $DS $DP $S | rg -n '^\+.*(026-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] The whole bots suite, every typecheck, the affected deep-loop tests and the bots-tui cargo test and clippy pass, with counts and evidence recorded in `goal.md` section 4. Evidence: the whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0. The whole deep-loop suite printed 4,678 passed, 0 failed, the crate suite 1,258 passed, 0 failed, and clippy exited 0 on the same tree.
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 9.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n 'The exact seam' plan.md` prints one line.
- [x] CHK-003 [P1] Baseline and failing-first counts are in goal.md section 4. Verify: `rg -n 'Baseline|Failing first' goal.md` prints at least two lines.
- [x] CHK-004 [P1] Affected test importers are named in plan.md. Verify: `rg -n 'Test files that import a changed module' plan.md` prints one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0 and `npm --prefix $D run typecheck` exits 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 -- $L $DL $DS $DP | rg -n '^\+.*(026-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [x] CHK-012 [P1] `resetAt` is written only on provider-unavailable failures. Verify: the new cases `other failure reasons omit resetAt` and `cost-capped still quarantines with resetAt present` print 0 failed, and `rg -n 'resetAt' $L/runner.ts` shows only the provider-unavailable failed outcome line.
- [x] CHK-013 [P1] `PROVIDER_RESET_MAX_MS` appears once in the bots runtime source. Verify: `rg -n 'PROVIDER_RESET_MAX_MS' $L` prints its definition in `request-queue.ts` and its one use in `request-drain.ts`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [x] CHK-021 [P0] The whole bots suite passes. Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed. Observed 2026-12-18 on the integration branch with all four phases merged (`d6bbd981635`): 148 files, 3521 passed, 1 skipped, 0 failed, exit 0.
- [x] CHK-022 [P0] The affected deep-loop tests pass. Verify: the T017 command prints 0 failed.
- [x] CHK-023 [P1] Every edge case in spec.md has a case: structured and prose extraction, tool-result ignore, floor and within-floor, past, seven-day cap and one millisecond beyond, cost-capped untouched, and restart persistence. Verify: both new files print 0 failed and list one case per edge.
- [x] CHK-024 [P1] Bots-tui Rust checks pass. Verify: the T018 cargo test and clippy commands exit 0. Observed 2026-12-18 on the integration branch: `cargo test --locked` 1198 passed, 0 failed, and `cargo clippy --locked --all-targets -- -D warnings` exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies. The same-class producer and consumer inventories are in `plan.md`'s affected-surfaces section.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing.
- [x] CHK-031 [P0] The new row field is only one integer epoch-ms value and no executor text enters it. Verify: the new case `writes resetAt as a number beside the unchanged marker` asserts the row keys, numeric type and unchanged detail, and prints 0 failed.
- [x] CHK-032 [P1] No new log line, environment variable, config key or dependency. Verify: `git diff -- $R/package.json $D/package.json` prints nothing and `git diff -U0 -- $L $DL | rg -n '^\+.*(console\.|process\.env)'` prints nothing.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in `spec.md` Files to Change appears in `tasks.md`.
- [x] CHK-041 [P1] The provider-wait guides state the reset behavior. Verify: the T012 command prints a line in each of the four files.
- [x] CHK-042 [P2] The two tests READMEs and the feature catalog list the new test files. Verify: the T013 command prints a line in each of the three files.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files live in scratch/ only. Verify: `git status --short` lists only files in `spec.md` section 3, the packet docs and `scratch/`.
- [x] CHK-051 [P1] scratch/ is cleaned before completion. Verify: `find scratch -type f` prints nothing or only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 11 | 11/11 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17 for the build, 2026-12-18 for the whole suite, the typechecks and cargo
<!-- /ANCHOR:summary -->

---
