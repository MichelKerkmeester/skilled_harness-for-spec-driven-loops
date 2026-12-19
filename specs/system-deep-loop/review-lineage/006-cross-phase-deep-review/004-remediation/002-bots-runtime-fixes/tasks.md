---
title: "Tasks: Phase 2: bots-runtime-fixes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "bots runtime fixes tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: bots-runtime-fixes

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

`R` is `.skilled/skills/system-skilled-bots/runtime`. `T` is `R/tests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
- [x] T001 Record the nine-suite baseline (`T/`). Verify: the nine-suite vitest run prints `Tests  242 passed | 4 skipped (246)`. Evidence (2026-12-19): measured before any change, recorded in the `spec.md` Measured Behavior block. [VERIFIED_AT:65c989dbeb5:e31856b9f367]
- [x] T002 Confirm each finding still sits at its cited line (`R/`). Verify: `rg -n 'ledgerKeyFor|startClaimRenewal|readyViewFromRow|writeRunStateFile|enqueueFenceWrite|applyHostBundle|SHARED_LEASE_TERM_MS' R/lib R/state-service` lists the cited sites. Evidence (2026-12-19): the `rg` listed every cited site before the first edit. [VERIFIED_AT:65c989dbeb5:e6fc73931703]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
- [x] T003 Add an optional `ledgerKey` to `GatewayRoute`, honor it first in `ledgerKeyFor`, and add a helper that raises a ledger's settled spend to a floor (`R/lib/gateway.ts`). Verify: new `gateway.vitest.ts` cases pass and fail with the change reverted. Evidence (2026-12-19): `R/lib/gateway.ts:400` honors the key, `raiseLedgerFloor` at `R/lib/gateway.ts:587`, carried subtraction at `R/lib/gateway.ts:561`. Cases `T/gateway.vitest.ts:699`, `:707`, `:729` pass, and the override and carried cases failed with their lines reverted. [VERIFIED_AT:65c989dbeb5:2df08b044cc6]
- [x] T004 Store the highest renewed spend per ready run and return it with a claim (`R/state-service/server.ts`). Verify: new cases show a lower or non-finite value never lowers the stored one, and a database made without the column opens. Evidence (2026-12-19): `R/state-service/server.ts:362` adds the column to an old table, `:383` keeps `MAX(spent_usd, ?)`, `:455` returns it on claim. Cases `T/shared-lease.vitest.ts:218`, `:237`, `:257`, `:273` pass, and the store, MAX and migration cases failed with each reverted. [VERIFIED_AT:65c989dbeb5:b3f09ae566b6]
- [x] T005 Thread `ledgerKey` from the `runBot` input to the route, pass `ready-<readyId>` from the bridge, raise the local ledger to the claim's spend, and send spend on renew (`R/lib/runner.ts`, `R/lib/bridge.ts`). Verify: a new `bridge.vitest.ts` case refuses a re-claimed run past its cap on a second host. Evidence (2026-12-19): `R/lib/bridge.ts:656` keys the ledger `ready-<id>`, `:658` raises the floor from the claim, `R/lib/runner.ts:2824` threads the key to the route. Cases `T/bridge.vitest.ts:607` and `:642` pass, and failed with the whole bridge change and with the `raiseLedgerFloor` line alone reverted. [VERIFIED_AT:65c989dbeb5:273c29e33b2b]
- [x] T006 Refuse a failed resumed-tree and new-tree run-state write (`R/lib/runner.ts`). Verify: new cases end in a `state-service-unavailable` refusal record. Evidence (2026-12-19): the cases sit in `T/shared-lease.vitest.ts`, which runs the real state service behind a proxy, not in `runner-hardening.vitest.ts`. Resumed site `R/lib/runner.ts:2530`, new-tree site `:2574`. Cases `T/shared-lease.vitest.ts:891` and `:873` pass, and each failed with its site's refusal disabled. [VERIFIED_AT:65c989dbeb5:4dd0c376ac40]
- [x] T007 Check the host branch before the fast-forward (`R/lib/sandbox.ts`). Verify: a new `sandbox.vitest.ts` case refuses a host on another branch. Evidence (2026-12-19): `R/lib/sandbox.ts:425` reads the branch with `git symbolic-ref`. Cases `T/sandbox.vitest.ts:470` and `:503` pass, and the refusal case failed with the check reverted. [VERIFIED_AT:65c989dbeb5:b2b608a3d4cd]
- [x] T008 Evaluate the spend window with `otherHosts: null` when the shared spend write is refused (`R/lib/runner.ts`). Verify: a new case pauses the bot closed. Evidence (2026-12-19): `R/lib/runner.ts:3532` sets `otherHosts = null` on a refused write. Case `T/shared-lease.vitest.ts:929` passes and failed with the line reverted. [VERIFIED_AT:65c989dbeb5:a3f4da3092df]
- [x] T009 Correct the `writeRunStateFile` JSDoc, import `SHARED_LEASE_TERM_MS` in the state service, and fix the request-drain and `bots.cjs` comments (`R/lib/runner.ts`, `R/state-service/server.ts`, `R/lib/request-drain.ts`, `.skilled/bin/bots.cjs`). Verify: `rg -n 'SHARED_LEASE_TERM_MS = ' R` prints one line. Evidence (2026-12-19): the JSDoc at `R/lib/runner.ts:721` names `'written'`, `'fenced'` and `{ failed, detail }`. `rg -n 'SHARED_LEASE_TERM_MS = ' R` prints only `R/lib/shared-lease.ts:15`, and the state service imports it at `R/state-service/server.ts:21`. The comments at `R/lib/request-drain.ts:37` and `.skilled/bin/bots.cjs:32` describe the code. [VERIFIED_AT:65c989dbeb5:5c1ae31d6182]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
- [x] T010 Run the nine suites after every fix (`T/`). Verify: no failure and at least 242 passed. Evidence (2026-12-19): after the review fix of T012 the nine suites printed `Test Files  9 passed (9)` and `Tests  258 passed | 4 skipped (262)` with exit 0, and `npm run typecheck` exited 0. [VERIFIED_AT:65c989dbeb5:22896f0b4ac1]
- [x] T011 Revert each behavior fix once and rerun its case (`R/`). Verify: each new case fails with its fix reverted. Evidence (2026-12-19): every behavior case named in T003 to T008 failed with its fix reverted and passed restored. [VERIFIED_AT:65c989dbeb5:4cc34e321082]
- [x] T012 Run the step 11 review on the changed files (`R/`). Verify: the review returns no P0 and no open P1. Evidence (2026-12-19): the DeepSeek review returned one P1 and one P2, no P0. The P1 (a host that dies after renewing but before its shared-spend entry lands leaves that spend out of the rolling window) predates this change, because before it the re-claiming host's ledger started at zero and the window missed the same spend, so it is recorded under Known Limitations rather than fixed here. The P2 was real: both ready-ledger owner lookups took the first local attempt, so they now take the latest through `latestSpendOwner` (`lib/gateway.ts`), and the case `places a ready ledger run twice on this host at its latest attempt` in `tests/spend-window.vitest.ts` failed with first-match restored and passed with the fix. [VERIFIED_AT:65c989dbeb5:3d12a7688e37]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
- [x] All tasks marked `[x]` [VERIFIED_AT:65c989dbeb5:48f199ca2b41]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:65c989dbeb5:dfdf9422c311]
- [x] Manual verification passed: the revert check of T011 printed a failure for each new case [VERIFIED_AT:65c989dbeb5:9a571d39ec5b]
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Findings**: See `../../review-synthesis.md` §3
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

A blocked task stays `[B]` with its reason, and the packet does not close while one is left.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: REQ-001 to REQ-005 in `spec.md` §4, and `validate.sh --strict` passed before the first code edit. [VERIFIED_AT:65c989dbeb5:e7f39a02c1e1]
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: the affected-surface table in `plan.md` names each site and its test. [VERIFIED_AT:65c989dbeb5:223a7fa10932]
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: the operator answered P1-3 with "Mirror spend on renew (Recommended)" on 2026-12-19. [VERIFIED_AT:65c989dbeb5:228134d3e671]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` in `R` exits 0. [VERIFIED_AT:65c989dbeb5:51e9374da3f3]
- [x] CHK-011 [P0] The nine suites print no failure. [VERIFIED_AT:65c989dbeb5:ad50e40ae1dd]
- [x] CHK-012 [P1] Each new failure path ends in a refusal record or a closed pause, never a silent carry-on. Evidence: T006 and T008. [VERIFIED_AT:65c989dbeb5:7796478ea823]
- [x] CHK-013 [P1] The fixes reuse the existing refusal, fence and ledger helpers. Evidence: `refusalRecord`, `settleUnusedTree` and `readLedger` at the cited sites. [VERIFIED_AT:65c989dbeb5:7347fce3ae6e]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of `acceptance-criteria.md` is Met. [VERIFIED_AT:65c989dbeb5:b918cadcaa03]
- [x] CHK-021 [P0] The revert check of T011 failed each new behavior case. [VERIFIED_AT:65c989dbeb5:b227afea08fb]
- [x] CHK-022 [P1] Edge cases tested: a lower, negative, non-numeric and absent renewed spend (`T/shared-lease.vitest.ts:237`), an old database without the column (`:273`), a ledger already above the floor (`T/gateway.vitest.ts:707`). [VERIFIED_AT:65c989dbeb5:ba46aafa8d49]
- [x] CHK-023 [P1] Error scenarios validated: a fenced renewal stores nothing (`T/shared-lease.vitest.ts:257`), and both failed tree writes refuse (`:873`, `:891`). [VERIFIED_AT:65c989dbeb5:130dd6f8fa57]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Finding classes: P1-3 `cross-consumer` (bridge, gateway, state service, spend reader), P1-4 `class-of-bug` (every `writeRunStateFile` call site), P2-8 `instance-only`, P2-9 `instance-only`, P2-10 to P2-13 `instance-only` comment and constant fixes. [VERIFIED_AT:65c989dbeb5:f475048b6719]
- [x] CHK-FIX-002 [P0] Same-class inventory: `rg -n 'writeRunStateFile\(' R/lib` lists three call sites, and all three now refuse on `{failed}`. `rg -n 'enqueueFenceWrite\(' R/lib/runner.ts` lists three other uses: the one inside `writeRunStateFile` and the record write check their result, and the child snapshot at `R/lib/runner.ts:2881` acts on a fence and goes on after a service failure, because the local side file is written first and the tree is already named. The spend write was the one whose refusal changed nothing. [VERIFIED_AT:65c989dbeb5:a17f23d33a0b]
- [x] CHK-FIX-003 [P0] Consumer inventory: `readGatewaySpend` and `spend-window.ts` both read the new `ready-` ledgers and the `carriedUsd` field; the claim's new `spentUsd` is read only by `parseClaim` in `R/lib/bridge.ts`. [VERIFIED_AT:65c989dbeb5:b3aa2e1c79b3]
- [x] CHK-FIX-004 [P0] Parser input: an unsafe `ledgerKey` such as `../x` falls back to the request ledger (`T/gateway.vitest.ts:699`), and a non-finite or negative `spentUsd` never changes the stored value (`T/shared-lease.vitest.ts:237`). [VERIFIED_AT:65c989dbeb5:b0b4f3b38b6f]
- [x] CHK-FIX-005 [P1] Matrix: three tree-write sites by two outcomes (fenced, failed); the first site was already covered, the other two now have a failed case each. [VERIFIED_AT:65c989dbeb5:29c193125377]
- [x] CHK-FIX-006 [P1] N/A: the changed code reads no new process-wide state. [VERIFIED_AT:65c989dbeb5:aa630650b3d5]
- [x] CHK-FIX-007 [P1] Evidence is pinned by the `VERIFIED_AT` stamp on each task. [VERIFIED_AT:65c989dbeb5:d765063d060e]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret appears in the diff. The tests use the fixture tokens `tok-a` and `tok-b`. [VERIFIED_AT:65c989dbeb5:75045cbec31b]
- [x] CHK-031 [P0] The state service accepts only a finite, non-negative `spentUsd`, and the gateway accepts only a safe-segment `ledgerKey`. [VERIFIED_AT:65c989dbeb5:10d236c29347]
- [x] CHK-032 [P1] The renewal keeps its fence check, so a host without the lease stores no spend (`T/shared-lease.vitest.ts:257`). [VERIFIED_AT:65c989dbeb5:1f5ca5a6da49]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and this file name the same test files and the same typecheck command. [VERIFIED_AT:65c989dbeb5:51c04774a4eb]
- [x] CHK-041 [P1] Each new branch carries a comment with its reason, and none names a spec path or finding id. [VERIFIED_AT:65c989dbeb5:ce1591ba2341]
- [x] CHK-042 [P2] N/A: no README describes the ledger keys or the renewal body. [VERIFIED_AT:65c989dbeb5:253607cbd9af]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Revert copies lived in the session scratchpad, outside the repository. [VERIFIED_AT:65c989dbeb5:61cd165342b4]
- [x] CHK-051 [P1] The packet `scratch/` folder holds no file this work made. [VERIFIED_AT:65c989dbeb5:6bbfed96792e]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-19
<!-- /ANCHOR:summary -->
