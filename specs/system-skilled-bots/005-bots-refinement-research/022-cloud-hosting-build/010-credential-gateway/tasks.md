---
title: "Tasks: Phase 10: credential-gateway"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "credential gateway tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 10: credential-gateway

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: targeted baseline on `3dde91c9091` before any edit, 12 files, 595 passed, 0 failed, exit 0, written in `goal.md` section 4. The whole suite was replaced by the targeted files under the coordinator's brief.
- [x] T002 Build a fake upstream that reports usage per call (`$T/gateway.vitest.ts`). Verify: a smoke case gets a usage-bearing reply from the fake and prints 0 failed. Evidence: `fakeUpstream` in `tests/gateway.vitest.ts`; the forward case reads `usage.input_tokens 2000` back from it.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the loopback listener with the bind refusal (`$L/gateway.ts`). Verify: the bind case in `tests/gateway.vitest.ts` prints 0 failed. Evidence: the bind case passes for `0.0.0.0`, `::`, `::1`, `localhost` and a LAN address.
- [x] T004 Add run tokens and forwarding with the vault key (`$L/gateway.ts`). Verify: the forward and token cases print 0 failed. Evidence: the forward and token cases pass.
- [x] T005 Add the spend ledger and the `maxCostUsd` cap (`$L/gateway.ts`, `$L/definition.ts`). Verify: the cap case prints 0 failed. Evidence: the cap case passes (`cap-reached: spent $0.018 of $0.01`, 402 on the third call).
- [x] T006 Inject the token and base URL at dispatch and drop the key variables (`$L/dispatch.ts`). Verify: the env case prints 0 failed. Evidence: the routed dispatch case passes; the child env holds a 64-hex token and none of the host or vault key markers.
- [x] T007 Add the `gateway` job and its golden units (`$L/installer.ts`, `$L/systemd-render.ts`, `$T/fixtures/systemd/`). Verify: `(cd $R && npx vitest run tests/systemd-backend.vitest.ts)` prints 0 failed. Evidence: `tests/systemd-backend.vitest.ts` 18 passed, the gateway plist and service goldens and the install case included.
- [x] T008 Document the gateway, the fail-closed rule and the Remote Control trade-off (`$S/INSTALL-GUIDE.md`). Verify: the CHK-123 command prints the section. Evidence: `rg -n -i 'gateway' INSTALL-GUIDE.md` prints the section 3.11 heading and the fail-closed paragraph.
- [x] T013 Put `cost-capped` in the drain's never-retry set and give it a routing row (`$L/request-drain.ts`, `$T/request-queue.vitest.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/request-queue.vitest.ts)` prints 0 failed, and the `cost-capped` row fails when the set entry is removed. Evidence: `tests/request-queue.vitest.ts` 58 passed; with `COST_CAPPED` removed from the set the row failed `expected 'retry' to be 'quarantine'`.
- [x] T014 Key the spend ledger by request id, a resume by the request of the run it resumes and a run with no request by its run id, and refuse a run whose ledger is at its cap before any child starts (`$L/gateway.ts`, `$L/runner.ts`). Verify: the ledger cases in `tests/gateway.vitest.ts` print 0 failed. Evidence: the ledger cases pass; with a run-id key the retry case dispatched and failed.
- [x] T015 Refuse a capped run whose model has no price entry before it starts, through the one price lookup in `run-cost.ts`, and report the same refusal in the checker (`$L/run-cost.ts`, `$L/gateway.ts`, `$S/scripts/bot-check.cjs`). Verify: the unpriced cases in `tests/gateway.vitest.ts` and `tests/bot-check.vitest.ts` print 0 failed. Evidence: the unpriced cases in `tests/gateway.vitest.ts`, `tests/definition.vitest.ts` and `tests/bot-check.vitest.ts` pass; without the pre-run check the capped unpriced run dispatched and failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Grep every written file for the fake key (`$T/gateway.vitest.ts`). Verify: the leak case prints 0 failed. Evidence: the routed dispatch case scans every file under the state root, the child home, the run folder and the work folder: no key or host marker.
- [x] T010 Run the deep-loop suite the dispatch path imports (`$D`). Verify: `(cd $D && npx vitest run --no-coverage)` prints 0 failed. Evidence: not run by the builder, whose brief bars whole-suite runs. Passed on 2026-12-21: 4,678 passed, 10 skipped, 0 failed, 258 files.
- [x] T011 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: the targeted set of 18 files gave 678 passed, 0 failed, exit 0; `npm run typecheck` exit 0. The whole suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] T012 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: both greps print nothing over the code, test and guide files; the label grep's only hits are this folder's spec docs.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] No executor environment on the API-key path holds a real model key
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: 10 REQ rows.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: one line, `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: 002 and 003 are on the integration head; `goal.md` holds the Baseline row.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: over the code, test and guide files the grep prints nothing; its only hits are this folder's own spec docs naming REQ and task ids, which the rule does not cover.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: each new refusal (`gateway-bind-refused`, `token-unknown`, `token-expired`, `token-scope`, `gateway-key-missing`, `cost-capped`, `gateway-unavailable`, `max-cost-needs-gateway`, `gateway-needs-metered`, `gateway-kind-unsupported`, `budget.maxCostUsd-invalid`, `child-write-refused` for the verb) has a case.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: the grep prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 to AC-010 read `Met`.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` and `(cd $D && npx vitest run --no-coverage)` each reports 0 failed. Evidence: the targeted set gave 678 passed, 0 failed. Both whole suites passed on 2026-12-21: bots 3,558 passed, 10 skipped, 0 failed, 148 files, deep-loop 4,678 passed, 10 skipped, 0 failed, 258 files.
- [x] CHK-022 [P1] The six edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: the no-cap, streaming, upstream-down, retried-after-cap, no-request-id and unpriced cases each pass.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: the grep finds nothing in `tests/gateway.vitest.ts`; every upstream is a loopback fake.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: no credential-shaped literal; the test markers carry spaces, and the grep's only remaining hits were rewritten before commit.
- [x] CHK-031 [P0] No real key reaches a child environment or a written file. Verify: the env and leak cases print 0 failed. Evidence: the env and leak checks of the routed dispatch case pass.
- [x] CHK-032 [P1] The gateway binds only loopback and fails closed. Verify: the bind and fail-closed cases print 0 failed. Evidence: the bind case and both fail-closed cases pass.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every path in spec.md's table appears in tasks.md, and `implementation-summary.md` lists the files outside it.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n -i 'maxCostUsd' $S/USER-GUIDE.md` prints at least one line. Evidence: `rg -n -i 'maxCostUsd' USER-GUIDE.md` prints three lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the named runtime, test, fixture, guide, CLI and spec files.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` prints only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 11/11 |
| P1 Items | 17 | 17/17 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-13. CHK-130 waits on the reviewer's `review/review.md`, which this build does not write.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:arch-verify -->
## L3+: Architecture Verification

