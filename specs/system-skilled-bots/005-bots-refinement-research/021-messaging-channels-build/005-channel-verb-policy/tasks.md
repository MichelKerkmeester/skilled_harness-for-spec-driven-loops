---
title: "Tasks: Phase 5: channel-verb-policy"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "channel verb policy tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: channel-verb-policy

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-005`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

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

- [ ] T003 Add the tier field and the verb table (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t tier` exits 0.
- [ ] T004 Check the verb in `mayStartFromChat` (`$L/channel-link.ts`). Verify: `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "answer only"` exits 0.
- [ ] T005 Check `answer` before resolving a press or numbered reply (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t verb` exits 0.
- [ ] T006 Check `chat` before a conversation message runs (`$L/conversation.ts`). Verify: `npx vitest run --no-coverage tests/conversation.vitest.ts -t verb` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T007 Run the tier e case (`$T/channel-link.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "tier e"` exits 0.
- [ ] T008 Update the channel reference for this phase (`$D`). Verify: `rg -n 'tier' $D` prints at least one line.
- [ ] T009 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0.
- [ ] T010 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] An answer-only channel refuses starts and existing channels keep every verb
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
