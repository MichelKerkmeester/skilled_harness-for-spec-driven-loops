---
title: "Tasks: Vibe account pools with automatic quota failover"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "vibe account pools tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Vibe account pools with automatic quota failover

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

- [x] T001 Scaffold this child (`006-vibe-account-pools/`). Verify: `ls` lists `spec.md`. Evidence: `create.sh` printed the folder and added the parent's phase row.
- [x] T002 Sign in two Vibe accounts, each in its own file-mode home (`~/.local/share/vibe-pools/vibe-a`, `vibe-b`). Verify: each home holds `oidc_tokens.json` with a different `subject`. Evidence: both files present, the two token hashes differ.
- [x] T003 Read how Vibe picks its sign-in (Vibe 3.x source). Verify: the file store, the keychain fallback switch and the key override are each named in source. Evidence: `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING` and `vibe/app_server/provider_auth.py:44`, where the sign-in replaces every API-key source while `VIBE_CLI_OIDC_ENABLED` is on.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add the seed, copy-back, pooled env and export error text (`.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs`). Verify: `node --check scripts/lib/vibe-account-home.cjs` exits 0. Evidence: env at `vibe-account-home.cjs:27`, seed at `:107`, copy-back at `:126`.
- [x] T005 Add the `vibeHome` source (`.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs`). Verify: `npx vitest run tests/unit/quota-pool-registry.vitest.ts` exits 0. Evidence: start check at `quota-pool-registry.cjs:192`, cases at `tests/unit/quota-pool-registry.vitest.ts:222`, `:250` and `:256`.
- [x] T006 Add the `vibe` executor (`.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs`). Verify: `npx vitest run tests/unit/quota-failover-run.vitest.ts` exits 0. Evidence: cases at `tests/unit/quota-failover-run.vitest.ts:214`, `:233`, `:245` and `:253`.
- [x] T007 Seed and copy back per fan-out attempt, and read only this attempt's export (`.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`). Verify: `npx vitest run tests/unit/fanout-run.vitest.ts -t "quota pool"` exits 0. Evidence: 6 passed; seed at `fanout-run.cjs:6163`, attempt start at `:6172`, copy-back at `:6416`, export read at `:6607`.
- [x] T008 Read a 402 and a `billing_*` type as quota (`.skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs`). Verify: `npx vitest run tests/unit/cli-guards-quota-classes.vitest.ts` exits 0. Evidence: patterns at `cli-guards.cjs:265` and `:266`, matching the recorded Vibe 402 export.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Prove the fan-out tests catch a break. Verify: each test fails with its fix removed. Evidence: without the copy-back, `expires_at` stays 1000, and without the attempt gate, a `quota_account_exhausted` row names vibe-b.
- [x] T010 Run one live call through the helper (scratch `VIBE_HOME` with the repo `.vibe/config.toml`, scratch copy of the pools file). Verify: exit 0 and an answer. Evidence: `PONG`, exit 0, export `outcome` `finished`, vibe-a's pool token file then held a later `expires_at` at mode 0600. The scratch home was removed.
- [x] T011 Run the whole runtime suite and typecheck. Verify: no failure against the 4580-passed baseline. Evidence: 4589 passed, 9 skipped, exit 0; `npm run typecheck` exit 0.
- [x] T012 Name the pools in the cli-mistral-vibe docs and describe the source in the deep-loop docs (`cli-mistral-vibe/SKILL.md`, `cli-mistral-vibe/references/providers-and-models.md`, `runtime/scripts/README.md`, `runtime/scripts/lib/README.md`, `runtime/feature-catalog/executor/fallback-router.md`, `runtime/manual-testing-playbook/executor/fallback-router.md`). Verify: `node scripts/check-documentation-drift.cjs` prints no errors. Evidence: `"errors": []`, `check-documentation-drift.vitest.ts` 54 passed.
- [x] T013 Start-check the live pools file with the Vibe entries on both checkouts. Verify: the worktree builds the registry. Evidence: the worktree built it, main refused it with `name exactly one of credentialEnv or dataHome`, so the live file was restored from its backup and the Vibe version kept as `quota-pools.with-vibe.json` beside it.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: spec.md §4
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: plan.md §3
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: plan.md §6; both pool homes signed in
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Code passes lint/format checks. Evidence: `npm run typecheck` exit 0
- [x] CHK-011 [P0] No console errors or warnings. Evidence: the only new stderr line is the copy-back warning, written only on a failed copy
- [x] CHK-012 [P1] Error handling implemented. Evidence: missing sign-in, missing run home, copy-back failure and stale export paths tested
- [x] CHK-013 [P1] Code follows project patterns. Evidence: CommonJS module template and JSDoc
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: acceptance-criteria.md AC-001 to AC-007 Met
- [x] CHK-021 [P0] Manual testing complete. Evidence: T010
- [x] CHK-022 [P1] Edge cases tested. Evidence: non-limit failure, stale export, missing sign-in
- [x] CHK-023 [P1] Error scenarios validated. Evidence: 402 backend error body, refused pool home
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each actionable finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation`.. Evidence: cross-consumer: fan-out and single dispatch share the registry and the seed module
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed, or instance-only status proven by grep.. Evidence: `rg -n "quota" scripts/dispatch-iteration.cjs` prints nothing, so the single-executor path reads no pools for any kind
- [x] CHK-FIX-003 [P0] Consumer inventory completed for changed helpers, policies, schema fields, response fields, docs, and tests.. Evidence: plan.md affected surfaces
- [x] CHK-FIX-004 [P0] Security/path/parser/redaction fixes include adversarial table tests for delimiter, joined-input, outside-root, no-op, and fallback cases.. Evidence: the fan-out test plants `MISTRAL_API_KEY` and fails if the child sees it or the ledger names it
- [x] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed.. Evidence: axes: caller (helper, fan-out) x account state (fresh, spent, crash after reroute) x refusal shape (code, 402 body, other)
- [x] CHK-FIX-006 [P1] Hostile env/global-state variant executed when tests or code read process-wide state.. Evidence: tests set `MISTRAL_API_KEY` and isolate `HOME`, the pools file and the state file
- [x] CHK-FIX-007 [P1] Evidence is pinned to a fix SHA or explicit diff range, not a moving branch-relative range.. Evidence: the feature commit on `worktrees/782-vibe-account-pools`
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Evidence: tests use marked fake token files, and the live check printed hashes only
- [x] CHK-031 [P0] Input validation implemented. Evidence: a pool naming two sources and a home with no sign-in are refused
- [x] CHK-032 [P1] Auth/authz working correctly. Evidence: each attempt holds only its account's token file
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized. Evidence: this pass
- [x] CHK-041 [P1] Code comments adequate. Evidence: each env switch and the attempt gate carry their why
- [x] CHK-042 [P2] README updated (if applicable). Evidence: `scripts/README.md`, `scripts/lib/README.md`
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Evidence: the live check ran in the session scratchpad
- [x] CHK-051 [P1] scratch/ cleaned before completion. Evidence: the scratch Vibe home holding a token copy was removed
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-18
<!-- /ANCHOR:summary -->

---
