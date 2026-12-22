---
title: "Tasks: Phase 8: vendor-sandbox-delegate"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "vendor sandbox delegate tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: vendor-sandbox-delegate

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: the builder brief reserves the whole bots suite for the coordinator's merge gate, so the baseline before any edit is the named-file set: `tests/delegate.vitest.ts` and `tests/event-intake.vitest.ts` printed 14 failed / 46 passed (60), exit 1, with the 12 delegate cases failing before implementation. Recorded in `goal.md` section 4 as `Baseline`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the `executor.delegate` field and the `delegate.enabled` switch (`$L/definition.ts`, `$L/repo-config.ts`). Verify: the disabled case in `tests/delegate.vitest.ts` prints 0 failed. Evidence: "disabled: refuses delegate-disabled and starts no vendor binary when the switch is absent or false" passed, and the definition/switch cases passed; `tests/delegate.vitest.ts` 13 passed (13), exit 0.
- [x] T003 Move the 001 adapters into `delegate.ts` with polling and end states (`$L/delegate.ts`). Verify: `(cd $R && npx vitest run tests/delegate.vitest.ts)` prints 0 failed for both vendors. Evidence: `tests/delegate.vitest.ts` 13 passed (13), exit 0; the claude-cloud and codex-cloud cases both passed and recorded the vendor id, URL and branch, with `pr: pending`.
- [x] T004 Route a delegated bot from dispatch and release the lease on every path (`$L/dispatch.ts`, `$L/runner.ts`). Verify: the timeout case prints 0 failed with the lease free. Evidence: the claude, codex and fake-clock timeout cases passed; `leases(world)` is empty after each timeout and after both vendor happy paths.
- [x] T005 Map a pull_request event to the delegated run by branch (`$L/event-intake.ts`). Verify: `(cd $R && npx vitest run tests/event-intake.vitest.ts)` prints 0 failed. Evidence: `tests/event-intake.vitest.ts` 48 passed (48), exit 0; the matching-branch case updated only its delegated run with the URL, and the unmatched case changed no run.
- [x] T006 Document delegation, its switch and which bots suit it (`$S/USER-GUIDE.md`). Verify: `rg -n "delegate.enabled" $S/USER-GUIDE.md` prints a line. Evidence: section 9.6 names `delegate.enabled`, the two vendors, the limits and which PR-only bots suit it; the command prints the section lines.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Assert each vendor argv (`$T/delegate.vitest.ts`). Verify: the argv case prints 0 failed. Evidence: both argv cases passed: `claude --cloud=<task> --output-format json` and `codex exec --cloud --env=env-fake -- <task>`, with no bypass flag, no foreign provider and no GitHub credential or helper in the child environment.
- [x] T008 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: named acceptance files: `tests/delegate.vitest.ts` 13 passed (13), `tests/event-intake.vitest.ts` 48 passed (48), `tests/runner.vitest.ts` 98 passed (98), `tests/command-assets.vitest.ts` and `tests/cli-golden-output.vitest.ts` 11 passed (11), all 0 failed and exit 0; `npm --prefix $R run typecheck` exit 0. The golden help output needed no change. The builder brief left the whole bots suite to the coordinator. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] T009 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: over the changed code, guide and untracked `delegate.ts`, `delegate.vitest.ts` and copied fakes both commands print nothing (rg exit 1). Over the whole tracked diff, CHK-011 matches only the phase docs' own paths, session id and REQ rows, and CHK-013 matches only the CHK-013 checklist row itself, which quotes its pattern.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] Delegation is off unless `delegate.enabled` is true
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
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: prints the `## 4. IMPLEMENTATION PHASES` line.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: prints the Baseline row in goal.md section 4.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: over the changed code and guide, and over the new untracked files scanned directly, it prints nothing (rg exit 1). Over the whole tracked diff it matches only the phase docs' own folder paths, the `build-022-008` session id and the acceptance REQ rows, none in a code comment.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: `delegate-invalid`, `executor-invalid`, `delegate.enabled-invalid`, config `delegate-invalid`/`unknown-key`, `delegate-disabled` and `delegate-unavailable` each have a delegate test case; all passed.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: over the changed code and guide, and over the new untracked files scanned directly, it prints nothing (rg exit 1). Over the whole tracked diff the only match is this checklist row, which quotes the pattern itself.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all seven rows read `Met`.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: the five named files passed: `tests/delegate.vitest.ts` 13 passed (13), `tests/event-intake.vitest.ts` 48 passed (48), `tests/runner.vitest.ts` 98 passed (98), `tests/command-assets.vitest.ts` and `tests/cli-golden-output.vitest.ts` 11 passed (11), 0 failed, exit 0. `npm run typecheck` exit 0. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: no pull request event -> `pr: pending` in the claude-cloud happy case; two runs of one bot -> the lease-held case; missing vendor CLI -> `delegate-unavailable` with the lease free. All passed.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: every delegated run uses the copied 001 fakes first on PATH and no test opens a network connection; the new test files hold none of those vendor API URLs.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: prints nothing over the tracked diff; the new test constructs its fake token values at run time and a direct scan also prints nothing.
- [x] CHK-031 [P0] No GitHub credential is handed to a vendor. Verify: the argv and env case asserts no token or helper reaches the vendor command and prints 0 failed. Evidence: both argv/env cases passed with planted `GITHUB_TOKEN`, `GH_TOKEN`, `GIT_ASKPASS`, `SKILLED_BOT_SECRET_DEMO`, `BOTS_SPIKE_ROUTINE_TOKEN`, `SKILLED_BOT_RUN_ID` and `AI_SESSION_CHILD`, all absent in the probe child's environment.
- [x] CHK-032 [P1] GPT is reached only through Codex on the OpenAI provider. Verify: the codex argv case asserts no provider flag other than OpenAI and prints 0 failed. Evidence: the codex argv case passed: `exec --cloud --env=env-fake -- <task>`, with no provider/model/DevPass flag and no retired `cloud` subcommand.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: each of the seven paths in spec.md appears in plan.md or tasks.md; the extra runtime files `repo-config.ts`, `posture.ts`, `run-context.ts`, `run-record.ts` and `runner.ts` are noted in `implementation-summary.md`.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'delegate.enabled' $S/USER-GUIDE.md` prints at least one line. Evidence: section 9.6 documents `delegate.enabled`, both delegate values, the switch being off by default, polling, the record evidence and the PR mapping.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the named runtime files, the USER-GUIDE change and this phase's docs and fixtures; no temp output remains.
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
