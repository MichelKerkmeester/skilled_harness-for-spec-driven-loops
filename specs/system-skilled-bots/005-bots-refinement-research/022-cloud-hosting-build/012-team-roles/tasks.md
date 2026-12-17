---
title: "Tasks: Phase 12: team-roles"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "team roles tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 12: team-roles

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-deep-loop/runtime`. Run every verify command from the worktree root with these set; a `npx vitest` command runs from `$R`, or from `$D` where the task names it. No task calls a real vendor account, a real GitHub App or a real VM: every external surface is a fake on loopback or a stub binary placed first on `PATH`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: the worker-named baseline `npx vitest run --no-coverage tests/channel-link.vitest.ts tests/approval.vitest.ts tests/answer.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts` printed `Test Files 5 passed (5)`, `Tests 121 passed (121)`, 0 failed, exit 0, recorded in `goal.md` section 4 as `Baseline`; the worker did not run the whole suite and no pre-edit whole-suite count was taken. Conductor whole-suite run after the build, worktree HEAD `5c64308c0ec`: `(cd $R && npx vitest run --no-coverage)` printed `Test Files 136 passed (136)`, `Tests 3294 passed | 1 skipped (3295)`, 0 failed, exit 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add roster schema 2 with the schema 1 default (`$L/channel-link.ts`). Verify: `(cd $R && npx vitest run tests/team-roles.vitest.ts)` prints 0 failed for the schema 1 case. Evidence: `npx vitest run tests/team-roles.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 11 passed (11)`, 0 failed, exit 0; includes the schema 1 permissive case, schema 2 per-kind refusal, owner fallback on an empty or absent kind list, 50 approvers, torn roster `roster-unreadable`, and the unknown-bot warning case.
- [x] T003 Call the per-kind check from the answer path (`$L/answer.ts`). Verify: the bob and alice cases print 0 failed. Evidence: `tests/team-roles.vitest.ts` 11 passed includes bob refused `not-approver-for-kind` with the item left open and alice accepted; `tests/answer.vitest.ts` passed in the combined named run.
- [x] T004 Record `approvedByActor` on every approval (`$L/approval.ts`). Verify: the actor cases and `tests/approval.vitest.ts` print 0 failed. Evidence: actor cases cover install, enable, manual-run with `--as`, direct approval with an explicit actor, and an older file without the field; `npx vitest run tests/approval.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 13 passed (13)`, 0 failed, exit 0.
- [x] T005 Read executor credentials from the owner's namespace (`$L/secrets.ts`, `$L/dispatch.ts`). Verify: the owner key case prints 0 failed. Evidence: `tests/team-roles.vitest.ts` owner case stores alice, bob and shared tokens, proves alice's run gets only alice's token, removes alice's token and gets refused `owner-credential-missing` with no child started, and proves a schema 1 roster still uses the shared vault; 11 passed, 0 failed.
- [x] T006 Document team roles (`$S/USER-GUIDE.md`). Verify: the AC-005 command prints a line. Evidence: `rg -n -i 'approvers' .skilled/skills/system-skilled-bots/USER-GUIDE.md` printed 3 matching lines (1641, 1643, 1653) describing owners, per-kind approvers, the owner fallback, approval actors and per-owner keys.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the existing roster, approval and answer suites (`$T`). Verify: `(cd $R && npx vitest run tests/channel-link.vitest.ts tests/approval.vitest.ts tests/answer.vitest.ts)` prints 0 failed. Evidence: the combined named run covering those three plus `team-roles`, `command-assets` and `cli-golden-output` printed `Test Files 6 passed (6)`, `Tests 132 passed (132)`, 0 failed, exit 0; individually `npx vitest run tests/channel-link.vitest.ts` printed 17 passed, 0 failed, exit 0 and `npx vitest run tests/approval.vitest.ts` printed 13 passed, 0 failed, exit 0.
- [x] T008 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: worker-scoped gate of all named files `npx vitest run tests/team-roles.vitest.ts tests/channel-link.vitest.ts tests/approval.vitest.ts tests/answer.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts --no-coverage` printed `Test Files 6 passed (6)`, `Tests 132 passed (132)`, 0 failed, exit 0; `npm run typecheck` in `$R` exited 0 with no diagnostics. Conductor whole-suite run after the build, worktree HEAD `5c64308c0ec`: `(cd $R && npx vitest run --no-coverage)` printed `Test Files 136 passed (136)`, `Tests 3294 passed | 1 skipped (3295)`, 0 failed, exit 0.
- [x] T009 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` matched only modified checklist lines in `tasks.md` that quote the rule itself, with no runtime, CLI, guide or test change matching; `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` matched only template-required labels in packet docs, with no runtime, CLI, guide or test change matching; the untracked `tests/team-roles.vitest.ts` grepped directly printed nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] A schema 1 roster behaves exactly as before