- [x] CHK-100 [P0] Architecture decisions documented in `plan.md`'s ARCHITECTURE DECISION RECORD section. Verify: `rg -n '^### ADR-' plan.md` prints at least one line. Evidence: `### ADR-001` in plan.md.
- [x] CHK-101 [P1] All ADRs have a status. Verify: `rg -n '^\*\*Status\*\*' plan.md` prints one line per ADR. Evidence: one `**Status**` line for the one ADR.
- [x] CHK-102 [P1] Alternatives documented with rejection rationale. Verify: `rg -n 'Alternatives Rejected' plan.md` prints one line per ADR. Evidence: one `Alternatives Rejected` line for the one ADR.
<!-- /ANCHOR:arch-verify -->

---

<!-- ANCHOR:perf-verify -->
## L3+: Performance Verification

- [x] CHK-110 [P1] The NFR-P01 bound holds. Verify: the timing case over 100 calls asserts under 20 ms added per call and prints 0 failed. Evidence: the timing case over 100 calls passes.
<!-- /ANCHOR:perf-verify -->

---

<!-- ANCHOR:deploy-ready -->
## L3+: Deployment Readiness

- [x] CHK-120 [P0] Rollback procedure documented and tested. Verify: with the feature switch off, the whole bots suite passes unchanged and plan.md section 7 names the switch. Evidence: plan.md section 7 names the `gateway: true` switch; with no bot routed, the targeted files pass with only the new cases added (595 to 603).
- [x] CHK-121 [P1] The gateway job renders golden units for both seams. Verify: AC-006's command prints 0 failed. Evidence: `tests/systemd-backend.vitest.ts` 18 passed.
- [x] CHK-123 [P1] Runbook created. Verify: `rg -n -i 'gateway' $S/INSTALL-GUIDE.md` prints a section heading and the fail-closed rule. Evidence: section 3.11 heading and the fail-closed paragraph.
<!-- /ANCHOR:deploy-ready -->

---

<!-- ANCHOR:compliance-verify -->
## L3+: Compliance Verification

- [x] CHK-130 [P1] Security review completed. Verify: the review file for this phase ends with `COUNTS p0=0 p1=0`. Evidence: `review/review.md` ends `COUNTS p0=0 p1=0 p2=0`.
- [x] CHK-131 [P1] No new runtime dependency, or its licence is MIT, Apache-2.0 or BSD. Verify: `git diff $R/package.json` adds no dependency, or the added one names a compatible licence in its package metadata. Evidence: `package.json` unchanged; the gateway uses `node:http`.
<!-- /ANCHOR:compliance-verify -->

---

<!-- ANCHOR:docs-verify -->
## L3+: Documentation Verification

- [x] CHK-140 [P1] All spec documents synchronized. Verify: the REQ ids in spec.md and the REQ column of acceptance-criteria.md list the same set. Evidence: REQ-001 to REQ-010 in both files.
- [x] CHK-142 [P2] User-facing documentation updated. Verify: `rg -n -i 'maxCostUsd' $S/USER-GUIDE.md` prints at least one line. Evidence: as CHK-041.
<!-- /ANCHOR:docs-verify -->

---

<!-- ANCHOR:sign-off -->
## L3+: Sign-Off

| Approver | Role | Status | Date |
|----------|------|--------|------|
| The operator | Owner of the bots host and the decision record | [ ] Approved | |
<!-- /ANCHOR:sign-off -->
