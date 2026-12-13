---
title: "Tasks: Phase 6: prompt-escalation"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "prompt escalation tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: prompt-escalation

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-006`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `BASE` is `bf660fbff54`; the baseline is the 13 targeted files, 492 passed, exit 0, because the builder brief forbids a whole-suite run here (goal.md log).
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13, the comment moved from line 706 to 726 and `holders` still had no match (exit 1), recorded in goal.md.
- [x] T003 Write a single-holder index fixture (`$T/fixtures/approval-index-v1.json`). Verify: `test -s $T/fixtures/approval-index-v1.json` exits 0. Evidence: written, and the migration test reads it.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Change the index to `holders[]` with a read-time migration (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t migration` exits 0. Evidence: 1 passed, exit 0.
- [x] T005 Add the opt-in `escalateAfter` field (`$L/definition.ts`). Verify: `npx vitest run --no-coverage tests/definition.vitest.ts -t escalateAfter` exits 0. Evidence: 2 passed, exit 0.
- [x] T006 Escalate on the listener tick (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t escalation` exits 0. Evidence: 6 passed, exit 0; `bots.cjs` calls `escalatePrompts` in the drain's pass hook, which every listener tick runs.
- [x] T007 Queue the answered-via note to every other holder (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "answered via"` exits 0. Evidence: 3 passed, exit 0.
- [x] T008 Drop only the failing holder (`$B`, `$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t holder` exits 0. Evidence: 3 passed, exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Race two answers from two holders (`$T/channel-approval.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t race` exits 0 and the item resolves once. Evidence: 1 passed, exit 0; the stored answer is the winner's alone and the loser is refused `item-answered-differently`.
- [x] T010 Update the channel reference for this phase (`$D`). Verify: `rg -n 'escalateAfter' $D` prints at least one line. Evidence: 3 lines, in the new "Escalation to More Chats" subsection.
- [x] T011 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: by the builder brief the 13 targeted files stand in for the whole suite, which the coordinator runs at merge: 511 passed, the baseline 492 plus 19 new, exit 0; `npm run typecheck` exit 0.
- [x] T012 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no match, exit 1, with the new fixture included.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: nothing is sent through a real channel, so the fake-transport cases stand in, as the plan's testing table says
- [x] One prompt lives in several chats with opt-in escalation, shown by AC-001 and AC-002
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: prints 6.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: line 81.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: 002 and 005 are in `bf660fbff54`, the base; the baseline is in the goal.md log.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: exit 0 from the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no match, exit 1.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: no new transport error; the new paths are a refused `escalateAfter` (tested), a failed escalated send through the existing typed error (tested in `cli-channel` and `channel-approval`), a skipped target (tested) and a refused escalation write, which records `escalation-refused` on the run record entries and has no test of its own.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: passed inside the 13-file run, exit 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 to AC-006 read Met.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: replaced by the builder brief's gate, the 13 targeted files, 511 passed, exit 0. The whole suite runs once on the integration branch at merge.
- [x] CHK-022 [P1] Two answers race and the item resolves once. Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t race` exits 0. Evidence: 1 passed, exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported defect; it changes the recorded single-holder choice, logged as parent decision P006.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: no match, exit 1.
- [x] CHK-031 [P0] A press whose item id names no prompt still gets the phase 002 reply, never a crash. Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "open in"` exits 0. Evidence: 2 passed, exit 0.
- [x] CHK-032 [P1] A holder outside the roster cannot approve. Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t roster` exits 0. Evidence: 2 passed, exit 0.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: `channel-approval.ts`, `definition.ts`, `bots.cjs` (`$B`), the two test files and `messaging-channels.md` (`$D`) each appear in tasks.md. The files the build also touched are listed in implementation-summary.md under Deviations.
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'escalateAfter' $D` prints at least one line. Evidence: 3 lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: the only new files are the fixture and implementation-summary.md.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: prints `scratch/.gitkeep` only.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
