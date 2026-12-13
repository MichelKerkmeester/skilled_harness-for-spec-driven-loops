---
title: "Tasks: Phase 7: push-and-pr-step"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "push and pr step tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: push-and-pr-step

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: the builder brief bars the whole suite here, so the baseline is the eight files this change reaches: 297 passed (297), recorded in `goal.md` section 4.
- [x] T002 Add a bare-remote fixture to the runner support world (`$T/runner-support.ts`). Verify: a smoke case clones and pushes to the bare remote without the step and prints 0 failed. Evidence: the bare-remote fixture lives in `tests/pull-request.vitest.ts` (`bareRemote`, `prWorld`) rather than `runner-support.ts`, so no shared support file changed; every push case pushes to it and printed 0 failed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the `deliver: pull-request` field and its validation (`$L/definition.ts`). Verify: `(cd $R && npx vitest run tests/definition.vitest.ts)` prints 0 failed with the new field. Evidence: "deliver key" cases in `tests/definition.vitest.ts`: 2 passed; the file passed in the final targeted run.
- [x] T004 Add the push with the per-command helper and the protected-branch refusal (`$L/pull-request.ts`). Verify: `(cd $R && npx vitest run tests/pull-request.vitest.ts)` prints 0 failed for the push and protected cases. Evidence: the protected-branch, rejected-push and config-refused cases passed in `tests/pull-request.vitest.ts`.
- [x] T005 Add create-or-update against the pulls endpoint (`$L/pull-request.ts`). Verify: the open and update cases print 0 failed. Evidence: the open case (one create call) and the update case (no second create) passed.
- [x] T006 Call the step after the executor exits (`$L/runner.ts`). Verify: the no-commit case prints 0 failed and `tests/runner.vitest.ts` prints 0 failed. Evidence: the no-commit case passed and `tests/runner.vitest.ts` passed unchanged in the final targeted run.
- [x] T007 Add the link to the delivery message and document the opt-in (`$L/delivery.ts`, `$S/USER-GUIDE.md`). Verify: the delivery case prints 0 failed and `rg -n "deliver: pull-request" $S/USER-GUIDE.md` prints a line. Evidence: the chat delivery case passed; `rg -n "deliver: pull-request" USER-GUIDE.md` prints lines 2713 and 2774.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Check the remote URL is unchanged and token-free (`$T/pull-request.vitest.ts`). Verify: the remote URL case prints 0 failed. Evidence: "leaves the remote URL as it was and writes no credential or token into the checkout config" passed.
- [x] T009 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: whole suite left to the coordinator's merge gate per the builder brief; the eleven targeted files printed 368 passed (368), 0 failed after the second review round; after the fifth round the named set (`pull-request`, `runner`, `runner-kill`, `github-app`, `bot-check`, `delivery`, `request-queue`, `routine-state`) printed 335 passed (335), and `npm run typecheck` exited 0.
- [x] T010 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: CHK-013 prints nothing; CHK-011 prints only `'X-GitHub-Api-Version': '2022-11-28'`, GitHub's API version date.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] The step never force-pushes and never pushes a protected branch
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: `rg -c '^\| REQ-' spec.md` prints 7.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: one `## 4. IMPLEMENTATION PHASES` line.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: `goal.md` section 4 holds the Baseline row.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: one match, the GitHub API version date `2022-11-28`, not a spec label.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: each new refusal has a case: `push-protected-branch`, `push-config-refused`, `push-failed`, `pr-api-failed`, `no-commits`, and the five definition refusals.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all seven rows read `Met`.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: the eleven targeted files 368 passed (368), 0 failed after the second review round, and the eight-file named set 335 passed (335) after the fifth; the whole suite is the coordinator's merge gate per the builder brief.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: no commits, a rejected non-fast-forward push and a refused create call each have a case, all passed.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: every API call in the new tests goes to the loopback fake's `apiBase`, and every push to a local bare repository.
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
- [x] CHK-031 [P0] The push never targets a protected branch. Verify: AC-003's case prints 0 failed. Evidence: AC-003's case passed.
- [x] CHK-032 [P1] No credential config is written to the worktree. Verify: `git -C <fixture worktree> config --list` holds no `credential.` key after the step, asserted in the test. Evidence: the remote URL case asserts no `credential.` key in `git config --list`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: the six paths of spec.md appear in tasks.md; `run-record.ts` is the one added file, noted in `goal.md`.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'deliver: pull-request' $S/USER-GUIDE.md` prints at least one line. Evidence: lines 2713 and 2774 of USER-GUIDE.md.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the changed and created files named in `implementation-summary.md` and this folder's docs.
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

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
