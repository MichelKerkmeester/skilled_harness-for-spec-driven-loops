---
title: "Tasks: Phase 3: quota-pool-registry-and-account-switch"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "quota pool registry and account switch tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: quota-pool-registry-and-account-switch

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

Commands run from `.skilled/skills/system-deep-loop/runtime`. `R` is `scripts/lib/quota-pool-registry.cjs`. `F` is `scripts/fanout-run.cjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the operator's answer on how OpenCode Go accounts switch (`spec.md`). Verify: `rg -n 'UNKNOWN' spec.md` prints nothing in the open questions section. Evidence: answered 2026-12-17 (manual login swap, wants a faster way); the open questions section now records the answer and the `--standalone` probe, and `rg -n 'UNKNOWN' spec.md` prints nothing.
- [x] T002 Record the router and fan-out suite baseline (`tests/unit/fallback-router.vitest.ts`). Verify: `npx vitest run tests/unit/fallback-router.vitest.ts tests/unit/fanout-run.vitest.ts` exits 0 and its pass count is written in this task line. Evidence: exit 0, 2 files, 259 passed (2026-12-17).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Build the registry from executor config and validate it with `validateFallbackGraph` (`scripts/lib/quota-pool-registry.cjs`). Verify: `node -e` loading a two-pool fixture prints two `quota_pool` values. Evidence: prints `go-a go-b`. Pools are read from the fan-out config's `quotaPools` list outside the zod schema, as the stall watchdog and budget guards are, and each pool names one credential source: `credentialEnv` or an OpenCode `dataHome`.
- [x] T004 Call `resolveFallback` on the `reroute` verdict and narrow `envGrant` to the target pool's key (`scripts/fanout-run.cjs`). Verify: `rg -n 'resolveFallback' scripts/fanout-run.cjs` prints the call. Evidence: `resolveFallback` is called in `scripts/lib/quota-pool-registry.cjs:231`, reached from the pool's `reroute` hook at `scripts/fanout-run.cjs:5693`; the narrowed grant is applied at `scripts/fanout-run.cjs:5908`.
- [x] T005 Write a reroute ledger row naming both pools and the grant id (`scripts/fanout-run.cjs`). Verify: `rg -n 'quota_reroute' scripts/fanout-run.cjs` prints the row builder. Evidence: the `quota_reroute` row builder is at `scripts/fanout-run.cjs:5696`.
- [x] T006 [P] Replace the shipped claim with the runtime caller and its limits (`feature-catalog/executor/fallback-router.md`). Verify: `rg -n 'shipped behavior' feature-catalog/executor/fallback-router.md` prints nothing. Evidence: `rg` exit 1, no output; §2 now names the runner as the one caller and its limits.
- [x] T007 [P] Correct the `fallback-router.ts` row (`lib/deep-loop/README.md`). Verify: `rg -n 'fallback-router.ts' lib/deep-loop/README.md` prints a row naming the quota reroute. Evidence: `lib/deep-loop/README.md:43` names the fan-out quota reroute.
- [x] T011 Count a credential row in `opencode/opencode.db` as a data-home login and keep pools to `cli-opencode` lineages (`scripts/lib/quota-pool-registry.cjs`). Verify: `npx vitest run tests/unit/quota-pool-registry.vitest.ts` exits 0 with the database-login and kind cases. Evidence: `dataHomeHasLogin` at `scripts/lib/quota-pool-registry.cjs:75`, the kind check at `scripts/lib/quota-pool-registry.cjs:192`; cases at `tests/unit/quota-pool-registry.vitest.ts:147`, `:153` and `:158` pass.
- [x] T012 Read the default pools file when the config names no `quotaPools` (`scripts/lib/quota-pool-registry.cjs`, `scripts/fanout-run.cjs`). Verify: `rg -n 'resolveQuotaPoolsSource' scripts/fanout-run.cjs` prints the call. Evidence: `resolveQuotaPoolsSource` at `scripts/lib/quota-pool-registry.cjs:307`, called at `scripts/fanout-run.cjs:5156`, which names the file on stderr.
- [x] T013 Turn the default off for every test (`tests/_support/no-default-quota-pools.ts`, `vitest.config.ts`). Verify: `rg -n 'no-default-quota-pools' vitest.config.ts` prints the setup line. Evidence: `vitest.config.ts:32`.
- [x] T014 Put one account in each pool data home and write the operator's pools file (`~/.local/share/opencode-pools/`). Verify: a `--standalone` probe per home and model with `OPENCODE_API_KEY` unset answers `ok`. Evidence: go-a holds account `acc_01K9VBSQ...`, go-b holds `acc_01KEYW9D...`, all four probes exit 0 with `ok`; the file builds four pools, `go-a-flash` and `go-a-muse` reroute to `go-b-flash` and `go-b-muse`, and a `cli-pi` seat sits in no pool.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Write registry, reroute and grant tests with fixture credential keys (`tests/unit/quota-pool-registry.vitest.ts`). Verify: `npx vitest run tests/unit/quota-pool-registry.vitest.ts` exits 0 and a case asserts pool A's key is absent after reroute. Evidence: exit 0, 12 passed in `quota-pool-registry.vitest.ts`; the absent-key case is the runner case at `tests/unit/fanout-run.vitest.ts:6227` (`SEES_OPENCODE_API_KEY=no` on the rerouted attempt), 3 passed.
- [x] T009 Rerun the T002 suites (`tests/unit/fanout-run.vitest.ts`). Verify: the T002 command exits 0 with the T002 pass count or higher. Evidence: exit 0, 2 files, 262 passed (baseline 259).
- [x] T015 Test the default file through the runner (`tests/unit/fanout-run.vitest.ts`). Verify: `npx vitest run tests/unit/fanout-run.vitest.ts -t 'quota pool'` exits 0. Evidence: exit 0, 4 passed; the file case at `tests/unit/fanout-run.vitest.ts:6293` reroutes `go-a` to `go-b` and stderr names the file.
- [x] T010 Rerun the measured search (`spec.md`). Verify: `rg -l 'resolveFallback|createFallbackRouter' .skilled .opencode` lists a file under `runtime/scripts/`. Evidence: the search lists `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row in `acceptance-criteria.md` is `Met`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: `spec.md` §4 REQ-001 to REQ-005.
- [x] CHK-002 [P0] The operator answered the account-switch question Evidence: `spec.md` §10, answered 2026-12-17.
- [x] CHK-003 [P1] The operator approved the build Evidence: the operator chose "Build all four" on 2026-12-17 (`../004-stall-watchdog-evidence-check/decision-record.md`).
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` exits 0 on every changed `.cjs` file Evidence: `node --check` exit 0 on `quota-pool-registry.cjs`, `quota-recovery.cjs`, `fanout-pool.cjs` and `fanout-run.cjs`.
- [x] CHK-011 [P0] No comment in the change names a spec path or task id Evidence: an `rg` for spec paths and task ids over the added script and test lines finds only two `--spec-folder` fixture arguments, no comment.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met Evidence: `acceptance-criteria.md` rows AC-001 to AC-005 are `Met`.
- [x] CHK-021 [P1] The both-pools-exhausted case ends after one hop Evidence: `tests/unit/quota-pool-registry.vitest.ts:74` (a second reroute is refused naming `go-a` and `go-b`); a cycle or a two-hop chain is refused at build time by `validateFallbackGraph`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] Each pool's grant names exactly one credential key Evidence: `normalizePool` refuses an entry naming both or neither of `credentialEnv` and `dataHome` (`tests/unit/quota-pool-registry.vitest.ts:112`).
- [x] CHK-031 [P0] No credential value appears in a ledger row or test snapshot Evidence: `tests/unit/fanout-run.vitest.ts:6250` asserts no planted value in the ledger; the registry stores key names and paths only.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Catalog §2 and the README row match the runtime caller Evidence: catalog §2 and `lib/deep-loop/README.md:43` name the runner and the registry.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Fixture configs live in the test file or `scratch/` only Evidence: fixtures are temp dirs created inside the two test files.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 4 | 4/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
