---
title: "Implementation Plan: Phase 7: run-budgets-and-recovery"
description: "This phase wires the dark hierarchical-budgets library into single-executor research as an optional money cap, adds completed and uncertain write inventories to loop and research stops, records retry lineage on dispatch receipts with code-enforced ceilings and adds an advisory digest index that resume checks."
trigger_phrases:
  - "run budgets and recovery plan"
  - "max cost usd plan"
  - "write inventory plan"
  - "retry lineage plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: run-budgets-and-recovery

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS scripts, TypeScript runtime libraries loaded through `tsx/cjs`, YAML workflow asset and Markdown docs |
| **Framework** | Node test runner for the loop suite, Vitest for the runtime suite |
| **Storage** | `loop-state.jsonl`, the research ledger frames and its `deep-research-state.jsonl` projection, dispatch receipts, a new cost ledger and a new index file under the research artifact directory |
| **Testing** | `node --test` over the deep-loop script tests, `npx vitest run` over named runtime files, `npm run typecheck`, then strict spec validation |

### Overview
Four independent changes share one theme: a run that stops or restarts must know what it spent and what it left half done. R17 adds a cost admit and settle around each research dispatch on top of `HierarchicalBudgetAuthority`. R36 derives write inventories from rows and receipts that already exist. R37 moves the one-redispatch rule from prose into `dispatch-iteration.cjs` and stamps the lineage into receipts. R38 writes a small advisory index and checks it at resume. Code comments added by this phase carry no task ids, finding ids, REQ ids or spec paths, only the durable reason.

**Later change**: the cost cap was later removed by phase 014 (`014-remove-cost-tracking`). The run and its docs no longer read `maxCostUsd`, while the `writes` inventory, the retry ceilings and the digest index stay. This packet remains Complete and no task changes state.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phases 002 and 003 are merged and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `fail 0` on the merged tree, with the count recorded as the new baseline (113 at HEAD `a6bb5252db2` before them).
- [ ] `rg -n "in_flight|isWorkRow" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` prints both names, `isWorkRow` from phase 001 and `in_flight` from phase 002.
- [ ] `ls .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest` prints the path, with npm ci only as a fallback, so `npx vitest` and `npm run typecheck` resolve.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` exits 0 with `fail 0` and a count above the recorded baseline.
- [ ] The runtime commands in §5 exit 0 with no failed test, and `npm run typecheck` exits 0.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK`.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Additive guards at existing run boundaries.

