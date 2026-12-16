---
title: "Tasks: Phase 5: host-deploy-routine"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "host deploy routine tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: host-deploy-routine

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: the dispatched brief bars the whole suite here, so the baseline is the named files before any edit: `tests/command-assets.vitest.ts` and `tests/cli-golden-output.vitest.ts` gave 11 passed, 0 failed, exit 0; recorded in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the host file path and its atomic write (`$L/state-root.ts`). Verify: `(cd $R && npx vitest run tests/host-deploy.vitest.ts)` prints 0 failed for the write and the no-file default. Evidence: the host file case asserts `<stateRoot>/host.json`, mode 0600, the active hostname default with no file, and the preserved name; `tests/host-deploy.vitest.ts` 9 passed, 0 failed, exit 0.
- [x] T003 Add the drift listing over approvals and skill pins (`$L/host-deploy.ts`). Verify: the listing case prints 0 failed with exactly two drifted bots. Evidence: `listDriftedBots` and the CLI `host redeploy --dry-run --json` case return exactly `def-bot` `definition-drifted` and `skill-bot` `skill-changed`, omitting `clean-bot`; 9 passed, 0 failed.
- [x] T004 Add the reinstall loop (`$L/host-deploy.ts`). Verify: the reinstall case prints 0 failed and the clean bot's record bytes match. Evidence: the reinstall case reinstalls both drifted bots, their scheduled fires complete (2 stub runs), the clean install record bytes compare equal, and the failure case reports one refused reinstall while the other still reinstalls; 9 passed, 0 failed.
- [x] T005 Add the standby gate before any lease (`$L/request-drain.ts`). Verify: the standby case prints 0 failed with no executor start. Evidence: the standby case asserts a scheduled fire and drain return `host-not-active` with 0 stub runs and the request still in the inbox, while a manual run completes; the gate is in `request-drain.ts`, with the scheduled-fire check in `runner.ts` and the scheduled drain check in `installer.ts`; 9 passed, 0 failed.
- [x] T006 Wire `host status`, `host role` and `host redeploy` into the CLI and the child-refused set (`$B`). Verify: `(cd $R && npx vitest run tests/command-assets.vitest.ts)` prints 0 failed. Evidence: `command-assets` 10 passed, 0 failed, with `host` in the CLI-only record; `host-deploy` asserts status/role and all three host forms refused `child-write-refused`; `cli-golden-output` 1 passed after 11 `host` help lines were added to the `help all` block.
- [x] T007 Write the deploy routine and the one-active-host rule (`$S/INSTALL-GUIDE.md`, `$S/USER-GUIDE.md`). Verify: `rg -n "host redeploy" $S/INSTALL-GUIDE.md $S/USER-GUIDE.md` prints at least two lines. Evidence: prints 3 lines (2 in `INSTALL-GUIDE.md`, 1 in `USER-GUIDE.md`).
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Check the host file stays out of git (`$T/host-deploy.vitest.ts`). Verify: the git status case prints 0 failed. Evidence: after `bots host role standby`, the host file sits at `<stateRoot>/host.json` outside the checkout and `git -C <checkout> status --short` prints nothing; 9 passed, 0 failed.
- [x] T009 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: whole suite not run in this dispatched worktree per the brief; the named files `host-deploy`, `command-assets` and `cli-golden-output` gave 20 passed, 0 failed, exit 0, and `npm run typecheck` exited 0.
- [x] T010 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: over the changed code (`bots.cjs` and `runtime/lib`) both commands print nothing. Whole-diff matches are only the phase docs' own checklist lines (including this regex line), not code comments or executor arguments.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] A standby host starts no executor for a scheduled fire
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: prints 6.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: prints `79:## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: predecessor 004 is complete, and `goal.md` section 4 holds the named-files `Baseline` row (11 passed) with the whole-suite bar noted.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: exit 0, no output.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: over the changed code paths it prints nothing; no new code comment carries an ephemeral label. Whole-diff matches are only the phase checklist and acceptance-table rows.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: `host-not-active` is in `REFUSAL_CAUSES` and tested for a runner refusal record, the drain result, the CLI scheduled fire and the CLI drain; usage refusals for `host` are covered by the parse paths.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: over the changed code (`bots.cjs` and `runtime/lib`) it prints nothing; the only whole-diff match is this checklist line's own regex text.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all six rows read `Met`.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: whole suite deferred to the coordinator per the brief; the named files `host-deploy.vitest.ts`, `command-assets.vitest.ts` and `cli-golden-output.vitest.ts` gave 20 passed, 0 failed, exit 0.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: empty input (no installed bots: JSON empty list and prose prints nothing, exit 0), maximum input (alpha and beta both drifted, each listed and reinstalled in one run), and failure path (no host file reads active with the machine hostname), plus a refused reinstall reported while the other reinstalls; 9 passed, 0 failed.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: over the new test file it finds nothing; every scheduler and executor is a local fake or stub and every world is under a temp folder.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: prints nothing.
- [x] CHK-031 [P0] A bot run cannot change the host role or redeploy. Verify: a child-run case calling `bots host role standby` is refused and prints 0 failed. Evidence: the host verb case starts the CLI with `AI_SESSION_CHILD=1` for `host role standby`, `host redeploy` and `host status`, each exits 2 with `child-write-refused` and writes no host file; 9 passed, 0 failed.
- [x] CHK-032 [P1] The host file is mode 0600 under the state root. Verify: the host file mode case prints 0 failed. Evidence: `statSync(hostFile(stateRoot)).mode & 0o777` equals `0o600` in both the library and CLI cases; 9 passed, 0 failed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every path in the Files to Change table appears in `tasks.md`; the two extra touched lib files (`runner.ts`, `installer.ts`) are named in T005, `goal.md` and `implementation-summary.md` as a deviation.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'host redeploy' $S/INSTALL-GUIDE.md` prints at least one line. Evidence: prints 2 lines in `INSTALL-GUIDE.md` section 6, and 1 line in `USER-GUIDE.md` section 5.8.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only `.skilled/bin/bots.cjs`, the runtime lib/test/golden/README paths, the two guides, and this phase's docs; no new file outside them or `scratch/`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` prints only `scratch/.gitkeep`.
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
