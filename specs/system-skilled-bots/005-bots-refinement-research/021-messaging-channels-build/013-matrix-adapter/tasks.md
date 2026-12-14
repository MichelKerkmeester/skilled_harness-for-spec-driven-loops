---
title: "Tasks: Phase 13: matrix-adapter"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "matrix adapter tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 13: matrix-adapter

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-013`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `BASE` is `8a897d1341d`. The builder brief forbids the whole suite in a build worktree, so the baseline is the 18 affected test files: 773 passed of 773, exit 0, recorded in `goal.md` section 4.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13 on `BASE`: the capability-matrix hits drifted to `lib/channel.ts` 234 and 238, `delivery.ts` and `bots.cjs` now read `CAPABILITY_MATRIX` too, and `ls lib | rg -i matrix` still exits 1. Recorded in `goal.md`.
- [x] T003 Build a fake homeserver for the tests (`$T/channel-matrix.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t fake` exits 0. Evidence: `-t fake` 2 passed, 17 skipped, exit 0. The fake homeserver is a `node:http` server on a loopback port that keys stored events by transaction id, holds encrypted rooms and queued sync bodies, and records every request.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `matrix` at tier a (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with matrix listed. Evidence: `-t "one list"` 3 passed, exit 0, and the drift check reads `channel.ts: ['terminal', 'telegram', 'slack', 'signal', 'whatsapp', 'ntfy', 'matrix']`. The descriptor declares `tier: 'a'` (`lib/channel.ts:339`).
- [x] T005 Write the sync loop with the persisted token (`$L/channel-matrix.ts`). Verify: `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t resume` exits 0. Evidence: `-t resume` 5 passed, exit 0: the restart names the saved `since`, an event handed over again is dropped by its seen record, a body with no `next_batch` keeps the position, a 429 waits its `retry_after_ms`, a 401 stops the loop.
- [x] T006 Write the sender with a transaction id per part (`$L/channel-matrix.ts`). Verify: `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t txnId` exits 0. Evidence: `-t txnId` 5 passed, exit 0: a send that timed out after the homeserver stored it ends `queued`, not `unknown`, and the retry under the same id leaves one event; a lost answer on part 2 resumes at part 2 under its own id; a closed port is `channel-offline` with attempts 0.
- [x] T007 Refuse encrypted rooms (`$L/channel-matrix.ts`). Verify: `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t encrypted` exits 0. Evidence: `-t encrypted` 2 passed, exit 0: a prompt to an encrypted room ends `failed` with `room-encrypted`, the room holds only the one refusal line and never the prompt, and encrypted messages draw one refusal.
- [x] T008 Add setup and the listener job (`$B`, `$L/channel-setup.ts`, `$L/installer.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t matrix` exits 0. Evidence: `-t matrix` 3 passed, exit 0 (the no-tty plan, the probe on a fake homeserver, the refused token), and `tests/installer.vitest.ts -t matrix` 1 passed, exit 0. `installer.ts` needed no change, because the listener label is derived from the one name list.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the conformance suite with Matrix (`$T/channel-conformance.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: Inside the gate run below, `channel-conformance.vitest.ts` passed whole: 35 driver cases (23 undeclared, 12 declared, 5 of them Matrix) plus Matrix in IO-02, IO-14, IO-19, IO-20 and IO-38.
- [x] T010 Update the channel reference for this phase (`$D`). Verify: `rg -n 'Matrix' $D` prints at least one line. Evidence: `rg -c 'Matrix' $D` prints 11; section 9 is `## 9. MATRIX` at line 300.
- [x] T011 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: deviation from the letter. The builder brief forbids the whole vitest suite in a build worktree, so the coordinator runs it once at merge. The 18 affected test files plus `channel-matrix.vitest.ts`: 19 files, 806 passed of 806, exit 0 (baseline 773 in 18 files, +33: 19 in the new file and 14 in existing files). `npm run typecheck` exit 0.
- [x] T012 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: run on the code and doc paths (`git diff -U0 8a897d1341d -- .skilled | rg ...`), it prints nothing (rg exit 1). The unscoped diff matches only this folder's own spec docs, which carry the ids by design.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: every check ran against the fake homeserver; the live room check waits for OA-4
- [x] Matrix sends are idempotent and encrypted rooms are refused, shown by AC-001 and AC-003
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
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: `rg -n '^## 4' plan.md` prints one line, `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: phases 001, 002 and 003 are in `BASE` `8a897d1341d`, and the baseline is in `goal.md` section 4.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: `npm run typecheck` exit 0 from the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: `git diff -U0 8a897d1341d -- .skilled | rg ...` prints nothing (rg exit 1).
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: each new failure path returns a typed send error with a case in `channel-matrix.vitest.ts`: `channel-offline` (closed port), `transport-error` (timeout after the homeserver stored the event), `server-error` (500), `rejected` (403 `M_FORBIDDEN`), `room-encrypted`, a lost answer on part 2 resumed under its own id, `sync-failed` on a body with no `next_batch` and on a 429, `sync-rejected` on a 401, and the probe's `rejected` and `matrix-homeserver-invalid`. `edit-target-missing` and `unreadable-response` follow the Telegram shape and are covered by the shared conformance driver only for the declared edit.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: Inside the gate run below, `channel-conformance.vitest.ts` passed whole: 35 driver cases (23 undeclared, 12 declared, 5 of them Matrix) plus Matrix in IO-02, IO-14, IO-19, IO-20 and IO-38.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: every row of `acceptance-criteria.md` reads `Met`.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: deviation from the letter: the builder brief forbids the whole suite in a build worktree, and the coordinator runs it at merge. The 18 affected test files plus `channel-matrix.vitest.ts`: 19 files, 806 passed of 806, exit 0 (baseline 773 in 18 files, +33: 19 in the new file and 14 in existing files). `npm run typecheck` exit 0.
- [x] CHK-022 [P1] A repeated send posts once. Verify: `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t txnId` exits 0. Evidence: `-t txnId` 5 passed, exit 0: a send that timed out after the homeserver stored it ends `queued`, not `unknown`, and the retry under the same id leaves one event; a lost answer on part 2 resumes at part 2 under its own id; a closed port is `channel-offline` with attempts 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase adds a channel and fixes no reported defect.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: the pattern prints two lines, both fake fixture values for the loopback fake homeserver (`TOKEN` in `channel-matrix.vitest.ts`, `MATRIX_TOKEN` in `cli-channel-setup.vitest.ts`), the same shape as the ntfy suite's `NTFY_TOKEN`. No real credential is in the change, and no lib or CLI line matches.
- [x] CHK-031 [P0] A sync event with an unexpected shape is skipped and logged. Verify: `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t malformed` exits 0. Evidence: `-t malformed` 1 passed, exit 0: an event with no id, a non-object entry and a message whose body is not a string are each logged `unexpected shape` and skipped, and the valid event after them is taken.
- [x] CHK-032 [P1] A numbered reply from an unlinked Matrix user is refused. Verify: `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t "not linked"` exits 0. Evidence: `-t "not linked"` 2 passed, exit 0: an unlinked sender's `2` draws the link-code reply and answers nothing, and a second person in a linked room is dropped with no reply.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: each Files to Change path appears in plan.md or tasks.md: `channel-matrix.ts` (tasks T005 to T007), `channel.ts` (T004), `channel-setup.ts`, `bots.cjs` and `installer.ts` (T008), `channel-matrix.vitest.ts` (T003), `channel-conformance.vitest.ts` (T009), `messaging-channels.md` (T010).
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'Matrix' $D` prints at least one line. Evidence: `rg -c 'Matrix' $D` prints 11; section 9 is `## 9. MATRIX` at line 300.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the named paths, the shared tests and docs the summary names, and this folder.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` prints only `scratch/.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 8 | 8/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
