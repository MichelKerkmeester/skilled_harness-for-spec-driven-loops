---
title: "Implementation Plan: Phase 8: fanout-merge-and-pool"
description: "This phase makes the fan-out pool refuse a bad width, record the width it ran at, pick lineages by an optional aged priority and pause one lineage at a safe point. The merge gains cross-lineage clusters with a corroboration count and a list of severity splits."
trigger_phrases:
  - "fanout merge and pool plan"
  - "fan-out priority aging plan"
  - "finding cluster corroboration plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: fanout-merge-and-pool

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS scripts, one TypeScript schema module loaded through tsx |
| **Framework** | Vitest 4 in the deep-loop runtime package |
| **Storage** | `orchestration-status.log` (JSONL ledger), `orchestration-summary.json`, merged findings registries and `fanout-attribution.md` |
| **Testing** | `npx vitest run --no-coverage` from `.skilled/skills/system-deep-loop/runtime`, `npm run typecheck`, then strict spec validation |

### Overview
The pool changes first: it refuses a bad width, records the width it ran at, picks by aged priority when one is set and learns a `preempted` outcome. The runner then passes priority through and adds the `--preempt` verb with its settle path and sentinel cleanup. The merge last gains a per-lineage severity record and a cross-lineage cluster step that annotates findings and never removes one. Every change lands with a happy path and a failure case in the existing unit suites, and code comments carry no task id, finding id, R number or spec path.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `ls .skilled/skills/system-deep-loop/runtime/node_modules/zod` lists the package as installed by the worktree provisioning, with npm ci only as a fallback.
- [ ] The six study rows resolve: `rg -c '^\| R(22|23|24|44|45|47) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 6.
- [ ] The baseline run of the suites in section 5 is recorded with its pass and fail counts before the first edit.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] Every suite in section 5 prints `failed` 0 and a test count at or above the baseline from T003.
- [ ] `npm run typecheck` and `npm run typecheck:tests` exit 0 in `.skilled/skills/system-deep-loop/runtime`.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Bounded worker pool with an annotating merge.

### Key Components
- **`runCappedPool` in `fanout-pool.cjs`**: Owns slots, the queue and settlement. It gains the refusal in `normalizeConcurrency` (45-51), `peakActive` and an occupancy integral beside `active` (611, 930 and 791), a priority pick in `pump` (910) with an injectable `nowMs` and a `preempted` branch in `handleSettledResult` (735-766) that requeues without touching `retryCounts`. `buildPoolSummary` (985-1015) takes an optional width record and a `preempted` count. `collectOpenLineages` (327-352) treats a `preempted` row as closing the attempt, so `markOrphanedLineages` and `readRetryCountsFromLedger` (268-284) charge no retry for it.
- **`main` in `fanout-run.cjs`**: Passes `priorityOf` and `ageUpMs` to the pool (5639-5648), adds `preempt` to `FANOUT_FLAGS` (31-38) and a `--preempt` branch beside `--stop` (5173-5179). It turns a lineage that halted at its pause record after an unconsumed `preempt_requested` row into a preempted worker result, removes the sentinel before a re-dispatch, expires a request older than `preemptGraceMs` on the progress heartbeat and gives a queued preempted lineage a `stopped` row in `writeStoppedSummary`. `updateLineageSnapshot` (733) and the event-to-status map in `statusForLedgerEvent` (843-861) learn the new rows.
- **`lineageMetadataShape` and `fanoutControlShape` in `executor-config.ts`**: Gain `priority` (997-1003) and `priorityAgeUpMs` and `preemptGraceMs` (1043), passed through `parseFanoutConfig` (1246-1253). Manifest branches carry `priority` through `compileFanoutManifest` (1146-1185) and replicas through `expandLineages` (1329-1341).
- **`finding-identity.cjs`**: Gains `groupFindingClusters`, the two-signal rule from REQ-003 with the union-find and an order-independent key built like the `groupFindingIdentities` key but prefixed `fcl-`, so a cluster key never shares the `fid-` namespace of the review identity keys.
- **`fanout-merge.cjs`**: `addReviewFinding` (596-625) and `chooseReviewCanonicalRecord` (472-478) keep `_severity_by_lineage`. `comparableRecord` (449-456) ignores it. `mergeResearchRegistries` (827) and `mergeReviewRegistries` (1190) call the cluster step after flattening. `buildAttributionMd` (1354) never receives the merged registry today, since its one call in `main` (1919) passes only `refusedLineages`. That call gains `options.mergedRegistry`, and the function prints a corroboration section and, for review, a severity disagreement section only when it is present, so two-argument callers keep today's output.

### Data Flow
The runner parses the fan-out config, which now refuses a bad width and carries `priority`. The pool starts the lowest effective rank first, or index order when no priority is set, tracks the peak and mean in flight and writes `started` rows with `priority` and `effective_rank` when priorities are on. An operator runs `--preempt <label>` from another shell, which writes `lineages/<label>/.deep-research-pause` or `.deep-review-pause` and a `preempt_requested` row. The lineage halts at its next iteration boundary and its state log holds its loop's pause record (`event: "userPaused"` for research, stem `deep_review.pause_recorded` with `data.normalizedStopReason: "userPaused"` for review). The runner returns a preempted result only when a `preempt_requested` row for that label was written after this dispatch's latest `started` row, no `preempted` or `preempt_expired` row follows it and the pause record is later than the request. The pool requeues it with its retry count unchanged, the `preempted` row consumes the request and the next dispatch removes the sentinel and resumes the stored session. A request that reaches no `preempted` row within `preemptGraceMs` is expired on the next progress heartbeat, which removes the sentinel and appends `preempt_expired`. At the end the pool summary carries the width block and the merge reads every lineage, keeps its verdict rule and adds clusters, corroboration and severity splits to the registry and the attribution file.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `runtime/scripts/fanout-pool.cjs` | Owns width, order and settlement | Update | `fanout-pool.vitest.ts` covers refusal, width, priority and preempt |
| `runtime/scripts/fanout-run.cjs` | Owns the CLI, the worker and the ledger rows | Update | `fanout-run.vitest.ts` covers the verb, the settle path and cleanup |
| `runtime/scripts/fanout-merge.cjs` | Owns the merged registries and the attribution file | Update | `fanout-merge.vitest.ts` covers clusters and severity splits |
| `runtime/lib/deep-loop/finding-identity.cjs` | Groups review findings into identities | Update | `finding-identity.vitest.ts` covers the cluster rule and key order |
| `runtime/lib/deep-loop/executor-config.ts` | Validates the fan-out config | Update | `executor-config.vitest.ts` covers concurrency and priority |
| The `--status` branch (5102), `updateLineageSnapshot` (733) and `statusForLedgerEvent` (843) in `fanout-run.cjs` | Read ledger rows into lineage states | Update for the new rows | `fanout-status.vitest.ts` shows a preempted lineage as queued, not running |
| `collectOpenLineages` (327) in `fanout-pool.cjs` and `writeStoppedSummary` in `fanout-run.cjs` | Decide which lineages are still open at restart and at stop | Treat a `preempted` row as closing the attempt and give a queued preempted lineage a `stopped` row | `fanout-pool.vitest.ts` shows a ledger ending in `preempted` yields no orphan and no retry charge |
| `deep-research.yaml` and `deep-review.yaml` pause steps | The safe point the preempt relies on | Unchanged | `rg -n 'step_check_pause_sentinel' .skilled/commands/deep/assets/deep-research.yaml .skilled/commands/deep/assets/deep-review.yaml` prints both |
| Feature catalog and playbook pages under `runtime/` | Describe the clamp and the merge | Update | `rg -n -i 'clamp' .skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-pool.md` prints nothing |

Required inventories:
- Same-class producers of a width: `rg -n 'normalizeConcurrency|concurrency' .skilled/skills/system-deep-loop/runtime/scripts .skilled/skills/system-deep-loop/runtime/lib`. Today the only producers are the schema at `executor-config.ts:1045` and the pool at `fanout-pool.cjs:45`.
- Consumers of the pool summary: `rg -n 'orchestration-summary|buildPoolSummary|all_failed' .skilled/skills/system-deep-loop/runtime/scripts`. A reader that checks a closed key set must accept `concurrency` and `preempted`.
- Consumers of merged finding fields: `rg -n '_lineages|findingIdentities|comparableRecord' .skilled/skills/system-deep-loop`. A deep compare must ignore `_severity_by_lineage`, `_cluster_id`, `_corroboration` and `_uncorroborated`.
- Matrix axes: priority (none, some, all), retry (none, retried), preempt (none, honored, expired, operator sentinel with no request), loop type (research, review), lineage trust (trusted, untrusted), severity (agree, split by id, split by identity).
- Algorithm invariant: the cluster step never changes the count, order or fields of `keyFindings` or `openFindings` other than the four added fields, and the review verdict is computed from the same rows as before.

Two existing tests change on purpose. `clamps a concurrency below 1 up to 1 and still completes` at `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-pool.vitest.ts:276` asserts the clamp that REQ-002 removes, so it becomes the refusal test and an unset-width case takes over its "still completes" half. `resolves an empty pool with a zero summary (all_failed false)` at `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-pool.vitest.ts:262` asserts the exact summary keys, so it gains `concurrency` and `preempted`.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the runtime packages exist, records the suite baseline and traces how a paused lineage settles today.

Implementation follows `tasks.md` in seven work packages. WP1 (R22), WP2 (R44) and WP3 (R45) change the pool in that order because each edits `runCappedPool`. WP4 (R47) follows WP3 so a requeued lineage keeps its place. WP5 (R24) and WP6 (R23) change the merge, with R24 first because both add a section to `buildAttributionMd`. WP7 updates the catalog and playbook pages once the behavior is settled.

Verification reruns every suite, both typechecks and a comment hygiene grep, then closes the packet with a strict validation run.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

All commands run from `.skilled/skills/system-deep-loop/runtime` whose node_modules the worktree provisioning installed.

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Refusal, width record, priority pick, preempted outcome | `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts` |
| Unit | Concurrency and priority schema | `npx vitest run --no-coverage tests/unit/executor-config.vitest.ts tests/unit/fanout-lineage-config.vitest.ts` |
| Unit | Cluster rule, key order, threshold fixture | `npx vitest run --no-coverage tests/unit/finding-identity.vitest.ts` |
| Unit | Merge annotations, severity record, attribution sections | `npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts tests/unit/fanout-merge-latest-record.vitest.ts tests/unit/fanout-merge-question-shape.vitest.ts` |
| Unit | Ledger readers and stop paths beside the new rows | `npx vitest run --no-coverage tests/unit/fanout-status.vitest.ts tests/unit/fanout-stop.vitest.ts tests/unit/fanout-signal-stop.vitest.ts` |
| Serial | `--preempt`, the settle path and cleanup | `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` on its own, since `vitest.config.ts` lists it as serial |
| Integration | A research fan-out end to end | `npx vitest run --no-coverage tests/integration/deep-research-postflip-fanout.vitest.ts` |
| Types | Schema and tests | `npm run typecheck` and `npm run typecheck:tests` |
| Packet | This folder | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/008-fanout-merge-and-pool --strict` |

