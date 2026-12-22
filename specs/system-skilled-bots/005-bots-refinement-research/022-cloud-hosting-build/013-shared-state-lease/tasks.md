---
title: "Tasks: Phase 13: shared-state-lease"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "shared state lease tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 13: shared-state-lease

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: goal log row `Baseline`: whole suite recorded at `5c64308c0ec`, which lacks this phase: 3,294 passed, 1 skipped, 0 failed. It was not run by this phase's builder.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Write the lease and fence schema (`$R/state-service/schema.sql`). Verify: a schema case opens a temp database and finds both tables, printing 0 failed. Evidence: `npx vitest run --no-coverage tests/shared-lease.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0; case `opens a temp database with schema.sql and finds the lease and fence counter tables` found `leases` and `fence_counters`.
- [x] T003 Add acquire, renew and release by compare-and-swap (`$R/state-service/server.ts`). Verify: `(cd $R && npx vitest run tests/shared-lease.vitest.ts)` prints 0 failed for the race case run 100 times. Evidence: `npx vitest run --no-coverage tests/shared-lease.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0; case `lets exactly one of two hosts win each of 100 races and names the holder on lease-held` ran 100 races with exactly one winner each.
- [x] T004 Add fenced writes and the host bearer check (`$R/state-service/server.ts`). Verify: the lapse, fence and auth cases print 0 failed. Evidence: same 17-test run, 0 failed, exit 0; cases `after a 90 s lapse gives host B a higher token and refuses host A lease-fenced` and `refuses a request without a valid host bearer token with 401` passed.
- [x] T005 Add the runner client and its renew timer (`$L/shared-lease.ts`). Verify: the client cases print 0 failed. Evidence: same 17-test run, 0 failed, exit 0; cases `renews on its timer while held and stops renewing when stopped` and `keeps every held lease and fence counter across a service restart` passed.
- [x] T006 Add `state.mode` and pick the lease by it (`$L/state-root.ts`, `$L/runner.ts`). Verify: `(cd $R && npx vitest run tests/runner.vitest.ts)` prints 0 failed unchanged. Evidence: pre-edit baseline `npx vitest run --no-coverage tests/runner.vitest.ts` printed `Tests 109 passed (109)`, 0 failed, exit 0; final run printed `Test Files 1 passed (1)`, `Tests 109 passed (109)`, 0 failed, exit 0; affected host suite `tests/host-deploy.vitest.ts` printed `Tests 22 passed (22)`, 0 failed, exit 0; shared-lease runner cases passed in the 17-test run.
- [x] T007 Document shared mode and the fence rule (`$S/ARCHITECTURE.md`). Verify: the CHK-123 command prints the heading. Evidence: `rg -n -i 'shared mode' .skilled/skills/system-skilled-bots/ARCHITECTURE.md` printed `644:### Shared mode and the fence rule`; `rg -n -i 'state\.mode' .skilled/skills/system-skilled-bots/ARCHITECTURE.md` printed line 646.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Restart the service mid-test (`$T/shared-lease.vitest.ts`). Verify: the restart case prints 0 failed. Evidence: `npx vitest run --no-coverage tests/shared-lease.vitest.ts` printed `Tests 17 passed (17)`, 0 failed, exit 0; case `keeps every held lease and fence counter across a service restart` closed and reopened the SQLite file and read the same holder, token, fence counter and state write back.
- [x] T009 Run the deep-loop suite that owns the pid lease (`$D`). Verify: `(cd $D && npx vitest run --no-coverage)` prints 0 failed. Evidence: whole deep-loop suite 2026-12-21, same tree: 4,678 passed, 10 skipped, 0 failed, 258 files.
- [x] T010 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0. Builder record: `npm run typecheck` in `$R` exited 0 with no diagnostics; the whole bots suite was not run by the dispatched worker.
- [x] T011 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: on the runtime and `ARCHITECTURE.md` diffs and on the new files, both patterns printed no match (exit 1 each); the whole `git diff` matches only the checklist lines in this file that quote the patterns themselves.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: T001 to T010 read `[x]`.
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] Local mode is unchanged and is the default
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: printed `6` (REQ-001 through REQ-006).
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: printed `80:## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: phase 012 is merged and the goal log holds the `Baseline` row.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` in `$R` exited 0 with no diagnostics.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: runtime and `ARCHITECTURE.md` diffs and the new files printed no match (exit 1 each); the whole diff matches only the checklist lines in this file that quote the pattern.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: `state-service-unavailable` (unreachable fire case), `lease-fenced` (lapse and fence case plus stale renew), `lease-held` (100-race case and runner held-lease case), `unauthorized` (401 auth case), and `host-file-invalid` for malformed `state` (state-mode host file case) each have a test in `tests/shared-lease.vitest.ts`.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: runtime and `ARCHITECTURE.md` diffs and the new files printed no match (exit 1 each); the whole diff matches only the checklist lines in this file that quote the pattern.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 through AC-006 each read `Met` with observed command output recorded in `acceptance-criteria.md`.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` and `(cd $D && npx vitest run --no-coverage)` each reports 0 failed. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files. Whole deep-loop suite 2026-12-21, same tree: 4,678 passed, 10 skipped, 0 failed, 258 files.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: `tests/shared-lease.vitest.ts` holds `starts with empty tables and serves the first acquire at token 1 (empty input)`, `acquires a lease for each of a thousand distinct bots (maximum input)` and `counts the lease term on the service clock only (clock skew)`; the 17-test run printed 0 failed, exit 0.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: the new test file printed no match; the tree-wide command matched only pre-existing fixture strings at `tests/cloud-spike.vitest.ts:410` and `tests/egress.vitest.ts:348`, which are fake or allowlist data and not live calls.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: runtime and `ARCHITECTURE.md` diffs and the new files printed no match (exit 1 each); short fake test tokens are below the pattern's minimum length.
- [x] CHK-031 [P0] Each host authenticates with its own bearer token. Verify: AC-005's case prints 0 failed. Evidence: `refuses a request without a valid host bearer token with 401` passed in the 17-test run, 0 failed, exit 0.
- [x] CHK-032 [P1] A fenced holder cannot write run state. Verify: AC-002's case prints 0 failed. Evidence: `after a 90 s lapse gives host B a higher token and refuses host A lease-fenced` passed in the 17-test run, 0 failed, exit 0.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: all seven paths in spec.md's Files to Change were found in plan.md or tasks.md (`server.ts`, `schema.sql`, `shared-lease.ts`, `runner.ts`, `state-root.ts`, `shared-lease.vitest.ts`, `ARCHITECTURE.md`).
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n -i 'state.mode' $S/ARCHITECTURE.md` prints at least one line. Evidence: printed line 646 in `### Shared mode and the fence rule`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` listed only `ARCHITECTURE.md`, `runtime/lib/runner.ts`, `runtime/lib/state-root.ts`, `runtime/lib/shared-lease.ts`, `runtime/state-service/`, `runtime/tests/shared-lease.vitest.ts` and this packet's documentation files plus `graph-metadata.json` re-derived by the validator's repair tool.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` printed only `scratch/.gitkeep`.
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