### Key Components
- **`run-cost-budget.ts` (new, R17)**: builds the `AppendOnlyLedger`, `TransitionAuthorizationGateway` and one-rule policy the authority needs, the same wiring the library's own test harness uses [SOURCE: .skilled/skills/system-deep-loop/runtime/tests/hierarchical-budgets/hierarchical-budgets.vitest.ts:101-170]. `openRunBudget(artifactDir, maxCostUsd)` calls `createRoot` once per generation. `admitIteration` calls `admit` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-authority.ts:531] with an estimate equal to the whole remaining cost, so the first overrun fails `budgetVectorFits` at settle and the anomaly blocks the scope [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-authority.ts:1063-1064] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-reducer.ts:630-640]. `settleIteration` calls `settle` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-authority.ts:868] with a receipt, or with `null` for unknown cost, which the library records as `unknown_usage` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-authority.ts:1037]. Cost uses `costBudget` at scale 6 in USD [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-types.ts:201-222]. Tokens, iterations and wall time get non-binding limits. The requestId and reservationId are `admit-g{generation}-i{iteration}`, so a resumed admit of the same iteration returns the existing reservation. Before admitting a new iteration, `openRunBudget` settles any reservation still open for an earlier iteration through the normal settle path, summing that iteration's live and rotated `.out` logs. Only when the sum is null or 0 does it settle with a null receipt, so that spend counts as unknown, never as zero. `run-cost-budget.ts` injects a wall-clock-based `monotonicNow`, because `performance.now()` restarts in every CLI process. `admitIteration` denies with `maxCostReached` before calling `admit` when the remaining cost is 0.
- **`cost-budget.cjs` (new, R17)**: `admit` and `settle` subcommands, loading the TypeScript module through `require('tsx/cjs')` as `dispatch-iteration.cjs` does [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:86]. `settle` sums the iteration's live and rotated `.out` logs with `sumProviderCostFromLog` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs:101-128], following the all-attempts rule of `readLineageProviderCostUsd` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs:130-141]. A total of null or exactly 0 is unknown.
- **`loop.cjs` `writeInventory` (R36)**: reads the latest work row per mutating unit through the `isWorkRow` allowlist that phase 001 adds and phase 002 extends, 002's `in_flight` list and `baselineFor`, and uses phase 002's latest-row reader so a unit whose latest row is a `rollback` row counts as completed [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1159-1167]. `getStatus` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:960] adds `writes` to its return block when `stop !== 'continue'`.
- **`synthesis-closeout.cjs` `dispatchWriteInventory` (R36)**: lists `dispatch-*.intent.json` files, current and `.attempt-<n>.` archives [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:776-781] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:864-890], under `{artifact_dir}/dispatch-receipts` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:281], and stages `writes` on both research records in `closeOut` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs:395].
- **Receipt lineage (R37)**: `archivePriorAttempt` returns the number it archived under, `beginReceipt` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:894-905] keeps `attempt` and `retryOf` in its context and `buildReceiptFacts` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:800-808] writes them into both halves. When `dispatch-iteration.cjs` passes a `focusDigest`, `buildReceiptFacts` writes it into the INTENT facts only. The intent and completion binding compares five keys only [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/post-dispatch-validate.ts:771], so old receipts still verify.
- **Dispatch ceiling (R37)**: `dispatch-iteration.cjs` gains three optional flags in FLAG_NAMES [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:122-140]: `--focus-file`, `--max-dispatch-attempts` and `--max-retries-per-focus`, the last two defaulting to 2. Both ceilings apply only when `loopType === 'research'`, because review dispatches through the same script [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1816]. The workflow writes {next_focus} verbatim to {artifact_dir}/dispatch-focus.txt with the file-write tool, the same pattern as frontier-focus.txt [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1565], and passes `--focus-file "{artifact_dir}/dispatch-focus.txt"` with the two ceiling flags in the research `cli_dispatch_args` [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1594]. Before any executor handler runs, the script counts prior attempts for the deterministic dispatch id. It stores `focusDigest`, the sha256 of the trimmed focus text, as an INTENT fact beside `attempt` and `retryOf`. On a retry it scans the `dispatch-*.intent.json` files under {artifact_dir}/dispatch-receipts, current ones and `.attempt-<n>.` archives, and counts intents whose attempt is above 1 and whose focusDigest matches. It never reads the `iteration_start` focus, which the pre-dispatch writer leaves out and the upcast fills with a per-row digest [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1368-1376] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/legacy-projections/legacy-compatibility.ts:681-691], and never the leaf-written iteration `focus`, which does not exist yet for the iteration being retried.
- **`state-log-index.cjs` (new, R38)**: `record` and `check`. The digest is sha256 of the canonical JSON of the latest iteration record for a run, so the projection's atomic replacement when the log diverges from the ledger [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/legacy-projections/shadow-projection-store.ts:556-576] does not cause a false mismatch.

### Data Flow
Research loop: `step_check_max_duration` [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1045], then the new `step_check_max_cost` calls `cost-budget.cjs admit`. A denial binds `reason: maxCostReached` and skips to synthesis like the duration stop, and the synthesis stop reason rule keeps `maxCostReached from step_check_max_cost` [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1977]. The workflow writes `dispatch-focus.txt`, then the dispatch runs through `dispatch-iteration.cjs`, which refuses a research dispatch past either ceiling. `post_dispatch_validate` [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1706] runs with its one redispatch [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1734], then the new settle step calls `cost-budget.cjs settle`, then `state-log-index.cjs record`. At synthesis, `synthesis-closeout.cjs` stages `writes`. At resume, `step_classify_session` [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:590] runs `state-log-index.cjs check`. Loop: `status` prints `writes` whenever the stop is not `continue`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `runtime/lib/hierarchical-budgets/` | Dark budget ledger | Unchanged, first caller added | `hierarchical-budgets.vitest.ts` still passes |
| `runtime/lib/deep-loop/lifecycle-taxonomy.cjs` `STOP_REASONS` | Closed stop reason enum | Append `maxCostReached` at the end and to the `LoopStopReasonValue` typedef | `lifecycle-taxonomy.vitest.ts` with the exact list extended |
| Stop reason enum declarations in `deep-research.yaml` (step_normalize_pause_events and step_hydrate_summary_metrics) and `deep-review.yaml` (step_normalize_pause_events and step_hydrate_summary_metrics) | Must equal the module set | Add `maxCostReached` to all four. The research rule in step_hydrate_summary_metrics also binds it from `step_check_max_cost`. Review behavior is unchanged | `lifecycle-taxonomy-yaml-parity.vitest.ts` and `rg -n "maxCostReached from step_check_max_cost"` over the workflow asset |
| `deep-research-ledger-schema.ts` synthesis stems | Fixed field rules | Add optional `writes: 'json'` | Gateway accepts a record with and without `writes` in `synthesis-closeout-writes.vitest.ts` |
| `executor-audit.ts` receipts | INTENT and COMPLETION pair | Add two facts | `executor-audit-receipts.test.ts` and `post-dispatch-validate` binding unchanged |
| `dispatch-iteration.cjs` | Single-executor dispatch for research and review | Add research-only ceilings and the three optional flags before receipt | `dispatch-iteration.vitest.ts`, including a review-mode third dispatch that is not refused |
| `loop.cjs` `getStatus` | Stop and reason | Add `writes` | `loop.test.cjs` |
| Fan-out dispatch | Random-nonce dispatch ids [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:770-774] | Not a consumer, attempt stays 1 | `fanout-run.vitest.ts` still passes |
| Review closeout | Shares `closeOut` | Not a consumer, review records unchanged | `synthesis-closeout-counts.vitest.ts` still passes |

