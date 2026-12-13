---
title: "Tasks: Phase 3: per-chat-pacing"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "per chat pacing tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: per-chat-pacing

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-003`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: baseline 107 files, 2000 tests passed, exit 0, on `BASE` = `0b276ed2397`, recorded in `goal.md`.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-12, no drift: line 768, no interval hit (exit 1), lines 32 and 35.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the interval fields to the descriptor (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t interval` exits 0. Evidence: `minIntervalMs` and `groupMinIntervalMs` on `ChannelDescriptor` plus `createChatPacer`; 3 interval tests pass.
- [x] T004 Space chunks by the interval (`$L/channel-telegram.ts`, `$L/channel-slack.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t spacing` exits 0. Evidence: both transports wait on the pacer before every post and edit; 2 spacing tests pass (five Telegram chunks 1 s apart, a group 3 s, Slack 1 s).
- [x] T005 Keep one head per chat in the drain (`$L/channel-queue.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t "head of line"` exits 0. Evidence: `headBefore` gate in `drainQueue`, and a one-key drain tries the earlier open entries of its chat first; the head-of-line tests pass and the two original ones fail on `BASE`'s drain. After review: a manual send never overtakes a head whose back-off ran out, and a sending claim older than 15 minutes is ended `unknown`, each with a test that fails before the fix.
- [x] T006 Back off only the chat on WhatsApp `131056` (`$L/channel-whatsapp.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t 131056` exits 0. Evidence: after the merge, the offline-classification build's classifier is the single mapping and returns the retryable `pair-rate-limited` kind; the 131056 test expects that kind and shows only that chat backs off.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the thread-inversion case (`$T/channel-queue.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t thread` exits 0. Evidence: `-t thread` exits 0 with 3 passed and 30 skipped (the new parent test plus two existing thread cases); the new case fails on `BASE`.
- [x] T008 Update the channel reference for this phase (`$D`). Verify: `rg -n 'minIntervalMs' $D` prints at least one line. Evidence: `Pacing and Order` subsection and a failure-table row added; `rg -n 'minIntervalMs'` prints line 52.
- [x] T009 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: 107 files, 2009 tests passed, exit 0 (baseline 2000 + 9 new); `npm run typecheck` exit 0.
- [x] T010 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the rg prints nothing (exit 1).
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (the optional live send is operator-only and not run; every check here is automated)
- [x] Chats receive their messages in order and spaced, shown by the head-of-line and spacing tests
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
