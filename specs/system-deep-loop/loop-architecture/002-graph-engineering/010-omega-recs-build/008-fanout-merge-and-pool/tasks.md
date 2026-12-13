---
title: "Tasks: Phase 8: fanout-merge-and-pool"
description: "Ordered tasks for the seven work packages of the fan-out phase. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "fanout merge and pool tasks"
  - "fan-out preempt tasks"
  - "finding cluster tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: fanout-merge-and-pool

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

Two shorthands shorten the tasks below. `RT` is `.skilled/skills/system-deep-loop/runtime`, and every `npx vitest` command runs from inside it after `cd RT`. `VT` is `npx vitest run --no-coverage`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the six study rows this phase builds (`specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`). Verify: `rg -c '^\| R(22|23|24|44|45|47) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 6.
- [ ] T002 Confirm the runtime packages the worktree provisioning installed (RT/node_modules). Verify: ls RT/node_modules/zod lists the package. Run npm ci in RT only as a fallback when it does not.
- [ ] T003 Record the baseline of every suite in `plan.md` section 5 before the first edit (`RT/tests/unit`). Verify: each `VT <file>` run prints its passed and failed counts, written into the handoff notes.
- [ ] T004 Confirm the lines this phase edits still sit where `plan.md` names them (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'function normalizeConcurrency|const queue = items.map|const index = queue.shift|function buildPoolSummary' RT/scripts/fanout-pool.cjs` prints lines 45, 550, 910 and 985.
- [ ] T005 Trace how a lineage that halts at its pause step settles in the pool today, for research (`event: "userPaused"`) and for review (stem `deep_review.pause_recorded`), and write the failure class it gets (`RT/scripts/fanout-run.cjs`). Verify: a note in the handoff names the function and line that classify it, and `rg -n 'userPaused|pause_recorded' RT/scripts/fanout-run.cjs` prints nothing at HEAD, quoted beside it.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Refuse a bad concurrency (REQ-002)

