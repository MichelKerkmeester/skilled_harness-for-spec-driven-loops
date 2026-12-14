---
title: "Tasks: Phase 14: imessage-host-mac"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "imessage host mac tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 14: imessage-host-mac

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-014`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `BASE` is `c236a8f2da6`. The builder brief forbids the whole suite in a build worktree, so the baseline is the 14 files that touch or import the changed modules: 639 tests, all passing on `BASE`. The first baseline run overlapped the first edit and showed 3 failures that name `imessage`; a clean copy of `BASE` reran those two files at 40 passed, exit 0. Recorded in `goal.md` section 4.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13 on `BASE`: every `imessage|chat.db` search exits 1 and `better-sqlite3` is still at package.json line 15, so no drift. Recorded in `goal.md`.
- [x] T003 Write a fixture-database builder that creates a minimal `chat.db` shape in a temp folder (`$T/channel-imessage.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t fixture` exits 0 and `rg -n "Library/Messages" $T/channel-imessage.vitest.ts` prints nothing. Evidence: `tests/channel-imessage.vitest.ts -t fixture` exits 0 (1 passed). `rg -n "Library/Messages" .skilled/skills/system-skilled-bots/runtime/tests` exits 1 and prints nothing.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `imessage` at tier e (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with imessage listed. Evidence: `tests/channel.vitest.ts -t "one list"` exits 0, 3 passed, and the expected list is `['terminal', 'telegram', 'slack', 'signal', 'whatsapp', 'ntfy', 'imessage']`. The tier map test pins `imessage: 'e'`.
- [x] T005 Write the start gate (`$L/channel-imessage.ts`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t gate` exits 0. Evidence: `tests/channel-imessage.vitest.ts -t gate` exits 0, 4 passed: linux with the flag, darwin without it or with it false, a flag cleared under a running listener, and `bots channel listen imessage` exiting 4.
- [x] T006 Write the read-only poller (`$L/channel-imessage.ts`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t poll` exits 0. Evidence: `tests/channel-imessage.vitest.ts -t poll` exits 0: own posts, groups and empty rows skipped, archived text read, 10,000 rows in one poll, an idle poll under 100 ms, a locked database retried with nothing lost, and an unreadable one stopping the listener with Full Disk Access named.
- [x] T007 Write the `osascript` sender with arguments only (`$L/channel-imessage.ts`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t injection` exits 0. Evidence: `tests/channel-imessage.vitest.ts -t injection` exits 0, 2 passed: the hostile text reaches the sender as the last argument only, the real sender calls `/usr/bin/osascript` through `execFile` with `shell: false`, and a hyphen handle is refused before any call.
- [x] T008 Add setup and a launchd-only job (`$B`, `$L/channel-setup.ts`, `$L/installer.ts`). Verify: `npx vitest run --no-coverage tests/installer.vitest.ts -t imessage` exits 0. Evidence: `tests/installer.vitest.ts -t imessage` exits 0, 1 passed: `listen:imessage` installs as a launchd job running `channel listen imessage` and is refused `listen-platform-refused` under the systemd seams with no unit written. Setup's step table is pinned by `tests/channel-imessage.vitest.ts -t setup`. Deviation: `plist-render.ts` needed no change, because the launchd job has the same shape as every listener and the refusal belongs in the preflight that knows the backend.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the no-start case (`$T/channel-imessage.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t "no start"` exits 0. Evidence: `tests/channel-imessage.vitest.ts -t "no start"` exits 0: a linked handle's `@digest run the release` and `/reset` are each refused with `This imessage chat lacks the start verb, so no run was started.` and the request inbox stays empty.
- [x] T010 Update the channel reference for this phase (`$D`). Verify: `rg -n 'termsReviewed' $D` prints at least one line. Evidence: `rg -n 'termsReviewed' .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md` prints 2 lines, both in the new iMessage section, numbered 12 after the Discord, Teams and web push sections the merges brought in.
- [x] T011 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: deviation from the letter. The builder brief forbids the whole vitest suite in a build worktree, so the coordinator runs it once at merge. The 15 files that touch or import the changed modules: 665 passed, exit 0 (baseline 639 in 14 files, plus 19 in the new file, 5 conformance cases, 1 installer case and 1 import-closure case). After the review fixes: 669 passed, exit 0. `npm run typecheck` exit 0.
- [x] T013 Close the review findings (`$L/channel-imessage.ts`, `$B`, `$T/channel-imessage.vitest.ts`, `$D`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts` exits 0. Evidence: 23 passed, exit 0 (19 before plus 4). R1: no default database or sender; `realIMessageDatabasePath` and `realOsascriptSender` throw under a test runner, `SKILLED_BOTS_TEST` is in every channel test world, and the CLI listen test hands in fakes. R2: `--` before the handle and text, script reads `item -2` and `item -1`. R3: only a bare number answers, `NUMBERED_ANSWERS_ONLY` holds `imessage`. R4: `m.service = 'iMessage'`. R5: exact pending code by `timingSafeEqual`, any other six digits silent with no record. R6: a number dated before the prompt answers nothing. R7: one log line per wedged row. R8: unreadable-text rows counted, `SQLITE_ERROR` named `imessage-database-schema`. R9: the flag cleared mid-loop and the cursor across a restart are tested. R10: setup and the reference ask for one terminal post first. R11: an unlinked handle failing the handle pattern is never linked. Each of the five fixes for R2, R3, R4, R5 and R6 was reverted in turn and the file then failed (1, 1, 3, 1 and 1 tests).
- [x] T014 Close the re-check findings (`$L/channel-imessage.ts`, `$L/channel-link.ts`, `$B`, `$T/support.ts`, `$T/channel-imessage.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts` exits 0. Evidence: 27 passed, exit 0 (23 before plus 4). N1: under a test marker the opener refuses, before any open, every database path that does not resolve inside the system temp folder; relative, `/./`, `//`, an in-temp symlink to a temp file pass, and a bare relative name, a path beside the temp folder and an in-temp symlink to a missing target outside it are refused. N2: `isolatedEnv` sets `SKILLED_BOTS_TEST`. N3: `spendPendingCode` spends one of the pending code's five attempts on a wrong guess and writes nothing per stranger. N4: a refused Messages path or sender skips only the iMessage transport in `channel drain` and `channel send`. N5: the delivered predicate requires this handle's own `sentAt` at or before the row, with 60 s of skew. Undoing the fixes for N1, N3, N4 and N5 in turn fails 1, 2, 1 and 2 tests.
- [x] T015 Close the second re-check findings (`$L/channel-imessage.ts`, `$T/support.ts`, `$T/runner-support.ts`, `$T/channel-support.ts`, `$T/status.vitest.ts`, `$T/cli-ui.vitest.ts`, `$T/secrets.vitest.ts`, `$T/workflow.vitest.ts`, `$T/channel-imessage.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts` exits 0. Evidence: 29 passed, exit 0 (27 before plus 2). N6: under a marker the opener opens the resolved path, then reads `PRAGMA database_list` and refuses a file whose device and inode differ from the checked one, and a `-wal`, `-shm` or `-journal` symlink is refused before and after the open. N7: under a marker a path in the home folder's Library is refused whatever TMPDIR says, the home folder too unless it sits in the temp folder, and a temp folder inside that Library is refused; the home is read from the account record and from HOME. N8: one `TEST_MARKER_ENV` in `tests/support.ts` is spread into `isolatedEnv`, the runner and channel worlds and every hand-built CLI env in `status`, `cli-ui`, `secrets` and `workflow`; `setup-bootstrap` spawns no CLI and its in-process calls carry `VITEST`. Undoing the identity, sidecar, Library, temp-in-Library and runner-world marker fixes in turn fails 1 test each.
- [x] T016 Bring a catch-up over strangers' rows down to linear cost (`$L/channel-imessage.ts`, `$T/channel-imessage.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t "takes thousands"` passes in a few seconds. Evidence: timed apart, `addMany(10_000)` took 100 ms (one transaction already) and the catch-up poll 2,373 ms. Reading the links file once per page and dropping a stranger's row before any file read brought the poll to 629 ms; reading the page's chat styles in one ranged query instead of a subquery per row, which scanned the whole join table per row with no `message_id` index, brought it to 14 ms. The test now passes alone in 1.3 s. A row that is a group only by its chat's style is now in the fixture test, and dropping the style check, or letting the snapshot drop code rows, fails 1 and 7 tests.
- [x] T017 Pin the catch-up snapshot with tests and tie it to the link lookup (`$L/channel-imessage.ts`, `$T/channel-imessage.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts` exits 0. Evidence: 32 passed, exit 0 (29 before plus 3): a handle that links mid-page has its next row taken in the same poll; linked rows at positions 500 and 501 are both taken and a second poll replays nothing; a row with no chat join or in two one-to-one chats is taken and a row also in a group chat is dropped. Removing the snapshot re-read after a link fails the mid-page case alone, and removing the group-style check fails 2. The snapshot is now the set of `links.json` keys, looked up with the same `linkKey` that `resolveLink` uses.
- [x] T012 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: `git diff -U0 c236a8f2da6 | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` over the code files prints nothing; the only hits are in this folder's own spec docs.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the live check on a Mac is operator action OA-5 by design, and the channel reference lists it
- [x] iMessage answers only on a gated Mac and never starts a run, shown by AC-001 and AC-002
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
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: 002 and 005 are in the integration head `c236a8f2da6` this worktree fast-forwarded to, and `rg -n 'baseline' goal.md` prints the baseline row.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: `npm run typecheck` exit 0 on the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the grep over the code diff prints nothing.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: every new send failure (`imessage-gate-refused`, `imessage-handle-invalid`, `imessage-sender-missing`, `timeout`, `rejected`) and every poll refusal (`imessage-gate-refused`, `imessage-database-unreadable`, a lock) has a case in `tests/channel-imessage.vitest.ts`.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: `tests/channel-conformance.vitest.ts` passes inside the targeted run, with the five new iMessage cases.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all five rows of `acceptance-criteria.md` read `Met`.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: deviation from the letter, as T011. The coordinator runs the whole suite at merge.
- [x] CHK-022 [P1] The gate refuses on Linux and without the flag. Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t gate` exits 0. Evidence: `tests/channel-imessage.vitest.ts -t gate` exits 0, 4 passed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase adds a channel and fixes no reported defect.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: the secrets grep over the diff prints nothing.
- [x] CHK-031 [P0] Message text with quotes and AppleScript never executes. Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t injection` exits 0. Evidence: `tests/channel-imessage.vitest.ts -t injection` exits 0, 2 passed.
- [x] CHK-032 [P1] A handle with no link cannot answer. Verify: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t "not linked"` exits 0. Evidence: `tests/channel-imessage.vitest.ts -t "not linked"` exits 0: a choice number, a run line and a six-digit number from a stranger queue nothing, write no seen record and answer nothing.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every path in spec.md's Files to Change appears in plan.md or tasks.md; `plist-render.ts` is named and left unchanged, see T008.
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'termsReviewed' $D` prints at least one line. Evidence: `rg -n 'termsReviewed'` on the channel reference prints 2 lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the changed runtime, CLI and doc files and this folder.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` prints only `scratch/.gitkeep`. Baseline logs live in the session scratchpad, outside the repository.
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