Required inventories: `rg -n "buildReceiptFacts|archivePriorAttempt" .skilled/skills/system-deep-loop/runtime` before T013, and `rg -n "STOP_REASONS|stop_reasons_enum|maxDurationReached" .skilled/skills/system-deep-loop/runtime .skilled/commands/deep` before T009.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup confirms the runtime dependencies exist and records both suite baselines after 002 and 003 land. Implementation builds R37 first (smallest and it fixes the cost of a redispatch that R17 settles), then R17, R36 and R38. Verification runs every suite named in §5 and the doc checks.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `run-cost-budget.ts`, `state-log-index.cjs`, the receipt inventory, both dispatch ceilings, receipt facts | Vitest |
| Unit | `writeInventory` through `loop.cjs status` | Node test runner |
| Integration | Workflow asset steps and stop reasons stay in parity | Vitest contract tests |
| Manual | One capped research run on `cli-claude-code` with a cap below one iteration's spend stops after it | Live run, recorded in the implementation evidence |

Commands, run from the repository root unless stated:
- `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/`
- `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/run-cost-budget.vitest.ts tests/hierarchical-budgets tests/unit/hierarchical-budgets-errors.vitest.ts tests/unit/workflow-max-duration.vitest.ts tests/unit/stop-policy-yaml-parity.vitest.ts tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts`
- `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/synthesis-closeout-writes.vitest.ts tests/unit/synthesis-closeout-counts.vitest.ts tests/unit/synthesis-closeout-latest-record.vitest.ts tests/unit/synthesis-closeout-refinements.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts`
- `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/dispatch-iteration.vitest.ts tests/executor-audit-receipts.test.ts tests/unit/executor-audit.vitest.ts tests/unit/verify-iteration.vitest.ts`
- `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/state-log-index.vitest.ts tests/unit/workflow-restart-lifecycle.vitest.ts tests/unit/workflow-steps.vitest.ts`
- `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck`
- `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs`

Each new behavior gets a happy path and one failure case. No test re-asserts the budget library itself, which keeps its own suite.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 001 `isWorkRow` and phase 002 `started` rows, `in_flight` and the `isWorkRow` extension | Internal | Yellow, planned | REQ-002 falls back to baseline rows only |
| Phase 003 `loop.cjs` changes | Internal | Yellow, planned | REQ-002 cannot start until it lands |
| `hierarchical-budgets`, `authorized-ledger`, `event-envelope` libraries | Internal | Green, present at HEAD | REQ-001 has no ledger |
| Runtime `node_modules` (`tsx`, `vitest`, `zod`) | External | Green, installed by the worktree provisioning | npm ci only as a fallback when missing |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a runtime or loop suite fails after merge, a capped run stops on a cost the provider did report or resume classifies a healthy run as invalid-state.
- **Procedure**: revert this phase's commit. Every new field is optional and every new step is skipped when its config is null, so runs, ledgers, receipts and logs written in between stay readable. A run that wrote `deep-research-state.index.json` or `cost-budget-ledger/` keeps those files as inert extras.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation (R37 ──► R17 ──► R36 ──► R38) ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 002 and 003 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | All implementation tasks | Packet close |
<!-- /ANCHOR:phase-deps -->

---
