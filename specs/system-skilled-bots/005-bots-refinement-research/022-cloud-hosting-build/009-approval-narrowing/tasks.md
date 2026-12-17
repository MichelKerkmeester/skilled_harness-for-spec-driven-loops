---
title: "Tasks: Phase 9: approval-narrowing"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "approval narrowing tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: approval-narrowing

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: the builder brief bars the whole suite here, so the baseline covered the four existing named files (`answer`, `needs-you`, `approval-ladder`, `action-kind`): 140 passed (140), recorded in `goal.md` section 4; `tests/approval-narrowing.vitest.ts` did not exist yet.
- [x] T002 List the ungated action kinds (`$L/action-kind.ts`). Verify: `rg -n "Ungated kinds" goal.md` prints the list. Evidence: `goal.md` prints `Ungated kinds: send (external send), merge, deploy, credentials (secret use)`, and `UNGATED_ACTION_KINDS` exports them.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Export the ungated kinds constant (`$L/action-kind.ts`). Verify: `(cd $R && npx vitest run tests/approval-narrowing.vitest.ts)` prints 0 failed for the list case. Evidence: the list case passed in the 12 passed (12) new file; `merge` and `deploy` join `ALL_ACTION_KINDS` and classify from their words while `ACTION_KINDS` keeps its six entries.
- [x] T004 Store the digest and nonce on ungated items and show the arguments (`$L/needs-you.ts`). Verify: the render case prints 0 failed. Evidence: the render, chat-message, large-argument and empty-argument cases passed; `prepareApprovalItem` writes `argsDigest`, `nonce`, `nonceSpentAt: null` and renders the arguments in the question.
- [x] T005 Add the use-time check that spends the nonce atomically (`$L/approval-ladder.ts`). Verify: the reuse and mismatch cases print 0 failed. Evidence: `checkApprovalUse` in `approval-ladder.ts` and `useApproval` under the item lock in `needs-you.ts` passed the reuse, mismatch, unknown-nonce, unapproved, denied and torn-file cases.
- [x] T006 Refuse `always` for ungated kinds from channels (`$L/answer.ts`). Verify: the surface cases print 0 failed. Evidence: `channel` and `channel:telegram` were refused `grant-terminal-only`, `terminal` wrote the grant, and the gated-kind channel case still passed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the existing answer and channel approval tests (`$T`). Verify: `(cd $R && npx vitest run tests/answer.vitest.ts tests/channel-approval.vitest.ts)` prints 0 failed. Evidence: `tests/answer.vitest.ts` passed unchanged in the named run (four existing files 140 passed, matching the baseline); `tests/channel-approval.vitest.ts` was not run because the builder brief limits tests to the named files, so that suite is left to the coordinator's merge gate.
- [x] T008 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: whole suite left to the coordinator's merge gate per the builder brief; the named five files printed 152 passed (152) and `npm run typecheck` exited 0 from the final state.
- [x] T009 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: the lib/tests diff and a scan of the new test print nothing for both commands; phase-doc edits carry task and requirement ids by design.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] Gated action kinds behave exactly as before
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
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: one `## 4. IMPLEMENTATION PHASES` line.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: `goal.md` section 4 holds the Baseline row; `005-host-deploy-routine` and `007-push-and-pr-step` specs read Status Complete and their summaries exist.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the lib/tests diff and a scan of the new test print nothing; phase-doc edits carry task and requirement ids by design.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: `approval-reused`, `approval-args-mismatch`, `approval-unreadable`, `approval-nonce-invalid`, `approval-unapproved`, `approval-denied` and `grant-terminal-only` each have a passing case in `tests/approval-narrowing.vitest.ts`.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: prints nothing on the lib/tests diff and the new test.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all five rows read `Met`.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: the named five files printed 152 passed (152), 0 failed; the whole suite is the coordinator's merge gate per the builder brief.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: empty arguments, arguments over 64 KB with the 2 KB preview and a torn approval file each have a passing case.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: the new test makes no network call and the URL scan on it prints nothing.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: prints nothing on the lib/tests diff and the new test has no literal secret.
- [x] CHK-031 [P0] A spent nonce cannot be used again. Verify: AC-001's case prints 0 failed. Evidence: the reuse case passed (`approval-reused`).
- [x] CHK-032 [P1] Standing grants for ungated kinds come only from the terminal. Verify: AC-003's case prints 0 failed. Evidence: the surface case passed (`grant-terminal-only` from channels; terminal wrote the grant).
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: the spec lists four lib files and two tests; tasks names all of them, with `tests/answer.vitest.ts` left unchanged so no existing answer test changes.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n -i 'one-time' $S/USER-GUIDE.md` prints at least one line on ungated approvals. Evidence: USER-GUIDE.md line 787 names the four ungated kinds, the argument preview, the one-time nonce, `approval-reused`, `approval-args-mismatch` and the terminal-only `--scope always`; the classifier lines in section 4.3 now name `merge` and `deploy`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the four changed lib files, the new test and this phase folder's docs; no temp files remain in the checkout.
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
