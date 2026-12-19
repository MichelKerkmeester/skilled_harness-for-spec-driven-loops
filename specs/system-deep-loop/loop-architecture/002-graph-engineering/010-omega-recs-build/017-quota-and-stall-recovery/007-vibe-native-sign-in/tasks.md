---
title: "Tasks: Vibe native file-mode sign-in"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "vibe native sign-in tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Vibe native file-mode sign-in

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

- [x] T001 Read the baseline suites and record pass and fail counts. Verify: `npx vitest run tests/unit/quota-pool-registry.vitest.ts tests/unit/quota-failover-run.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/vibe-account-home.vitest.ts tests/stress/cli-adapter/cli-mistral-vibe.vitest.ts`. Evidence: 321 passed and 1 skipped; node test run recorded in the summary.
- [x] T002 Read the native sign-in contract: `VIBE_TOKEN_STORE=file vibe --setup` writes `~/.vibe/oidc_tokens.json` and `~/.vibe/auth_mechanism.json`. Verify: `ls ~/.vibe` lists both files. Evidence: the brief records the operator's native sign-in and the env override `VIBE_NATIVE_HOME`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Replace the pool module with native sign-in helpers (`.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs`). Verify: `node --check scripts/lib/vibe-account-home.cjs` exits 0. Evidence: native home resolver, seed, copy-back, file-store env and export error text.
- [x] T004 Remove Vibe from the quota pool registry (`.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs`). Verify: `npx vitest run tests/unit/quota-pool-registry.vitest.ts` passes and `rg -n 'vibeHome|VIBE_KIND' scripts/lib/quota-pool-registry.cjs` prints nothing. Evidence: registry accepts `credentialEnv` or `dataHome` only.
- [x] T005 Replace the Vibe helper path with native seeding and usage-limit end (`.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs`). Verify: `npx vitest run tests/unit/quota-failover-run.vitest.ts` passes. Evidence: native seed, copy-back, missing sign-in error and no rotation on a usage limit.
- [x] T006 Seed every Vibe fan-out lineage from the native home and end a usage limit without rotation (`.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`). Verify: `npx vitest run tests/unit/fanout-run.vitest.ts` passes. Evidence: native seed, copy-back, cleared run home and terminal usage-limit message.
- [x] T007 Seed and copy back the single-executor Vibe path (`.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs`). Verify: `npx vitest run tests/unit/dispatch-iteration.vitest.ts` passes. Evidence: seed before dispatch, file-store env and copy-back in the finally block.
- [x] T008 Allow the file-store env keys and stop the keychain injection (`.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`). Verify: `npx vitest run tests/unit/executor-audit.vitest.ts` passes. Evidence: native env keys allowed for `cli-mistral-vibe`, no keychain read.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Prove seeding, copy-back, missing sign-in and usage-limit end with tests (`tests/unit/vibe-account-home.vitest.ts`, `tests/unit/quota-failover-run.vitest.ts`, `tests/unit/fanout-run.vitest.ts`). Verify: all three files pass. Evidence: test names and counts match the summary.
- [x] T010 Run one live dispatch through the helper on `mistral-5-flash`. Verify: scratch `VIBE_HOME` with the repo `.vibe/config.toml`, one-line prompt, `--output-dir` read. Evidence: `VIBE_NATIVE_OK`, exit 0, export.json `exit_code` 0, `outcome` `finished`, `active_model` `mistral-5-flash`, native token expiry advanced.
- [x] T011 Run the named baseline suites again and compare. Verify: same suites exit 0 with no new failures. Evidence: recorded in the summary.
- [x] T012 Update the cli-mistral-vibe and deep-loop docs, feature catalogs and changelogs. Verify: `rg -n -i 'vibeHome|vibe-pools|vibe-a|vibe-b' .skilled/skills` prints only the removed-source notes. Evidence: docs describe the native sign-in and one account; `check-documentation-drift.cjs` reports `"errors": []`.
- [x] T013 Create the 007 packet, mark 006 superseded and register 007 in the 017 map. Verify: `validate.sh <folder> --strict` prints `RESULT: PASSED` for both packets. Evidence: `RESULT: PASSED` for 006 and 007.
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
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: plan.md §6; native sign-in files present in `~/.vibe`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Code passes syntax checks. Evidence: `node --check` on the changed scripts and the runtime suites pass
- [x] CHK-011 [P0] No console errors or warnings on a clean run. Evidence: the only new stderr line is the copy-back warning on failure
- [x] CHK-012 [P1] Error handling implemented. Evidence: missing sign-in, missing VIBE_HOME, copy-back failure and usage-limit paths tested
- [x] CHK-013 [P1] Code follows project patterns. Evidence: CommonJS module template and JSDoc
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: acceptance-criteria.md AC-001 to AC-006 Met
- [x] CHK-021 [P0] Named test suites pass with no new failures. Evidence: summary counts
- [x] CHK-022 [P1] Edge cases tested. Evidence: missing sign-in, older token, 402 body, non-limit failure, usage-limit end
- [x] CHK-023 [P1] Error scenarios validated. Evidence: missing native sign-in command, copy-back warning, no pool rotation
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Evidence: tests use marked fake token files and print no token values
- [x] CHK-031 [P0] Input validation implemented. Evidence: missing native sign-in, missing VIBE_HOME and a Vibe pool entry are refused
- [x] CHK-032 [P1] Auth/authz working correctly. Evidence: the child runs on the file-store switches with no MISTRAL_API_KEY
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized. Evidence: this pass
- [x] CHK-041 [P1] Code comments adequate. Evidence: each env switch and copy-back rule carries its why
- [x] CHK-042 [P2] README updated. Evidence: `scripts/README.md`, `scripts/lib/README.md`, cli-mistral-vibe README
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Evidence: the live check ran in a session scratch folder
- [x] CHK-051 [P1] scratch/ cleaned before completion. Evidence: the scratch Vibe home holding a token copy was removed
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
