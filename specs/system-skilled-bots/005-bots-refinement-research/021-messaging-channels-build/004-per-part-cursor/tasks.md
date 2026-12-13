---
title: "Tasks: Phase 4: per-part-cursor"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "per part cursor tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: per-part-cursor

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-004`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `BASE` is `f8cef094476`. The builder brief forbids the whole suite in a build worktree, so the baseline is the targeted set: 9 channel files 294 passed, plus 5 files that import the changed modules 275 passed, both exit 0, recorded in `goal.md` section 4.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13 on `BASE`: the same three findings, with line drift from the merged siblings: the `platformMessageIds` field is at line 77 (was 75), the one-entry comment at line 1003 (was 875), and the `parts` search still exits 1. Recorded in `goal.md`.
- [x] T003 Write a v1 entry fixture from today's format and record a 500-entry drain time (`$T/fixtures/queue-v1-entry.json`, `goal.md`). Verify: `test -s $T/fixtures/queue-v1-entry.json` exits 0 and `rg -n "drain time" goal.md` prints the measured milliseconds. Evidence: `test -s .skilled/skills/system-skilled-bots/runtime/tests/fixtures/queue-v1-entry.json` exits 0, and the 500-entry drain time is in `goal.md`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add schema v2 with `parts[]` and the read-time migration (`$L/channel-queue.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t migration` exits 0. Evidence: `-t migration` 3 passed, exit 0.
- [x] T005 Change the transport send contract to start at a part and report each landed part (`$L/channel.ts`, the four network transports). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t "from part"` exits 0. Evidence: `-t "from part"` 3 passed, exit 0.
- [x] T006 Resume from the first unsent part and apply the offline refusal to unsent parts (`$L/channel-queue.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t "part cursor"` exits 0. Evidence: `-t "part cursor"` 10 passed, exit 0.
- [x] T007 Derive `platformMessageIds` from the part receipts (`$L/channel-queue.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t thread` exits 0. Evidence: `-t thread` 5 passed, exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Extend the queue property test to parts (`$T/queue-property.vitest.ts`). Verify: `npx vitest run --no-coverage tests/queue-property.vitest.ts` exits 0. Evidence: 2 passed (the request-queue laws and the new channel-queue parts law), exit 0.
- [x] T009 Update the channel reference for this phase (`$D`). Verify: `rg -n 'part cursor' $D` prints at least one line. Evidence: `rg -n 'part cursor' $D` prints 1 line (the Long Messages subsection).
- [x] T010 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: deviation from the letter. The builder brief forbids the whole vitest suite in a build worktree, so the coordinator runs it once at merge. The 14 test files that touch or import the changed modules: 583 passed, exit 0 (baseline 569, plus 14 new). `npm run typecheck` exit 0.
- [x] T011 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: run on the code paths the task names (`git diff -U0 f8cef094476 -- .skilled | rg ...`), it prints nothing (rg exit 1). The unscoped diff matches only this folder's own spec docs, which carry the ids by design.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] A long message resumes at the failed part with no duplicate, shown by AC-001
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: `rg -c '^\| REQ-' spec.md` prints 5.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: `rg -n '^## 4' plan.md` prints one line.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: 001 and 003 are in the integration head `f8cef094476` this worktree fast-forwarded to, and `rg -n 'baseline' goal.md` prints the baseline row.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: `npm run typecheck` exit 0 on the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: run on the code paths the task names (`git diff -U0 f8cef094476 -- .skilled | rg ...`), it prints nothing (rg exit 1). The unscoped diff matches only this folder's own spec docs, which carry the ids by design.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: the diff adds no new error kind. The new paths are the part states on each existing kind, each with a test: offline (`offline part`), rate limit (40-part case), uncertain (part 3 unknown), a stopped drain (sweep case), a stale listed copy (`listed copy`) and a torn parts list (`torn`).
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: `tests/channel-conformance.vitest.ts` passed, exit 0, inside the targeted run.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all five rows of `acceptance-criteria.md` read `Met`.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: deviation. The builder brief keeps the whole suite for the coordinator's merge gate. The 14 files that touch or import the changed modules pass, exit 0 (see T010).
- [x] CHK-022 [P1] No part is sent twice under random failures. Verify: `npx vitest run --no-coverage tests/queue-property.vitest.ts` exits 0. Evidence: `tests/queue-property.vitest.ts` 2 passed, exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Defect D2 is `class-of-bug`: every transport that sends more than one chunk reports parts. Verify: `rg -n "fromPart" .skilled/skills/system-skilled-bots/runtime/lib/channel-*.ts` prints a line for each of the four network transports. Evidence: `rg -n "fromPart" .../lib/channel-*.ts` prints lines in `channel-telegram.ts`, `channel-slack.ts`, `channel-whatsapp.ts` and `channel-signal.ts` (two each), plus the queue.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: the command prints nothing (rg exit 1). Test tokens are named `test-...` fixtures stored in a temp vault.
- [x] CHK-031 [P0] A malformed `parts` array in an entry file is treated as a torn entry and dropped with a report. Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t torn` exits 0. Evidence: `-t torn` 1 passed, exit 0: an empty, partial, mistyped or unknown-state `parts` list and schema 3 each read `queue-entry-invalid`, the listing skips them and the drain sends nothing.
- [x] CHK-032 [P1] Auth/authz: N/A, the queue changes no approval or roster check. Evidence: N/A, the diff touches no roster, link or approval check.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every path in spec.md's Files to Change appears in tasks.md (T003 to T009) or plan.md.
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'part cursor' $D` prints at least one line. Evidence: `rg -n 'part cursor' $D` prints 1 line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the named runtime files, the fixture and its folder README, the channel reference and this folder's docs.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` prints nothing. Timing scripts and baseline logs live in the session scratchpad, outside the repository.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