- [ ] T006 Throw a `TypeError` naming `concurrency` and the received value when a set width is not a finite positive integer, keep an unset width at 1 and update the JSDoc (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'concurrency must be a positive integer' RT/scripts/fanout-pool.cjs` prints one line.
- [ ] T007 Rewrite the clamp test as the refusal test for 0, -1, 2.5, NaN and "3" and add an unset-width case (`RT/tests/unit/fanout-pool.vitest.ts`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed and `rg -c 'clamps a concurrency' RT/tests/unit/fanout-pool.vitest.ts` prints 0.
- [ ] T008 [P] Add or confirm schema cases for concurrency 0, 9, "3" and 2.5 (`RT/tests/unit/executor-config.vitest.ts`). Verify: `VT tests/unit/executor-config.vitest.ts` prints 0 failed.

### WP2: Record the width that ran (REQ-005)

- [ ] T009 Track `peakActive` and an occupancy integral in `runCappedPool` and pass `configured`, `observed_peak` and `mean_in_flight` into `buildPoolSummary` (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'observed_peak' RT/scripts/fanout-pool.cjs` prints the summary line.
- [ ] T010 Write `concurrency.configured` from `fanoutConfig.concurrency` into the stopped-run summary (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'configured' RT/scripts/fanout-run.cjs` prints the line inside `writeStoppedSummary`. Then add a stopped-run case asserting `concurrency` equals `{ configured: <width> }` (`RT/tests/unit/fanout-signal-stop.vitest.ts`). Verify: `VT tests/unit/fanout-signal-stop.vitest.ts` prints 0 failed.
- [ ] T011 Add the width cases: width 3 over 2 items, a serial worker under width 4 and an empty pool, and update `resolves an empty pool with a zero summary (all_failed false)` at line 262 so its exact key set gains `concurrency` and `preempted` (`RT/tests/unit/fanout-pool.vitest.ts`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed.

### WP3: Priority with aging (REQ-006)

- [ ] T012 Add `priority` (integer 0 to 9, nullable, default null) to `lineageMetadataShape` and `priorityAgeUpMs` (positive integer, default 600000) and `preemptGraceMs` (positive integer, default 1800000) to `fanoutControlShape`, and carry all three through `parseFanoutConfig` (`RT/lib/deep-loop/executor-config.ts`). Verify: `npm run typecheck` in `RT` exits 0 and `rg -n 'priorityAgeUpMs' RT/lib/deep-loop/executor-config.ts` prints at least two lines.
- [ ] T013 Add `priorityOf`, `ageUpMs` and an injectable `nowMs` to `runCappedPool`, keep each entry's first enqueue time and pick the lowest effective rank in `pump`, floored at 0 and with an unset priority ranked as 5 when any entry has one, with the plain `queue.shift()` path when no entry has a priority (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'effectiveRank|effective_rank' RT/scripts/fanout-pool.cjs` prints the pick and the `started` field.
- [ ] T014 Pass `priorityOf` and `ageUpMs` from the parsed config to the pool (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'priorityAgeUpMs' RT/scripts/fanout-run.cjs` prints one line near the `runCappedPool` call.
- [ ] T015 Add the pick cases: no priorities in index order, [5, 0, 5] under width 1, [null, 0, null] under width 1 starting index 1 and then 0 and 2, an injected clock nine age-up windows after start with priority 9 at index 0 and priority 2 at index 1 flooring both ranks to 0 so index 0 starts first, retry keeping its enqueue time and index-order ties (`RT/tests/unit/fanout-pool.vitest.ts`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed.
- [ ] T016 [P] Add the schema cases: 0 to 9 and null accepted, 10, -1, 1.5 and "1" refused, a manifest branch priority reaching its compiled lineages and replicas inheriting it (`RT/tests/unit/executor-config.vitest.ts`). Verify: `VT tests/unit/executor-config.vitest.ts tests/unit/fanout-lineage-config.vitest.ts` prints 0 failed.

### WP4: Safe-point preempt (REQ-007)

- [ ] T017 Accept a worker result `{ preempted: true }` in `handleSettledResult`, requeue it without touching `retryCounts`, emit a `preempted` event and count it in `buildPoolSummary` outside `failed` (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'preempted' RT/scripts/fanout-pool.cjs` prints the settle branch and the summary count.
- [ ] T018 Add `preempt` to `FANOUT_FLAGS` and a `--preempt <label>` branch beside `--stop` that refuses a label failing the label pattern or not live, writes the lineage's pause sentinel by loop type and appends `preempt_requested` (`RT/scripts/fanout-run.cjs`). Verify: `rg -n "'preempt'|preempt_requested" RT/scripts/fanout-run.cjs` prints the flag and the row.
- [ ] T019 After a lineage exits, before the failure checks, return a preempted result only when a `preempt_requested` row for its label was written after this dispatch's latest `started` row, no `preempted` or `preempt_expired` row for that label follows that request and the state log holds its loop's pause record (`event: "userPaused"` for research, stem `deep_review.pause_recorded` with `data.normalizedStopReason: "userPaused"` for review) whose timestamp is later than the request (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'userPaused|pause_recorded' RT/scripts/fanout-run.cjs` prints the check.
- [ ] T020 Before a dispatch whose latest lineage row is `preempted`, remove the sentinel, append `resumed_after_preempt` and append `preempt_uncertain` when iteration files on disk outnumber iteration rows (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'resumed_after_preempt|preempt_uncertain' RT/scripts/fanout-run.cjs` prints both rows.
- [ ] T021 On each progress heartbeat, read `preempt_requested` rows for the live lineages and cancel a request with no `preempted` row after it once `preemptGraceMs` has passed since it: remove the sentinel, append `preempt_expired` and send no signal (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'preempt_expired' RT/scripts/fanout-run.cjs` prints the row and no `signal` call sits in the same function.
- [ ] T022 Map `preempt_requested`, `preempted`, `resumed_after_preempt` and `preempt_expired` in the snapshot state map and the `--status` output (`RT/scripts/fanout-run.cjs`). Verify: `VT tests/unit/fanout-status.vitest.ts` prints 0 failed with a preempted lineage shown as queued.
- [ ] T023 Add the pool case for a preempted result that is requeued and then succeeds (`RT/tests/unit/fanout-pool.vitest.ts`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed.
- [ ] T024 Add the runner cases: non-live label refused, sentinel and row written, preempted settle with iteration files kept for a research lineage and for a review lineage, sentinel removed on re-dispatch, a resumed lineage that then completes settling `fulfilled`, expiry with no signal and an operator sentinel with no request settling as today (`RT/tests/unit/fanout-run.vitest.ts`). Verify: `VT tests/unit/fanout-run.vitest.ts` run alone prints 0 failed.
- [ ] T043 Treat a `preempted` row as closing the attempt in `collectOpenLineages` and in `writeStoppedSummary` (a queued preempted lineage gets a `stopped` row), so a restart neither marks it orphaned nor charges a retry (`RT/scripts/fanout-pool.cjs`, `RT/scripts/fanout-run.cjs`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed with a case where a ledger ending in `preempted` yields no orphan and `readRetryCountsFromLedger` returns no charge.

### WP5: Severity splits (REQ-004)

- [ ] T025 Keep `_severity_by_lineage` in `addReviewFinding` and in the near-duplicate path, and drop it in `comparableRecord` (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n '_severity_by_lineage' RT/scripts/fanout-merge.cjs` prints the writes and the delete.
- [ ] T026 Build `severityDisagreements` from same-id splits and from identity splits after `countDistinctFindings`, and add it to the merged review registry (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n 'severityDisagreements' RT/scripts/fanout-merge.cjs` prints the builder and the registry field.
- [ ] T027 Print a severity disagreement section in `buildAttributionMd` for a review merge, with a "none" line when the list is empty. Pass `mergedRegistry` as `options.mergedRegistry` at the call in `main` (`fanout-merge.cjs:1919`) and print the sections only when it is present, so two-argument callers keep today's output (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n 'Severity disagreements' RT/scripts/fanout-merge.cjs` prints one line.
- [ ] T028 Add the merge cases: a P0 and P1 split on one id, agreeing lineages and a split across two ids of one identity (`RT/tests/unit/fanout-merge.vitest.ts`). Verify: `VT tests/unit/fanout-merge.vitest.ts` prints 0 failed.

### WP6: Cross-lineage clusters (REQ-003)

- [ ] T029 Add `groupFindingClusters` with the two-signal rule REQ-003 states (Jaccard overlap of 5-character-or-longer tokens at or above 0.15 and one shared normalized `file:line` anchor), union-find grouping, an order-independent key built like `groupFindingIdentities` but prefixed `fcl-` and a candidate list sorted by overlap descending and then by the two finding keys ascending, cut to the first 50 (`RT/lib/deep-loop/finding-identity.cjs`). Verify: `rg -n 'function groupFindingClusters' RT/lib/deep-loop/finding-identity.cjs` prints one line.
- [ ] T030 Add eight findings taken from the 009 registry, the three cross-lineage duplicates the rule finds plus non-duplicates that share only a hub anchor (`RT/tests/fixtures/finding-clusters/`). The three pairs are `finding-4-1-p1-add-an-experiment-policy-manifest-and-decisio...` with `finding-4-3-p2-no-pre-registered-claim-for-a-loop-s-result-o...`, `finding-4-2-p1-make-every-new-benchmark-claim-carry-a-receip...` with `finding-4-2-p2-benchmark-results-carry-no-grader-provenance-...` and that grader provenance finding with `finding-4-4-p2-add-an-evidence-class-taxonomy-and-private-ar...`. Verify: `ls RT/tests/fixtures/finding-clusters` lists the fixture file and the T033 regression joins exactly those three cross pairs.
- [ ] T031 Call the cluster step in `mergeResearchRegistries` and `mergeReviewRegistries` after flattening, write `_cluster_id`, `_corroboration` and `_uncorroborated`, count a lineage toward `_corroboration` only when its `untrustByLineage` entry for that cluster member is null, so a runner failure, an unexamined pass and an `evidence_seal_mismatch:<n>` pass each withhold it and add `findingClusters` and `clusterCandidates` (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n 'findingClusters|clusterCandidates' RT/scripts/fanout-merge.cjs` prints the calls and both fields.
- [ ] T032 Print a corroboration section in `buildAttributionMd` with cluster, corroborated and uncorroborated counts and the top clusters, worded as "not corroborated by this rule" (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n 'not corroborated by this rule' RT/scripts/fanout-merge.cjs` prints one line.
- [ ] T033 Add the cluster cases: a shared-anchor restatement, a hub-anchor non-duplicate, no shared anchor, arrival order, the same 50 candidates for two arrival orders and an untrusted lineage, plus the fixture regression (`RT/tests/unit/finding-identity.vitest.ts`). Verify: `VT tests/unit/finding-identity.vitest.ts` prints 0 failed.
- [ ] T034 Add the merge cases for the annotations, the two registry fields and the attribution section, a second lineage that reports the finding only from a pass with an untrust reason joins the cluster and leaves `_corroboration` at 1, with every existing verdict test unchanged (`RT/tests/unit/fanout-merge.vitest.ts`). Verify: `VT tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts` prints 0 failed.

### WP7: Docs (REQ-008)

- [ ] T035 [P] Describe the refusal, the width block, the priority pick and the preempted outcome (`RT/feature-catalog/fanout/fanout-pool.md`). Verify: `rg -n -i 'clamp' RT/feature-catalog/fanout/fanout-pool.md` prints nothing and `rg -c 'observed_peak|priority|preempted' RT/feature-catalog/fanout/fanout-pool.md` prints 3 or more.
- [ ] T036 [P] Describe clusters, corroboration and severity splits (`RT/feature-catalog/fanout/fanout-merge.md`). Verify: `rg -c '_corroboration|severityDisagreements' RT/feature-catalog/fanout/fanout-merge.md` prints 2 or more.
- [ ] T037 [P] Describe the `--preempt` verb and its four rows (`RT/feature-catalog/fanout/fanout-run.md`). Verify: `rg -c 'preempt' RT/feature-catalog/fanout/fanout-run.md` prints 4 or more.
- [ ] T038 [P] Change step 1 to check the refusal (`RT/manual-testing-playbook/fanout/fanout-pool-concurrency-cap.md`). Verify: `rg -n -i 'clamps concurrency' RT/manual-testing-playbook/fanout/fanout-pool-concurrency-cap.md` prints nothing.
- [ ] T044 [P] Describe `priority` 0 to 9 per lineage and `priorityAgeUpMs` (`RT/feature-catalog/fanout/fanout-config-schema.md`). Verify: `rg -c 'priority' RT/feature-catalog/fanout/fanout-config-schema.md` prints 1 or more.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T039 Run every suite in `plan.md` section 5, with `fanout-run.vitest.ts` alone (`RT/tests`). Verify: each run prints 0 failed and a count at or above its T003 baseline.
- [ ] T040 Run both typechecks (`RT`). Verify: `npm run typecheck` and `npm run typecheck:tests` each exit 0.
- [ ] T041 Check code comments for ephemeral labels (`RT/scripts`, `RT/lib/deep-loop`). Verify: `rg -n 'REQ-0|R2[234]\b|R4[457]\b|T0[0-9]{2}|specs/' RT/scripts/fanout-pool.cjs RT/scripts/fanout-run.cjs RT/scripts/fanout-merge.cjs RT/lib/deep-loop/finding-identity.cjs` prints no line this phase added.
- [ ] T042 Close the packet with a strict validation run (`008-fanout-merge-and-pool`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/008-fanout-merge-and-pool --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Each of the six recommendations holds a happy path and a failure case in the unit suites
- [ ] Every suite prints 0 failed and strict validation prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decision record**: See `decision-record.md`
- **Research**: See `../../009-omega-study/research/research.md` section 11 rows R22, R23, R24, R44, R45 and R47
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

A blocked task keeps its `[B]` marker and the command that refused it. The packet does not close while one remains.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The six study rows resolve: `rg -c '^\| R(22|23|24|44|45|47) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 6.
- [ ] CHK-002 [P0] The design choices are recorded: `rg -c '^## ADR-00[1-7]' decision-record.md` prints 7.
- [ ] CHK-003 [P1] The suite baseline from T003 is written down before the first edit.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The scripts parse: `node --check` on `fanout-pool.cjs`, `fanout-run.cjs`, `fanout-merge.cjs` and `finding-identity.cjs` each exits 0.
- [ ] CHK-011 [P0] The schema and tests typecheck: `npm run typecheck` and `npm run typecheck:tests` in `RT` exit 0.
- [ ] CHK-012 [P1] The cluster step adds no package: `rg -n 'require\(' RT/lib/deep-loop/finding-identity.cjs` prints only `node:` modules.
- [ ] CHK-013 [P1] Code comments carry no task id, finding id, R number or spec path: T041 prints no added line.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Default runs are unchanged (REQ-001): `VT tests/unit/fanout-pool.vitest.ts` includes the no-priority index-order case as passing and `VT tests/unit/fanout-merge.vitest.ts` keeps every verdict test passing.
- [ ] CHK-021 [P0] The refusal holds in both places (REQ-002): `VT tests/unit/fanout-pool.vitest.ts tests/unit/executor-config.vitest.ts` prints 0 failed.
- [ ] CHK-022 [P0] A preempt keeps finished work (REQ-007): `VT tests/unit/fanout-run.vitest.ts` includes the preempted-settle case with its iteration files present as passing.
- [ ] CHK-023 [P1] Clusters and severity splits hold (REQ-003, REQ-004): `VT tests/unit/finding-identity.vitest.ts tests/unit/fanout-merge.vitest.ts` prints 0 failed.
- [ ] CHK-024 [P1] Width and priority hold (REQ-005, REQ-006): `VT tests/unit/fanout-pool.vitest.ts` includes the peak and aging cases as passing.
- [ ] CHK-025 [P2] The cluster step stays fast: the timed 500-finding case in `finding-identity.vitest.ts` passes under one second.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each recommendation names its REQ: `rg -n 'R22|R23|R24|R44|R45|R47' spec.md` prints each one beside its REQ.
- [ ] CHK-FIX-002 [P0] Every producer of a width refuses a bad value: `rg -n 'normalizeConcurrency|concurrency:' RT/scripts/fanout-pool.cjs RT/lib/deep-loop/executor-config.ts` prints the schema line with `.int().positive()`, the `normalizeConcurrency` definition that throws and its one call in `runCappedPool`, plus the `FanoutConfig` field and the `parseFanoutConfig` pass-through. It prints no clamp.
- [ ] CHK-FIX-003 [P0] Every consumer of a merged record ignores the new fields in deep compares: `rg -n 'comparableRecord' RT/scripts/fanout-merge.cjs` shows the four new fields deleted.
- [ ] CHK-FIX-004 [P0] The preempt verb resists a crafted label: the runner test refuses `../x`, an empty label and an unknown label with no file written.
- [ ] CHK-FIX-005 [P1] The matrix axes are listed in `plan.md`: `rg -n 'Matrix axes' plan.md` prints one line.
- [ ] CHK-FIX-006 [P1] The aging tests inject the clock rather than read `Date.now`: `rg -n 'nowMs' RT/tests/unit/fanout-pool.vitest.ts` prints the aging cases.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to the closing commit: `git log -1 --format=%H` prints the commit named in the handoff.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] `--preempt` writes only the pause sentinel inside `lineages/<label>/` and appends to `orchestration-status.log` and the observability events file: the runner test asserts those three paths and that no other file changes.
- [ ] CHK-031 [P0] No preempt path signals a process: `rg -n 'signalIfPresent|process.kill' RT/scripts/fanout-run.cjs` prints no line inside the preempt functions.
- [ ] CHK-032 [P1] A label that fails the lineage label pattern is refused before any file access, proven by the T024 case.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The pool page no longer says clamp: `rg -n -i 'clamp' RT/feature-catalog/fanout/fanout-pool.md` prints nothing.
- [ ] CHK-041 [P1] The merge and run pages name the new fields and rows: T036 and T037 print their counts.
- [ ] CHK-042 [P2] The playbook step checks the refusal: T038 prints nothing for the old wording.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Working files stay in `scratch/`: no untracked file outside the runtime folder and this packet is created.
- [ ] CHK-051 [P1] The new fixture sits with the other fixtures: `ls RT/tests/fixtures` lists `finding-clusters`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | [ ]/13 |
| P1 Items | 13 | [ ]/13 |
| P2 Items | 2 | [ ]/2 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
