---
title: "Tasks: Phase 15: own-run-sandboxes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "own run sandboxes tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 15: own-run-sandboxes

<!-- SPECKIT_LEVEL: 3 -->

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: goal log row `Baseline`: whole suite recorded at `7ab50d2a19a`, which lacks this phase: 3,462 passed, 1 skipped, 0 failed. It was not run by this phase's builder.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the provider interface and the local fake (`$L/sandbox.ts`, `$L/sandbox-fake.ts`). Verify: `(cd $R && npx vitest run tests/sandbox.vitest.ts)` prints 0 failed for the create and destroy cases. Observed: named sandbox files 2 passed, 32 tests passed, 0 failed, exit 0; fake provider create/upload/exec/download/destroy cases passed.
- [x] T003 Add the sandboxed dispatch path with run-scoped tokens only (`$L/sandbox.ts`, `$L/dispatch.ts`). Verify: the end-to-end and isolation cases print 0 failed. Observed: end-to-end pull request push, empty-input, absent-provider, gateway token, isolation, egress refusal, stdout/onSpawn/onActivity and every supported executor kind cases passed in the same 32-test run.
- [x] T004 Destroy on every path and bound by duration (`$L/sandbox.ts`). Verify: the destroy and bound cases print 0 failed. Observed: provider create failure, disk limit, non-zero exit, provider throws, abort, fake-clock timeout, budget-bound timeout, E2B bound abort, create-time bound abort, destroy retry and sandbox-leaked cases passed in the same run.
- [x] T005 Add the E2B and Daytona adapters and the `sandbox` config block (`$L/sandbox-e2b.ts`, `$L/sandbox-daytona.ts`, `$L/repo-config.ts`). Verify: `(cd $R && npx vitest run tests/sandbox-adapters.vitest.ts)` prints 0 failed. Observed: adapter and config cases passed in the same 32-test run (2 files passed, 0 failed, exit 0).
- [x] T006 Document the sandboxed path and its trust boundary (`$S/ARCHITECTURE.md`). Verify: the CHK-123 command prints the heading. Observed: `rg -n -i 'sandbox' $S/ARCHITECTURE.md` printed line 506 `### Own per-run sandboxes`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
- [x] T008 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Observed on the runtime and architecture diff before packet-doc edits: both `git diff -U0 | rg` commands printed nothing, exit 0; final packet-doc additions carry task and requirement ids and the check text itself, not code comments.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: T001 to T007 read `[x]`.
- [x] No `[B]` blocked tasks remaining — observed: no task carries `[B]`.
- [x] Every row of `acceptance-criteria.md` reads `Met` — observed: all six rows read `Met`; named sandbox files passed 32 tests and `tests/runner.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts` passed 185 tests, 0 failed, exit 0.
- [x] No sandbox outlives its run in any test — observed: every sandbox test asserts the fake sandbox root is empty and every named test passed.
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Observed: printed 6.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Observed: printed line 80 `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: 007, 011 and 014 are merged and the goal log holds the `Baseline` row.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Observed: `npm run typecheck` in `$R` exit 0 on the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Observed on the runtime and architecture diff before packet-doc edits: printed nothing, exit 0; final packet-doc additions match only the task and requirement id columns, not code comments.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Observed: sandbox-unavailable (provider down, disk limit), executor-unavailable, executor-command-invalid, egress-unavailable, read-only-unconfined, maxDurationReached, timeout, stopped-by-operator, crash and error cases each have a passing sandbox test.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Observed on the runtime and architecture diff before packet-doc edits: printed nothing, exit 0; the final packet-doc match is this checklist line's own check text.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Observed: all six rows read `Met`; `npx vitest run --no-coverage tests/runner.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts` passed 3 files, 185 tests, 0 failed, exit 0.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Observed: empty no-commit case, disk-limit create case, provider-down case all passed in the named 32-test run.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Observed: the two new test files matched no such URL; vendor adapters use a loopback fake.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Observed: printed nothing, exit 0.
- [x] CHK-031 [P0] Nothing from the host state root or vault enters a sandbox. Verify: AC-002's case prints 0 failed. Observed: isolation case passed in the named 32-test run.
- [x] CHK-032 [P1] Vendor API keys are read only from the vault. Verify: the adapter cases assert the key source and print 0 failed. Observed: both adapter vault-key and missing-key cases passed in the named run.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Observed: all nine paths matched in plan.md or tasks.md.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n -i 'sandbox.provider' $S/USER-GUIDE.md` prints at least one line. Observed: printed `.skilled/skills/system-skilled-bots/USER-GUIDE.md:2955` (`sandbox.provider` section 9.7).
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Observed: status lists the allowed sandbox files, architecture, packet docs, and `graph-metadata.json` refreshed by the validator's `repair-derived.cjs --apply` command.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Observed: printed only `scratch/.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 11/11 |
| P1 Items | 17 | 17/17 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-21
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:arch-verify -->
## L3+: Architecture Verification

- [x] CHK-100 [P0] Architecture decisions documented in `plan.md`'s ARCHITECTURE DECISION RECORD section. Verify: `rg -n '^### ADR-' plan.md` prints at least one line. Observed: printed line 186 `### ADR-001`.
- [x] CHK-101 [P1] All ADRs have a status. Verify: `rg -n '^\*\*Status\*\*' plan.md` prints one line per ADR. Observed: printed line 188 `**Status**: Accepted`.
- [x] CHK-102 [P1] Alternatives documented with rejection rationale. Verify: `rg -n 'Alternatives Rejected' plan.md` prints one line per ADR. Observed: printed line 198 `**Alternatives Rejected**`.
<!-- /ANCHOR:arch-verify -->

---

<!-- ANCHOR:perf-verify -->
## L3+: Performance Verification

- [x] CHK-110 [P1] The NFR-P01 bound holds. Verify: the overhead case on the fake provider asserts under 3 s added per run and prints 0 failed. Observed: the overhead case passed in the named 32-test run.
<!-- /ANCHOR:perf-verify -->

---

<!-- ANCHOR:deploy-ready -->
## L3+: Deployment Readiness

- [x] CHK-120 [P0] Rollback procedure documented and tested. Verify: with the feature switch off, the whole bots suite passes unchanged and plan.md section 7 names the switch. Evidence: no provider is configured by default, so the whole bots suite runs with the feature off: 0 failed. `plan.md` section 7 names the switch.
- [x] CHK-121 [P1] Every sandbox is destroyed on every path. Verify: AC-003's cases print 0 failed. Observed: all destroy-on-every-path cases passed in the named 32-test run.
- [x] CHK-123 [P1] Runbook created. Verify: `rg -n -i 'sandbox' $S/ARCHITECTURE.md` prints a section heading. Observed: printed line 506 `### Own per-run sandboxes`.
<!-- /ANCHOR:deploy-ready -->

---

<!-- ANCHOR:compliance-verify -->
## L3+: Compliance Verification

- [x] CHK-130 [P1] Security review completed. Verify: the review file for this phase ends with `COUNTS p0=0 p1=0`. Evidence: `review/review.md` ends `COUNTS p0=0 p1=0 p2=3`.
- [x] CHK-131 [P1] No new runtime dependency, or its licence is MIT, Apache-2.0 or BSD. Verify: `git diff $R/package.json` adds no dependency, or the added one names a compatible licence in its package metadata. Observed: `git diff` on `runtime/package.json` is empty.
<!-- /ANCHOR:compliance-verify -->

---

<!-- ANCHOR:docs-verify -->
## L3+: Documentation Verification

- [x] CHK-140 [P1] All spec documents synchronized. Verify: the REQ ids in spec.md and the REQ column of acceptance-criteria.md list the same set. Observed: spec.md lists REQ-001 to REQ-006 and acceptance-criteria.md maps AC-001 to AC-006 to the same six.
- [x] CHK-142 [P2] User-facing documentation updated. Verify: `rg -n -i 'sandbox.provider' $S/USER-GUIDE.md` prints at least one line. Observed: printed `.skilled/skills/system-skilled-bots/USER-GUIDE.md:2955` (`sandbox.provider` section 9.7).
<!-- /ANCHOR:docs-verify -->

---

<!-- ANCHOR:sign-off -->
## L3+: Sign-Off

| Approver | Role | Status | Date |
|----------|------|--------|------|
| The operator | Owner of the bots host and the decision record | [ ] Approved | |
<!-- /ANCHOR:sign-off -->
