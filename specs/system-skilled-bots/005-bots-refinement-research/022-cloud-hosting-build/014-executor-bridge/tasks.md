---
title: "Tasks: Phase 14: executor-bridge"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "executor bridge tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 14: executor-bridge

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Worker record: whole-suite runs are banned for the dispatched worker and `goal.md` is outside the allowed write paths; pre-edit targeted baseline on `tests/cli-golden-output.vitest.ts tests/command-assets.vitest.ts tests/installer.vitest.ts tests/shared-lease.vitest.ts tests/request-queue.vitest.ts tests/systemd-backend.vitest.ts` printed `Test Files 2 failed | 4 passed (6)`, `Tests 2 failed | 252 passed (254)` (pre-existing `lease-fenced` reason missing from `FAILED_RUN_REASONS` and the shared-lease timing flake). Conductor record 2026-12-17: the whole bots suite at `7ab50d2a19a` printed 143 files passed, 3462 passed, 1 skipped, 0 failed, exit 0, and `npm run typecheck` exited 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add pairing and the per-machine token (`$R/state-service/server.ts`, `$L/bridge.ts`). Verify: `(cd $R && npx vitest run tests/bridge.vitest.ts)` prints 0 failed for the pairing cases. Evidence: `npx vitest run --no-coverage tests/bridge.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0; pairing cases `registers a simulated second machine once and refuses a reused pairing token`, `names each bridge refusal cause` and `refuses a paired bridge token on pairing-token issuance so it cannot enroll another host` passed.
- [x] T003 Add the ready queue and claim (`$R/state-service/server.ts`). Verify: the claim-and-run case prints 0 failed. Evidence: same 17-test run, 0 failed, exit 0; queue cases `turns a shared-mode fire for runOn: any into a ready run, then claims, runs with the fake executor and reports the record`, `refuses a claimed run whose bot has no runOn marker or a malformed marker and leaves the claim free`, `claims only a run whose runOn names any or the claiming machine`, `claims one ready run at a time and hands two waiting bridges distinct ready runs` and `returns empty after the wait when no ready run exists and wakes when one arrives` passed.
- [x] T004 Add the bridge poll, run and report loop (`$L/bridge.ts`). Verify: the lost-bridge case prints 0 failed. Evidence: same 17-test run, 0 failed, exit 0; `reoffers a claim after the lease term and refuses a lost bridge late report lease-fenced` used the fake clock, observed the re-claim with a higher token, stale renew refused `lease-fenced` and the late report refused `lease-fenced`; `refuses an unreachable service, backs off and retries, claiming nothing` and the CLI `bridge run --once` case passed.
- [x] T005 Wire the `bridge` verb and job with golden units (`$B`, `$L/installer.ts`, `$T/fixtures/systemd/`). Verify: `(cd $R && npx vitest run tests/systemd-backend.vitest.ts tests/command-assets.vitest.ts)` prints 0 failed. Evidence: `npx vitest run --no-coverage tests/bridge.vitest.ts tests/cli-golden-output.vitest.ts tests/command-assets.vitest.ts` printed `Test Files 3 passed (3)`, `Tests 29 passed (29)`, 0 failed, exit 0; `npx vitest run --no-coverage tests/systemd-backend.vitest.ts` printed `Tests 20 passed (20)`, 0 failed, exit 0; cases `renders the kept-alive bridge job as golden launchd and systemd units` and `installs and uninstalls the kept-alive bridge job through the installer seams` compared `bridge.plist` and `bridge.service` goldens byte for byte.
- [x] T006 Document registering a machine (`$S/USER-GUIDE.md`). Verify: `rg -n "bridge register" $S/USER-GUIDE.md` prints a line. Evidence: `rg -n 'bridge register' .skilled/skills/system-skilled-bots/USER-GUIDE.md` printed lines 3011 and 3014 under `9.7 Run a bot on a registered bridge`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Worker record: `npm run typecheck` in `$R` exited 0 with no diagnostics; named gates and importer files listed in `implementation-summary.md`. Conductor record 2026-12-17: the whole bots suite at `7ab50d2a19a` printed 143 files passed, 3462 passed, 1 skipped, 0 failed, exit 0, and `npm run typecheck` exited 0.
- [x] T008 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: on the changed runtime, CLI and doc files outside the spec packet, and on the new untracked `bridge.ts`, `bridge.vitest.ts` and bridge golden files, both patterns printed nothing (exit 1); the whole `git diff` matches only spec packet lines that quote the patterns themselves (REQ/T### checklist text and the `build-022-014` session id).
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. T001 and T007 closed by the conductor's whole-suite run at `7ab50d2a19a`.
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] Ordinary bots run exactly as before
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: printed `5` (REQ-001 through REQ-005).
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: printed `79:## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. `goal.md` is outside the worker write scope and still reads `Baseline | Pending`. Conductor record 2026-12-17: the whole bots suite at `7ab50d2a19a` printed 143 files passed, 3462 passed, 1 skipped, 0 failed, exit 0, and `npm run typecheck` exited 0.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` in `$R` exited 0 with no diagnostics.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: on the changed runtime, CLI, guide and CLI files the pattern printed nothing, exit 1; the new untracked files grepped directly printed nothing, exit 1; the whole `git diff` matches only spec packet checklist lines and metadata that quote `REQ-0`, `T0xx` or `022-`.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: `tests/bridge.vitest.ts` covers `pairing-token-used`, `pairing-token-invalid`, `pairing-token-missing`, `host-taken`, `bridge-url-invalid`, `run-on-missing`, `run-on-invalid`, `run-on-mismatch`, `bridge-not-registered`, `bridge-registration-invalid`, `bridge-token-missing`, `bridge-run-unrecorded`, `bridge-record-missing`, `forbidden`, `lease-fenced`, `state-service-unavailable` and `unauthorized`.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: on the changed runtime, CLI and doc files and on the new files grepped directly the pattern printed nothing, exit 1; the whole `git diff` matches only the checklist line that quotes the pattern.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 through AC-005 read `Met` with observed 2026-12-17 evidence.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Worker record: named gate `tests/bridge.vitest.ts tests/cli-golden-output.vitest.ts tests/command-assets.vitest.ts` printed 3 files, 29 passed, 0 failed, exit 0; `tests/installer.vitest.ts` 136 passed; `tests/systemd-backend.vitest.ts` 20 passed; `tests/runner.vitest.ts` 109 passed; `tests/shared-lease.vitest.ts` 17 passed; `tests/request-queue.vitest.ts` 68 passed, 1 pre-existing failed (`lease-fenced` absent from `FAILED_RUN_REASONS` in `runner.ts`, outside allowed write paths). Conductor record 2026-12-17: the whole bots suite at `7ab50d2a19a` printed 143 files passed, 3462 passed, 1 skipped, 0 failed, exit 0, and `npm run typecheck` exited 0.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: the 17-test `bridge.vitest.ts` run holds `returns empty after the wait when no ready run exists and wakes when one arrives` (empty input), `claims one ready run at a time and hands two waiting bridges distinct ready runs` (many ready runs) and `refuses an unreachable service, backs off and retries, claiming nothing` (failure path).
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: the grep matches only pre-existing `tests/egress.vitest.ts:348` host-list assertions and `tests/cloud-spike.vitest.ts:410` stub environment; the new `tests/bridge.vitest.ts` uses loopback services and stub executors only.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: command printed nothing, exit 1.
- [x] CHK-031 [P0] A pairing token works once. Verify: AC-001's case prints 0 failed. Evidence: the 17-test `bridge.vitest.ts` run passed `registers a simulated second machine once and refuses a reused pairing token` with 0 failed.
- [x] CHK-032 [P1] The bridge opens no listener. Verify: `rg -n 'listen(' $L/bridge.ts` prints nothing. Evidence: command printed nothing, exit 1; the service is the only HTTP server and the bridge client only calls out.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: `bridge.ts`, `state-service/server.ts`, `bots.cjs`, `installer.ts`, `tests/bridge.vitest.ts`, `tests/fixtures/systemd/` and `USER-GUIDE.md` all appear in tasks T002-T006.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'bridge register' $S/USER-GUIDE.md` prints at least one line. Evidence: printed lines 3011 and 3014 in section `9.7 Run a bot on a registered bridge`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` listed only the allowed runtime and spec files and the new bridge files.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` printed only `scratch/.gitkeep`.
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
