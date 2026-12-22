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

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: goal.md log records BASE `0b276ed2397` and the baseline, 1997 passed and 3 failed (load timeouts) of 2000.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-12 on `0b276ed2397`, no drift; recorded in goal.md.
- [x] T003 Probe a local TLS server with a self-signed certificate and record the thrown cause code (`scratch/tls-probe.mjs`). Verify: `rg -n "tls probe" goal.md` prints the code, and the probe file sits only in `scratch/`. Evidence: `DEPTH_ZERO_SELF_SIGNED_CERT` on the cause of `fetch failed`, recorded in goal.md; the probe sits in `scratch/tls-probe.mjs`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Move `errorCodeOf` and add the allowlist (`$L/channel-errors.ts`, `$L/channel-signal.ts`). Verify: `rg -n "function errorCodeOf" $L` prints one line, in `channel-errors.ts`. Evidence: one line, `channel-errors.ts:75`.
- [x] T005 Return the offline refusal from the Telegram, Slack and WhatsApp wrappers when the code is allowlisted and nothing landed (`$L/channel-telegram.ts`, `$L/channel-slack.ts`, `$L/channel-whatsapp.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t offline` exits 0. Evidence: `-t offline` on the transports file, 5 passed.
- [x] T006 Add the refusal kind to `DRAIN_REFUSALS` (`$L/channel-queue.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t offline` exits 0 and the case asserts the attempt count did not change. Evidence: `-t offline` on the queue file, 7 passed; each case asserts `attempts` stays 0.
- [x] T007 Pass `AbortSignal.timeout` on every cloud send and edit (`$L/channel-telegram.ts`, `$L/channel-slack.ts`, `$L/channel-whatsapp.ts`). Verify: `rg -c "AbortSignal.timeout" $L/channel-telegram.ts $L/channel-slack.ts $L/channel-whatsapp.ts` prints a count of at least 1 per file and `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t timeout` exits 0. Evidence: counts 2, 2 and 1; `-t timeout` 1 passed.
- [x] T008 Classify WhatsApp by `error.code` (`$L/channel-whatsapp.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t 130429` exits 0. Evidence: `-t 130429` 1 passed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Re-run the old fixtures that expect a thrown `socket hang up` to stay uncertain (`$T/channel-transports.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t "socket hang up"` exits 0 with the same case count as the baseline. Evidence: the `sorts a send error three ways` and WhatsApp wire-table cases keep their `socket hang up` rows and pass in the full run; the new `-t "socket hang up"` case passes (1 passed). The base had no test whose name matched the filter, so the count is the one new case.
- [x] T010 Update the channel reference for this phase (`$D`). Verify: `rg -n 'pre-connect' $D` prints at least one line. Evidence: `rg -n 'pre-connect'` prints line 217.
- [x] T011 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: `npm run typecheck` exit 0. The full suite did not exit 0: 2010 passed and 3 failed of 2013, exit 1. The three are load timeouts (`isolation`, `queue-property`, `race`) in files this change does not touch, at a load average near 24. The base commit failed the same way (1997 passed, 3 failed of 2000), and each file passes when run alone. Pass count is the baseline plus the 13 new tests. Deviation: at build time the exit-0 half stayed open on host load. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] T012 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no match, exit 1.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (none needed; nothing is sent through a real channel)
- [x] An offline send stays queued and a hung send ends unknown, both shown by the tests named in spec.md
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
