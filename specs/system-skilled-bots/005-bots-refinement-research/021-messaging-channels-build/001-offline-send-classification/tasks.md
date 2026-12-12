---
title: "Tasks: Phase 1: offline-send-classification"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "offline send classification tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: offline-send-classification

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-001`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`.
- [ ] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers.
- [ ] T003 Probe a local TLS server with a self-signed certificate and record the thrown cause code (`scratch/tls-probe.mjs`). Verify: `rg -n "tls probe" goal.md` prints the code, and the probe file sits only in `scratch/`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Move `errorCodeOf` and add the allowlist (`$L/channel-errors.ts`, `$L/channel-signal.ts`). Verify: `rg -n "function errorCodeOf" $L` prints one line, in `channel-errors.ts`.
- [ ] T005 Return the offline refusal from the Telegram, Slack and WhatsApp wrappers when the code is allowlisted and nothing landed (`$L/channel-telegram.ts`, `$L/channel-slack.ts`, `$L/channel-whatsapp.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t offline` exits 0.
- [ ] T006 Add the refusal kind to `DRAIN_REFUSALS` (`$L/channel-queue.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t offline` exits 0 and the case asserts the attempt count did not change.
- [ ] T007 Pass `AbortSignal.timeout` on every cloud send and edit (`$L/channel-telegram.ts`, `$L/channel-slack.ts`, `$L/channel-whatsapp.ts`). Verify: `rg -c "AbortSignal.timeout" $L/channel-telegram.ts $L/channel-slack.ts $L/channel-whatsapp.ts` prints a count of at least 1 per file and `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t timeout` exits 0.
- [ ] T008 Classify WhatsApp by `error.code` (`$L/channel-whatsapp.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t 130429` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Re-run the old fixtures that expect a thrown `socket hang up` to stay uncertain (`$T/channel-transports.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t "socket hang up"` exits 0 with the same case count as the baseline.
- [ ] T010 Update the channel reference for this phase (`$D`). Verify: `rg -n 'pre-connect' $D` prints at least one line.
- [ ] T011 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0.
- [ ] T012 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] An offline send stays queued and a hung send ends unknown, both shown by the tests named in spec.md
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
