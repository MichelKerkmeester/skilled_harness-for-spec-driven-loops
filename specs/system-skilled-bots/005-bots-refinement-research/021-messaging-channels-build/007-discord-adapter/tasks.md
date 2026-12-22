---
title: "Tasks: Phase 7: discord-adapter"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "discord adapter tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: discord-adapter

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-007`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: BASE `bf660fbff54`. The builder brief gates on targeted files, so the baseline is that set: 19 files 683 passed of 683, exit 0, and `tests/channel-transports.vitest.ts` 98 of 98, exit 0; `npm run typecheck` exit 0; recorded in the `goal.md` log.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13 against BASE: the three `discord` searches and the `lib` listing exit 1, `RestartSec` at systemd-render.ts 240; drift: `LISTEN_THROTTLE_SECONDS` at installer.ts 210, not 208, value 60.
- [x] T003 Build a fake Gateway and REST server for the tests (`$T/channel-discord.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t fake` exits 0. Evidence: `-t fake` 1 passed, exit 0. One loopback port serves REST under `/api/v10` and a minimal RFC 6455 Gateway on `/gateway` and `/resume`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `discord` to the name list, descriptor, capabilities and tier a (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with discord listed. Evidence: `-t "one list"` 3 passed, exit 0; the list reads `['terminal', 'telegram', 'slack', 'signal', 'whatsapp', 'ntfy', 'discord']`.
- [x] T005 Write the Gateway client with resume and the session file (`$L/channel-discord.ts`). Verify: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t resume` exits 0. Evidence: `-t resume` 3 passed, exit 0: a dropped socket and a relaunch both resume with one identify in total, and a refused resume identifies once.
- [x] T006 Add the identify counter and the stop before the cap (`$L/channel-discord.ts`). Verify: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t "identify cap"` exits 0. Evidence: `-t "identify cap"` 3 passed, exit 0: refusal at 900 with the health flag and no socket, an identify at 899 with aged stamps pruned, and the listen verb's stopped line and exit 0.
- [x] T007 Acknowledge presses with type 6 before the lock, then answer and edit (`$L/channel-discord.ts`). Verify: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t ack` exits 0. Evidence: `-t ack` 5 passed, exit 0: the callback is `{type: 6}`, lands under 3 s after the dispatch, and finds no answer and no seen record yet; the rewrite then goes through the press token.
- [x] T008 Classify REST errors, treat 401 as fatal and back off on 403 and 429 (`$L/channel-discord.ts`). Verify: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t 401` exits 0. Evidence: `-t 401` 3 passed, exit 0: a 4004 close and a REST 401 each stop the listener with one notice and no retry, and the listen verb exits 0 on a probe 401. The guard case holds every call after the limit, and a 429 carries its wait.
- [x] T009 Add `bots setup channel discord` and the listener job (`$B`, `$L/channel-setup.ts`, `$L/installer.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t discord` exits 0. Evidence: `tests/cli-channel-setup.vitest.ts -t discord` 3 passed, exit 0; `tests/installer.vitest.ts -t discord` 1 passed, exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run the conformance suite with Discord (`$T/channel-conformance.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: 64 passed, exit 0, Discord in the matrix (react and file refused, sendText, buttons and edit with receipts) and in the receipt, link, surface, gate and thread checks.
- [x] T011 Update the channel reference for this phase (`$D`). Verify: `rg -n 'Discord' $D` prints at least one line. Evidence: section 9 DISCORD added; `rg -n 'Discord' $D` prints 14 lines.
- [x] T012 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: targeted from the final state: 20 files 716 passed, exit 0 (683 base + 14 in existing files + 19 new), and `tests/channel-transports.vitest.ts` 98 passed, exit 0; `npm run typecheck` exit 0. The builder brief left the whole suite to the coordinator. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] T013 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: `git diff -U0 bf660fbff54 -- .skilled | rg ...` prints nothing, exit 1, untracked files included through `git add -N`.
- [x] T014 Merge the integration branch and fix the review's findings F1 to F8 (`$L/channel-discord.ts`, `$L/channel.ts`, `$L/channel-queue.ts`, `$L/channel-approval.ts`, `$L/channel-setup.ts`, `$D`). Verify: the targeted files and `npm run typecheck` exit 0, and each new case fails without its fix. Evidence: merge `a12bc2ebb51`, 10 files 372 passed, exit 0. After the fixes the same 10 files 379 passed (+7, all in `channel-discord.vitest.ts`, 19 to 26), exit 0; `channel-approval`, `cli-channel`, `cli-setup`, `first-run-setup`, `channel-link` 180 passed, exit 0, with one new approval case; typecheck exit 0. With each fix undone in turn, its case fails: F1, F4, F5, F6, F7 each 1 failed, F2 2 failed, F3 1 failed. The re-check's F9 and F10 are fixed too, each case failing without its fix.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed, against the fake Gateway and REST server; the live smoke waits for OA-1
- [x] Discord answers presses in 3 seconds and resumes after a crash, shown by AC-001 and AC-002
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: `rg -c '^\| REQ-' spec.md` prints 7.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: `rg -n '^## 4' plan.md` prints one line.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: 001, 002, 003 and 005 are on BASE; the baseline is in the `goal.md` log.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: `npm run typecheck` exit 0 from the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the hygiene search on the diff prints nothing, exit 1.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: each new error kind has a test: `discord-target-invalid`, `rejected` (401), `rate-limited`, `invalid-request-guard`, `channel-offline`; `edit-target-missing` shares the conformance edit path.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: `tests/channel-conformance.vitest.ts` 64 passed, exit 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 to AC-007 read `Met` in `acceptance-criteria.md`.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: the whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed. The targeted set passed from the final state, T012.
- [x] CHK-022 [P1] A restart with a valid session never identifies. Verify: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t resume` exits 0. Evidence: `-t resume` 3 passed, exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase adds a channel and fixes no reported defect.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: on `lib` and `bin` the search prints nothing, exit 1. Across the whole diff it prints three test fixtures, `TOKEN = 'test-discord-bot-token-...'`, `token: 'press-token-ack'` and `DISCORD_TOKEN = 'test-discord-clisetup-...'`, made-up values a fake server checks, the same shape the sibling transports' tests use.
- [x] CHK-031 [P0] Gateway payloads and interaction bodies are validated before use, and an unknown custom id gets the phase 002 reply. Verify: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t "unknown custom id"` exits 0. Evidence: `-t "unknown custom id"` 1 passed, exit 0: a malformed custom id is acked and answers nothing, a press for a prompt another chat holds gets the open-elsewhere reply, and a replay is dropped before a second ack.
- [x] CHK-032 [P1] A press from a Discord user who is not linked is refused by the roster check. Verify: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t "not linked"` exits 0. Evidence: `-t "not linked"` 1 passed, exit 0: an unlinked user and a mismatched sender are acked, dropped, and the item stays unanswered.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every spec path is in plan.md or tasks.md; installer.ts and both renderers needed no change, recorded in implementation-summary.md.
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'Discord' $D` prints at least one line. Evidence: `rg -n 'Discord' $D` prints 14 lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the phase's runtime, CLI, doc and test paths and this folder.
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

**Verification Date**: 2026-12-13 for the build, 2026-12-21 for CHK-021, the whole runtime suite
<!-- /ANCHOR:summary -->

---
