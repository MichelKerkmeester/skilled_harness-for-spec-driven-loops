---
title: "Tasks: Automatic OpenCode Go account failover for single dispatches and fan-out"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "account failover dispatch tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Automatic OpenCode Go account failover for single dispatches and fan-out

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Scaffold this child (`005-account-failover-dispatch/`). Verify: `ls` lists `spec.md`. Evidence: `create.sh --level 2 --path` printed the folder.
- [x] T002 Capture pi's limit text on the spent account (scratch probe). Verify: the reply carries `GoUsageLimitError` and `resets in`. Evidence: `429 ... usage limit reached (monthly, resets in 16d 16h)` in spec §2.
- [x] T003 Prove how pi picks its key (scratch probes). Verify: an env key changes nothing and a per-account agent folder does. Evidence: env key still `429`, folder with a bogus key `401 Invalid credential`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add shared exhausted-account marks (`.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-account-state.cjs`). Verify: `npx vitest run tests/unit/quota-account-state.vitest.ts` exits 0. Evidence: 6 passed.
- [x] T005 Skip marked accounts, pin the dispatched pool and serve pi from `pi-agent` (`.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs`). Verify: `npx vitest run tests/unit/quota-pool-registry.vitest.ts` exits 0. Evidence: pin at `quota-pool-registry.cjs:300`, pi grant at `:307`, cases at `tests/unit/quota-pool-registry.vitest.ts:166`, `:181` and `:194`.
- [x] T006 Mark the account on a `quota` failure before any reroute (`.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs`, `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`). Verify: `npx vitest run tests/unit/fanout-run.vitest.ts -t "quota pool"` exits 0. Evidence: hook at `fanout-pool.cjs:1020`, row at `fanout-run.cjs:5919`, 4 passed.
- [x] T007 Add the single-dispatch helper (`.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs`). Verify: `npx vitest run tests/unit/quota-failover-run.vitest.ts` exits 0. Evidence: 6 passed; key strip at `quota-failover-run.cjs:87`, `--standalone` at `:92`, pi clean-exit read at `:190`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run one live call from the spent Barter account (listed first) to the proton account (scratch pools file). Verify: exit 0 and `ok`. Evidence: `go-b-flash hit its usage limit; ... retrying on go-a-flash`, then `ok`, exit 0, and the scratch state file marked `go-b`.
- [x] T009 Run the whole runtime suite (`npm test`). Verify: no failure outside the four contract-digest tests. Evidence: 4555 passed, 9 skipped, 4 failed in `check-contract-drift` and `render-command-contract`, which fail the same with this change stashed.
- [x] T011 Describe quota recovery in the fan-out catalog entry and add the account-switch steps to playbook DLR-003 (`runtime/feature-catalog/fanout/fanout-run.md`, `runtime/manual-testing-playbook/executor/fallback-router.md`). Verify: `node scripts/check-documentation-drift.cjs` prints no errors and the playbook's vitest step exits 0. Evidence: `"errors": []`, 34 passed.
- [x] T010 Name the helper in the dispatch docs and the catalog. Verify: `rg -n quota-failover-run .skilled/skills/system-cli-orchestration` prints the cli-opencode and cli-pi lines. Evidence: `cli-opencode/SKILL.md` §3, both `providers-and-models.md` §5, `fallback-router.md` §2.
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
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: plan.md §6; the pi key is the operator's
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Code passes lint/format checks. Evidence: `npm run typecheck` exit 0
- [x] CHK-011 [P0] No console errors or warnings. Evidence: helper writes only its `[quota-failover]` lines
- [x] CHK-012 [P1] Error handling implemented. Evidence: damaged state file, spawn error and all-spent paths tested
- [x] CHK-013 [P1] Code follows project patterns. Evidence: CommonJS module template and JSDoc
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: acceptance-criteria.md AC-001 to AC-006 Met
- [x] CHK-021 [P0] Manual testing complete. Evidence: T008
- [x] CHK-022 [P1] Edge cases tested. Evidence: non-limit failure, all spent, unpooled model
- [x] CHK-023 [P1] Error scenarios validated. Evidence: pi exit 0 with a limit, damaged state file
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each actionable finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation`.. Evidence: cross-consumer: fan-out and single dispatch share the registry
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed, or instance-only status proven by grep.. Evidence: `rg -n 'opencode run' .skilled/skills --glob '*.cjs'` finds the runner and this helper as dispatchers
- [x] CHK-FIX-003 [P0] Consumer inventory completed for changed helpers, policies, schema fields, response fields, docs, and tests.. Evidence: plan.md affected surfaces
- [x] CHK-FIX-004 [P0] Security/path/parser/redaction fixes include adversarial table tests for delimiter, joined-input, outside-root, no-op, and fallback cases.. Evidence: the stub binary exits 3 on a leaked key and 4 without `--standalone`
- [x] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed.. Evidence: axes: executor (opencode, pi) x account state (fresh, spent, all spent) x model (pooled, unpooled)
- [x] CHK-FIX-006 [P1] Hostile env/global-state variant executed when tests or code read process-wide state.. Evidence: tests set `OPENCODE_API_KEY` and isolate `HOME`, the pools file and the state file
- [x] CHK-FIX-007 [P1] Evidence is pinned to a fix SHA or explicit diff range, not a moving branch-relative range.. Evidence: the feature commit on `worktrees/726-omega-recs-build`
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Evidence: the state file names accounts by path
- [x] CHK-031 [P0] Input validation implemented. Evidence: unknown executor exits 2 with usage
- [x] CHK-032 [P1] Auth/authz working correctly. Evidence: each attempt holds only its account
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized. Evidence: this pass
- [x] CHK-041 [P1] Code comments adequate. Evidence: each env rule carries its why
- [x] CHK-042 [P2] README updated (if applicable). Evidence: `scripts/README.md`, `scripts/lib/README.md`
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Evidence: probes ran in the session scratchpad
- [x] CHK-051 [P1] scratch/ cleaned before completion. Evidence: the probe agent folder was removed
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---



