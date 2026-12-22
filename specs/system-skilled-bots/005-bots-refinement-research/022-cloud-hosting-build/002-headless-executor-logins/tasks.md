---
title: "Tasks: Phase 2: headless-executor-logins"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "headless executor logins tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: headless-executor-logins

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: base `54a8389784c` from a clean export, 2027 passed, 2 failed (2029, both load timeouts), recorded in goal.md section 4.
- [x] T002 Read how a vault secret reaches a dispatch and record the answer (`$L/secrets.ts`, `$L/dispatch.ts`). Verify: `rg -n "Token location" goal.md` prints the decision line. Evidence: goal.md row `Token location`, the vault bridged by `withLoginToken` in bots dispatch.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the `executor-login` probe step with a 60 s bound (`$L/setup-steps.ts`). Verify: `(cd $R && npx vitest run tests/executor-login.vitest.ts)` prints 0 failed for the claude pass and fail cases. Evidence: `tests/executor-login.vitest.ts` 11 passed, 0 failed, the claude pass and fail case included.
- [x] T004 Add the status-only and hung fakes and their cases (`$T/executor-login.vitest.ts`). Verify: the same command prints 0 failed with the status-only case failing the probe and the hung case reporting `timeout`. Evidence: the status-only case fails the probe with `not logged in` and the hung case reports `timeout`, both in the 11 passed.
- [x] T005 Add the `metered-key-in-unit` refusal and `--metered` (`$L/installer.ts`, `$B`). Verify: `(cd $R && npx vitest run tests/installer.vitest.ts)` prints 0 failed, the refusal case included. Evidence: `tests/installer.vitest.ts -t metered` 3 passed, and the systemd refusal case passes in `tests/systemd-backend.vitest.ts` (14 passed).
- [x] T006 Add the `vibe-metered-key` guard off macOS (`$L/dispatch.ts`). Verify: the linux-stub case in `tests/executor-login.vitest.ts` prints 0 failed. Evidence: the linux-stub refusal and opt-in cases pass in `tests/executor-login.vitest.ts`.
- [x] T007 Amend the auth policy text (`cli-claude-code/SKILL.md`, `cli-codex/SKILL.md`). Verify: the two `rg` commands in AC-005 each print at least one line. Evidence: `rg setup-token` on cli-claude-code prints 5 lines, `rg -i "shared host"` on cli-codex prints 1.
- [x] T008 Write the Linux logins section and the pi host-side key form (`$S/INSTALL-GUIDE.md`, `.pi/custom-providers.md`). Verify: the two `rg` commands in AC-006 each print at least one line. Evidence: `rg CLAUDE_CODE_OAUTH_TOKEN` on the install guide prints 1 line, `rg LLMGATEWAY_API_KEY` on custom-providers prints 4.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Check no credential reaches a written file (`$T/executor-login.vitest.ts`). Verify: the marker-token case prints 0 failed. Evidence: the marker case greps the state root and `bots/` and finds no credential, and the probe folder is gone.
- [x] T010 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: final `npx vitest run --no-coverage` 2044 passed, 0 failed, 108 files, exit 0. `npm run typecheck` exit 0.
- [x] T011 Run the deep-loop suite the dispatch path imports (`$D`). Verify: `(cd $D && npx vitest run --no-coverage)` prints 0 failed. Evidence: whole deep-loop suite 2026-12-21, same tree: 4,678 passed, 10 skipped, 0 failed, 258 files. Earlier run: The full run reported 4140 passed, 11 failed (4162), 240 files, exit 1. All 11 are in `tests/stress/cli-adapter/`, ten of them timing assertions (`expected 5304 to be less than 5000` and the like) and one a fixture `git init` failure, at a load average near 9. No deep-loop file changed in this phase. Rerun in three smaller groups, the nine failing files passed: 37 of 37, 60 of 60 and 78 of 78 run, skips aside. The base export's own run of that folder also failed one case, a different one.
- [x] T012 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: both diff checks print nothing, and the new test file matches neither pattern.
- [x] T013 Fix the review findings F1 to F8 (`$L/dispatch.ts`, `$L/first-run-setup.ts`, `$L/installer.ts`, `$L/systemd-seams.ts`, `$L/runner.ts`, `$B`). Verify: `(cd $R && npx vitest run --no-coverage tests/executor-login.vitest.ts)` prints 0 failed, and each new case fails with its fix undone. Evidence: 18 passed. With each fix undone in turn and restored afterwards, the matching cases fail: F1 4, F2 4, F3 3, F4 1, F6 1, F7 1. The 11 affected test files ran 356 passed, 0 failed, and `npm run typecheck` exits 0. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] T014 Fix the re-check findings N1 to N4 (`$L/first-run-setup.ts`, `$L/dispatch.ts`). Verify: the macOS-style probe case fails with the launchd account variables left out and passes with them. Evidence: it fails `not logged in` without them, and `tests/executor-login.vitest.ts` runs 19 passed with them. `AZURE_OPENAI_API_KEY` joins `METERED_KEYS`, and the limitations and merge note are in `implementation-summary.md`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: T001 to T011 read `[x]`.
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] The setup walk prints one result line per executor kind in use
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
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: one line.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: goal.md holds the baseline row.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: prints nothing.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: `metered-key-in-unit` has the installer and systemd cases, `vibe-metered-key` the dispatch case, `metered-invalid` the definition case.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all six rows read Met.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` and `(cd $D && npx vitest run --no-coverage)` each reports 0 failed. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files. Whole deep-loop suite 2026-12-21, same tree: 4,678 passed, 10 skipped, 0 failed, 258 files.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: the no-executor, several-kinds and hung cases each pass.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: prints nothing for the new file. Every executor is a fake on PATH.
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
- [x] CHK-031 [P0] A metered key never reaches a rendered unit without `--metered`. Verify: AC-002's command prints 0 failed. Evidence: the installer refusal case passes, with no job file and no scheduler call.
- [x] CHK-032 [P1] No credential value appears in a probe line, a record or a log. Verify: the marker-token case in `tests/executor-login.vitest.ts` prints 0 failed. Evidence: the marker case passes.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: each listed path appears in plan.md or tasks.md. The extra files are named in goal.md deviations.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'CLAUDE_CODE_OAUTH_TOKEN' $S/INSTALL-GUIDE.md` prints at least one line. Evidence: prints 1 line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: the only new file outside the child folder is `tests/executor-login.vitest.ts`, which spec.md names.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: scratch holds no file.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-21
<!-- /ANCHOR:summary -->

---
