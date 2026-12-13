---
title: "Tasks: Phase 8: ntfy-notify"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "ntfy notify tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: ntfy-notify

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-008`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: BASE `e7c3f6813d3`, baseline 2054 passed of 2054 in 108 files, exit 0, typecheck exit 0, recorded in the `goal.md` log.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13 against BASE, no drift: all four searches exit 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add `ntfy` to the name list, tier d and the delivery targets (`$L/channel.ts`, `$L/delivery.ts`). Verify: `npx vitest run --no-coverage tests/delivery.vitest.ts -t ntfy` exits 0. Evidence: 1 passed, exit 0. The tier field does not exist on this base, so `tier: 'd'` is a merge seam in implementation-summary.md, and ntfy declares no `receiveText`, so it can never answer or start.
- [x] T004 Write the send-only transport (`$L/channel-ntfy.ts`). Verify: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t "no prompt text"` exits 0. Evidence: 2 passed, exit 0.
- [x] T005 Add `bots setup channel ntfy` with the deny-all check (`$B`, `$L/channel-setup.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t ntfy` exits 0. Evidence: 3 passed, exit 0 (deny-all, open, link refused). With the anonymous-read check removed the open-server case fails.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Check token placement and the offline case (`$T/channel-ntfy.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts` exits 0. Evidence: 7 passed, exit 0; `-t token` 3 passed, `-t offline` 1 passed.
- [x] T007 Update the channel reference for this phase (`$D`). Verify: `rg -n 'ntfy' $D` prints at least one line. Evidence: section 8 NTFY added with the deny-all rule and the iOS upstream note; `rg -n ntfy $D` prints the listen list line and the section.
- [x] T008 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: by the coordinator's later rule the whole suite runs once on the integration branch at merge, so this child gates on the 18 affected files: 743 passed, 0 failed (+17 over the base), and `npm run typecheck` exit 0. Two earlier whole runs failed on a full shared disk, see implementation-summary.md Verification.
- [x] T009 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: run over the diff and the new untracked runtime files, rg printed nothing, exit 1.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (none possible: the live notice waits for operator action OA-2, and every check runs against a fake ntfy server)
- [x] An ntfy notice carries only a title and a link, from a deny-all server
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
