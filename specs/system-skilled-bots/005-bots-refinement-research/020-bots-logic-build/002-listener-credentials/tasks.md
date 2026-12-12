---
title: "Tasks: Phase 2: listener-credentials"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "listener credentials tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: listener-credentials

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/002-listener-credentials`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The existing checks are reused, so the setup names where they live before any loop changes.

- [ ] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count.
- [ ] T002 Locate the Telegram probe's 401 check and Slack's rejected-code test with file and line, in `$P/scratch/credential-checks.md` (`$L/channel-telegram.ts`, `$L/channel-slack.ts`). Verify: `rg -c 'channel-(telegram|slack).ts:[0-9]+' $P/scratch/credential-checks.md` prints a number above 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write rejected-token fixtures for both listeners and the backoff cap (`$R/tests/listener-credentials.vitest.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts` fails on the telegram and slack cases before the next task.
- [ ] T004 End the Telegram loop on a 401 with one item (`$L/channel-telegram.ts`, `$L/needs-you.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'telegram'` prints 0 failed.
- [ ] T005 End the Slack loop on a rejected code with one item (`$L/channel-slack.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'slack'` prints 0 failed.
- [ ] T006 Extract the capped backoff and move all three listeners onto it (`$L/listener-backoff.ts`, `$L/channel-signal.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts tests/channel-transports.vitest.ts` prints 0 failed.
- [ ] T007 Exit 0 from the listen verb after a rejection with one stderr line (`$B`). Verify: `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t 'rejected'` prints 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Confirm one log line per failure episode in the transient fixture (`$R/tests/listener-credentials.vitest.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'backoff'` prints 0 failed with a ten-failure episode that logs two lines.
- [ ] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0.
- [ ] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing.
- [ ] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0.
- [ ] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] Both rejected-token fixtures end their loop with one item and the runtime suite prints 0 failed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
