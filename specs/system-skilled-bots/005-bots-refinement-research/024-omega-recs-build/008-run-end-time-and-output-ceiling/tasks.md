---
title: "Tasks: Phase 8: run-end-time-and-output-ceiling"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "run end time and output ceiling tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: run-end-time-and-output-ceiling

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

`S` is `.skilled/skills/system-skilled-bots`. `R` is `$S/runtime`. `L` is `$R/lib`. `T` is `$R/tests`. Run every verify command from the build worktree's root with these set. A `npx vitest` command runs from `$R`. No task starts a real executor, reads a real credential, sends a real message or touches a real host: every child is a fake command built from `process.execPath`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the 020/011 merge is in this worktree (`$L/runner.ts`). Verify: `rg -n 'STUCK_REPEATING_ERROR' $L/runner.ts` prints at least one line. Evidence: six lines, the stuck judge's assignment in the control timer at 2302 and the `DETAILED_EXITS` entry at 190 among them.
- [x] T002 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage tests/dispatch.vitest.ts tests/runner.vitest.ts tests/resume.vitest.ts tests/definition.vitest.ts tests/run-control.vitest.ts tests/request-queue.vitest.ts)` prints 0 failed and `npm --prefix $R run typecheck` exits 0, both written in `goal.md` section 4 as `Baseline`. Evidence: `Test Files 6 passed (6)`, `Tests 260 passed (260)`, exit 0, and typecheck exit 0, recorded in `goal.md`. The first run printed 1 failed and 259 passed of 260 on the wall-clock case at `runner.vitest.ts:265` under load average 33, and the rerun was clean.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the failing cases first: `run end line` in `dispatch.vitest.ts`, `runner.vitest.ts` and `resume.vitest.ts`, `max_output_mib` in `definition.vitest.ts`, `output ceiling` in `run-control.vitest.ts`, and the `output-capped` routing row in `request-queue.vitest.ts` (`$T`). Verify: each named case fails on the unchanged code, and the failing names are written in `goal.md` section 4. Evidence: eleven cases written across the six files, ten failed on the unchanged code and the null-end-time case passed by design; every failure is named in `goal.md` section 4.
- [x] T004 Add `RUN_END_PREFIX`, `runEndLine(endsAt, boundMinutes)` and the `run-end` block after the decision-marker block, empty without `endsAt` (`$L/dispatch.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'run end line')` prints 0 failed. Evidence: `Tests 2 passed | 42 skipped (44)`, exit 0.
- [x] T005 Compute `endsAt` from `Date.now()` and `boundSeconds` just before `buildBotPrompt`, and pass `boundMinutes` (`$L/runner.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts -t 'run end line')` prints 0 failed. Evidence: `Tests 1 passed | 93 skipped (94)`, exit 0.
- [x] T006 Add `placeRunEndLine` beside `placeWorkingLine`: replace a parked line by its prefix, or insert one after the working-place line (`$L/runner.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/resume.vitest.ts -t 'run end line')` prints 0 failed. Evidence: `Tests 1 passed | 6 skipped (7)`, exit 0, for both the old-line and the no-line parked prompt.
- [x] T007 Add `max_output_mib` to the frontmatter keys, `maxOutputMib` to `BotDefinition`, and the `max_output_mib-invalid` and `max_output_mib-unsupported` refusals (`$L/definition.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/definition.vitest.ts -t 'max_output_mib')` prints 0 failed. Evidence: `Tests 3 passed | 51 skipped (54)`, exit 0.
- [x] T008 Add `OUTPUT_CAPPED` (`$L/run-record.ts`), the ceiling branch in the control timer after the stuck judge and before the stall branch, and the reason in `DETAILED_EXITS`, `FAILED_RUN_REASONS` and the stopped list (`$L/runner.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/run-control.vitest.ts -t 'output ceiling')` prints 0 failed. Evidence: `Tests 3 passed | 7 skipped (10)`, exit 0, the drain case included once T009 landed.
- [x] T009 Add `OUTPUT_CAPPED` to `NO_RETRY_FAILURES` (`$L/request-drain.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/request-queue.vitest.ts tests/run-control.vitest.ts -t 'output-capped')` prints 0 failed. Evidence: `Tests 1 passed | 71 skipped (72)` across both files, exit 0.
- [x] T010 [P] Document the key, its range, its refusals, `output-capped` and the end line (`$S/assets/bot-template.txt`, `$S/skilled-bot-creation/references/bot-definition.md`, `$S/USER-GUIDE.md`). Verify: `rg -c 'max_output_mib' $S/assets/bot-template.txt $S/skilled-bot-creation/references/bot-definition.md $S/USER-GUIDE.md` prints a count of at least 1 for each file. Evidence: `assets/bot-template.txt:1`, `skilled-bot-creation/references/bot-definition.md:1`, `USER-GUIDE.md:3`, at least one matching line per file.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Run the targeted files and typecheck (`$R`). Verify: the T002 vitest command prints 0 failed and `npm --prefix $R run typecheck` exits 0. Evidence: `Test Files 6 passed (6)`, `Tests 273 passed (273)`, `VITEST_EXIT=0` on the final tree, 13 above the 260 baseline, and `TYPECHECK_EXIT=0` both before and after the two closure cases landed.
- [x] T012 Check the diff for ephemeral labels, bypass flags and logged output (all changed files). Verify: the CHK-011, CHK-013 and CHK-031 commands print nothing. Evidence: CHK-013 and CHK-031 print nothing. CHK-011 run exactly as written prints sixteen lines, every one of them a spec doc in this packet naming its own task ids, and nothing outside `specs/`. Narrowed to the changed skill files, `git diff -U0 -- .skilled/ | rg -n '^\+.*(024-|020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing, so no code comment or doc gains a label.
- [x] T013 Mark each row of `acceptance-criteria.md` with its observed evidence (`acceptance-criteria.md`). Verify: every Status cell reads `Met`. Evidence: 8 rows read `Met` with the command and its pass count, and `rg -c '\| Pending \|'` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] The full bots suite is left to the coordinator's merge gate and is not claimed here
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

