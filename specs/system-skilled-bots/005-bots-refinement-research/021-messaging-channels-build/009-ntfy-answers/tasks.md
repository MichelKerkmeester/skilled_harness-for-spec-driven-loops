---
title: "Tasks: Phase 9: ntfy-answers"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "ntfy answers tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: ntfy-answers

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-009`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `BASE` = `4507185e285`; the affected 14 files, 651 passed, exit 0, before any change. The build brief replaced the whole-suite baseline with the affected files.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: goal.md log, 2026-12-13: drift, phase 008 added ntfy; `createHmac` still absent from the approval and link modules on `BASE`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Issue and record single-use HMAC tokens bound to `itemId:choice` (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "ntfy token"` exits 0. Evidence: exit 0, 1 passed. `issueAnswerToken` and `verifyAnswerToken` take a purpose label; web push calls them with its old label; the ntfy store is `channels/ntfy/answers.json` in `channel-ntfy.ts`.
- [x] T004 Add up to three `http` actions to prompt notices (`$L/channel-ntfy.ts`). Verify: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t "no credential"` exits 0. Evidence: exit 0, 1 passed; the three-button case passes too.
- [x] T005 Read the reply topic over an outbound stream, verify and burn (`$L/channel-ntfy.ts`). Verify: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t replay` exits 0. Evidence: exit 0, 1 passed. With the burn removed, the answer and replay cases fail.
- [x] T006 Install the ntfy listener job (`$L/installer.ts`). Verify: `npx vitest run --no-coverage tests/installer.vitest.ts -t ntfy` exits 0. Evidence: exit 0, 1 passed. No installer, plist or systemd code changed: `listen:ntfy` already installs as a kept-alive job, and the listener it runs now reads the reply topic.
- [x] T007 Let ntfy hold a prompt beside a chat (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t ntfy` exits 0. Evidence: exit 0, 4 passed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run forgery and expiry cases (`$T/channel-ntfy.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t forged` exits 0. Evidence: exit 0, 1 passed. With the HMAC check bypassed, it fails.
- [x] T009 Update the channel reference for this phase (`$D`). Verify: `rg -n 'reply topic' $D` prints at least one line. Evidence: 14 lines, section 8 "The reply topic".
- [x] T010 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: `npm run typecheck` exit 0; the 15 affected files, 700 passed, exit 0 (the 14 baseline files plus `import-closure`, 651 + 33 base-equivalent plus 16 new). The build brief forbids a whole-suite run per builder; the coordinator runs it once at merge.
- [x] T011 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no match, exit 1.
- [x] T012 Fix the seven review findings in `review/review.md` (`$L/channel-ntfy.ts`, `$L/channel-approval.ts`, `$B`). Verify: the 18 files the review ran and `npm run typecheck` exit 0. Evidence: 18 files, 727 passed, exit 0 (the review read 723 on the same files, +4 new cases); typecheck exit 0. The `forged` and `malformed` cases pin the saved cursor byte for byte, `roster` pins the refusal notice, `no credential` pins `Firebase: no` on the notice, `relink` pins the actor binding, the long-line case pins the skip, and `cli-channel-setup` pins the link refusals and the `channel list` report.
- [x] T013 Close the two re-check findings in `review/review.md` (`$L/channel-ntfy.ts`). Verify: the 18 files plus `channel-imessage` and `npm run typecheck` exit 0. Evidence: 19 files, 767 passed, exit 0 (766 before, +1 new case); typecheck exit 0. The `forged` case counts no file call under the state root for 18 well-shaped guesses, `roster` pins one notice per item, and the stalled-notice case pins that a notice never blocks the reader.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification as the plan scopes it: the live press on a phone is operator action OA-2 and has not happened; every case ran against a local fake server
- [x] An ntfy press answers once and a replay is refused, shown by AC-001 and AC-002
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: 6.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: one line.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: 005, 006 and 008 are on `BASE` `4507185e285`; one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no match, exit 1.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: the one new send error, `ntfy-store-invalid`, has the token-store case; each reader refusal (`ntfy-answer-malformed`, `ntfy-token-forged`, `ntfy-token-unknown`, `ntfy-token-expired`, `answer-not-approver`, an unreadable reply topic, a missing reply path) has a case.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: exit 0 in the gate run; ntfy buttons is now a declared case, 19 declared and 26 undeclared.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: six rows Met.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: replaced by the build brief's gate, the 15 affected files, 700 passed, exit 0; the coordinator runs the whole suite once at merge.
- [x] CHK-022 [P1] A replayed token never answers twice. Verify: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t replay` exits 0. Evidence: exit 0, 1 passed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase adds an answer path and fixes no reported defect.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: no match, exit 1. The test values are made-up constants.
- [x] CHK-031 [P0] A reply-topic message with a malformed body is dropped and logged without its token. Verify: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t malformed` exits 0. Evidence: exit 0, 1 passed.
- [x] CHK-032 [P1] An ntfy answer passes the verb and roster checks. Verify: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t roster` exits 0. Evidence: exit 0, 1 passed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: tasks.md names `channel-ntfy.ts`, `channel-approval.ts`, `installer.ts`, both test files and the reference; `plist-render.ts` and `systemd-render.ts` needed no change, as T006 records.
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'reply topic' $D` prints at least one line. Evidence: 14 lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: no untracked file outside this folder; the modified files are listed in implementation-summary.md.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: only `.gitkeep`.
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
