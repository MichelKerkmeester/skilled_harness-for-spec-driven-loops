---
title: "Tasks: Phase 2: retry-after-ceiling"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "retry after ceiling tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: retry-after-ceiling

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task calls a real provider, a real credential or a real chat: every transport is `fakeTransport` from `$T/channel-support.ts`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the baseline before any edit (`$T/channel-queue.vitest.ts`). Verify: `(cd $R && npx vitest run tests/channel-queue.vitest.ts)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`.
- [ ] T002 Write the new test file with one case per REQ-001 to REQ-007 (`$T/channel-queue-retry-ceiling.vitest.ts`). Verify: `(cd $R && npx vitest run tests/channel-queue-retry-ceiling.vitest.ts)` against the unchanged code prints every case failed, and the count is written in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add `RETRY_AFTER_CEILING_MS = 3_600_000` after `MAX_ATTEMPTS`, with a doc comment that it is an operator default and why one hour (`$L/channel-queue.ts`). Verify: the REQ-004 case prints 0 failed.
- [ ] T004 Add `RETRY_AFTER_TOO_LONG_KIND = 'retry-after-too-long'` after `RECONCILE_INCOMPLETE_KIND` (`$L/channel-queue.ts`). Verify: `rg -n "RETRY_AFTER_TOO_LONG_KIND = 'retry-after-too-long'" $L/channel-queue.ts` prints one line.
- [ ] T005 Lift the asked-wait parse above `if (error.sentBeforeError)`, skip the retry when the wait is above the ceiling, and store the ceiling error in the existing `failed` branch (`$L/channel-queue.ts`). Verify: the REQ-001, REQ-002, REQ-003, REQ-005, REQ-006 and REQ-007 cases print 0 failed.
- [ ] T006 [P] Correct the back-off promise in one sentence and add one troubleshooting row for `retry-after-too-long` (`$S/skilled-bot-execution/references/messaging-channels.md`). Verify: `rg -n 'retry-after-too-long' $S/skilled-bot-execution/references/messaging-channels.md` prints two lines.
- [ ] T007 [P] Add one row for the new test file (`$T/README.md`). Verify: `rg -n 'channel-queue-retry-ceiling.vitest.ts' $T/README.md` prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Run the new file and the neighbours it could break (`$T`). Verify: `(cd $R && npx vitest run tests/channel-queue-retry-ceiling.vitest.ts tests/channel-queue.vitest.ts tests/channel-transports.vitest.ts)` prints 0 failed, and the `channel-queue.vitest.ts` passed count equals the T001 baseline.
- [ ] T009 Run the typecheck (`$R`). Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] T010 Check the diff stays inside the four named files and the seam plan.md names (all changed files). Verify: `git diff --stat` lists only the files in spec.md section 3, and `git diff --numstat $L/channel-queue.ts` shows under 30 added and 5 removed lines.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` reads `Met`
- [ ] A send that asks for more than one hour ends as a dead letter in a passing test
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 8.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n 'The exact seam' plan.md` prints one line.
- [ ] CHK-003 [P1] The baseline and the failing-first count are in `goal.md` section 4. Verify: `rg -n 'Baseline|Failing first' goal.md` prints at least two lines.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [ ] CHK-012 [P1] The ceiling value appears once in the runtime. Verify: `rg -n '3_600_000' $L/channel-queue.ts` prints one line.
- [ ] CHK-013 [P1] No adapter file changes. Verify: `git diff --name-only $L | rg -v 'channel-queue.ts'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The touched test files pass. Verify: the T008 command prints 0 failed.
- [ ] CHK-022 [P1] The three edge cases in spec.md each have a case: no or non-finite wait, exactly the ceiling and the fifth attempt, and `sentBeforeError`. Verify: the new file holds one case per edge and prints 0 failed.
- [ ] CHK-023 [P1] No real provider is reached. Verify: `rg -n 'https://' $T/channel-queue-retry-ceiling.vitest.ts` prints nothing.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies. The same-class producer inventory is in plan.md's affected-surfaces table.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing.
- [ ] CHK-031 [P0] The stored error holds five fields and the exact message, with no header value or URL. Verify: the REQ-006 case prints 0 failed.
- [ ] CHK-032 [P1] No new log line. Verify: `git diff -U0 $L | rg -n '^\+.*(console\.|process\.std(out|err))'` prints nothing.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same four files. Verify: each path in spec.md's Files to Change appears in tasks.md.
- [ ] CHK-041 [P1] The reference page states the ceiling. Verify: the T006 command prints two lines.
- [ ] CHK-042 [P2] The tests README lists the new file. Verify: the T007 command prints one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the four named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified
<!-- /ANCHOR:summary -->

---