A `[B]` task names its blocker, such as the 020/011 merge, and the phase cannot close until it clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 8. Evidence: 8.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3' plan.md` prints one line. Evidence: `51:## 3. ARCHITECTURE`.
- [x] CHK-003 [P1] 020/011 is merged and the baselines are in `goal.md` section 4. Verify: T001's command prints a line and `rg -n 'Baseline' goal.md` prints at least one line. Evidence: both hold, `rg -c 'Baseline' goal.md` reads 2.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `TYPECHECK_EXIT=0`, run before and after the closure cases landed.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: over `-- .skilled/` it prints nothing. The bare command matches only the packet's own `goal.md` and `tasks.md` lines that name their task ids, which is the spec folder's job.
- [x] CHK-012 [P1] Every new refusal and exit reason has a named constant and a test. Verify: `rg -n 'max_output_mib-invalid|max_output_mib-unsupported|output-capped' $T` prints at least one line for each. Evidence: one line each, the first two in `definition.vitest.ts` and the third in `request-queue.vitest.ts`.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: it prints one line, this row, which quotes the pattern it searches for. No added code line carries any of the four tokens, and `git diff -U0 -- .skilled/` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: 8 of 8.
- [x] CHK-021 [P0] The targeted test files pass. Verify: T011's command prints 0 failed. Evidence: `Tests 273 passed (273)`, exit 0.
- [x] CHK-022 [P1] The edge cases in spec.md each have a case: no key, 1024 and 1025, missing log, equal-size boundary, a parked prompt with and without a line. Verify: the named cases print 0 failed. Evidence: no key, 1024 and 1025 are the three `max_output_mib` cases, the parked prompt is the resume case, and closure added the two that were missing, `never trips its ceiling on a log that holds nothing` and `trips at exactly its ceiling and not one byte under`. The whole `run-control.vitest.ts` file prints `12 passed (12)`, exit 0.
- [x] CHK-023 [P1] No test starts a real executor or reaches the network. Verify: every new case passes `buildCommand` or uses the stub child from `runner-support.ts`. Evidence: every added child is `process.execPath -e`, and the added lines hold no fetch, no URL and no executor binary.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: nothing.
- [x] CHK-031 [P0] The ceiling never reads or records output text. Verify: the `output ceiling` case greps the run record for the fake child's marker and finds none, and `git diff -U0 $L/runner.ts | rg -n '^\+.*readFileSync\(stdoutLog'` prints nothing. Evidence: both hold, the marker assertion passes and the grep prints nothing.
- [x] CHK-032 [P1] `max_output_mib` input is validated. Verify: the `max_output_mib` cases for 0, 1025, 1.5 and a string print 0 failed. Evidence: the four values are one loop in `refuses a value outside the range or not a whole number`, and the file's three `max_output_mib` cases print 3 passed, exit 0.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: all fourteen appear, `bot-template.txt` only in `tasks.md` and every other one in both.
- [x] CHK-041 [P1] The reference says the ceiling is approximate by one poll. Verify: `rg -n -i 'approximate|one poll' $S/skilled-bot-creation/references/bot-definition.md` prints at least one line. Evidence: the `max_output_mib` sentence ends "so the ceiling is approximate by one poll".
- [x] CHK-042 [P2] The user guide names the end line. Verify: `rg -n -i 'end time' $S/USER-GUIDE.md` prints at least one line. Evidence: one paragraph at line 533.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside spec.md's Files to Change and `scratch/`. Evidence: every listed path is a modified file, either one of the fourteen in Files to Change or a doc of this packet, and nothing is added.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `scratch/.gitkeep` only.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-13, on the final tree, six targeted files at 273 passed and typecheck exit 0.
<!-- /ANCHOR:summary -->

---
