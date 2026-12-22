---
title: "Tasks: Phase 18: channel-list-alignment"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "channel list alignment tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 18: channel-list-alignment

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

`S` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$S/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `C` is `.skilled/commands/bots`, the command docs. `D` is `$S/skilled-bot-execution/references/messaging-channels.md`, the channel reference. `G` is `scratch/channel-audit.json`, the audit copy, and the gap groups G01 to G18 are the rows of `plan.md`'s affected-surfaces table. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-018`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`.
- [x] T002 Re-run the Measured Behavior commands in `spec.md` and confirm `CHANNEL_NAMES` now holds `email` and `matrix` (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date, the new `CHANNEL_NAMES` and either `no drift` or the new line numbers.
- [x] T003 Re-locate every gap group by its text, since line numbers drift, and add any new list that phases 010, 011, 012 or 013 introduced (`goal.md`). Verify: `rg -n '^\| G[0-9]{2}' goal.md` prints one line per group G01 to G18 with its current file and line, plus any added group.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Write the every-listener health test first, one case per `CONFIGURED_CHANNELS` entry: ok after a fake start, failed on a fault, halted on a refusal (`$T/listener-health-channels.vitest.ts`). Verify: `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts` fails for whatsapp, ntfy, webpush, imessage and sms before T005.
- [x] T005 Write the health record from the whatsapp, ntfy, webpush, imessage and sms listeners, and from email and matrix if they do not yet, plus an ok record after the listen verb's probe passes and a halted record on a `refused` probe (G01: `$L/channel-whatsapp.ts`, `$L/channel-ntfy.ts`, `$L/channel-webpush.ts`, `$L/channel-imessage.ts`, `$L/channel-sms.ts`, `$B`). Verify: `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts` exits 0.
- [x] T006 Build the `channel link` and `channel listen` help lists from `channelLists()` (G02: `$B`). Verify: `node .skilled/bin/bots.cjs --help | rg -c 'imessage'` prints at least 2.
- [x] T007 Regenerate the golden CLI output and check its diff (G18: `$T/fixtures/golden/cli-plain-output.txt`). Verify: after `BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts`, `git diff -U0 "$BASE" -- "$T/fixtures/golden/cli-plain-output.txt" | rg '^[-+][^-+]' | rg -v '(telegram|slack|signal|whatsapp|discord|ntfy|teams|webpush|imessage|sms|email|matrix|terminal)'` prints nothing, or only rewrapped lines of the two help entries, each named in `goal.md`.
- [x] T008 Replace the hand lists with the registry rule in the schedule doc and the three run assets, and fix the same sentence in the user guide (G03, G04: `$C/schedule.md`, `$C/assets/bots-run-auto.yaml`, `$C/assets/bots-run-confirm.yaml`, `$C/assets/bots-run-presentation.txt`, `$S/USER-GUIDE.md`). Verify: `rg -c 'telegram, slack, signal or whatsapp' $C` prints nothing.
- [x] T009 Make the playbook scenario read the delivery list at runtime and expect `desktop` plus every network channel (G05: `$S/manual-testing-playbook/channels/queue-unknown-not-retried.md`). Verify: `rg -n 'CHANNEL_NAMES|known:' $S/manual-testing-playbook/channels/queue-unknown-not-retried.md` prints the runtime read and no fixed count.
- [x] T010 [P] Fix the operator docs and the command catalog (G06, G07, G08, G09, G16: `.skilled/commands/README.txt`, `$S/SKILL.md`, `$S/README.md`, `$S/skilled-bot-execution/SKILL.md`, `README.md`, `$S/INSTALL-GUIDE.md`, `$S/USER-GUIDE.md`, `$S/graph-metadata.json`). Verify: `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t guard` passes for these sites once T014 exists.
- [x] T011 [P] Fix the channel reference and the architecture surfaces (G10, G11, G12, G13: `$D`, `$S/ARCHITECTURE.md`, `$S/assets/architecture-map.html`, `$L/README.md`, `$L/listener-backoff.ts`). Verify: `rg -n -i 'teams' $S/assets/architecture-map.html` prints the ingress edge, and the guard passes for these sites.
- [x] T012 [P] Fix the feature catalog and the playbook conversation rules (G14, G17: `$S/feature-catalog/feature-catalog.md`, `$S/feature-catalog/operator-loop/messaging-channels.md`, `$S/feature-catalog/operator-loop/run-delivery.md`, `$S/feature-catalog/scheduling/launchd-installer.md`, `$S/feature-catalog/conversations/bot-conversations.md`, `$S/manual-testing-playbook/conversations/channel-non-approver.md`, `$S/manual-testing-playbook/conversations/channel-link-and-reply.md`). Verify: the guard passes for these sites.
- [x] T013 Derive the channel loops in the three tests from the registry, the capability matrix and `CONFIGURED_CHANNELS` (G15: `$T/answer.vitest.ts`, `$T/channel-transports.vitest.ts`, `$T/installer.vitest.ts`). Verify: `npx vitest run --no-coverage tests/answer.vitest.ts tests/channel-transports.vitest.ts tests/installer.vitest.ts` exits 0 with discord, teams, email and matrix cases where their capabilities hold.
- [x] T014 Write the guard test: a table of every help and doc list site from T006 to T012, each with its required set (all network channels or a capability filter) and its exclusions with reasons (`$T/channel-list-alignment.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T015 Prove the guard fails on drift: remove one channel name from one listed site in a scratch copy the test can be pointed at, or add a fake name to `CHANNEL_NAMES` in a fixture (`$T/channel-list-alignment.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t "guard fails"` exits 0, and that case asserts the guard reports the missing name and its site.
- [x] T016 Close the audit ledger: mark every C and N item of the audit closed with its group, or record why not, and leave the 6 refuted items untouched (`goal.md`). Verify: `rg -c '^\| [CN][0-9]+ ' goal.md` prints 53.
- [x] T017 Run the whole runtime suite and the type check (`$R`). Verify: the worker brief bars the whole suite, so the acceptance files, `command-assets.vitest.ts`, `cli-golden-output.vitest.ts` and `npm run typecheck` exited 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
- [x] T018 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: T001 to T017 read `[x]`.
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] Every listener writes health and no listed site misses a channel, shown by AC-001 and AC-004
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [x] CHK-012 [P1] No new hand-written channel list appears in runtime code. Verify: `git diff -U0 "$BASE" -- "$L" "$B" | rg -n "^\+.*'telegram', 'slack'"` prints nothing.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: the conductor ran `channel-conformance.vitest.ts` with the seven acceptance and contract files: 8 files, 493 passed, exit 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] CHK-022 [P1] The golden output changed only in channel-list lines. Verify: the T007 diff check prints nothing beyond the rewrapped lines named in `goal.md`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-025 [P0] Every confirmed and critic-found audit item maps to a closed gap group. Verify: `rg -c '^\| [CN][0-9]+ ' goal.md` prints 53, and no row reads `open`.
- [x] CHK-026 [P1] No refuted item changed. Verify: `git diff --stat "$BASE" -- $S/THIRD-PARTY-NOTICES.md $L/channel-approval.ts $L/channel-setup.ts` prints nothing.
- [x] CHK-027 [P1] Email and matrix are covered. Verify: `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts tests/listener-health-channels.vitest.ts` exits 0 with `email` and `matrix` in `CHANNEL_NAMES`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing.
- [x] CHK-031 [P1] A health record holds no message text or token. Verify: `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts -t "no secret"` exits 0.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [x] CHK-041 [P1] The channel reference names every channel. Verify: `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t reference` exits 0.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep`, `channel-audit.json` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 11 | 11/11 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-21
<!-- /ANCHOR:summary -->

---
