---
title: "Tasks: Vibe shared keychain sign-in"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "vibe native sign-in tasks"
  - "vibe shared keychain sign-in tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Vibe shared keychain sign-in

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. Verify commands run from `.skilled/skills/system-deep-loop/runtime/` unless they name another folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the baseline suites and record pass and fail counts. Verify: `./node_modules/.bin/vitest run --no-coverage tests/unit/vibe-account-home.vitest.ts tests/unit/quota-failover-run.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/dispatch-iteration.vitest.ts tests/unit/executor-audit.vitest.ts tests/stress/cli-adapter/cli-mistral-vibe.vitest.ts`. Evidence: 448 passed and 8 skipped (456), baseline counts also recorded per file. `npm run typecheck` exit 0. `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` 59 passed, 0 failed.
- [x] T002 Confirm the shared keychain sign-in contract in Vibe 3.2.4 source `vibe/setup/auth/_oidc_credentials.py` and `_oidc_runtime.py`: keychain service `ai.mistral.vibe.oidc`, refresh lock keyed to the OS user and keychain slot, not `VIBE_HOME`. Verify: `security find-generic-password -s ai.mistral.vibe.oidc >/dev/null 2>&1; echo $?` prints 0. Evidence: the brief records six concurrent runs with separate temp homes, no token env vars and no token file written.
- [x] T003 Record the live-run safety rule and take no live Vibe call. Verify: no `vibe -p` or `vibe --setup` command runs during this change. Evidence: test stubs only, plus the runtime lock held during the edit burst and removed after suites passed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Replace the file-token seeding module with shared keychain helpers (`.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs`). Verify: `node --check scripts/lib/vibe-account-home.cjs` exits 0 and `npx vitest run tests/unit/vibe-account-home.vitest.ts` passes. Evidence: keychain presence probe with output discarded, missing-sign-in hint, token-store-free `nativeVibeEnv`, operator home path and export error text, with no seed or copy-back helper.
- [x] T005 Remove seeding, token env and copy-back from the single-dispatch helper (`.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs`). Verify: `npx vitest run tests/unit/quota-failover-run.vitest.ts` passes 16 of 16. Evidence: keychain check before spawn, no token env, no copy-back, usage limit ends the run without rotation.
- [x] T006 Remove seeding, token env and copy-back from the fan-out runner and check the keychain entry in the shared Vibe builder (`.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`). Verify: `npx vitest run tests/unit/fanout-run.vitest.ts` passes 257 of 257. Evidence: builder fails closed with `sign in with vibe --setup`, no token-store switches or `MISTRAL_API_KEY` reach the child, no token file is seeded or copied back.
- [x] T007 Update the single-executor Vibe path and executor env filter (`.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs`, `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`). Verify: `npx vitest run tests/unit/dispatch-iteration.vitest.ts tests/unit/executor-audit.vitest.ts` passes 50 passed with 7 skipped and 95 passed. Evidence: token-store switches dropped from inherited env and from `DISPATCH_ENV_KEYS`, no copy-back in finally.
- [x] T008 Add the `shared-keychain-sign-in` hard rule and check (`.skilled/skills/system-cli-orchestration/cli-mistral-vibe/hard-rules.json`, `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs`). Verify: `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` passes 60 of 60. Evidence: rule message says to drop `VIBE_TOKEN_STORE=file` and `VIBE_TEST_DISABLE_KEYRING=1` and use the keychain sign-in.
- [x] T009 Update the runtime, stress and hook tests, including a no-token-env/no-token-copy runtime test and the new hard-rule test (`.skilled/skills/system-deep-loop/runtime/tests/unit/*.vitest.ts`, `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/{cli-mistral-vibe.vitest.ts,fixtures/adapter-fixture.ts}`, `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs`). Verify: the named six-file vitest command passes 449 with 8 skipped. Evidence: vibe-account-home 9 passed, quota-failover-run 16 passed, fanout-run 257 passed, dispatch-iteration 50 passed with 7 skipped, executor-audit 95 passed, stress cli-mistral-vibe 22 passed with 1 skipped.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run the named vitest suites, typecheck and hook rule suite from the final runtime state. Verify: `./node_modules/.bin/vitest run --no-coverage tests/unit/vibe-account-home.vitest.ts tests/unit/quota-failover-run.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/dispatch-iteration.vitest.ts tests/unit/executor-audit.vitest.ts tests/stress/cli-adapter/cli-mistral-vibe.vitest.ts` exits 0, `npm run typecheck` exits 0 and `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` exits 0. Evidence: 449 passed and 8 skipped (457), typecheck exit 0, hook suite 60 passed and 0 failed.
- [x] T011 Update the cli-mistral-vibe docs, references, playbooks, feature catalogs, fallback-router catalog and playbook, scripts READMEs, `.env.example`, `ENV-REFERENCE.md` and the three skill changelog entries at the patch version step. Verify: `rg -n 'seed.*VIBE_HOME|copy.*token back|VIBE_NATIVE_HOME' .skilled/skills/system-cli-orchestration/cli-mistral-vibe .skilled/skills/system-deep-loop/runtime/feature-catalog .skilled/skills/system-deep-loop/runtime/manual-testing-playbook` finds only historical changelog notes. Evidence: docs describe the shared keychain sign-in across concurrent runs, `check-documentation-drift.cjs` prints `"errors": []`, and doc validators pass.
- [x] T012 Bump the system-cli-orchestration, cli-mistral-vibe and system-deep-loop skill versions at the patch step and refresh the compiled command contracts and activation manifests. Verify: `node .skilled/bin/compiled-route-manifest.cjs freshness --hub system-cli-orchestration --skill-root .skilled/skills/system-cli-orchestration` and the system-deep-loop twin report `"fresh": true`, and `node .skilled/bin/compiled-route-sync.cjs --check` exits 0. Evidence: manifests refreshed and sync check reports all 8 hubs resolve and all 63 served copies match.
- [x] T013 Update this packet with the new requirements, acceptance criteria, tasks, plan and implementation summary, then validate strict. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/007-vibe-native-sign-in --strict` prints `RESULT: PASSED`. Evidence: strict validation output saved in the implementation summary.
- [x] T014 Create the code and tests commit and the docs and records commit on main, each with body and `Spec:` trailer, and stage only this packet's files. Verify: `git log -2 --format='%h %s%n%b'`. Evidence: code commit `6eebe038db6` then this docs and records commit, no push.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed

No live Vibe call was made. Verification used stub `vibe` and `security` binaries.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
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
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: spec.md §4 REQ-008 to REQ-011
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: plan.md §3
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: plan.md §6 and the keychain entry probe exits 0 on this machine
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Code passes syntax checks. Evidence: `node --check` on the changed scripts and the runtime suites pass
- [x] CHK-011 [P0] No console errors or warnings on a clean run. Evidence: the only warning path is a missing keychain sign-in error
- [x] CHK-012 [P1] Error handling implemented. Evidence: missing keychain, missing VIBE_HOME, non-limit failure and usage-limit paths tested
- [x] CHK-013 [P1] Code follows project patterns. Evidence: CommonJS module template and JSDoc
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: acceptance-criteria.md AC-001 to AC-010 Met or Superseded by ADR-002
- [x] CHK-021 [P0] Named test suites pass with no new failures. Evidence: vitest 449 passed and 8 skipped, typecheck exit 0, hook suite 60 passed and 0 failed
- [x] CHK-022 [P1] Edge cases tested. Evidence: absent keychain, secret never printed, no token env, no token copy, 402 body, non-limit failure, usage-limit end
- [x] CHK-023 [P1] Error scenarios validated. Evidence: missing keychain hint, no pool rotation, inherited token switches stripped
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Evidence: tests use stub `security` output that must not be printed and print no token values
- [x] CHK-031 [P0] Input validation implemented. Evidence: missing keychain sign-in, missing VIBE_HOME and private token-store switches are refused
- [x] CHK-032 [P1] Auth/authz working correctly. Evidence: the child reads the shared keychain sign-in with no token-store switch and no MISTRAL_API_KEY
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized. Evidence: this pass
- [x] CHK-041 [P1] Code comments adequate. Evidence: each keychain and env rule carries its durable why
- [x] CHK-042 [P2] README updated. Evidence: `scripts/README.md`, `scripts/lib/README.md`, cli-mistral-vibe README, `.env.example` and `ENV-REFERENCE.md`
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Evidence: no temp files in the packet
- [x] CHK-051 [P1] scratch/ cleaned before completion. Evidence: no scratch folder created for this change
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 10/10 |
| P1 Items | 11 | 11/11 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-19
<!-- /ANCHOR:summary -->

---
