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

- [ ] T001 Confirm the 020/011 merge is in this worktree (`$L/runner.ts`). Verify: `rg -n 'STUCK_REPEATING_ERROR' $L/runner.ts` prints at least one line.
- [ ] T002 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage tests/dispatch.vitest.ts tests/runner.vitest.ts tests/resume.vitest.ts tests/definition.vitest.ts tests/run-control.vitest.ts tests/request-queue.vitest.ts)` prints 0 failed and `npm --prefix $R run typecheck` exits 0, both written in `goal.md` section 4 as `Baseline`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the failing cases first: `run end line` in `dispatch.vitest.ts`, `runner.vitest.ts` and `resume.vitest.ts`, `max_output_mib` in `definition.vitest.ts`, `output ceiling` in `run-control.vitest.ts`, and the `output-capped` routing row in `request-queue.vitest.ts` (`$T`). Verify: each named case fails on the unchanged code, and the failing names are written in `goal.md` section 4.
- [ ] T004 Add `RUN_END_PREFIX`, `runEndLine(endsAt, boundMinutes)` and the `run-end` block after the decision-marker block, empty without `endsAt` (`$L/dispatch.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'run end line')` prints 0 failed.
- [ ] T005 Compute `endsAt` from `Date.now()` and `boundSeconds` just before `buildBotPrompt`, and pass `boundMinutes` (`$L/runner.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts -t 'run end line')` prints 0 failed.
- [ ] T006 Add `placeRunEndLine` beside `placeWorkingLine`: replace a parked line by its prefix, or insert one after the working-place line (`$L/runner.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/resume.vitest.ts -t 'run end line')` prints 0 failed.
- [ ] T007 Add `max_output_mib` to the frontmatter keys, `maxOutputMib` to `BotDefinition`, and the `max_output_mib-invalid` and `max_output_mib-unsupported` refusals (`$L/definition.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/definition.vitest.ts -t 'max_output_mib')` prints 0 failed.
- [ ] T008 Add `OUTPUT_CAPPED` (`$L/run-record.ts`), the ceiling branch in the control timer after the stuck judge and before the stall branch, and the reason in `DETAILED_EXITS`, `FAILED_RUN_REASONS` and the stopped list (`$L/runner.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/run-control.vitest.ts -t 'output ceiling')` prints 0 failed.
- [ ] T009 Add `OUTPUT_CAPPED` to `NO_RETRY_FAILURES` (`$L/request-drain.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/request-queue.vitest.ts tests/run-control.vitest.ts -t 'output-capped')` prints 0 failed.
- [ ] T010 [P] Document the key, its range, its refusals, `output-capped` and the end line (`$S/assets/bot-template.txt`, `$S/skilled-bot-creation/references/bot-definition.md`, `$S/USER-GUIDE.md`). Verify: `rg -c 'max_output_mib' $S/assets/bot-template.txt $S/skilled-bot-creation/references/bot-definition.md $S/USER-GUIDE.md` prints a count of at least 1 for each file.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T011 Run the targeted files and typecheck (`$R`). Verify: the T002 vitest command prints 0 failed and `npm --prefix $R run typecheck` exits 0.
- [ ] T012 Check the diff for ephemeral labels, bypass flags and logged output (all changed files). Verify: the CHK-011, CHK-013 and CHK-031 commands print nothing.
- [ ] T013 Mark each row of `acceptance-criteria.md` with its observed evidence (`acceptance-criteria.md`). Verify: every Status cell reads `Met`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` reads `Met`
- [ ] The full bots suite is left to the coordinator's merge gate and is not claimed here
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 8.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3' plan.md` prints one line.
- [ ] CHK-003 [P1] 020/011 is merged and the baselines are in `goal.md` section 4. Verify: T001's command prints a line and `rg -n 'Baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [ ] CHK-012 [P1] Every new refusal and exit reason has a named constant and a test. Verify: `rg -n 'max_output_mib-invalid|max_output_mib-unsupported|output-capped' $T` prints at least one line for each.
- [ ] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The targeted test files pass. Verify: T011's command prints 0 failed.
- [ ] CHK-022 [P1] The edge cases in spec.md each have a case: no key, 1024 and 1025, missing log, equal-size boundary, a parked prompt with and without a line. Verify: the named cases print 0 failed.
- [ ] CHK-023 [P1] No test starts a real executor or reaches the network. Verify: every new case passes `buildCommand` or uses the stub child from `runner-support.ts`.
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
- [ ] CHK-031 [P0] The ceiling never reads or records output text. Verify: the `output ceiling` case greps the run record for the fake child's marker and finds none, and `git diff -U0 $L/runner.ts | rg -n '^\+.*readFileSync\(stdoutLog'` prints nothing.
- [ ] CHK-032 [P1] `max_output_mib` input is validated. Verify: the `max_output_mib` cases for 0, 1025, 1.5 and a string print 0 failed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] The reference says the ceiling is approximate by one poll. Verify: `rg -n -i 'approximate|one poll' $S/skilled-bot-creation/references/bot-definition.md` prints at least one line.
- [ ] CHK-042 [P2] The user guide names the end line. Verify: `rg -n -i 'end time' $S/USER-GUIDE.md` prints at least one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside spec.md's Files to Change and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 0/9 |
| P1 Items | 9 | 0/9 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified
<!-- /ANCHOR:summary -->

---
