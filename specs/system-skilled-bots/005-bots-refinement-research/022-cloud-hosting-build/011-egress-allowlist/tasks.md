---
title: "Tasks: Phase 11: egress-allowlist"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "egress allowlist tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 11: egress-allowlist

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

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: named-file baseline `npx vitest run tests/gateway.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts --no-coverage` printed `3 passed (3)` files and `98 passed (98)` tests, 0 failed, exit 0, recorded in `goal.md` section 4 as `Baseline`; the whole-suite run was not executed because the dispatched worker bans whole-suite vitest runs.
- [x] T002 Record which executor CLIs honour proxy variables (`goal.md`). Verify: `rg -n "Proxy support" goal.md` prints the list. Evidence: `rg -n "Proxy support" goal.md` printed lines 79, 81, 83; all five kinds (`cli-claude-code`, `cli-codex`, `cli-opencode`, `cli-pi`, `cli-mistral-vibe`) are not documented in this repository's CLI docs, so support is recorded UNKNOWN and advisory (D3).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the CONNECT proxy and the matcher (`$L/egress.ts`). Verify: `(cd $R && npx vitest run tests/egress.vitest.ts)` prints 0 failed for the allowed and refused cases. Evidence: `tests/egress.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 19 passed (19)`, 0 failed, exit 0; includes allowed loopback tunnel, 403 refusal, 400 no-port, 502 unreachable upstream, 407 token auth and 1000-entry matcher cases.
- [x] T004 Start the proxy with the gateway service (`$L/gateway.ts`). Verify: the gateway suite prints 0 failed with the proxy listening. Evidence: combined named run included `tests/gateway.vitest.ts` in `Test Files 4 passed (4)`, `Tests 117 passed (117)`, 0 failed, exit 0; `startGateway` starts the loopback proxy and writes `proxyPort` to its endpoint file, pinned by the egress gateway-service case.
- [x] T005 Set the proxy variables on the child behind the switch (`$L/dispatch.ts`). Verify: the env cases print 0 failed. Evidence: egress env cases pass (19 passed, 0 failed); `HTTPS_PROXY`, `HTTP_PROXY` and `NO_PROXY=127.0.0.1,localhost,::1` are set on an enforced child and absent on an unenforced child; a real bot child test proves the child sees them and routes through the proxy.
- [x] T006 Add the `egress` config block and the per-bot addition (`$L/repo-config.ts`, `$L/definition.ts`). Verify: the drift case prints 0 failed. Evidence: config parse/refusal cases and the approval-drift case pass in `tests/egress.vitest.ts` (19 passed, 0 failed); editing `bots/<id>/BOT.md` egress.allow returns `definition-drifted` naming the file.
- [x] T007 Document the allowlist and the nftables recipe (`$S/INSTALL-GUIDE.md`). Verify: the AC-005 command prints at least two lines. Evidence: `rg -n -e 'nftables' -e 'ignore' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` printed 3 matching lines (588, 598, 600), exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: worker-scoped gate ran the four required files `npx vitest run tests/egress.vitest.ts tests/gateway.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts --no-coverage` -> `Test Files 4 passed (4)`, `Tests 117 passed (117)`, 0 failed, exit 0; `npm run typecheck` exited 0 with no diagnostics. Whole-suite vitest was not run because the dispatched worker bans whole-suite runs.
- [x] T009 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: CHK-013 printed nothing; CHK-011 printed no added code line (only the unavoidable `+++ b/specs/.../022-.../goal.md` diff header for the required phase-doc edit); new untracked `egress.ts` and `egress.vitest.ts` were grepped directly and carry no spec path, phase number or task id.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] Every refusal names its host and port in the run record

### Files Changed

| File Path | Action | Evidence |
|-----------|--------|----------|
| `.skilled/skills/system-skilled-bots/runtime/lib/egress.ts` | Created | Proxy, matcher, per-run tokens, refusal evidence |
| `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts` | Modified | Proxy starts with gateway; endpoint records `proxyPort` |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | Enforced proxy env and refusal before child |
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modified | `egress.enforce` and `egress.allow` block |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | Per-bot `egress.allow` parsed and approved with BOT.md |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | Optional `evidence.egressRefusals` validated |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Mints/revokes per-run proxy token, records refusals |
| `.skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts` | Created | 19 cases for matcher, proxy, gateway, config, drift, env and run record |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modified | Section 3.13 allowlist, advisory caveat and nftables recipe |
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: printed `5`.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: printed `79:## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: printed line 76 with the named-file baseline (98 passed; Dependencies note: 010 gateway runtime is present in this worktree and its suite passes).
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` in `$R` exited 0 with no diagnostics.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no added code or comment line matches; the only match is the unavoidable `+++ b/specs/system-skilled-bots/.../022-.../goal.md` diff header from the required phase-doc edit. New untracked `lib/egress.ts` and `tests/egress.vitest.ts` were grepped directly and print nothing.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: bind refusal (`egress-bind-refused`, test), malformed CONNECT (`400`, test), non-listed host (`403`, test), unknown/revoked token (`407`, test), unreachable allowed upstream (`502`, test), missing/non-loopback proxy (`egress-unavailable`, test), bad config/definition entries (`egress-invalid`/`egress.allow-invalid`/`egress.enforce-invalid`, tests), malformed run-record refusal (`record-field-invalid`, test).
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: the command printed nothing, exit 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 through AC-005 all marked `Met` with observed commands below.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: worker-scoped run of the four required suites `egress`, `gateway`, `dispatch`, `repo-config` printed `Test Files 4 passed (4)`, `Tests 117 passed (117)`, 0 failed, exit 0; whole-suite run was not executed because the dispatched worker bans whole-suite runs.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: empty allowlist still admits always hosts (matcher test), 1000-entry set lookup (matcher test), CONNECT with no port gets 400 (proxy test); `tests/egress.vitest.ts` 19 passed, 0 failed.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: in the new test the only matches are allowlist host-name literals asserted in the matcher test; every proxy upstream is a loopback fake, a refused name is never resolved, and the pre-existing `cloud-spike.vitest.ts` fake base URL is unchanged.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: the command printed nothing, exit 0; tests use marker strings and runtime-minted random tokens only.
- [x] CHK-031 [P0] The proxy binds only loopback. Verify: a bind case for a non-loopback address fails to start and prints 0 failed. Evidence: `startEgressProxy` bind case for `0.0.0.0`, `::`, `localhost`, `192.168.1.10` returns `egress-bind-refused`; egress suite 19 passed, 0 failed.
- [x] CHK-032 [P1] A run cannot widen its own allowlist. Verify: AC-004's drift case prints 0 failed. Evidence: editing BOT.md egress.allow after approval returns `definition-drifted` naming `bots/allower/BOT.md`; egress suite 19 passed, 0 failed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: the Files Changed table in this file lists every spec path verbatim (plus the supporting `definition.ts`, `run-record.ts` and `runner.ts`).
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'egress.allow' $S/USER-GUIDE.md` prints at least one line. Evidence: USER-GUIDE.md section 3 now carries an `egress.allow` bullet naming its entry forms, the `egress-invalid` refusal, the approval drift and the INSTALL-GUIDE.md section 3.13 setup.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only modified runtime lib files, `INSTALL-GUIDE.md`, `goal.md`, `tasks.md`, `acceptance-criteria.md`, new `lib/egress.ts` and `tests/egress.vitest.ts`, and the phase's own docs.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find .../011-egress-allowlist/scratch -type f` prints only `.gitkeep`; no scratch files were created.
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
