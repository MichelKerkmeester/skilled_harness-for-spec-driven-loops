---
title: "Tasks: Phase 3: memory-proposal-sightings"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "memory proposal sightings tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: memory-proposal-sightings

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task calls a paid API, reads a real credential, sends a real message or touches a real host: runs use the codex stub and a throwaway state root.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the baselines before any edit (`$T`). Verify: `(cd $R && npx vitest run --no-coverage tests/needs-you.vitest.ts tests/runner.vitest.ts tests/cli-run.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`.
- [ ] T002 Re-read the five seams at the start commit (`$L/runner.ts`, `$L/needs-you.ts`, `$L/answer.ts`, `$B`). Verify: `rg -n "reason: 'fact-proposed'" $L/runner.ts` prints one line, and `rg -n '^export function acquireItemLock' $L/needs-you.ts` prints one line.
- [ ] T003 Write the new test cases first and run them on the unchanged code (`$T/needs-you.vitest.ts`, `$T/runner.vitest.ts`, `$T/cli-run.vitest.ts`, `$T/answer.vitest.ts`). Verify: each new case fails, and the failing names are written in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add `sightings`, `lastSightingRunId` and `lastSightingSource` to `NeedsYouItem` and `ITEM_KEYS`, and validate them: memory proposals only, all three or none, an integer of 2 or more, a safe segment, and the source pattern with a 64-character bound (`$L/needs-you.ts`). Verify: the validation case in `tests/needs-you.vitest.ts` prints 0 failed.
- [ ] T005 Add `recordProposalSighting`, which takes the item lock, re-reads, checks open state, kind, bot and fact, refuses the run already named last, writes the count and releases the lock in a `finally` (`$L/needs-you.ts`). Verify: the held-lock, closed-item and same-run cases print 0 failed.
- [ ] T006 Return the matched item id from `memoryProposalBlock`, and in the `fact-proposed` branch call the helper with `runId` and `seed.source`, adding `itemId` with `sightings` or the skip reason to the existing event (`$L/runner.ts`). Verify: the repeat case in `tests/runner.vitest.ts` prints 0 failed.
- [ ] T007 Print the three keys on a `bots inbox --json` row that has them, and `\tproposed <n> times, last by run <run-id> from <source>` after the question in text (`$B`). Verify: the inbox case in `tests/cli-run.vitest.ts` prints 0 failed.
- [ ] T008 [P] Add the confirm-on-counted case and keep `proposalEntry` unchanged (`$T/answer.vitest.ts`). Verify: `(cd $R && npx vitest run tests/answer.vitest.ts)` prints 0 failed, and `git diff $L/answer.ts` prints nothing.
- [ ] T009 [P] Describe the count and the confirm rule (`$S/USER-GUIDE.md`, `$L/README.md`). Verify: `rg -n 'proposed <n> times' $S/USER-GUIDE.md` and `rg -n 'sightings' $L/README.md` each print at least one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T010 Run the targeted suites and the payload contract (`$T`). Verify: `(cd $R && npx vitest run --no-coverage tests/needs-you.vitest.ts tests/runner.vitest.ts tests/cli-run.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts)` prints 0 failed with a passed count above the baseline.
- [ ] T011 Run typecheck (`$R`). Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] T012 Check the diff for promotion paths, logged facts and ephemeral labels (all changed files). Verify: the CHK-011, CHK-013 and CHK-031 commands in this file print nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` reads `Met`
- [ ] A repeated proposal raises the count on the open item, and no memory entry exists without a confirm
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

A `[B]` task names its failing output, and the phase cannot close until it clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 8.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3' plan.md` prints one line.
- [ ] CHK-003 [P1] Baselines and the failing new cases are recorded. Verify: `rg -n 'Baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|AC-0)'` prints nothing.
- [ ] CHK-012 [P1] Every new skip reason has a test. Verify: `rg -n "item-busy|item-closed|already-counted" $T` prints at least one line per reason.
- [ ] CHK-013 [P0] No new path writes memory. Verify: `git diff -U0 $L $B | rg -n '^\+.*(appendMemoryEntry|checkMemoryAppend|writeMemory)'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The targeted suites pass. Verify: T010's command prints 0 failed.
- [ ] CHK-022 [P1] The edge cases in spec.md each have a test: old item, held lock, closed item, same run, other bot. Verify: the new cases print 0 failed.
- [ ] CHK-023 [P1] No test uses a real account, network service or credential. Verify: `git diff $T | rg -n '^\+.*https?://'` prints nothing.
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
- [ ] CHK-031 [P0] The fact is never logged. Verify: the runner repeat case asserts the observability stream does not contain the fact text and prints 0 failed.
- [ ] CHK-032 [P1] The source is pattern-checked and a sighting never answers an item. Verify: the validation and held-lock cases print 0 failed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] User-facing docs describe the count. Verify: `rg -n 'proposed <n> times' $S/USER-GUIDE.md` prints at least one line.
- [ ] CHK-042 [P2] The lib README names the fields. Verify: `rg -n 'sightings' $L/README.md` prints at least one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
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
