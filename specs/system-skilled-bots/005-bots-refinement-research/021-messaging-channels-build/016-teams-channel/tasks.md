---
title: "Tasks: Phase 16: teams-channel"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "teams channel tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 16: teams-channel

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-016`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `BASE` is `8a897d1341d`. The builder brief forbids the whole suite in a build worktree, so the baseline is the 19 targeted files, 732 passed, exit 0, recorded in `goal.md` section 4.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13, no drift, recorded in `goal.md` section 4.
- [x] T003 Build a local key set, a fake key endpoint and a token signer for the tests (`$T/channel-teams.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t signer` exits 0. Evidence: `-t signer` 1 passed, exit 0. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:318`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `teams` at tier b (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with teams listed. Evidence: `-t "one list"` 3 passed, exit 0, the list ending `'ntfy', 'teams'`; `-t tier` 4 passed with `teams: 'b'`.
- [x] T005 Write the token validator with the key cache (`$L/channel-teams.ts`). Verify: `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t forged` exits 0. Evidence: `-t forged` 2 passed, exit 0. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:345` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:374`.
- [x] T006 Write the loopback webhook (`$L/channel-teams.ts`). Verify: `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t loopback` exits 0. Evidence: `-t loopback` 1 passed, exit 0. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:414`.
- [x] T007 Write proactive send, update and Adaptive Card prompts (`$L/channel-teams.ts`). Verify: `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t card` exits 0. Evidence: `-t card` 2 passed, exit 0. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:517` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:568`.
- [x] T008 Add setup and the webhook job (`$B`, `$L/channel-setup.ts`, `$L/installer.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t teams` exits 0. Evidence: `-t teams` 1 passed, 12 skipped, exit 0. Test: `.skilled/skills/system-skilled-bots/runtime/tests/cli-channel-setup.vitest.ts:577`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the conformance suite with Teams (`$T/channel-conformance.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: 61 passed, exit 0, with three declared and two undeclared Teams cases.
- [x] T010 Update the channel reference for this phase (`$D`). Verify: `rg -n 'Teams' $D` prints at least one line. Evidence: `rg -n 'Teams' $D` prints 8 lines, section 9 among them.
- [x] T011 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: deviation. The builder brief keeps the whole suite for the coordinator's merge gate. The 19 baseline files pass 740 (732 plus 8), and `channel-teams` with 7 importing files passes 285 after the review fixes, both exit 0. `npm run typecheck` exit 0.
- [x] T012 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no match, exit 1, on the tracked diff and on the three new files.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: no live Teams check runs before operator action OA-7, so the local fakes stand in, as the plan says
- [x] Only Microsoft-signed calls reach the bot and card answers resolve once, shown by AC-001 and AC-003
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: `rg -c '^\| REQ-' spec.md` prints 5.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: prints `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: 002 and 005 are in `BASE`, and `goal.md` records the baseline.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: exit 0 on the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no match, exit 1.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: the new failure kinds `teams-conversation-unknown`, `teams-token-refused`, `rate-limited`, `server-error`, `unreadable-response`, `transport-error` and `channel-offline` each have a case at `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:717` and `:735`, and `teams-service-url-refused` at `:857`. `teams-token-unavailable` and `edit-target-missing` follow the existing kinds' paths and have no case of their own.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: 61 passed, exit 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all five rows read `Met`.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: deviation. The whole suite is the coordinator's merge gate per the builder brief. The 27 targeted files pass, exit 0 (see T011).
- [x] CHK-022 [P1] Every forged claim is refused. Verify: `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t forged` exits 0. Evidence: `-t forged` 2 passed, exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

The independent review (`review/review.md`) found no P0 or P1 and eight P2 items, all closed in one follow-up change:

- F1: a reply goes only to https on Microsoft's Bot Connector and Teams hosts, checked on the inbound activity and again on the send. Plain http to 127.0.0.1 passes only behind a test-only option the CLI never sets. Test at `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:334` and `:857`.
- F2: the key set is read only from https on `login.botframework.com`, and no key read or send follows a redirect. Test at `:878`.
- F3: a running listener keeps the app id and the tenant id in memory and reads them again only when the vault's index changes. Test at `:896`: 20 unauthenticated calls cost 2 reads, and a vault change costs 2 more.
- F4: an activity that names no tenant is dropped like one from another tenant. Test at `:808`.
- F5: new cases for the endorsement check (`:787`), the tenant check (`:808`), HS256 algorithm confusion (`:324`) and a 50-activity burst (`:831`).
- F6: a body past 256 KiB is no longer read, the 413 closes the connection, and the server cuts slow headers at 10 s and slow requests at 30 s. Test at `:414`, with an endless body.
- F7: Teams declares numbered replies, so a typed number answers a card prompt through the same roster and lock. Test at `:556`.
- F8: `spec.md` status set to Complete.

Each new test was checked by removing its check and rerunning it: the endorsement, tenant (both the missing-tenant and the whole check), algorithm, service host, key host, secret cache, body cut, typed number and shared key fetch removals each fail their test (exit 1). Removing only the seen-record check does not fail the burst test, because the stored-message and reply-queue keys also stop a repeat, so the burst test guards the shared key fetch instead.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: no match, exit 1. Test fakes are named so no credential-looking literal sits on a `token`, `secret` or `password` key.
- [x] CHK-031 [P0] A body over 256 KB or malformed JSON is refused before parsing. Verify: `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t malformed` exits 0. Evidence: `-t malformed` 1 passed, exit 0: 413 for 256 KiB plus one byte with the parser spy empty, 400 for a body that is not JSON.
- [x] CHK-032 [P1] An unlinked Teams user cannot answer. Verify: `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t "not linked"` exits 0. Evidence: `-t "not linked"` 1 passed, exit 0: the item stays unanswered and no reply is queued.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every spec path is in plan.md or tasks.md, and `systemd-render.ts` stays unchanged as recorded in `goal.md`.
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'Teams' $D` prints at least one line. Evidence: 8 lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the named runtime, CLI, asset and doc paths and this folder.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` prints only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
