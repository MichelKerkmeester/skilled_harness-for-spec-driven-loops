---
title: "Tasks: Phase 2: channel-names-and-hygiene"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "channel names and hygiene tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: channel-names-and-hygiene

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-002`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: BASE `0b276ed2397`; baseline recorded in `goal.md` log.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-12 on BASE, no drift: seven lists at bots.cjs 295/298, conversation.ts 111, delivery.ts 49/55, channel.ts 147/276.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Export one channel-name list and derive the others from it (`$L/channel.ts`, `$L/delivery.ts`, `$L/conversation.ts`, `$B`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0. Evidence: `-t "one list"` 2 passed, exit 0.
- [x] T004 Add the seen window to each channel descriptor and prune on the listener tick (`$L/channel.ts`, `$L/channel-queue.ts`, the four network transports). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t retention` exits 0. Evidence: `-t retention` 3 passed, exit 0; the sweep runs from the CLI listener tick, proven by the `listener tick` case in channel-transports.
- [x] T005 Reply "this prompt is open in <channel>" to a press from a chat that does not hold the prompt (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "open in"` exits 0. Evidence: `-t "open in"` passed, exit 0; fallback case passed.
- [x] T006 Reply once per chat to a non-text inbound (`$L/channel-telegram.ts`, `$L/channel-slack.ts`, `$L/channel-whatsapp.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t attachments` exits 0. Evidence: `-t attachments` 3 passed (telegram, slack, whatsapp), exit 0.
- [x] T007 Warn on a kept-alive quick tunnel in both renderers (`$L/installer.ts`, `$L/plist-render.ts`, `$L/systemd-render.ts`). Verify: `npx vitest run --no-coverage tests/installer.vitest.ts -t "quick tunnel"` exits 0. Evidence: `-t "quick tunnel"` 3 passed, launchd and systemd seams, exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Confirm no hard-coded name list is left (`$L`, `$B`). Verify: `rg -n "'telegram', 'slack', 'signal', 'whatsapp'" $L $B` prints only the source list in `channel.ts`. Evidence: one line, `lib/channel.ts:27`.
- [x] T009 Update the channel reference for this phase (`$D`). Verify: `rg -n 'open in' $D` prints at least one line. Evidence: `rg -n "open in" $D` prints line 50.
- [x] T010 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: see implementation-summary.md Verification.
- [x] T011 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: rg printed nothing, exit 1.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (none needed: nothing is sent through a real channel)
- [x] One name list, bounded channel state and no silent dead press, each shown by the tests named in spec.md
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
