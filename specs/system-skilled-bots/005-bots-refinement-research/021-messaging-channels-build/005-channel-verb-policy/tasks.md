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

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: BASE `e7c3f6813d3`; baseline `npx vitest run --no-coverage` 2054 passed of 2054, 108 files, exit 0; recorded in `goal.md`.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13 against BASE: `mayStartFromChat` at lines 121 to 123, `rg -n 'tier|verbs' lib/channel.ts` exit 1; no drift.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the tier field and the verb table (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t tier` exits 0. Evidence: `tests/channel.vitest.ts -t tier` 3 passed, exit 0.
- [x] T004 Check the verb in `mayStartFromChat` (`$L/channel-link.ts`). Verify: `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "answer only"` exits 0. Evidence: `tests/channel-link.vitest.ts -t "answer only"` 1 passed, exit 0.
- [x] T005 Check `answer` before resolving a press or numbered reply (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t verb` exits 0. Evidence: `tests/channel-approval.vitest.ts -t verb` 1 passed, exit 0.
- [x] T006 Check `chat` before a conversation message runs (`$L/conversation.ts`). Verify: `npx vitest run --no-coverage tests/conversation.vitest.ts -t verb` exits 0. Evidence: `tests/conversation.vitest.ts -t verb` 2 passed, exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the tier e case (`$T/channel-link.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "tier e"` exits 0. Evidence: `tests/channel-link.vitest.ts -t "tier e"` 1 passed, exit 0.
- [x] T008 Update the channel reference for this phase (`$D`). Verify: `rg -n 'tier' $D` prints at least one line. Evidence: `rg -n 'tier' $D` prints the tier paragraph and table rows.
- [x] T009 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: final suite 2064 passed of 2064 (baseline 2054, +10 new tests), exit 0; `npm run typecheck` exit 0.
- [x] T010 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the grep over `git diff -U0 e7c3f6813d3 -- .skilled` printed nothing (exit 1).
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (none required: plan.md lists no manual test)
- [x] An answer-only channel refuses starts and existing channels keep every verb
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
