---
title: "Tasks: Phase 11: eval-labels-and-doc-markers"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "eval labels and doc markers tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 11: eval-labels-and-doc-markers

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

`S` is `.skilled/skills/system-skilled-bots`. `R` is `$S/runtime`. `T` is `$R/tests`. `K` is `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs`, the deep-loop checker. `P` is `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs`, the shared recorder. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task runs a bots verb, an executor, `cargo` or a network call.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Prove the dependency gate (worktree root). Verify: the gate command in `plan.md` section 2 exits 0. Stop here if it exits 1. Evidence: the chained gate printed `GATE_EXIT=0`. All five files the two deep-loop merges bring are present, and `record-playbook-run.cjs` matched `--evidence-class` and `check-documentation-drift.cjs` matched `verified-by`.
- [x] T002 Find the exported `verified-by` rule (`$K`). Verify: `node -e "console.log(Object.keys(require('./$K')))"` prints a function name that runs the rule over a file list, recorded in `goal.md` section 4. The `[B]` was lifted by the conductor, who added the export. Evidence: the exported names are `indexedReportFolders`, `libraryWiring`, `localLinkFailures`, `registryCounts`, `reportFolders`, `runChecks`, `runFacts`, `scanMarkers` and `verifiedByErrors`, and `typeof` reads `function`. `verifiedByErrors(paths, root = REPO_ROOT)` sits at `check-documentation-drift.cjs:748` and loops `verifiedByFileErrors`, the same per-file helper that `factsVerifiedByErrors(root)` now calls at `:735`, so the split is behavior-preserving and `runFacts` still reaches the rule through it. A named path that is missing or a directory reports `not a file` instead of throwing ENOENT. That checker is outside this build's write set, so the change is the conductor's and none of it was made here. The export list is recorded in `implementation-summary.md` because `goal.md` is outside this build's write set.
- [x] T003 Record the baselines (`$R`, `$K`). Verify: `(cd $R && npx vitest run --no-coverage)` passed and failed counts and the error list of `node $K --facts` are written in `goal.md` section 4 as `Baseline`. Evidence: the facts baseline was captured before the first edit as `{"errors": []}` at exit 0. The bots count is the whole suite recorded at `7ab50d2a19a`, which lacks this phase: 3,462 passed, 1 skipped, 0 failed. It was not run by this phase's builder.
- [x] T004 Re-read the ten fence lines against the merged HEAD (`$S/README.md`, `$S/INSTALL-GUIDE.md`, `$S/USER-GUIDE.md`). Verify: `rg -n -B1 'parent-skill-check.cjs|bots.cjs setup --check|bot-check.cjs \.|recipe-instantiate.cjs' $S/README.md $S/INSTALL-GUIDE.md $S/USER-GUIDE.md` prints each planned fence, and any moved line is noted in `goal.md` section 4. Evidence: every planned fence is present and every line had moved from the planned number, as the plan's line-drift risk predicted: `README.md:105`, `INSTALL-GUIDE.md:94`, `:273`, `:777`, `USER-GUIDE.md:120`, `:240`, `:264`, `:622`, `:2169` and `:2531`. Each marker was placed by its fence's command text, never by the planned line, and the four named test files exist and mention their fence's script basename (`parent-skill-check.cjs` 2 times, `bots.cjs` 5, `bot-check.cjs` 2, `recipe-instantiate.cjs` in `recipe-gate.vitest.ts`).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Write the marker case first (`$T/doc-truth-markers.vitest.ts`). Verify: `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts)` fails on the marker count case, since no guide carries a marker yet. Evidence: with only that case written, the run printed `Tests 1 failed (1)` and the assertion diff `- 1, - 3, - 6` against `+ 0, + 0, + 0`, so the case failed for the missing markers and not for a compile error. The case counts through the checker's exported `scanMarkers`, so it holds no marker parser of its own.
- [x] T006 Write the two broken-marker cases (`$T/doc-truth-markers.vitest.ts`). Verify: both pass against temp copies, and the file holds no marker regex of its own (`rg -n 'verified-by:\s' $T/doc-truth-markers.vitest.ts` finds only fixture strings). Evidence: `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts -t "broken marker"` printed `Tests 2 passed, 7 skipped (9)` at exit 0 after the review additions, for the broken-marker cases. The `rg` prints one line, the fixture template, so no regex parses a marker here. Both failed on the missing export before the conductor added it and pass after, which is what spec.md's failure-path edge case asks for rather than a skip.
- [x] T007 Write the recorder label case (`$T/doc-truth-markers.vitest.ts`). Verify: it fails because `$S/benchmark/README.md` has no recording fence yet. Deviation: the recorder case passes at the base, because the 010/011 merge already carries `--grader` and `--evidence-class` and its `source.md` already writes both rows. The red was supplied by the sibling case that reads the recording fence, which failed on the base with `expected [] to have a length of 1`. The recorder case is kept because it proves the command the new section prints, not the section's wording.
- [x] T008 Add the marker before `README.md:102` (`$S/README.md`). Verify: `grep -c 'verified-by' $S/README.md` prints 1. Evidence: prints `1`, on the line above the fence now at `:105`. The marker names `.skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts`, whose parent-skill-check case runs the checker over this hub; it replaced `parent-skill-check-invariants.test.cjs` during review remediation because that file never names the bots hub.
- [x] T009 [P] Add the three markers to the install guide (`$S/INSTALL-GUIDE.md`). Verify: `grep -c 'verified-by' $S/INSTALL-GUIDE.md` prints 3. Evidence: prints `3`, above the fences now at `:94`, `:274` and `:779`. The first names `runtime/tests/cli-setup.vitest.ts` and the other two `runtime/tests/bot-check.vitest.ts`.
- [x] T010 [P] Add the six markers to the user guide (`$S/USER-GUIDE.md`). Verify: `grep -c 'verified-by' $S/USER-GUIDE.md` prints 6. Evidence: prints `6`, above the fences now at `:120`, `:241`, `:266`, `:625`, `:2173` and `:2536`. Four name `runtime/tests/bot-check.vitest.ts` and two `runtime/tests/recipe-gate.vitest.ts`.
- [x] T011 Add the "Recording a run" section with its marked fence (`$S/benchmark/README.md`). Verify: `rg -n -e '--grader' -e '--evidence-class' -e 'fake-executor' -e 'live-provider' $S/benchmark/README.md` prints at least four lines. Evidence: prints 6 lines in the new section 4. The fence carries a `verified-by` marker naming `runtime/tests/doc-truth-markers.vitest.ts`, and the section defines `fake-executor` on `runtime/tests/fixtures/stub-executor` and `live-provider` on a run that called a model, then says a mixed replay is two run folders and never one blended row.
- [x] T012 Amend the completion line (`$S/manual-testing-playbook/manual-testing-playbook.md`). Verify: `sed -n 12p $S/manual-testing-playbook/manual-testing-playbook.md | rg -c -e '--grader' -e '--evidence-class'` prints 1. Evidence: prints `1`. Line 12 stays one line, keeps the `MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT` marker above it and keeps the `PASS`, `FAIL` and `SKIP` words the package validator reads.
- [x] T013 List the new test (`$T/README.md`). Verify: `rg -n 'doc-truth-markers' $T/README.md` prints one line. Evidence: prints one line, `:225`, in a new `### Documentation Truth` subsection after `### Suite Shape`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 Run the new test (`$T/doc-truth-markers.vitest.ts`). Verify: `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts)` prints 0 failed. Evidence: `Test Files 1 passed (1)` and `Tests 9 passed (9)` at exit 0, run with `--no-coverage`, after the review additions; the build's seven-case run printed `Tests 7 passed (7)` at exit 0 in 307 ms.
- [x] T015 Run the tests the markers name (`$T`). Verify: `(cd $R && npx vitest run tests/bot-check.vitest.ts tests/cli-setup.vitest.ts tests/recipe-gate.vitest.ts)` prints 0 failed, and `node --test .skilled/commands/doctor/scripts/tests/parent-skill-check-invariants.test.cjs` prints `fail 0`. Evidence: the vitest run printed `Test Files 3 passed (3)` and `Tests 147 passed (147)` at exit 0. The `node --test` run printed `tests 114`, `pass 114`, `fail 0` at exit 0 in 17.9 s. Re-run after the conductor's export with the new file added, the same three files plus `tests/doc-truth-markers.vitest.ts` printed `Test Files 4 passed (4)` and `Tests 154 passed (154)` at exit 0. Both commands were run although they are not this build's named files, because the markers are only worth what the tests behind them are.
- [x] T016 Run typecheck (`$R`). Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `TYPECHECK_EXIT=0` with no diagnostics from `tsc --noEmit`, read from a redirected run so no pipeline could hide the status.
- [x] T017 Confirm the deep-loop facts run is unchanged (`$K`). Verify: `node $K --facts` prints the same error list as the T003 baseline. Evidence: `{"errors": []}` at exit 0, byte for byte the baseline captured before the first edit.
- [x] T018 Check the scope (all changed files). Verify: `git diff --name-only <base>..` lists only the seven files in spec.md's Files to Change. Evidence: `git status --short` lists exactly six modified files and one new file, all seven on the plan: `README.md`, `INSTALL-GUIDE.md`, `USER-GUIDE.md`, `benchmark/README.md`, `manual-testing-playbook.md`, `runtime/tests/README.md` and `runtime/tests/doc-truth-markers.vitest.ts`. No file under `runtime/lib`, `scripts`, `.skilled/bin` or `mode-registry.json` changed.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: every task reads `[x]`.
- [x] No `[B]` blocked tasks remaining. Evidence: T002 reads `[x]` after the conductor added `verifiedByErrors`, and no task carries `[B]`.
- [x] Every row of `acceptance-criteria.md` reads `Met`. Evidence: all seven rows read `Met`, each citing the command that observed it.
- [x] Ten fences carry a checked `verified-by` marker and the benchmark README documents the label flags. Evidence: `verifiedByErrors` over the three guides returns `[]` when called directly, the marker counts read 1, 3 and 6, and the README carries both label flags with both class words.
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 7. Evidence: prints `7`.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: prints one line, the implementation phases heading.
- [x] CHK-003 [P0] The 010/011 and 010/012 merges are in the build worktree. Verify: the plan.md section 2 gate exits 0. Evidence: `GATE_EXIT=0` on the chained gate. The gate tests for `verified-by` text, not for an export, which is why it passed while T002 still blocked.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: exit 0, no diagnostics.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|010/01|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: prints nothing. The new test file is untracked, so `git diff` cannot see it; read directly, it names no packet path, phase or task id either.
- [x] CHK-012 [P1] The test holds no marker parser of its own. Verify: code review of `$T/doc-truth-markers.vitest.ts` finds no regex over `verified-by` outside fixture strings. Evidence: the marker kind, line and fence come from the checker's exported `scanMarkers`, and the only `verified-by` text is the fixture template at `:87` and the export name in the failure message.
- [x] CHK-013 [P1] The test follows the bots test pattern. Verify: it imports `tempDir` and `cleanupTemp` from `./support.js`, as `recipe-gate.vitest.ts:18` does. Evidence: it imports `cleanupTemp`, `isolatedEnv` and `tempDir` from `./support.js`, runs `afterEach(cleanupTemp)`, and spawns the recorder with `process.execPath` the way the plan describes.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all seven rows read `Met`, including the two that read `Unmet` until the conductor exported `verifiedByErrors`. The doc test carrying those rows prints `Tests 9 passed (9)` at exit 0.
- [x] CHK-021 [P0] Each new case failed before its doc edit. Verify: `goal.md` section 4 records the failing run from T005 and T007. Evidence: recorded in `implementation-summary.md` section 3 instead, because `goal.md` is outside this build's write set. The marker count case printed `Tests 1 failed (1)` with `+ 0, + 0, + 0` before any marker existed and the recording fence case printed `expected [] to have a length of 1` before the benchmark section existed. The recorder label case did not fail on the base; T007 records why.
- [x] CHK-022 [P1] The edge cases in spec.md each have a case. Verify: the empty, broken-target and missing-basename cases print 0 failed. Evidence: the empty case asserts the expected count against each real guide, so a count of 0 fails it. The two broken cases print `Tests 2 passed, 7 skipped (9)` at exit 0 and each asserts the error names `USER-GUIDE.md:1:` beside the marker's target, one for a path that is not a file and one for a file naming none of the fence's scripts.
- [x] CHK-023 [P1] No test reaches the network or an executor. Verify: `rg -n -e 'https?://' -e 'bots.cjs\x27, \[' $T/doc-truth-markers.vitest.ts` finds no call target. Evidence: prints nothing. The only child the file starts is the recorder, with `process.execPath` and an isolated environment.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: prints nothing. The new test file holds no credential, and its `--base` value is the literal `deadbeef`.
- [x] CHK-031 [P0] The recorder fixture holds no credential or vault value. Verify: code review of the fixture finds only scenario ids, PASS or FAIL and the two label values. Evidence: the fixture CSV holds two rows, `BOT-901,PASS` and `BOT-902,FAIL`, and the run passes `--grader operator --evidence-class fake-executor`. No token, key or vault value appears.
- [x] CHK-032 [P1] The test writes only under its temp directory. Verify: `git status --short` after the run lists no new file outside the seven planned paths. Evidence: after every run, `git status --short` lists the six modified files and the one new test file and nothing else, because each temp folder is removed by `cleanupTemp`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in tasks.md. Evidence: six of the seven appear by name, and the seventh appears as `$T/README.md`, which the task notation defines as `$R/tests/README.md`, the same file.
- [x] CHK-041 [P1] The benchmark README and the playbook agree on the flags. Verify: `rg -n -e '--evidence-class' $S/benchmark/README.md $S/manual-testing-playbook/manual-testing-playbook.md` prints a line in each. Evidence: prints three lines, two in the benchmark README at `:44` and `:52` and one in the playbook at `:12`.
- [x] CHK-042 [P2] The test README lists the new test. Verify: T013's command prints one line. Evidence: prints one line, `:225`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: lists the seven planned paths and nothing else. The marker audit and the command logs were written to `$TMPDIR` paths outside the checkout and removed.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: prints only `scratch/.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-21

**Unverified**: none in these checklists. The two rows that read unverified, CHK-020 and CHK-022, were re-run after the conductor exported `verifiedByErrors` from the deep-loop checker, and the doc test now prints `Tests 9 passed (9)` at exit 0. T003's whole-suite baseline, which this build could not run, was recorded at closeout from an earlier commit.
<!-- /ANCHOR:summary -->
