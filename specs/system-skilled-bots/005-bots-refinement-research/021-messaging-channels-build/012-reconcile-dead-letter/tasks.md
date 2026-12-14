---
title: "Tasks: Phase 12: reconcile-dead-letter"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "reconcile dead letter tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 12: reconcile-dead-letter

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-012`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `goal.md` log records BASE `14e1815945d` and the targeted baseline, 22 files and 678 tests passed.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13, the first search still exits 1; the `unknown` move drifted from line 876 to lines 1044 and 1182.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the optional reconcile method and call it on the tick (`$L/channel.ts`, `$L/channel-queue.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t reconcile` exits 0. Evidence: 7 passed, exit 0.
- [x] T004 Implement the Slack lookup (`$L/channel-slack.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t "slack reconcile"` exits 0. Evidence: 4 passed, exit 0.
- [x] T005 Add `bots channel dead`, `resend` and `dismiss` (`$B`). Verify: `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t dead` exits 0. Evidence: 5 passed, exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Check the old `bots channel` verbs are unchanged (`$T/cli-channel.vitest.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel.vitest.ts` exits 0 with the baseline cases unchanged. Evidence: 36 passed, the 31 baseline cases untouched; the list rows and text read as before when no dead letter exists.
- [x] T007 Update the channel reference for this phase (`$D`). Verify: `rg -n 'channel dead' $D` prints at least one line. Evidence: the Dead Letters subsection and two troubleshooting rows name it.
- [x] T008 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: deviation recorded in `implementation-summary.md`, the builder brief keeps the whole suite for the merge gate; the 22 targeted files pass 698 of 698 (baseline 678 plus 20 new), and the type check exits 0.
- [x] T009 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the grep printed nothing, exit 1.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] Every uncertain send shows in one list with resend and dismiss
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
