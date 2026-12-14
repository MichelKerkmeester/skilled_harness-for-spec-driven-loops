---
title: "Tasks: Phase 6: tool-result-scan"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "tool result scan tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: tool-result-scan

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task starts a live executor, calls a paid API, reads a real credential or sends a real message: the claude stub on `PATH` and fixture streams stand in for every run.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the grants phase has merged and re-cite the guard lines (`$L/runner.ts`). Verify: `git log --oneline -30` names the 020/012 merge, and `rg -n 'givenTextFlagged|const scanned = scanRunOutput' $L/runner.ts` prints the lines now written in `goal.md` section 4.
- [ ] T002 Record the targeted baseline before any edit (`$T`). Verify: `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts tests/run-record.vitest.ts)` prints 0 failed, and its passed count is in `goal.md` section 4 as `Baseline`.
- [ ] T003 [P] Answer open question 2 from saved or fixture logs only (`goal.md`). Verify: `goal.md` section 4 has one row per kind with a log format, naming the log it read and whether tool output appears, and no live run was made.
- [ ] T004 [P] Answer open question 3 by replaying saved `cli-claude-code` streams through a scratch script (`scratch/`). Verify: `goal.md` section 4 records the stream count, the high hits over all results and over web and fetch results only, or UNKNOWN with "no saved stream". No result text is copied into any doc.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Write the failing tests first (`$T/tool-result-scan.vitest.ts`, `$T/runner.vitest.ts`, `$T/run-record.vitest.ts`, `$T/fixtures/tool-results/`). Verify: `(cd $R && npx vitest run --no-coverage tests/tool-result-scan.vitest.ts tests/runner.vitest.ts tests/run-record.vitest.ts)` prints the new cases as failed and no old case as failed. The count goes in `goal.md`.
- [ ] T006 Add the `STUB:tool-result=<tool>|<text>` directive (`$T/fixtures/stub-executor/claude-stub.cjs`). Verify: the existing claude-stub runner cases still print 0 failed.
- [ ] T007 Add the scan module (`$L/tool-result-scan.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/tool-result-scan.vitest.ts)` prints 0 failed.
- [ ] T008 Add the `ContentScan` type, field and check (`$L/run-record.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/run-record.vitest.ts)` prints 0 failed.
- [ ] T009 Hook the scan after `scanRunOutput`, feed the grant guard, carry the flag into a resume and write `contentScan` (`$L/runner.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts)` prints 0 failed.
- [ ] T010 [P] Document the scan's reach and the unavailable kinds (`$S/USER-GUIDE.md`, `$S/ARCHITECTURE.md`, `$L/README.md`). Verify: `rg -n 'contentScan' $S/USER-GUIDE.md $S/ARCHITECTURE.md` prints at least one line each and `rg -n 'tool-result-scan' $L/README.md` prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T011 Run the timing case on the 5 MB fixture (`$T/tool-result-scan.vitest.ts`). Verify: the timing case prints 0 failed and its measured time is in `goal.md`.
- [ ] T012 Run the targeted gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage tests/tool-result-scan.vitest.ts tests/runner.vitest.ts tests/run-record.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0.
- [ ] T013 Check the diff for bypass flags, ephemeral labels and result text (all changed files). Verify: the CHK-011, CHK-013 and CHK-031 commands print nothing.
- [ ] T014 Mark each row of `acceptance-criteria.md` with its observed evidence (`acceptance-criteria.md`). Verify: every row reads `Met` with the command and its output.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` reads `Met`
- [ ] A granted question after a high web result parks for the operator, pinned by a passing test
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 9.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3' plan.md` prints one line.
- [ ] CHK-003 [P1] 020/012 has merged and the baseline is in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line with a count.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [ ] CHK-012 [P1] The scan fails closed on a readable kind. Verify: the scan-error and stream-unreadable cases print 0 failed.
- [ ] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The targeted suites pass. Verify: the T012 command prints 0 failed.
- [ ] CHK-022 [P1] Each edge case in spec.md has a test. Verify: `tests/tool-result-scan.vitest.ts` and the new runner block hold one case per edge case and print 0 failed.
- [ ] CHK-023 [P1] No test uses a live executor, paid API, real credential or real message. Verify: the new cases build commands only from the claude stub or `speak`, and `rg -n 'api.anthropic.com|api.openai.com' $T/tool-result-scan.vitest.ts` prints nothing.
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
- [ ] CHK-031 [P0] No tool-result text reaches a record or event. Verify: the REQ-004 canary case prints 0 failed, and `git diff -U0 $L | rg -n '^\+.*(writeFileSync|appendFileSync|console\.)'` shows no new write of result text.
- [ ] CHK-032 [P1] A high web hit skips the grant and nothing else is refused. Verify: the REQ-001 and REQ-005 cases print 0 failed and the run's exit reason is `awaiting-decision`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in tasks.md.
- [ ] CHK-041 [P1] The user guide states the reach. Verify: `rg -n -i 'undoes nothing|after the run' $S/USER-GUIDE.md` prints a line near `contentScan`.
- [ ] CHK-042 [P2] Module docs list the new module. Verify: `rg -n 'tool-result-scan' $L/README.md $S/ARCHITECTURE.md` prints a line in each.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion, with the replay script removed or named. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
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