Tests to add, one happy path and one failure case per change:
- R22: refusal of 0, -1, 2.5, NaN and "3" in the pool, an unset width that runs one at a time and schema refusal of 0, 9, "3" and 2.5.
- R44: width 3 over 2 items gives peak 2, a serial worker under width 4 gives peak 1 and a mean near 1. An empty pool gives peak 0.
- R45: no priorities keep index order, [5, 0, 5] under width 1 starts index 1 first, [null, 0, null] under width 1 starts index 1 and then 0 and 2, an injected clock nine age-up windows after start floors priority 9 at index 0 and priority 2 at index 1 to rank 0 so index 0 starts first, a retry keeps its enqueue time and priority 10 is refused by the schema.
- R47: a preempted worker result is requeued with its retry count unchanged and finishes on its next attempt, `--preempt` on a non-live label exits as an input error, a halted research lineage and a halted review lineage after a request each settle preempted with their iteration files kept, a resumed lineage that then completes settles `fulfilled`, the next dispatch removes the sentinel, an expired preempt removes it without a signal and a ledger ending in `preempted` yields no orphan and no retry charge.
- R24: a P0 and P1 split on one id is listed with both calls and the verdict stays FAIL, agreeing lineages list nothing and a split across two ids of one identity is listed once.
- R23: two lineages restating one gap with a shared anchor form one cluster of lineage count 2, a shared hub anchor with low overlap stays apart, the same words with no shared anchor stay apart, the key and the first 50 candidates are the same for every arrival order and an untrusted lineage joins the cluster without raising `_corroboration`, and so does a lineage whose reporting pass carries an untrust reason.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `npm ci` in the runtime package | Internal | Installed by the worktree provisioning | Fallback npm ci when the T002 check fails |
| Phases 004 and 005 built | Internal | Planned | This phase starts once both are built, per the build order in the parent spec `../spec.md` |
| Phase 005 edits to `fanout-merge.cjs` | Internal | Planned | WP5 and WP6 rebase onto it, no functional dependency |
| Phase 009 edits to `fanout-run.cjs` | Internal | Planned | 009 rebases onto WP3 and WP4, no functional dependency |
| Phase 012 run-index rows at the three `writeOrchestrationSummary` calls in `fanout-run.cjs` | Internal | Planned | 012 lands after this phase, rebases at the summary write sites T010 touches |
| The pause steps in `deep-research.yaml` and `deep-review.yaml` | Internal | Present at HEAD | Without them a preempt has no safe point |

No new package is planned. The cluster step uses `node:crypto` and string handling only.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A fan-out run with no priority and no preempt starts lineages out of index order, the merged review verdict changes on an existing fixture or a preempt loses a recorded iteration.
- **Procedure**: Each work package lands as its own commit, so revert the commit of the package that broke, rerun the suites in section 5 and confirm the baseline counts from T003. The schema field `priority` defaults to null, so a reverted pool ignores a config that still carries it only after the schema commit is reverted too.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 ──► WP2 ──► WP3 ──► WP4 ──► WP5 ──► WP6 ──► WP7 ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | WP1 |
| WP1 concurrency refusal (R22) | Setup | WP2 |
| WP2 width record (R44) | WP1 | WP3 |
| WP3 priority with aging (R45) | WP2 | WP4 |
| WP4 safe-point preempt (R47) | WP3 and the settle trace in T005 | WP7 |
| WP5 severity splits (R24) | Setup | WP6 |
| WP6 clusters (R23) | WP5 | WP7 |
| WP7 docs | WP4 and WP6 | Verification |
| Verification | WP7 | Phase handoff |
<!-- /ANCHOR:phase-deps -->
