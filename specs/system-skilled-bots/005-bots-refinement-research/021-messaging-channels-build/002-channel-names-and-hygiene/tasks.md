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

- [ ] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`.
- [ ] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Export one channel-name list and derive the others from it (`$L/channel.ts`, `$L/delivery.ts`, `$L/conversation.ts`, `$B`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0.
- [ ] T004 Add the seen window to each channel descriptor and prune on the listener tick (`$L/channel.ts`, `$L/channel-queue.ts`, the four network transports). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t retention` exits 0.
- [ ] T005 Reply "this prompt is open in <channel>" to a press from a chat that does not hold the prompt (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "open in"` exits 0.
- [ ] T006 Reply once per chat to a non-text inbound (`$L/channel-telegram.ts`, `$L/channel-slack.ts`, `$L/channel-whatsapp.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t attachments` exits 0.
- [ ] T007 Warn on a kept-alive quick tunnel in both renderers (`$L/installer.ts`, `$L/plist-render.ts`, `$L/systemd-render.ts`). Verify: `npx vitest run --no-coverage tests/installer.vitest.ts -t "quick tunnel"` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Confirm no hard-coded name list is left (`$L`, `$B`). Verify: `rg -n "'telegram', 'slack', 'signal', 'whatsapp'" $L $B` prints only the source list in `channel.ts`.
- [ ] T009 Update the channel reference for this phase (`$D`). Verify: `rg -n 'open in' $D` prints at least one line.
- [ ] T010 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0.
- [ ] T011 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] One name list, bounded channel state and no silent dead press, each shown by the tests named in spec.md
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
