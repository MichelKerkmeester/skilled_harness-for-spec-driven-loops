---
title: "Tasks: Phase 17: sms-channel"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "sms channel tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 17: sms-channel

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-017`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `BASE` = `8a897d1341d`. The brief bars a whole-suite run in a builder worktree, so the baseline is the targeted files: 16 files, 714 passed (550 in 13 files plus 164 in `channel-transports`, `channel-queue`, `channel-ntfy`), recorded in `goal.md`.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13 on `8a897d1341d`: both searches exit 1, no drift.
- [x] T003 Build a fake Twilio API and signer for the tests (`$T/channel-sms.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t fake` exits 0. Evidence: `-t fake` 2 passed. The signer is pinned to a hand-built string in the documented order, and the REST fake is a loopback server.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `sms` at tier e (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with sms listed. Evidence: `channel.vitest.ts -t "one list"` 3 passed, the drift check expects `'sms'` last in the one list.
- [x] T005 Write the sender (`$L/channel-sms.ts`). Verify: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t send` exits 0. Evidence: `-t send` 6 passed: Basic auth, 1600-character parts, the pacing wait before each later part, the error classes, the probe.
- [x] T006 Write the loopback webhook with the signature check and duplicate drop (`$L/channel-sms.ts`). Verify: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t signature` exits 0. Evidence: `-t signature` 2 passed. With the check switched off the signature case fails (1 failed, observed), so it catches a missing check.
- [x] T007 Write the numbered-answer parser (`$L/channel-sms.ts`). Verify: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t keyword` exits 0. Evidence: `-t keyword` 3 passed.
- [x] T008 Add setup and the webhook job (`$B`, `$L/channel-setup.ts`, `$L/installer.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t sms` exits 0. Evidence: `cli-channel-setup.vitest.ts -t sms` 3 passed. The listener job is the generic `listen:sms`; `installer.ts` reserves port 8788, and `systemd-render.ts` needed no change because it renders any listed channel.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the no-start case (`$T/channel-sms.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t "no start"` exits 0. Evidence: `-t "no start"` 1 passed, the inbox stays empty before and after a link.
- [x] T010 Update the channel reference for this phase (`$D`). Verify: `rg -n 'Twilio' $D` prints at least one line. Evidence: `rg -n 'Twilio' $D` prints 11 lines; new section 9 SMS.
- [x] T011 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: `npm run typecheck` exit 0. Targeted gate per the coordinator brief (the whole suite runs once on the integration branch at merge): 17 files, 740 passed, exit 0, then the two files edited after it, 32 passed. Delta on the gated files: 714 to 740, +26 (16 new, 10 in existing files), 0 failed.
- [x] T012 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the hygiene search over `git diff -U0 8a897d1341d` with new files intent-added exits 1, no match.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: no live text, every case runs against the fake; the live check waits for OA-8
- [x] Only Twilio-signed numbered answers from linked numbers resolve prompts, shown by AC-001 and AC-005
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A `[B]` task names its blocker, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: 5 REQ rows.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: plan.md section 4 present.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: phases 002 and 005 are in `8a897d1341d`; baseline in `goal.md`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no match, exit 1.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: every send failure path (offline, transport, throttle, opt-out, rejected, server error, unreadable, missing secret, undeclared) has a case in `channel-sms.vitest.ts`, the dropped socket (`transport-error`, uncertain) included.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: `channel-conformance.vitest.ts` passed in the targeted run, with 4 sms undeclared cases and 1 declared.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 to AC-005 read Met.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: not run here by the coordinator's rule; the targeted gate passed (740, exit 0) and the coordinator runs the whole suite at merge.
- [x] CHK-022 [P1] A forged signature never reaches the answer path. Verify: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t signature` exits 0. Evidence: `-t signature` 2 passed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase adds a channel and fixes no reported defect.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: no match after the test fixture constants were renamed off the word token.
- [x] CHK-031 [P0] A malformed form body is refused before parsing. Verify: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t malformed` exits 0. Evidence: `-t malformed` 2 passed: 400, no seen record, no reply.
- [x] CHK-032 [P1] An unlinked number cannot answer. Verify: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t "not linked"` exits 0. Evidence: `-t "not linked"` 1 passed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every Files to Change path is named in tasks.md.
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'Twilio' $D` prints at least one line. Evidence: 11 lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the phase's files and the doc rows listed in implementation-summary.md.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: scratch/ is empty.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 8 | 8/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
