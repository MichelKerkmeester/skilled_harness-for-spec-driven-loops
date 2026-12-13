---
title: "Tasks: Phase 11: degradation-ladder"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "degradation ladder tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 11: degradation-ladder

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-011`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: `BASE` is `4507185e285`. The builder brief forbids the whole suite in a build worktree, so the baseline is the 14 targeted files, 552 passed, exit 0, recorded in `goal.md` section 4.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-run 2026-12-13 on `BASE`, `parse_mode` still absent, the four `channel.ts` lines drifted to 70, 201, 235 and 457, recorded in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Require a fallback on every rich part (`$L/channel.ts`, `$L/channel-queue.ts`). Verify: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t fallback` exits 0. Evidence: `-t fallback` 7 passed, exit 0. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1482` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1492`.
- [x] T004 Write the dialect renderers and escaping (`$L/channel-format.ts`). Verify: `npx vitest run --no-coverage tests/channel-format.vitest.ts` exits 0. Evidence: 14 passed, exit 0.
- [x] T005 Walk the ladder and record the form on the receipt (`$L/channel-queue.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t ladder` exits 0. Evidence: `-t ladder` 8 passed, exit 0. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5013`, `:5027` and `:5041`.
- [x] T006 Add file upload on Telegram and Slack and the link fallback elsewhere (`$L/channel-telegram.ts`, `$L/channel-slack.ts`). Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t file` exits 0. Evidence: `-t file` 6 passed, exit 0. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5082`, `:5101`, `:5137`, `:5178` and `:5191`.
- [x] T007 Declare one thread model per adapter (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts -t thread` exits 0. Evidence: `-t thread` 8 passed, exit 0. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-conformance.vitest.ts:189` and `:199`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the Telegram escaping property test (`$T/channel-format.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-format.vitest.ts -t property` exits 0. Evidence: `-t property` 2 passed, exit 0, 500 and 300 runs. With the `<` escape removed the first property failed after 8 runs, then the escape was restored. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:65` and `:75`.
- [x] T009 Update the channel reference for this phase (`$D`). Verify: `rg -n 'ladder' $D` prints at least one line. Evidence: 2 lines, the new Rich Parts and the Degradation Ladder and Threads subsections.
- [x] T010 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: the builder brief forbids the whole suite in a build worktree and leaves it to the coordinator's merge gate, so the 15 targeted files ran instead: the 14 baseline files plus `channel-format.vitest.ts`, 584 passed, exit 0, no failure. Delta +32 over the 552 baseline, all new cases: 14 in `channel-format`, 7 in `channel-queue`, 8 in `channel-transports`, 1 in `channel-approval`, 2 in `channel-conformance` (its two file cells moved from refused to declared, net 0). `npm run typecheck` exit 0.
- [x] T011 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: run over `.skilled` with the two new files added as intent-to-add, no match, exit 1.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: none is planned, the testing table lists no manual check
- [x] Every rich part has a fallback and every receipt names its form, shown by AC-001 and AC-002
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
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: one line, `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: the part cursor's receipts are on `BASE`, and the baseline row prints.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: exit 0 on the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no match, exit 1, new files included.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: the file refusals (`file-path-refused`, `file-too-large`, `file-missing`, `file-not-regular`) return send errors with both flags false, tested at `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5191`, `:5101` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:123`. A refused upload and a refused parse each have a case (`:5101`, `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:186`). After the review, Slack's pre-share failures send the link at once (`.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5345`), and each listed and unlisted refusal has a case (`:5295`, `:5324`).
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: 77 passed, exit 0, with `telegram file` and `slack file` now R3 R4 R5.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 to AC-005 read `Met`.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: deviation. The builder brief keeps the whole suite for the coordinator's merge gate. The 15 targeted files pass: the 14 baseline files plus `channel-format.vitest.ts`, 584 passed, exit 0, no failure. Delta +32 over the 552 baseline, all new cases: 14 in `channel-format`, 7 in `channel-queue`, 8 in `channel-transports`, 1 in `channel-approval`, 2 in `channel-conformance` (its two file cells moved from refused to declared, net 0) (see T010). After the review fixes, 18 targeted files (adding `channel-setup`, `channel-link` and `approval-ladder`) pass 685, exit 0, in two groups of 451 and 234.
- [x] CHK-022 [P1] Telegram escaping holds for random input. Verify: `npx vitest run --no-coverage tests/channel-format.vitest.ts -t property` exits 0. Evidence: 2 passed, exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

The review in `review/review.md` asked for changes: four P1 findings and six P2 findings. Each is fixed in the follow-up commit, and each fix has a test that fails without it.

| Finding | Fix | Test |
|---------|-----|------|
| F1 Slack uploads lacked a scope | `files:write` in the shipped manifest, its README row and the setup scope row in the channel reference. The setup test maps both upload methods to that scope | `.skilled/skills/system-skilled-bots/runtime/tests/channel-setup.vitest.ts:350` |
| F2 an ambiguous error took the fallback | The send error gains `formRefused`, set only from each transport's list of answers that prove nothing posted. The drain falls back on nothing else. Slack's `internal_error`, `fatal_error`, `request_timeout`, `service_unavailable` and every unknown code now read as may-have-landed. Telegram's plain retry fires only on a parse-error description. Discord lists a 400 with code 50035 and Teams a readable 400 | `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5284` (the reviewer's two-post probe), `:5295`, `:5324`, `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1533`, plus a case each in `channel-discord.vitest.ts` and `channel-teams.vitest.ts` |
| F3 the vault could be sent | A file part must lie in `<identity>/channels/attachments/` or a caller root that is outside the state root. The path itself may not be a link | `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:189`, `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5207` |
| F4 a slow upload was lost | Uploads get the send timeout plus one second per 256 KiB. A Slack failure before the share sends the link at once. A Telegram upload or Slack share that may have landed ends `unknown`, and its link follows under `uploadlink-<key>` with a line saying the file may already be there | `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5345`, `:5362`, `:5380`, `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:223` |
| F5 check and read were apart | `readSendableFile` opens once with `O_NOFOLLOW`, checks that the opened file is the checked one, checks the cap on that descriptor and reads at most that many bytes, with no copy | `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:209` |
| F6 a `..name` file was refused | The inside check compares path segments | `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:166` |
| F7 no record before the fallback | The fallback part is written as posting, with its form, before the fallback send. The first send's form is written before it posts | `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1553` |
| F8 the fallback repeated landed content | Only an entry none of whose parts landed falls back. Otherwise the entry ends `failed` with its landed parts on record | `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1574`, `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:318` |
| F9 property gaps | A property that cuts with the transport's own split and then renders, over long lines and entity-like input, with an oracle for Telegram's nesting rules. The renderer keeps code out of other spans and links out of links. A multi-chunk retry case | `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:94`, `:111`, `:302` |
| F10 the caption cut and the Slack receipt | Text past the 1,024-character caption follows as messages. A Slack file receipt is the share's message ts where Slack names one | `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5413`, `:5138` |
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: no match, exit 1. The tests store made-up values through the existing conformance secrets.
- [x] CHK-031 [P0] A file part naming a path outside the allowed roots is refused. Verify: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t "file path"` exits 0. Evidence: 1 passed, exit 0. The transport refuses with `file-path-refused` and makes no upload call, and the queue refuses with `queue-file-refused`. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5193`, and after the review the secret vault is refused at enqueue and in the transport, `:5207` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:189`.
- [x] CHK-032 [P1] Auth/authz: N/A, formatting changes no approval or roster check.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: each appears. `channel-whatsapp.ts` and `channel-signal.ts` stayed unchanged, recorded in `goal.md` deviations.
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'ladder' $D` prints at least one line. Evidence: 2 lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: the new files are `channel-format.ts`, `channel-format.vitest.ts` and this folder's `implementation-summary.md`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: prints only `scratch/.gitkeep`.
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
