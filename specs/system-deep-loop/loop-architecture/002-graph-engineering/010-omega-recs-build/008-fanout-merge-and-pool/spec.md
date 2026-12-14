---
title: "Feature Specification: Phase 8: fanout-merge-and-pool"
description: "Fan-out runs hide what happened across lineages. The pool clamps a bad width to 1 without a word and records no width at all. Workers run in plain order with no way to pause one, and the merge cannot see two models naming one gap or disagreeing on a severity."
trigger_phrases:
  - "fanout merge and pool"
  - "phase 8 fanout merge and pool"
  - "fan-out concurrency refusal"
  - "cross-lineage finding clusters"
  - "lineage preempt safe point"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: fanout-merge-and-pool

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 12 |
| **Predecessor** | 007-run-budgets-and-recovery |
| **Successor** | 009-executor-guards-and-secrets |
| **Handoff Criteria** | REQ-001 to REQ-008 meet their acceptance criteria, the fan-out unit suites pass with no failures and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is phase 8 of the phase parent `010-omega-recs-build`, which builds the omega study's 56 recommendations for the system-deep-loop hub. This phase starts once phases 004 and 005 are built. Phases 009 and 011 wait for it, and 012 builds after every other phase. The parent spec `../spec.md` holds the full build order.

**Scope Boundary**: The six fan-out recommendations R22, R23, R24, R44, R45 and R47. Each one changes what the pool or the merge records or how the pool schedules, inside `fanout-pool.cjs`, `fanout-run.cjs` and `fanout-merge.cjs`, plus the schema and clustering module those three call. No executor sandbox, question tool or redaction change (that is 009). No run index (that is 012). No evidence digest in the merge (that is 005).

**Dependencies**:
- The omega study research `../../009-omega-study/research/research.md`, section 11 rows R22, R23, R24, R44, R45 and R47 at lines 131 to 156.
- Phases 004 and 005, which must be built before this phase starts. The full build order is in the parent spec `../spec.md`.
- Edit order on shared files, named in section 6: 005 lands on `fanout-merge.cjs` before this phase. This phase lands on `fanout-run.cjs` before 009, which rebases its `FANOUT_FLAGS` and dispatch edits onto this phase's. This phase also lands on `fanout-run.cjs` before 012, which adds run-index rows at the three `writeOrchestrationSummary` calls and rebases at the summary write sites T010 touches. Phase 012 does not edit `fanout-pool.cjs`.

**Deliverables**:
- A pool that refuses a set concurrency that can never be a width.
- Cross-lineage finding clusters with a corroboration count and a single-lineage mark.
- A per-lineage severity record and a list of severity disagreements in the review merge and in `fanout-attribution.md`.
- A configured width and an observed peak in `orchestration-summary.json`.
- An optional per-lineage priority with aging, with today's order unchanged when no lineage sets one.
- A `--preempt <label>` verb that pauses one lineage at its next iteration boundary, frees its slot and requeues it with its finished work kept.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The pool turns any concurrency below 1 or not a number into 1 [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:45-51], so a direct caller gets a serial run nobody asked for. The fan-out config schema already refuses such a value for the CLI path [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:1045], which is the part of R22 that already exists. The summary the runner writes holds neither the configured width nor the width that really ran [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:985-1015] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:6495-6513]. Workers start in plain index order [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:550] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:910], and the only way to free a slot is `--stop`, which signals every lineage mid-iteration [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1522-1533].

The merge cannot see agreement across lineages. A research finding carries `id`, `text`, `sources` and `addedAtIteration`, while the identity key reads title, summary, description, finding, question and direction [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:333-351], so it falls back to the whole record and two lineages never match. The review merge keeps the strongest severity and drops the lower call without a trace [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:596-625], and the attribution file prints only the lineage table and cost [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:1354-1399].

### Purpose
Make a fan-out run report the width it ran at and schedule and pause lineages without losing work. Show where lineages agreed and where they split.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ node <probe> .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts
0 ERR ExecutorConfigError concurrency: Too small: expected number to be >0
3 ok 3
9 ERR ExecutorConfigError concurrency: Too big: expected number to be <=8
"3" ERR ExecutorConfigError concurrency: Invalid input: expected number, received string
2.5 ERR ExecutorConfigError concurrency: Invalid input: expected int, received number
-1 ERR ExecutorConfigError concurrency: Too small: expected number to be >0