- [x] CHK-100 [P0] Architecture decisions documented in `plan.md`'s ARCHITECTURE DECISION RECORD section. Verify: `rg -n '^### ADR-' plan.md` prints at least one line. Evidence: printed `186:### ADR-001: A SQLite lease service on the existing dependency`.
- [x] CHK-101 [P1] All ADRs have a status. Verify: `rg -n '^\*\*Status\*\*' plan.md` prints one line per ADR. Evidence: printed `188:**Status**: Accepted` for the one ADR.
- [x] CHK-102 [P1] Alternatives documented with rejection rationale. Verify: `rg -n 'Alternatives Rejected' plan.md` prints one line per ADR. Evidence: printed `198:**Alternatives Rejected**:` with Postgres/etcd and state-root sync rationale.
<!-- /ANCHOR:arch-verify -->

---

<!-- ANCHOR:perf-verify -->
## L3+: Performance Verification

- [x] CHK-110 [P1] The NFR-P01 bound holds. Verify: the timing case over 1,000 acquire and renew calls asserts under 50 ms each and prints 0 failed. Evidence: `answers acquire and renew in under 50 ms at the 99th percentile over 1,000 loopback calls` passed in the 17-test run, 0 failed, exit 0. The case first asserted the maximum, which failed only under whole-suite load (53 ms and 195 ms), so on the operator's answer of 2026-12-17 it asserts the 99th percentile of the 1,000 calls under 50 ms.
<!-- /ANCHOR:perf-verify -->

---

<!-- ANCHOR:deploy-ready -->
## L3+: Deployment Readiness

- [x] CHK-120 [P0] Rollback procedure documented and tested. Verify: with the feature switch off, the whole bots suite passes unchanged and plan.md section 7 names the switch. Evidence: the default is `local` mode, so the whole bots suite runs with the feature off: 0 failed. `plan.md` section 7 names the switch.
- [x] CHK-121 [P1] Shared mode refuses fires when the service is down. Verify: AC-006's case prints 0 failed. Evidence: `refuses a fire state-service-unavailable when the shared service is unreachable and runs nothing` passed in the 17-test run, 0 failed, exit 0, with zero stub runs.
- [x] CHK-123 [P1] Runbook created. Verify: `rg -n -i 'shared mode' $S/ARCHITECTURE.md` prints a section heading. Evidence: printed `644:### Shared mode and the fence rule`.
<!-- /ANCHOR:deploy-ready -->

---

<!-- ANCHOR:compliance-verify -->
## L3+: Compliance Verification

- [x] CHK-130 [P1] Security review completed. Verify: the review file for this phase ends with `COUNTS p0=0 p1=0`. Evidence: `review/review.md` ends with `Review status: clean` and `COUNTS p0=0 p1=0 p2=5`; F-01, F-02 and F-07 are marked fixed.
- [x] CHK-131 [P1] No new runtime dependency, or its licence is MIT, Apache-2.0 or BSD. Verify: `git diff $R/package.json` adds no dependency, or the added one names a compatible licence in its package metadata. Evidence: `git diff .skilled/skills/system-skilled-bots/runtime/package.json` printed nothing; `better-sqlite3` was already a dependency.
<!-- /ANCHOR:compliance-verify -->

---

<!-- ANCHOR:docs-verify -->
## L3+: Documentation Verification

- [x] CHK-140 [P1] All spec documents synchronized. Verify: the REQ ids in spec.md and the REQ column of acceptance-criteria.md list the same set. Evidence: both list `REQ-001 REQ-002 REQ-003 REQ-004 REQ-005 REQ-006`.
- [x] CHK-142 [P2] User-facing documentation updated. Verify: `rg -n -i 'state.mode' $S/ARCHITECTURE.md` prints at least one line. Evidence: printed line 646 in `### Shared mode and the fence rule`.
<!-- /ANCHOR:docs-verify -->

---

<!-- ANCHOR:sign-off -->
## L3+: Sign-Off

| Approver | Role | Status | Date |
|----------|------|--------|------|
| The operator | Owner of the bots host and the decision record | [ ] Approved | |
<!-- /ANCHOR:sign-off -->