### Files Changed

| File Path | Action | Evidence |
|-----------|--------|----------|
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts` | Modified | Roster schema 2 parser, per-kind approver check, owner helpers, torn-roster refusal, roster warnings |
| `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts` | Modified | Per-kind check in the answer path, `not-approver-for-kind`, `roster-unreadable` |
| `.skilled/skills/system-skilled-bots/runtime/lib/approval.ts` | Modified | `approvedByActor` written on every approval; older files still read |
| `.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts` | Modified | Per-owner vault namespace folders and read/write options |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | `withOwnerLoginToken` reads the owner namespace and refuses `owner-credential-missing` |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Passes the bot id to owner credential lookup; records manual-run actor on approval |
| `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts` | Modified | Passes the resolved operator as the install and enable approval actor |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-context.ts` | Modified | `owner-credential-missing` refusal cause |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-ntfy.ts` | Modified | Fails closed on a `roster-unreadable` check |
| `.skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts` | Created | 11 cases for schema 1 default, schema 2 per-kind approvers, edge cases, approval actors and owner credentials |
| `.skilled/bin/bots.cjs` | Modified | `bots channel --check` reads the roster and warns about unknown bot entries |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Team roles, schema 2 shape, approvers, approval actor and per-owner keys |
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: `rg -c '^\| REQ-' spec.md` printed `5`.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: `rg -n '^## 4' plan.md` printed `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: the 002 and 009 runtime code is present in this worktree (approval-narrowing suite passed in the worker run) and `rg -n 'Baseline' goal.md` prints the named-file baseline row (121 passed).
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` in `$R` exited 0 with no diagnostics.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the command printed nothing on runtime, CLI and guide changes; the new untracked `tests/team-roles.vitest.ts` was grepped directly and printed nothing. Packet-doc evidence rows carry only the required template labels, not code comments.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: `not-approver-for-kind` (bob and 50-approver cases), `roster-unreadable` (torn roster case), `owner-credential-missing` (missing owner credential case), and the `not-approver-for-kind` CLI/answer refusals all have passing tests in `tests/team-roles.vitest.ts`.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: the command matched only the modified `tasks.md` checklist lines that quote the rule itself; no runtime, CLI, guide or test change matches, and the new test file was grepped directly with no match.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all five rows marked `Met` with observed commands recorded in `acceptance-criteria.md`.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: worker-scoped named run `team-roles`, `channel-link`, `approval`, `answer`, `command-assets`, `cli-golden-output` printed `Test Files 6 passed (6)`, `Tests 132 passed (132)`, 0 failed, exit 0; Conductor whole-suite run after the build, worktree HEAD `5c64308c0ec`: `(cd $R && npx vitest run --no-coverage)` printed `Test Files 136 passed (136)`, `Tests 3294 passed | 1 skipped (3295)`, 0 failed, exit 0.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: empty approver list falls back to the bot owner, fifty approvers are checked and an unlisted member is refused, and an unknown bot entry warns and is ignored in `bots channel --check`; all in `tests/team-roles.vitest.ts` (11 passed, 0 failed).
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: the new `team-roles.vitest.ts` has no such URL and calls no network or real host; the only matches under `$T` are pre-existing `egress.vitest.ts` allowlist literals and `cloud-spike.vitest.ts`'s fake base URL.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: the command printed nothing, exit 1; the new test file was grepped directly with no match.
- [x] CHK-031 [P0] Only listed approvers answer a kind once schema 2 is set. Verify: AC-001's case prints 0 failed. Evidence: schema 2 bob is refused `not-approver-for-kind` while alice is accepted; `tests/team-roles.vitest.ts` 11 passed, 0 failed.
- [x] CHK-032 [P1] A bot's run reads only its owner's credentials. Verify: AC-004's case prints 0 failed. Evidence: `tests/team-roles.vitest.ts` owner case proves alice's run gets only alice's token, not the shared or bob token, and a missing alice credential refuses `owner-credential-missing` with no child started.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: the Files Changed table in this file lists every spec path verbatim plus the supporting `dispatch.ts`, `runner.ts`, `installer.ts`, `run-context.ts`, `channel-ntfy.ts` and `bots.cjs` changes.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n -i 'approvers' $S/USER-GUIDE.md` prints at least one line. Evidence: printed 3 matching lines (1641, 1643, 1653), exit 0.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only modified runtime libs, `.skilled/bin/bots.cjs`, `USER-GUIDE.md`, new `tests/team-roles.vitest.ts` and the phase docs to be filled.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/012-team-roles/scratch -type f` printed only `.../scratch/.gitkeep`; no scratch file was created and temp folders were removed by `cleanupTemp`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