$ python3 -c "<count lineages per finding in 009-omega-study/research/deep-research-findings-registry.json>"
124 Counter({1: 124}) ['_lineages', 'addedAtIteration', 'id', 'sources', 'text']

$ python3 -c "<list keys of 009-omega-study/research/orchestration-summary.json>"
['all_failed', 'base_artifact_dir', 'completed_with_containment_advisory', 'failed', 'failure_classes', 'gauges', 'lineages', 'loop_type', 'orphaned_lineages', 'provider_cost_usd', 'run_id', 'spec_folder', 'succeeded', 'total', 'total_cli_lineages']
```

The probe called `parseFanoutConfig` with two lineages and each concurrency value, read only, against the main checkout's installed runtime at commit `a6bb5252db2`. The 124 findings with one lineage each and the summary with no width key come from the second and third blocks. The pool test `clamps a concurrency below 1 up to 1 and still completes` at `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-pool.vitest.ts:276` asserts today's clamp.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Refuse a set concurrency in `runCappedPool` that is not a positive integer, and keep the existing schema refusal on the CLI path (R22).
- Group findings across lineages with a deterministic two-signal rule, annotate each finding with its cluster and corroboration count and list clusters and near-miss candidates in the merged registry and in `fanout-attribution.md` (R23).
- Record each lineage's severity on a merged review finding and list every severity split in the merged registry and in `fanout-attribution.md` (R24).
- Record the configured width, the observed peak and the time-weighted mean in flight in the pool summary (R44).
- Add an optional `priority` per lineage and a `priorityAgeUpMs` control, picked with aging in `pump`, with plain order unchanged when no lineage sets a priority (R45).
- Add `--preempt <label>`, a `preempted` pool outcome that charges no retry, sentinel cleanup on re-dispatch and a grace expiry that never kills (R47).

### Out of Scope
- Automatic preemption of a running lineage by a higher-priority queued one - this phase ships the mechanism and the operator verb, see ADR-007.
- A `--priority` flag on the deep commands - the config file carries the field in this phase.
- Changing `contentIdentityKey` to read `text` - it would change exact dedupe for every research merge, see ADR-002.
- A semantic or model-judged merge of findings - synthesis keeps that job, see ADR-002.
- Repairing an iteration written but not recorded when a preempt lands. No phase in this parent repairs it. The `preempt_uncertain` row records the gap for the operator, and 007's state log index does not cover it because it records only iterations that passed post-dispatch validation.
- Any change to the YAML pause step in `deep-research.yaml` or `deep-review.yaml` - the safe point already exists.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs | Modify | Concurrency refusal, width record, priority pick with aging, preempted outcome and a `preempted` row closing the attempt in `collectOpenLineages` |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs | Modify | Pass priority and aging to the pool, `--preempt` verb, preempt settle path, grace expiry on the heartbeat, sentinel cleanup, preempt rows and a `stopped` row for a queued preempted lineage |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs | Modify | Cluster annotations, severity per lineage, disagreement list, two attribution sections |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/finding-identity.cjs | Modify | Add the cross-lineage cluster rule beside `groupFindingIdentities` |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Modify | Add `priority` to `lineageMetadataShape` and `priorityAgeUpMs` and `preemptGraceMs` to `fanoutControlShape` |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-pool.vitest.ts | Modify | Replace the clamp test, add width, priority and preempt cases |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts | Modify | Cluster annotations, severity record and attribution sections |
| .skilled/skills/system-deep-loop/runtime/tests/unit/finding-identity.vitest.ts | Modify | Cluster rule cases and the order-independent key |
| .skilled/skills/system-deep-loop/runtime/tests/unit/executor-config.vitest.ts | Modify | Concurrency refusals and the priority field |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts | Modify | `--preempt` verb, preempt settle and sentinel cleanup |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-signal-stop.vitest.ts | Modify | Stopped-run width block |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-status.vitest.ts | Modify | Preempted lineage shown as queued |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/finding-clusters/ | Create | Eight findings taken from the 009 registry as the cluster threshold regression |
| .skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-pool.md | Modify | Refusal instead of clamp, width record, priority and preempted outcome |
| .skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-merge.md | Modify | Clusters, corroboration and severity disagreements |
| .skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-run.md | Modify | The `--preempt` verb and its rows |
| .skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-config-schema.md | Modify | `priority` 0 to 9 per lineage and `priorityAgeUpMs` |
| .skilled/skills/system-deep-loop/runtime/manual-testing-playbook/fanout/fanout-pool-concurrency-cap.md | Modify | Step 1 checks the refusal instead of the clamp |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A fan-out run with no `priority` set and no preempt requested starts lineages in index order, settles them as today and merges to the same verdict as today. Every fan-out unit suite named in `plan.md` passes with no failures, and the two existing tests this phase changes on purpose are named in `plan.md`: `clamps a concurrency below 1 up to 1 and still completes` (`fanout-pool.vitest.ts:276`) and `resolves an empty pool with a zero summary (all_failed false)` (`fanout-pool.vitest.ts:262`), which gains `concurrency` and `preempted`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | R22. `runCappedPool` throws a `TypeError` that names `concurrency` and the received value when `concurrency` is set and is not a finite positive integer. An unset value still runs one at a time. The schema refusal at `executor-config.ts:1045` stays, and a fan-out config with concurrency 0, 9, "3" or 2.5 still fails as an input error naming `concurrency`. |
| REQ-003 | R23. The research merge and the review merge assign every finding a `_cluster_id` and a `_corroboration` count of distinct lineages whose own report of a cluster member carries no untrust reason (the per-lineage, per-finding entry in `untrustByLineage` that `labelUntrustedFindings` reads, which holds `evidence_seal_mismatch:<n>` from phase 005), mark a finding whose cluster holds one lineage with `_uncorroborated: true`, emit `findingClusters` sorted by lineage count then key and emit `clusterCandidates` for cross-lineage pairs that meet one signal of the rule but not both. `clusterCandidates` is sorted by text overlap descending and then by the two finding keys ascending, then cut to the first 50. No finding is removed or rewritten by the cluster step. The rule: two findings join when the Jaccard overlap of their token sets is at least 0.15 and they share at least one anchor. The content text is the first of `title`, `summary`, `text`, `finding` and `description` present, with `[SOURCE: ...]` tags removed, lowercased and split on non-alphanumerics, and a token is kept only at 5 or more characters. The anchors are the `sources` entries plus, for review rows, `file` joined with `line` when both are present, normalized by removing a leading `./` and turning backslashes into slashes. An entry that does not end in `:<line>` is not an anchor, and an anchor ending in `:1` is dropped. Review rows use this same rule for `_cluster_id` and `_corroboration`, while `findingIdentities` and the verdict count keep the existing file plus 0.5 title rule. |
| REQ-004 | R24. A merged review finding carries `_severity_by_lineage` with each lineage's call. The merged registry lists every finding id or identity key whose lineages gave different severities in `severityDisagreements`, with the kept severity and each call, and `fanout-attribution.md` prints the same list for a review merge. The merged verdict rule does not change. |
| REQ-005 | R44. The pool summary and `orchestration-summary.json` carry `concurrency` with `configured`, `observed_peak` and `mean_in_flight`. A stopped run's summary carries `configured` only. |
| REQ-006 | R45. A lineage may set `priority` from 0 (most urgent) to 9, and the fan-out config may set `priorityAgeUpMs`. When any queued lineage has a priority, `pump` starts the entry with the lowest effective rank, where the rank drops by one for each full `priorityAgeUpMs` waited since its first enqueue, floored at 0, ties fall to index order and a retry keeps its first enqueue time. An unset priority ranks as 5 when any queued lineage has one. `priorityAgeUpMs` is a positive integer with default 600000. The queue is fixed at pool start, so every entry waits from the same start time and aging only moves an entry once ranks floor to 0, where index order decides. With no priority set the start order is the index order of today. |
| REQ-007 | R47. `fanout-run.cjs --preempt <label>` refuses a label that is not live, writes that lineage's own pause sentinel and appends a `preempt_requested` row. A lineage whose state log then holds its loop's pause record (`event: "userPaused"` for research, stem `deep_review.pause_recorded` with `data.normalizedStopReason: "userPaused"` for review) settles as `preempted`, is not counted failed, keeps its retry count and is requeued, and its next dispatch removes the sentinel, writes `resumed_after_preempt` and resumes its stored session with its iterations kept. A `preempted` row consumes its request, so a later exit of the resumed lineage settles as today. A `preempted` row closes the attempt for the ledger readers, so a restart neither marks the lineage orphaned nor charges it a retry. The fan-out config may set `preemptGraceMs` (positive integer, default 1800000). The running runner reads `preempt_requested` rows for its live lineages on each progress heartbeat, and once `preemptGraceMs` has passed since a request with no `preempted` row after it, removes the sentinel and appends `preempt_expired`. A lineage is never killed. |
| REQ-008 | The fan-out feature-catalog pages for the pool, the merge, the run and the config schema (`fanout-config-schema.md`) and the concurrency playbook scenario describe the behavior REQ-002 to REQ-007 build, and code comments carry no task id, finding id, R number or spec path. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The open design choices are fixed here as proposals and argued in `decision-record.md`.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | Where a bad concurrency is refused | In the schema (as today) and in the pool. The pool is the one place that turns the number into slots, so it must not run a width nobody asked for, whoever calls it. The 8 ceiling stays a schema policy. |
| ADR-002 | The cluster rule and who owns the merge | Join two findings when the Jaccard overlap of their 5-character-or-longer tokens is at least 0.15 and they share one normalized `file:line` anchor, with the full rule in REQ-003. Annotate and never collapse. Leave the semantic merge to synthesis. On the 009 registry this found 3 cross-lineage pairs that read as true duplicates where text alone or anchors alone were too strict or too loose. |
| ADR-003 | Where severity dissent is recorded | A field on the merged record plus a registry list, with the attribution file printing that list, so a later step reads it without parsing markdown. |
| ADR-004 | What "workers in flight" means | Slot occupancy inside the pool, as a peak and a time-weighted mean, because the pool owns the slots and the mean exposes a slot held for milliseconds by a skipped lineage. |
| ADR-005 | Priority shape and aging | An integer 0 to 9 with aging on whenever a priority is set, and a retry keeps its first enqueue time. The queue is fixed at start, so aging cannot reorder entries until ranks floor to 0, where the pick falls back to index order. |
| ADR-006 | The preempt mechanism | Reuse the per-lineage pause sentinel the research and review workflows already check at each iteration boundary, settle as a new `preempted` outcome outside `failed` and cancel rather than kill once `preemptGraceMs` passes. |
| ADR-007 | Who triggers a preempt | The operator verb only in this phase. Automatic eviction by priority waits until R45 and R47 have run in practice. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `runCappedPool` with concurrency 0, -1, 2.5 or "3" throws before any worker runs, and a fan-out config with concurrency 9 exits as an input error.
- **SC-002**: A research merge of two lineages that restate one gap with a shared anchor reports that cluster with a lineage count of 2, and a finding only one lineage raised carries `_uncorroborated: true`.
- **SC-003**: A review merge where one lineage rates a finding P0 and another P1 keeps P0 and lists the split with both calls in the registry and in `fanout-attribution.md`.
- **SC-004**: A width-3 pool over 2 items reports `observed_peak` 2 and `configured` 3.
- **SC-005**: With width 1 and priorities [5, 0, 5] the second lineage starts first, and with no priorities the start order is 0, 1, 2.
- **SC-006**: A preempted lineage settles as `preempted` and keeps its iteration files and its retry count. It finishes on its next dispatch.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 005 (R16) edits `fanout-merge.cjs` for the evidence digest check | Two branches editing one file conflict | 005 lands first on `fanout-merge.cjs`, then this phase rebases its R23 and R24 edits onto it |
| Dependency | Phase 009 (R40, R41, R42) edits `fanout-run.cjs` and adds `--sandbox-widening` to `FANOUT_FLAGS` | The `--preempt` flag goes into the same list | This phase lands first on `fanout-run.cjs` and adds `preempt` to `FANOUT_FLAGS`, then 009 adds `sandboxWidening` beside it |
| Dependency | Phase 012 (R53) adds run-index rows at the three `writeOrchestrationSummary` calls in `fanout-run.cjs` | Rebase conflicts at the summary write sites, including the one in `writeStoppedSummary` that T010 edits | This phase lands first on `fanout-run.cjs`, then 012 rebases at those sites. The run index row carries only the fields 012 REQ-005 names, so `concurrency` stays in `orchestration-summary.json` |
| Dependency | Phase 011 (R46) benchmarks fan-out overhead | Pool scheduling changes move its numbers | 011 runs after this phase lands, as its own plan states |
| Dependency | Phase 006 (R14) counts executor identities inside one lineage | Two counts could be read as one | 006 reads no `_corroboration` and computes no cross-lineage count. `_corroboration` is the only cross-lineage agreement count, and the attribution text says it counts lineages, not executor identities |
| Risk | A preempt lands between an iteration write and its state row | The iteration stays on disk with no state row | This phase writes `preempt_uncertain` and no phase in this parent repairs the gap. 007 R38 does not see it, since its index holds only validated iterations |
| Risk | A loose cluster joins two distinct findings | A reader trusts a false agreement | Two signals must both hold and records are annotated and never collapsed. The threshold has a fixture taken from real data |
| Risk | The rule misses most real duplicates, since the hand merge folded 124 findings into 56 recommendations | A single-lineage mark reads as "only one model saw it" | The attribution text says "not corroborated by this rule" and `clusterCandidates` hands near misses to synthesis |
| Risk | Aging depends on wall time | Two runs with priorities can start lineages in a different order | Aging runs only when a priority is set and the clock is injectable in tests |
| Risk | The pause step is followed by the model, not by code | A lineage that skips the check never pauses | Once `preemptGraceMs` passes the runner cancels the preempt and the slot stays with that lineage |
| Risk | A direct caller relied on the clamp | It now throws | Only tests call `runCappedPool` outside `fanout-run.cjs` today, and the clamp test is rewritten on purpose |
| Risk | A run stops or crashes while a preempted lineage waits in the queue | The next run marks it orphaned and charges it a retry | A `preempted` row closes the attempt in `collectOpenLineages`, and `writeStoppedSummary` gives a queued preempted lineage a `stopped` row |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The cluster step compares each pair once and runs in under one second for 500 findings on a developer laptop, measured by a timed unit test.
- **NFR-P02**: The priority pick scans the queue once per free slot, and the queue never exceeds the expanded lineage limit the schema sets.

### Security
- **NFR-S01**: `--preempt` writes only the pause sentinel inside the named lineage's own folder plus its ledger rows, and refuses a label that fails the lineage label pattern or is not live.
- **NFR-S02**: No preempt path sends a signal to a lineage process.

### Reliability
- **NFR-R01**: The cluster key, the cluster order and the candidate list do not depend on the order lineages or findings arrive in.
- **NFR-R02**: A preempted lineage loses no iteration that its state log recorded before the pause.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty pool reports `observed_peak` 0, a merge with no findings emits empty `findingClusters`, `clusterCandidates` and `severityDisagreements`. `--preempt` with no label exits as an input error.
- Maximum input: priority accepts 0 to 9 and refuses 10, the schema keeps concurrency at 8 or below and the candidate list keeps the first 50 pairs in the order REQ-003 sets.
- Failure path: a bad concurrency throws before any worker runs, a preempt on a finished or unknown lineage exits as an input error with no sentinel written. A lineage that halts with no `preempt_requested` row settles exactly as today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | Three runtime scripts, one schema module, one clustering module, seven test files and five doc pages |
| Risk | 10/25 | The pool settle path and the merge output feed every fan-out run and the review verdict |
| Research | 8/20 | The cluster threshold was calibrated on the 009 registry, and the preempt settle path today is not yet traced |
| **Total** | **30/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- How does a lineage that halts at its pause step settle in the pool today? Answered by the T005 trace: the completion gate accepts no pause record as a terminal row, so the lineage settles as `exit`, a fatal failure that is not retried. The preempt path now reads the pause record first and returns a `preempted` result, so a requested pause settles as `preempted` and an unrequested one still settles as today.
- Should an untrusted lineage count toward corroboration? Settled as proposed in ADR-002: an untrusted lineage, or a report from a pass with an untrust reason, joins clusters and does not count toward `_corroboration`. Trust is judged per finding, so a lineage with one seal-mismatch pass still counts for findings from its other passes.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, section 11 rows R22, R23, R24, R44, R45 and R47
- Plain language: ../../009-omega-study/research/findings-plain-language.md lines 130 to 136
- Pool: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs
- Runner: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
- Merge: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs
