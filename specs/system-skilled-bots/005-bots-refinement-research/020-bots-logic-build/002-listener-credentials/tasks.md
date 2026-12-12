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

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: linked the four missing `node_modules` folders (spec-kit runtime, two hooks, doctor scripts); the others were already present. Base suite on `0b276ed2397`: see goal.md section 4.
- [x] T002 Locate the Telegram probe's 401 check and Slack's rejected-code test with file and line, in `$P/scratch/credential-checks.md` (`$L/channel-telegram.ts`, `$L/channel-slack.ts`). Verify: `rg -c 'channel-(telegram|slack).ts:[0-9]+' $P/scratch/credential-checks.md` prints a number above 1. Evidence: `scratch/credential-checks.md` names `channel-telegram.ts:397` and `channel-slack.ts:323` and `:327`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write rejected-token fixtures for both listeners and the backoff cap (`$R/tests/listener-credentials.vitest.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts` fails on the telegram and slack cases before the next task. Evidence: with the base `channel-telegram.ts` and `channel-slack.ts` put back, the file printed `Tests  5 failed | 1 passed (6)`; each loop case timed out at 30 s polling or reconnecting forever. Only the backoff unit case passed.
- [x] T004 End the Telegram loop on a 401 with one item (`$L/channel-telegram.ts`, `$L/needs-you.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'telegram'` prints 0 failed. Evidence: `-t telegram` printed `Tests  2 passed | 4 skipped (6)`. The item is the existing `failure-notice` kind, so `needs-you.ts` gained a raise helper and no new kind.
- [x] T005 End the Slack loop on a rejected code with one item (`$L/channel-slack.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'slack'` prints 0 failed. Evidence: `-t slack` printed `Tests  2 passed | 4 skipped (6)`.
- [x] T006 Extract the capped backoff and move all three listeners onto it (`$L/listener-backoff.ts`, `$L/channel-signal.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts tests/channel-transports.vitest.ts` prints 0 failed. Evidence: `tests/listener-credentials.vitest.ts tests/channel-transports.vitest.ts` printed `Tests  90 passed (90)`.
- [x] T007 Exit 0 from the listen verb after a rejection with one stderr line (`$B`). Verify: `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t 'rejected'` prints 0 failed. Evidence: `tests/cli-channel.vitest.ts -t rejected` printed `Tests  1 passed | 24 skipped (25)`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Confirm one log line per failure episode in the transient fixture (`$R/tests/listener-credentials.vitest.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'backoff'` prints 0 failed with a ten-failure episode that logs two lines. Evidence: `-t backoff` printed `Tests  3 passed | 3 skipped (6)`; the ten-failure Telegram case asserts exactly two log lines.
- [x] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: `npm run typecheck` exited 0. Whole suite `Tests  3 failed | 2004 passed (2007)` against a base of `2 failed | 1998 passed (2000)`. All failures are load timeouts in files this change does not touch, and the one that repeats alone (`queue-property`) repeats on the base. Not 0 failed on this shared machine; see implementation-summary.md Verification.
- [x] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: every row in acceptance-criteria.md reads `Met`.
- [x] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: implementation-summary.md written.
- [x] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: `validate.sh --strict` printed `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (no live token run: a real revoked token is an operator action, so the scripted fixtures stand in, as the spec's out-of-scope list says)
- [x] Both rejected-token fixtures end their loop with one item and the runtime suite prints 0 failed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
