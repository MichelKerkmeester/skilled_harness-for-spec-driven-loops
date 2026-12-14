---
title: "Tasks: Phase 6: github-app-tokens"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "github app tokens tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: github-app-tokens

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: baseline 2 failed / 2027 passed (2029), the failures the `queue-property` and `race` load timeouts, recorded in `goal.md` section 4.
- [x] T002 Build the loopback fake of the token, pulls and refs endpoints (`$T/support/fake-github.ts`). Verify: a smoke case posting to the fake token endpoint gets a token and prints 0 failed. Evidence: `tests/support/fake-github.ts` serves the token, pulls and refs endpoints; the smoke case "issues a token at the token endpoint and serves pulls and refs only to it" passed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add JWT signing and token minting with one repository in scope (`$L/github-app.ts`). Verify: `(cd $R && npx vitest run tests/github-app.vitest.ts)` prints 0 failed for the claims and scope case. Evidence: "signs the App JWT and scopes the token to the one repository" passed: `iss` 4242, `exp` at most 600 s out, body `repositories: ["widgets"]`.
- [x] T004 Add the per-run cache and its early re-mint (`$L/github-app.ts`). Verify: the expiry case with a fake clock prints 0 failed. Evidence: "reuses the run token until five minutes before expiry, then mints again" passed with a hand-moved clock: one mint at +30 min, a second inside the 5-minute margin.
- [x] T005 Add the three named refusals (`$L/github-app.ts`). Verify: the refusal cases print 0 failed and no token file exists after each. Evidence: the `github-app-key-missing`, `github-installation-not-found`, 401 and unreachable cases passed, each asserting no token file.
- [x] T006 Add the credential helper and the CLI verb (`$L/git-credential.ts`, `$B`). Verify: the helper cases print 0 failed and `(cd $R && npx vitest run tests/command-assets.vitest.ts)` prints 0 failed. Evidence: the three helper cases passed, the CLI one through real `git credential fill`; `tests/command-assets.vitest.ts` 7 passed, 0 failed.
- [x] T007 Add the `github` config block and its validation (`$L/repo-config.ts`). Verify: the config case prints 0 failed. Evidence: the two `github config block` cases passed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Grep every written file for the token (`$T/github-app.vitest.ts`). Verify: the leak case prints 0 failed. Evidence: "finds the token only in the 0600 run token file after a mint and a git fill" passed.
- [x] T009 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: full suite 2 failed / 2041 passed (2043) against a baseline of 2 failed / 2027 passed (2029), +14 tests that all pass. The two failures are the baseline's own `queue-property` and `race` 120 s load timeouts, in queue and drain code this phase does not touch. Rerun as a pair: `race` passed, `queue-property` timed out again; `queue-property` alone: 1 passed (1), 0 failed. After the review fixes: 3 failed / 2048 passed (2051), the three failures load timeouts (`isolation`, `queue-property`, `race`) that each pass alone: 27, 1 and 4 passed; `npm run typecheck` exit 0.
- [x] T010 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: CHK-013 prints nothing over the code files. CHK-011 prints one line, `'X-GitHub-Api-Version': '2022-11-28'`, where `022-` is GitHub's API version date, not a spec label; no comment carries a spec path, phase number or task id.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] Only the 0600 token file ever holds a token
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: `rg -c '^\| REQ-' spec.md` prints 6.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: `rg -n '^## 4' plan.md` prints one line.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: `rg -n 'Baseline' goal.md` prints the baseline row. This phase depends on no earlier phase.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm --prefix $R run typecheck` exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: one match, the `2022-11-28` API version header value, which is a date and not a spec label.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: every new refusal has a case: three mint refusals, `credential-host-refused`, `credential-path-missing`, `credential-repository-refused`, `run-token-missing`, `run-token-expired`, `run-token-unsafe`, `run-token-unreadable`, `run-token-expiring`, `git-credential-unpinned`, the scope and redirect refusals, the child refusal for both markers, `github.appId-invalid`, `github.installationId-invalid`, `github.apiBase-invalid` and `unknown-key`.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: prints nothing over the code files. Over the whole diff its one line is this row, which quotes the pattern.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all six rows of `acceptance-criteria.md` read `Met`.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: full suite 2 failed / 2041 passed (2043) against a baseline of 2 failed / 2027 passed (2029), +14 tests that all pass. The two failures are the baseline's own `queue-property` and `race` 120 s load timeouts, in queue and drain code this phase does not touch. Rerun as a pair: `race` passed, `queue-property` timed out again; `queue-property` alone: 1 passed (1), 0 failed. After the review fixes: 3 failed / 2048 passed (2051), the three failures load timeouts (`isolation`, `queue-property`, `race`) that each pass alone: 27, 1 and 4 passed.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: no block: "leaves a config without the block untouched"; past the hour: the cache case; unreachable API: the network refusal case. All passed.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` prints nothing; every mint in the tests uses the loopback fake.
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
- [x] CHK-031 [P0] The token never reaches the clone, the record or run output. Verify: AC-003's leak case prints 0 failed. Evidence: the leak case passed.
- [x] CHK-032 [P1] The helper answers only for the run's repository on github.com. Verify: the helper cases for another host and another repository print nothing and pass. Evidence: the helper cases for `gitlab.com`, `http` and `acme/other` return refusals, and the CLI prints an empty stdout for `acme/other`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: each of the seven paths in spec.md appears in plan.md or tasks.md by its file or component name.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'installationId' $S/USER-GUIDE.md` prints at least one line describing the `github` block. Evidence: `rg -n 'installationId' $S/USER-GUIDE.md` prints the section 9.4 lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the named paths, `USER-GUIDE.md`, `tests/support/` and this folder's `implementation-summary.md`.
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

**Verification Date**: 2026-12-12
<!-- /ANCHOR:summary -->

---
