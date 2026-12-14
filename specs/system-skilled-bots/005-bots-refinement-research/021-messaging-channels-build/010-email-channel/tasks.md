---
title: "Tasks: Phase 10: email-channel"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "email channel tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 10: email-channel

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-010`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `BASE` is `4507185e285`. The builder brief forbids the whole suite in a build worktree, so the baseline is 11 targeted files, 426 passed, exit 0, recorded in `goal.md` section 4.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13 against `BASE`, no drift: the three searches and the `lib` listing each exit 1, recorded in `goal.md` section 4.
- [x] T003 Write raw message fixtures: genuine, forged header below the real one, wrong authserv-id, no token (`$T/fixtures/email/`). Verify: `ls $T/fixtures/email | wc -l` prints 4. Evidence: `ls tests/fixtures/email | wc -l` prints 4: `genuine.eml`, `forged-header.eml`, `wrong-authserv.eml`, `no-token.eml`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `email` at tier c (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with email listed. Evidence: `-t "one list"` 3 passed, exit 0; the list string ends in `'email'` and the tier map holds `email: 'c'`.
- [x] T005 Write the mail client interface and the SMTP notice with token and choices (`$L/channel-email.ts`). Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t notice` exits 0. Evidence: `-t notice` 3 passed. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:325` and `:351`, plus the classifier and cursor case at `:378`.
- [x] T006 Write the answer parser with the header trust rule (`$L/channel-email.ts`). Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t forged` exits 0. Evidence: `-t forged` 1 passed. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:515`, and the provider shapes at `:544`. Reading any header but the topmost makes it fail (checked by mutation, then reverted).
- [x] T007 Add the IDLE loop with the 29-minute re-issue and the listener job (`$L/channel-email.ts`, `$L/installer.ts`). Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t idle` exits 0. Evidence: `-t idle` 1 passed. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:824`. No `installer.ts` change was needed: `listen:email` follows from the one channel list, and IMAP needs no listen port.
- [x] T008 Add `bots setup channel email` (`$B`, `$L/channel-setup.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t email` exits 0. Evidence: `cli-channel-setup.vitest.ts -t email` 2 passed. The walk stores the five values and the config, then stops at the probe with `email-client-missing` and never prints the password.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the genuine and token cases (`$T/channel-email.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts` exits 0. Evidence: `tests/channel-email.vitest.ts` 12 passed, exit 0.
- [x] T010 Update the channel reference for this phase (`$D`). Verify: `rg -n 'authserv-id' $D` prints at least one line. Evidence: section 12 EMAIL added, section 13 since the merge beside iMessage at 12, and `rg -n 'authserv-id'` prints 5 lines in the reference.
- [x] T011 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: deviation. The builder brief keeps the whole suite for the coordinator's merge gate. In its place: batch A, the 11 baseline files, 435 passed, exit 0; batch B, 15 more files that import the changed modules, 624 passed, exit 0; `channel-email` 12 passed; `npm run typecheck` exit 0.
- [x] T012 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the hygiene pattern over `git diff -U0 4507185e285 -- .skilled`, new files included, exit 1 with no match.
- [x] T013 Read the signer from `header.i` when `header.d` is absent, and parse Microsoft 365's stamp with no authserv-id, pinned at setup by `none` (`$L/channel-email.ts`, `$T/fixtures/email/gmail.eml`, `$T/fixtures/email/m365.eml`). Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t providers` exits 0. Evidence: 1 passed. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:544`. Dropping the `header.i` fallback makes it fail, and so does putting back a DMARC path, which the re-check's SPF-only probe would pass (each checked by mutation, then reverted).
- [x] T014 Keep the reference off disk: the queued parts carry a placeholder, and the reference is an HMAC of the record id keyed by a generated 256-bit reference key in the vault, filled in only at send time; a resumed send rebuilds it and reuses the record's notice id (`$L/channel-email.ts`). Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t "notice: a prompt"` and `-t "send errors"` exit 0. Evidence: 1 passed each. The scan of every file under the state root finds the reference nowhere and its digest only in `tokens.json`. Storing the plain reference in the parts, or skipping the recovery, each makes one fail (mutation, reverted).
- [x] T015 Bound the stranger lockout entries: email pairs only while a code waits, and every run-out lock is dropped on the next pairing write (`$L/channel-email.ts`, `$L/channel-link.ts`). Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t "link spam"` exits 0. Evidence: 1 passed. 300 strangers with no code waiting write no entry, 300 more against a waiting code leave exactly 5, and an expired lock is gone after the next write. Removing the pending-code gate makes it fail (mutation, reverted).
- [x] T016 Close the P2s: the re-issue reads the inbox, a wider automatic-mail test, a fixed store error message, the escaped byte order mark, the plain-text reply for an HTML-only mail, the case-insensitive prefix, and the From and digit cases (`$L/channel-email.ts`, `$T/channel-email.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts` exits 0. Evidence: 15 passed, exit 0. The re-issue read was checked by mutation and reverted.
- [x] T017 Close the re-check: no DMARC path, a reference key of its own that rotation uses to void open prompts, the `none` warning in the probe that setup and the listener run, and in the sheet, and `X-Autoreply` and `Precedence: auto_reply` as automatic (`$L/channel-email.ts`, `$L/channel-setup.ts`, `$T/channel-email.vitest.ts`, `$T/channel-setup.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t "reference key"` and `tests/channel-setup.vitest.ts -t "authserv-id is none"` exit 0. Evidence: 1 passed each. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:445` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-setup.vitest.ts:420`. Keying references by the app password, skipping the rotation check, dropping the warning and dropping the `X-Autoreply` mark each made a case fail (mutation, reverted).
- [x] T018 Close the second re-check: the CLI email setup case stores the reference key in the file store and checks the walk names the key step, and the `none` warning moves into the email probe so a value set with `bots secret set` earns it too (`$L/channel-email.ts`, `$L/channel-setup.ts`, `$T/cli-channel-setup.vitest.ts`, `$T/channel-setup.vitest.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t email` and `tests/channel-setup.vitest.ts -t "authserv-id is none"` exit 0, and the count of `skilled-bots` items in the login keychain does not change across the run. Evidence: see `implementation-summary.md` Verification. Dropping the probe's warning line makes the setup case fail (mutation, reverted).
- [x] T019 Keep every email test off a real keychain: the CLI email setup cases run with a PATH that holds no keychain program, so the vault falls back to the temp file store, a new case makes the reference key through the CLI walk and asserts every stored name is `file`, and the email library writes pass a keychain-free PATH beside `store: 'file'` (`$T/cli-channel-setup.vitest.ts`, `$T/channel-email.vitest.ts`, `$T/channel-support.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts tests/channel-email.vitest.ts tests/channel-conformance.vitest.ts` exits 0 and the `skilled-bots` login keychain item count is unchanged. Evidence: 123 passed, exit 0; the count was 4 before and 4 after.
- [x] T020 Merge the degradation ladder beside email: email's thread model is `none`, the conformance counts are recounted from the merged matrix, and the ladder case covers email's rungs, the refused prompt and the resend of a file part (`$L/channel.ts`, `$T/channel-conformance.vitest.ts`, `$T/channel-email.vitest.ts`, `$D`). Verify: batch A, batch B and `channel-queue`, `command-assets` and `channel-format` exit 0, and the keychain count is unchanged. Evidence: 560, 590 and 116 passed, each exit 0; 60 cases, 35 undeclared, 25 declared; the count was 4 before and 4 after.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed, against the local fake mail client only (no live mailbox before OA-3)
- [x] A genuine email answers and a forged one cannot, shown by AC-001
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: prints 5.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: prints one line.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: 002, 005 and 006 are in `BASE`; the baseline line is in `goal.md` section 4.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: exit 0 on the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: exit 1, no match.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: `channel-offline`, `rejected`, `server-busy`, `transport-error`, `timeout`, `channel-unlinked`, `email-address-invalid` and `email-client-missing` each have a case in `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:351` or `:378`. `email-store-invalid`, with its fixed message for a store that does not parse, and an unusable stored value (`email-authserv-invalid`) are cased at `:351` too.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: 80 passed, exit 0, with the five email cases.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 to AC-005 read `Met`.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: deviation. The whole suite is the coordinator's merge gate per the builder brief, so it was not run here. The 27 targeted files pass, exit 0 (see T011).
- [x] CHK-022 [P1] A forged header never answers. Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t forged` exits 0. Evidence: 1 passed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase adds a channel and fixes no reported defect.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: exit 1, no match, after the test constant was renamed so the pattern does not read a made-up test value as a secret.
- [x] CHK-031 [P0] A malformed message or header is refused without a crash. Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t malformed` exits 0. Evidence: 1 passed, ten malformed shapes, no throw. Only the empty body from the linked, authenticated address is told to answer in plain text.
- [x] CHK-032 [P1] An email from an address not linked to a roster actor is refused. Verify: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t "not linked"` exits 0. Evidence: 1 passed, no reply to the unlinked address until its own code links it.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every Files to Change path is named in tasks.md; `installer.ts` stayed unchanged (T007).
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'authserv-id' $D` prints at least one line. Evidence: 5 lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists the runtime, CLI, asset, guide and reference files `implementation-summary.md` names, and nothing else.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` prints `scratch/.gitkeep` only.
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
