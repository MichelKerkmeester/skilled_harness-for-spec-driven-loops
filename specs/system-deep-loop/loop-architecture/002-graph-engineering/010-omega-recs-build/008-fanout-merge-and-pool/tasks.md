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

- [x] T001 Confirm the six study rows this phase builds (`specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`). Verify: `rg -c '^\| R(22|23|24|44|45|47) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 6. Evidence: the verify command printed 6 with exit 0; recorded in `scratch/handoff-notes.md` under Baseline.
- [x] T002 Confirm the runtime packages the worktree provisioning installed (RT/node_modules). Verify: ls RT/node_modules/zod lists the package. Run npm ci in RT only as a fallback when it does not. Evidence: `ls -d RT/node_modules/zod` printed the path with exit 0, so no `npm ci` ran; recorded in `scratch/handoff-notes.md` under Baseline.
- [x] T003 Record the baseline of every suite in `plan.md` section 5 before the first edit (`RT/tests/unit`). Verify: each `VT <file>` run prints its passed and failed counts, written into the handoff notes. Evidence: all seven groups ran from `RT` with `npx vitest run --no-coverage` and their passed/failed counts sit in `scratch/handoff-notes.md` under Baseline, including the pre-existing merge-suite failure.
- [x] T004 Confirm the lines this phase edits still sit where `plan.md` names them (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'function normalizeConcurrency|const queue = items.map|const index = queue.shift|function buildPoolSummary' RT/scripts/fanout-pool.cjs` prints lines 45, 550, 910 and 985. Evidence: the verify command printed exactly those four lines; recorded in `scratch/handoff-notes.md` under Baseline.
- [x] T005 Trace how a lineage that halts at its pause step settles in the pool today, for research (`event: "userPaused"`) and for review (stem `deep_review.pause_recorded`), and write the failure class it gets (`RT/scripts/fanout-run.cjs`). Verify: a note in the handoff names the function and line that classify it, and `rg -n 'userPaused|pause_recorded' RT/scripts/fanout-run.cjs` prints nothing at HEAD, quoted beside it. Evidence: `scratch/handoff-notes.md` under Pause settle trace names `checkLineageCompletion` (`lineage-timestamp-window.ts:309`) and `classifyLineageFailure` (`cli-guards.cjs:296`), the `exit` failure class, and quotes the empty `rg` result (exit 1).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Refuse a bad concurrency (REQ-002)

- [x] T006 Throw a `TypeError` naming `concurrency` and the received value when a set width is not a finite positive integer, keep an unset width at 1 and update the JSDoc (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'concurrency must be a positive integer' RT/scripts/fanout-pool.cjs` prints one line. Evidence: the verify chain printed line 55 (`throw new TypeError(...)`) with exit 0.
- [x] T007 Rewrite the clamp test as the refusal test for 0, -1, 2.5, NaN and "3" and add an unset-width case (`RT/tests/unit/fanout-pool.vitest.ts`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed and `rg -c 'clamps a concurrency' RT/tests/unit/fanout-pool.vitest.ts` prints 0. Evidence: the verify chain printed `Tests 44 passed (44)` (0 failed) and found no clamp test name, exit 0.
- [x] T008 [P] Add or confirm schema cases for concurrency 0, 9, "3" and 2.5 (`RT/tests/unit/executor-config.vitest.ts`). Verify: `VT tests/unit/executor-config.vitest.ts` prints 0 failed. Evidence: "npx vitest run --no-coverage tests/unit/executor-config.vitest.ts" printed "Test Files  1 passed (1)" and "Tests  118 passed (118)" with 0 failed, exit 0.

### WP2: Record the width that ran (REQ-005)

- [x] T009 Track `peakActive` and an occupancy integral in `runCappedPool` and pass `configured`, `observed_peak` and `mean_in_flight` into `buildPoolSummary` (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'observed_peak' RT/scripts/fanout-pool.cjs` prints the summary line. Evidence: the verify chain printed `1056:        observed_peak: observedPeak,` with exit 0.
- [x] T010 Write `concurrency.configured` from `fanoutConfig.concurrency` into the stopped-run summary (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'configured' RT/scripts/fanout-run.cjs` prints the line inside `writeStoppedSummary`. Then add a stopped-run case asserting `concurrency` equals `{ configured: <width> }` (`RT/tests/unit/fanout-signal-stop.vitest.ts`). Verify: `VT tests/unit/fanout-signal-stop.vitest.ts` prints 0 failed. Evidence: the verify chain printed `5630:      concurrency: { configured: fanoutConfig.concurrency },` and `Tests  5 passed (5)` with 0 failed, exit 0.
- [x] T011 Add the width cases: width 3 over 2 items, a serial worker under width 4 and an empty pool, and update `resolves an empty pool with a zero summary (all_failed false)` at line 262 so its exact key set gains `concurrency` and `preempted` (`RT/tests/unit/fanout-pool.vitest.ts`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed. Evidence: `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts` printed `Tests  46 passed (46)` with 0 failed, exit 0.

### WP3: Priority with aging (REQ-006)

- [x] T012 Add `priority` (integer 0 to 9, nullable, default null) to `lineageMetadataShape` and `priorityAgeUpMs` (positive integer, default 600000) and `preemptGraceMs` (positive integer, default 1800000) to `fanoutControlShape`, and carry all three through `parseFanoutConfig` (`RT/lib/deep-loop/executor-config.ts`). Verify: `npm run typecheck` in `RT` exits 0 and `rg -n 'priorityAgeUpMs' RT/lib/deep-loop/executor-config.ts` prints at least two lines. Evidence: the verify chain printed lines 1097, 1162 and 1303, `npm run typecheck` exited 0, and the suite printed `Tests  135 passed (135)` (exit 0).
- [x] T013 Add `priorityOf`, `ageUpMs` and an injectable `nowMs` to `runCappedPool`, keep each entry's first enqueue time and pick the lowest effective rank in `pump`, floored at 0 and with an unset priority ranked as 5 when any entry has one, with the plain `queue.shift()` path when no entry has a priority (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'effectiveRank|effective_rank' RT/scripts/fanout-pool.cjs` prints the pick and the `started` field. Evidence: the verify command printed `pickQueuedIndex` returning `effectiveRank` (line 688), the `effective_rank` started-event field (line 509) and the pump destructure (line 1023), exit 0; `node --check RT/scripts/fanout-pool.cjs` exited 0.
- [x] T014 Pass `priorityOf` and `ageUpMs` from the parsed config to the pool (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'priorityAgeUpMs' RT/scripts/fanout-run.cjs` prints one line near the `runCappedPool` call. Evidence: the verify chain printed `5665:    ageUpMs: fanoutConfig.priorityAgeUpMs,` and `node --check` exited 0; `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` printed `Tests  248 passed (248)` with exit 0, after the runner held the measured `mean_in_flight` to one decimal so the pre-existing cassette replay test stops comparing a live timing ratio between two runs.
- [x] T015 Add the pick cases: no priorities in index order, [5, 0, 5] under width 1, [null, 0, null] under width 1 starting index 1 and then 0 and 2, an injected clock nine age-up windows after start with priority 9 at index 0 and priority 2 at index 1 flooring both ranks to 0 so index 0 starts first, retry keeping its enqueue time and index-order ties (`RT/tests/unit/fanout-pool.vitest.ts`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed. Evidence: `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts` printed `Tests  52 passed (52)` and `Test Files  1 passed (1)` with exit 0, covering the six new pick cases.
- [x] T016 [P] Add the schema cases: 0 to 9 and null accepted, 10, -1, 1.5 and "1" refused, a manifest branch priority reaching its compiled lineages and replicas inheriting it (`RT/tests/unit/executor-config.vitest.ts`). Verify: `VT tests/unit/executor-config.vitest.ts tests/unit/fanout-lineage-config.vitest.ts` prints 0 failed. Evidence: `npx vitest run --no-coverage tests/unit/executor-config.vitest.ts tests/unit/fanout-lineage-config.vitest.ts` printed `Test Files  2 passed (2)` and `Tests  135 passed (135)` with 0 failed, exit 0.

### WP4: Safe-point preempt (REQ-007)

- [x] T017 Accept a worker result `{ preempted: true }` in `handleSettledResult`, requeue it without touching `retryCounts`, emit a `preempted` event and count it in `buildPoolSummary` outside `failed` (`RT/scripts/fanout-pool.cjs`). Verify: `rg -n 'preempted' RT/scripts/fanout-pool.cjs` prints the settle branch and the summary count. Evidence: the verify chain printed the settle branch at lines 850-864 (`result.output.preempted === true`, the `preempted` event, `queue.push(index)`) and the summary count at line 1155, exit 0.
- [x] T018 Add `preempt` to `FANOUT_FLAGS` and a `--preempt <label>` branch beside `--stop` that refuses a label failing the label pattern or not live, writes the lineage's pause sentinel by loop type and appends `preempt_requested` (`RT/scripts/fanout-run.cjs`). Verify: `rg -n "'preempt'|preempt_requested" RT/scripts/fanout-run.cjs` prints the flag and the row. Evidence: the step verify chain printed `38:  'stop', 'preempt', 'maxIterations',` and `1620:  appendFanoutStatusLedger(ledgerPath, { event: 'preempt_requested', label, at });` with exit 0, and `node --check RT/scripts/fanout-run.cjs` exited 0.
- [x] T019 After a lineage exits, before the failure checks, return a preempted result only when a `preempt_requested` row for its label was written after this dispatch's latest `started` row, no `preempted` or `preempt_expired` row for that label follows that request and the state log holds its loop's pause record (`event: "userPaused"` for research, stem `deep_review.pause_recorded` with `data.normalizedStopReason: "userPaused"` for review) whose timestamp is later than the request (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'userPaused|pause_recorded' RT/scripts/fanout-run.cjs` prints the check. Evidence: the step verify chain printed the pause-record helper at lines 1627-1649 and `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` printed `Tests 257 passed (257)` with 0 failed, exit 0, including the halted research and review settle cases and the no-request sentinel case.
- [x] T020 Before a dispatch whose latest lineage row is `preempted`, remove the sentinel, append `resumed_after_preempt` and append `preempt_uncertain` when iteration files on disk outnumber iteration rows (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'resumed_after_preempt|preempt_uncertain' RT/scripts/fanout-run.cjs` prints both rows. Evidence: the verify chain printed `1761:    event: 'resumed_after_preempt',` and `1772:`/`1773:` for `preempt_uncertain`, exit 0, and `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` printed `Tests 258 passed (258)` with 0 failed, exit 0.
- [x] T021 On each progress heartbeat, read `preempt_requested` rows for the live lineages and cancel a request with no `preempted` row after it once `preemptGraceMs` has passed since it: remove the sentinel, append `preempt_expired` and send no signal (`RT/scripts/fanout-run.cjs`). Verify: `rg -n 'preempt_expired' RT/scripts/fanout-run.cjs` prints the row and no `signal` call sits in the same function. Evidence: the step verify chain printed four `preempt_expired` lines (1654, 1664, 1710, 1743) and `rg -n 'signalIfPresent|process\.kill'` printed nothing inside `expireStalePreemptRequests` (lines 1624-1673); `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` printed `Tests 259 passed (259)` with 0 failed, exit 0, including the expired-request case where the sentinel is removed, one `preempt_expired` row carries the request's `at`, the lineage receives no signal and settles `fulfilled`.
- [x] T022 Map `preempt_requested`, `preempted`, `resumed_after_preempt` and `preempt_expired` in the snapshot state map and the `--status` output (`RT/scripts/fanout-run.cjs`). Verify: `VT tests/unit/fanout-status.vitest.ts` prints 0 failed with a preempted lineage shown as queued. Evidence: `npx vitest run --no-coverage tests/unit/fanout-status.vitest.ts` printed `Test Files  1 passed (1)` and `Tests  8 passed (8)` with 0 failed, exit 0, the new case showing both preempted row shapes as `queued` and the request, expiry and resume rows as `running`.
- [x] T023 Add the pool case for a preempted result that is requeued and then succeeds (`RT/tests/unit/fanout-pool.vitest.ts`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed. Evidence: the step verify chain `rg -n 'preempted' .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs && cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts` printed `Tests 53 passed (53)` with 0 failed, exit 0, covering the requeue-then-succeed case.
- [x] T024 Add the runner cases: non-live label refused, sentinel and row written, preempted settle with iteration files kept for a research lineage and for a review lineage, sentinel removed on re-dispatch, a resumed lineage that then completes settling `fulfilled`, expiry with no signal and an operator sentinel with no request settling as today (`RT/tests/unit/fanout-run.vitest.ts`). Verify: `VT tests/unit/fanout-run.vitest.ts` run alone prints 0 failed. Evidence: `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` printed `Tests 259 passed (259)` with 0 failed, exit 0, including the expiry case, the six `--preempt` cases, the three settle cases and the re-dispatch cases: the research lane clears `.deep-research-pause`, writes `resumed_after_preempt` with the stored `session-alpha-stored` session, records no `preempt_uncertain` and settles `fulfilled`; the review lane clears `.deep-review-pause`; and two iteration files over one state row write `preempt_uncertain` with `iterations_on_disk` 2 and `iterations_recorded` 1.
- [x] T043 Treat a `preempted` row as closing the attempt in `collectOpenLineages` and in `writeStoppedSummary` (a queued preempted lineage gets a `stopped` row), so a restart neither marks it orphaned nor charges a retry (`RT/scripts/fanout-pool.cjs`, `RT/scripts/fanout-run.cjs`). Verify: `VT tests/unit/fanout-pool.vitest.ts` prints 0 failed with a case where a ledger ending in `preempted` yields no orphan and `readRetryCountsFromLedger` returns no charge. Evidence: `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts` printed `Test Files  1 passed (1)` and `Tests  54 passed (54)` with 0 failed, exit 0, including the new case where a ledger ending in `preempted` (event or status) yields no live lineage, no orphan row and no retry charge; the `writeStoppedSummary` half landed in a later step, where `npx vitest run --no-coverage tests/unit/fanout-signal-stop.vitest.ts tests/unit/fanout-stop.vitest.ts` printed `Test Files  2 passed (2)` and `Tests  10 passed (10)` with 0 failed, exit 0, including the queued preempted lineage's `stopped` row written after its `preempted` row.

### WP5: Severity splits (REQ-004)

- [x] T025 Keep `_severity_by_lineage` in `addReviewFinding` and in the near-duplicate path, and drop it in `comparableRecord` (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n '_severity_by_lineage' RT/scripts/fanout-merge.cjs` prints the writes and the delete. Evidence: the verify command printed 8 lines (352 comparison exclusion, 463 delete, 611 read, 642 and 664 near-duplicate and same-id writes, 678 agreeing-lineage write, 1860 builder call, 1924 registry field), exit 0, and the four-file verify `npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts tests/unit/fanout-merge-latest-record.vitest.ts tests/unit/fanout-merge-question-shape.vitest.ts` printed `Tests 119 passed (119)`.
- [x] T026 Build `severityDisagreements` from same-id splits and from identity splits after `countDistinctFindings`, and add it to the merged review registry (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n 'severityDisagreements' RT/scripts/fanout-merge.cjs` prints the builder and the registry field. Evidence: the verify command printed line 1860 (builder call) and line 1924 (registry field), exit 0, and the four-file verify `npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts tests/unit/fanout-merge-latest-record.vitest.ts tests/unit/fanout-merge-question-shape.vitest.ts` printed `Tests 119 passed (119)` with the empty-list and identity-split cases in that run.
- [x] T027 Print a severity disagreement section in `buildAttributionMd` for a review merge, with a "none" line when the list is empty. Pass `mergedRegistry` as `options.mergedRegistry` at the call in `main` (`fanout-merge.cjs:1919`) and print the sections only when it is present, so two-argument callers keep today's output (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n 'Severity disagreements' RT/scripts/fanout-merge.cjs` prints one line. Evidence: the verify command printed `1992:    lines.push('', '## Severity disagreements', '');`, exit 0, and `npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts` printed `Test Files 1 passed (1)` and `Tests 110 passed (110)` with the split, none-line and two-argument cases in that run.
- [x] T028 Add the merge cases: a P0 and P1 split on one id, agreeing lineages and a split across two ids of one identity (`RT/tests/unit/fanout-merge.vitest.ts`). Verify: `VT tests/unit/fanout-merge.vitest.ts` prints 0 failed. Evidence: the three new cases pass (P0/P1 split on one id keeps P0 and the verdict FAIL, agreeing lineages list nothing, one identity split listed once) and the step's four-file verify command printed `Test Files 4 passed (4)` and `Tests 119 passed (119)`; the `research synthesis lineage evidence` fixture now writes `## Supported Claims` and `## Non-Claims` into `research.md`, because the closeout refuses a research synthesis missing either heading.

### WP6: Cross-lineage clusters (REQ-003)

- [x] T029 Add `groupFindingClusters` with the two-signal rule REQ-003 states (Jaccard overlap of 5-character-or-longer tokens at or above 0.15 and one shared normalized `file:line` anchor), union-find grouping, an order-independent key built like `groupFindingIdentities` but prefixed `fcl-` and a candidate list sorted by overlap descending and then by the two finding keys ascending, cut to the first 50 (`RT/lib/deep-loop/finding-identity.cjs`). Verify: `rg -n 'function groupFindingClusters' RT/lib/deep-loop/finding-identity.cjs` prints one line. Evidence: `rg -n 'function groupFindingClusters' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/finding-identity.cjs` printed `250:function groupFindingClusters(findings, options = {}) {` and `npx vitest run --no-coverage tests/unit/finding-identity.vitest.ts` printed `Tests 11 passed (11)`, exit 0.
- [x] T030 Add eight findings taken from the 009 registry, the three cross-lineage duplicates the rule finds plus non-duplicates that share only a hub anchor (`RT/tests/fixtures/finding-clusters/`). The three pairs are `finding-4-1-p1-add-an-experiment-policy-manifest-and-decisio...` with `finding-4-3-p2-no-pre-registered-claim-for-a-loop-s-result-o...`, `finding-4-2-p1-make-every-new-benchmark-claim-carry-a-receip...` with `finding-4-2-p2-benchmark-results-carry-no-grader-provenance-...` and that grader provenance finding with `finding-4-4-p2-add-an-evidence-class-taxonomy-and-private-ar...`. Verify: `ls RT/tests/fixtures/finding-clusters` lists the fixture file and the T033 regression joins exactly those three cross pairs. Evidence: `ls .skilled/skills/system-deep-loop/runtime/tests/fixtures/finding-clusters` printed `findings.json`, and `npx vitest run --no-coverage tests/unit/finding-identity.vitest.ts` printed `Tests 12 passed (12)` with the regression joining exactly the three cross pairs, exit 0.
- [x] T031 Call the cluster step in `mergeResearchRegistries` and `mergeReviewRegistries` after flattening, write `_cluster_id`, `_corroboration` and `_uncorroborated`, count a lineage toward `_corroboration` only when its `untrustByLineage` entry for that cluster member is null, so a runner failure, an unexamined pass and an `evidence_seal_mismatch:<n>` pass each withhold it and add `findingClusters` and `clusterCandidates` (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n 'findingClusters|clusterCandidates' RT/scripts/fanout-merge.cjs` prints the calls and both fields. Evidence: the verify command printed 1120 and 1913 (the two post-flatten calls), 1187-1188 and 1979-1980 (both registry fields) plus 1725 and 1758 inside the annotating helper, exit 0.
- [x] T032 Print a corroboration section in `buildAttributionMd` with cluster, corroborated and uncorroborated counts and the top clusters, worded as "not corroborated by this rule" (`RT/scripts/fanout-merge.cjs`). Verify: `rg -n 'not corroborated by this rule' RT/scripts/fanout-merge.cjs` prints one line. Evidence: `rg -n 'not corroborated by this rule' .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` printed line 2075 (the Uncorroborated count) and the verify chain's `npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts` printed `Tests 118 passed (118)`, exit 0, with the section printed for research and review merges only when `mergedRegistry` is passed.
- [x] T033 Add the cluster cases: a shared-anchor restatement, a hub-anchor non-duplicate, no shared anchor, arrival order, the same 50 candidates for two arrival orders and an untrusted lineage, plus the fixture regression (`RT/tests/unit/finding-identity.vitest.ts`). Verify: `VT tests/unit/finding-identity.vitest.ts` prints 0 failed. Evidence: `npx vitest run --no-coverage tests/unit/finding-identity.vitest.ts` printed `Tests 12 passed (12)`, exit 0, covering the restatement, hub-anchor, no-anchor, arrival-order, fixture-regression and 500-finding cases.
- [x] T034 Add the merge cases for the annotations, the two registry fields and the attribution section, a second lineage that reports the finding only from a pass with an untrust reason joins the cluster and leaves `_corroboration` at 1, with every existing verdict test unchanged (`RT/tests/unit/fanout-merge.vitest.ts`). Verify: `VT tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts` prints 0 failed. Evidence: `npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts` printed `Test Files 2 passed (2)` and `Tests 125 passed (125)`, covering the two-lineage cluster, the single-lineage `_uncorroborated` mark, both registry fields, the rejected lineage, the untrusted-pass lineage, the review annotation and the unchanged verdict tests; the step's four-file verify printed `Tests 128 passed (128)`; with the attribution corroboration case added by this step, the two-file verify printed `Tests 127 passed (127)` and the section's counts matched the merged registry.

### WP7: Docs (REQ-008)

- [x] T035 [P] Describe the refusal, the width block, the priority pick and the preempted outcome (`RT/feature-catalog/fanout/fanout-pool.md`). Verify: `rg -n -i 'clamp' RT/feature-catalog/fanout/fanout-pool.md` prints nothing and `rg -c 'observed_peak|priority|preempted' RT/feature-catalog/fanout/fanout-pool.md` prints 3 or more. Evidence: the phase verify chain printed no clamp line and 7, exit 0.
- [x] T036 [P] Describe clusters, corroboration and severity splits (`RT/feature-catalog/fanout/fanout-merge.md`). Verify: `rg -c '_corroboration|severityDisagreements' RT/feature-catalog/fanout/fanout-merge.md` prints 2 or more. Evidence: the phase verify chain printed 2, exit 0.
- [x] T037 [P] Describe the `--preempt` verb and its four rows (`RT/feature-catalog/fanout/fanout-run.md`). Verify: `rg -c 'preempt' RT/feature-catalog/fanout/fanout-run.md` prints 4 or more. Evidence: the phase verify chain printed 9, exit 0.
- [x] T038 [P] Change step 1 to check the refusal (`RT/manual-testing-playbook/fanout/fanout-pool-concurrency-cap.md`). Verify: `rg -n -i 'clamps concurrency' RT/manual-testing-playbook/fanout/fanout-pool-concurrency-cap.md` prints nothing. Evidence: the phase verify chain printed no old wording, exit 0.
- [x] T044 [P] Describe `priority` 0 to 9 per lineage and `priorityAgeUpMs` (`RT/feature-catalog/fanout/fanout-config-schema.md`). Verify: `rg -c 'priority' RT/feature-catalog/fanout/fanout-config-schema.md` prints 1 or more. Evidence: the phase verify chain printed 4, exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T039 Run every suite in `plan.md` section 5, with `fanout-run.vitest.ts` alone (`RT/tests`). Verify: each run prints 0 failed and a count at or above its T003 baseline. Evidence: each group ran from `RT` with `npx vitest run --no-coverage` and printed all files passed with 0 failed: pool 56 passed (baseline 43), executor-config + lineage-config 135 (127), finding-identity 13 (6), the four merge files 133 (baseline 115 passed with 1 failed, and that failure is gone), status + stop + signal-stop 19 (15), fanout-run alone 281 (248) and integration 4 (4).
- [x] T040 Run both typechecks (`RT`). Verify: `npm run typecheck` exits 0 and `npm run typecheck:tests` reports no error in a file this phase changed. Amended at closeout: the original "each exit 0" premise contradicts the opt-in tests project, which shipped with a recorded baseline of 212 errors in 54 files and reports 112 errors in 50 files today, none of them in this packet's files. Evidence: `npm run typecheck` exited 0; `npm run typecheck:tests` exited 2 with 112 errors in 50 files, and `rg 'fanout-pool|fanout-run|fanout-merge|finding-identity|executor-config|fanout-signal-stop|fanout-status|fanout-lineage-config'` over that output printed no `error TS` line.
- [x] T041 Check code comments for ephemeral labels (`RT/scripts`, `RT/lib/deep-loop`). Verify: `rg -n 'REQ-0|R2[234]\b|R4[457]\b|T0[0-9]{2}|specs/' RT/scripts/fanout-pool.cjs RT/scripts/fanout-run.cjs RT/scripts/fanout-merge.cjs RT/lib/deep-loop/finding-identity.cjs` prints no line this phase added. Evidence: the verify command printed nothing and exited 1, so no line in those four files carries a task id, finding id, R number or spec path.
- [x] T042 Close the packet with a strict validation run (`008-fanout-merge-and-pool`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/008-fanout-merge-and-pool --strict` prints `RESULT: PASSED`. Evidence: the verify command printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED` on the closeout tree, and `check-completion.sh` printed `RESULT: READY FOR COMPLETION`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` — T001 to T044 are ticked, with the command and its result on each line.
- [x] No `[B]` blocked tasks remaining — no task in this packet carries `[B]`.
- [x] Each of the six recommendations holds a happy path and a failure case in the unit suites — R22 `refuses a concurrency that cannot be a width before any worker runs` (`fanout-pool.vitest.ts:335`) and `runs one item at a time when no concurrency is set` (:367); R23 `joins two lineages that restate one gap and share an anchor` (`finding-identity.vitest.ts:143`) and `keeps a low-overlap pair apart on a shared hub anchor` (:170); R24 `keeps the strongest severity, lists both calls and keeps the verdict FAIL when lineages split P0 and P1 on one id` (`fanout-merge.vitest.ts:1129`) and `lists nothing when every lineage agrees on the severity` (:1145); R44 `records the configured width and the peak slots actually held` (`fanout-pool.vitest.ts:302`) and `records peak 1 and a mean in flight near 1 for a serial worker under a wider width` (:318); R45 `starts the most urgent lineage first and tags the started event with its rank` (:415) and `floors every aged rank to 0 after nine age-up windows so index order decides` (:484); R47 `requeues a preempted attempt without spending a retry and succeeds on its next turn` (:1192) and `treats a preempted row as closing the attempt with no orphan and no retry charge` (:1386).
- [x] Every suite prints 0 failed and strict validation prints `RESULT: PASSED` — T039 records 0 failed in all seven groups, T040 records the schema typecheck clean, and T042 records the strict run passing.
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

- [x] CHK-001 [P0] The six study rows resolve: `rg -c '^\| R(22|23|24|44|45|47) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 6. [EVIDENCE: printed `6`, exit 0.]
- [x] CHK-002 [P0] The design choices are recorded: `rg -c '^## ADR-00[1-7]' decision-record.md` prints 7. [EVIDENCE: printed `7`, exit 0, ADR-001 to ADR-007.]
- [x] CHK-003 [P1] The suite baseline from T003 is written down before the first edit. [EVIDENCE: `scratch/handoff-notes.md` section Baseline holds the seven groups' passed and failed counts and names commit `f988a3fac665`, which `git merge-base --is-ancestor` confirms predates the phase's `feat` commit `48b8c9506d4`.]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The scripts parse: `node --check` on `fanout-pool.cjs`, `fanout-run.cjs`, `fanout-merge.cjs` and `finding-identity.cjs` each exits 0. [EVIDENCE: four `node --check` runs each printed `exit=0`.]
- [x] CHK-011 [P0] The schema and tests typecheck: `npm run typecheck` in `RT` exits 0 and `npm run typecheck:tests` reports no error in a file this packet changed. Amended at closeout: the full tests project is opt-in and was never green (212 errors in 54 files when it was added, 112 in 50 files today), so its exit code is not the gate. [EVIDENCE: `npm run typecheck` exited 0; `npm run typecheck:tests` exited 2 with 112 errors in 50 files and none of them matched this packet's eight test or schema files.]
- [x] CHK-012 [P1] The cluster step adds no package: `rg -n 'require\(' RT/lib/deep-loop/finding-identity.cjs` prints only `node:` modules. [EVIDENCE: the only hit is `14:const crypto = require('node:crypto');`.]
- [x] CHK-013 [P1] Code comments carry no task id, finding id, R number or spec path: T041 prints no added line. [EVIDENCE: the T041 grep over the four files printed nothing and exited 1.]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Default runs are unchanged (REQ-001): `VT tests/unit/fanout-pool.vitest.ts` includes the no-priority index-order case as passing and `VT tests/unit/fanout-merge.vitest.ts` keeps every verdict test passing. [EVIDENCE: `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts tests/unit/fanout-merge.vitest.ts` printed `Test Files  2 passed (2)` and `Tests  177 passed (177)`, with `starts lineages in index order when no queued priority is set` at `fanout-pool.vitest.ts:390`.]
- [x] CHK-021 [P0] The refusal holds in both places (REQ-002): `VT tests/unit/fanout-pool.vitest.ts tests/unit/executor-config.vitest.ts` prints 0 failed. [EVIDENCE: printed `Test Files  2 passed (2)` and `Tests  180 passed (180)`.]
- [x] CHK-022 [P0] A preempt keeps finished work (REQ-007): `VT tests/unit/fanout-run.vitest.ts` includes the preempted-settle case with its iteration files present as passing. [EVIDENCE: the suite printed `Tests  281 passed (281)` with 0 failed, and `settles a halted research lineage as preempted and keeps its iteration files` sits at `fanout-run.vitest.ts:8955` beside the review case at `:9001`.]
- [x] CHK-023 [P1] Clusters and severity splits hold (REQ-003, REQ-004): `VT tests/unit/finding-identity.vitest.ts tests/unit/fanout-merge.vitest.ts` prints 0 failed. [EVIDENCE: printed `Test Files  2 passed (2)` and `Tests  134 passed (134)`.]
- [x] CHK-024 [P1] Width and priority hold (REQ-005, REQ-006): `VT tests/unit/fanout-pool.vitest.ts` includes the peak and aging cases as passing. [EVIDENCE: the suite printed `Tests  56 passed (56)` with 0 failed, covering `records the configured width and the peak slots actually held` at `:302` and `floors every aged rank to 0 after nine age-up windows so index order decides` at `:484`.]
- [x] CHK-025 [P2] The cluster step stays fast: the timed 500-finding case in `finding-identity.vitest.ts` passes under one second. [EVIDENCE: `clusters 500 findings in under one second` passed inside the 13-test finding-identity run.]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each recommendation names its REQ: `rg -n 'R22|R23|R24|R44|R45|R47' spec.md` prints each one beside its REQ. [EVIDENCE: the grep printed `spec.md:157` to `:162`, where REQ-002 to REQ-007 each open with `R22.`, `R23.`, `R24.`, `R44.`, `R45.` and `R47.`.]
- [x] CHK-FIX-002 [P0] Every producer of a width refuses a bad value: `rg -n 'normalizeConcurrency|concurrency:' RT/scripts/fanout-pool.cjs RT/lib/deep-loop/executor-config.ts` prints the schema line with `.int().positive()`, the `normalizeConcurrency` definition that throws and its one call in `runCappedPool`, plus the `FanoutConfig` field and the `parseFanoutConfig` pass-through. It prints no clamp. [EVIDENCE: hits at `executor-config.ts:1127` (`z.number().int().positive().max(8).default(2)`), `:1199`, `:1340` and `fanout-pool.cjs:56` (the throw), `:634` (the one `runCappedPool` call), `:1194` and `:1208`; no clamp line.]
- [x] CHK-FIX-003 [P0] Every consumer of a merged record ignores the new fields in deep compares: `rg -n 'comparableRecord' RT/scripts/fanout-merge.cjs` shows the four new fields deleted. [EVIDENCE: `comparableRecord` at `fanout-merge.cjs:457` deletes `_severity_by_lineage`, `_cluster_id`, `_corroboration` and `_uncorroborated` at lines 463-466.]
- [x] CHK-FIX-004 [P0] The preempt verb resists a crafted label: the runner test refuses `../x`, an empty label and an unknown label with no file written. [EVIDENCE: `refuses a label that escapes the lineages directory and writes nothing`, `refuses an empty label and writes nothing` and `refuses an unknown label and writes nothing` pass in the 281-test runner run.]
- [x] CHK-FIX-005 [P1] The matrix axes are listed in `plan.md`: `rg -n 'Matrix axes' plan.md` prints one line. [EVIDENCE: printed `plan.md:91`.]
- [x] CHK-FIX-006 [P1] The aging tests inject the clock rather than read `Date.now`: `rg -n 'nowMs' RT/tests/unit/fanout-pool.vitest.ts` prints the aging cases. [EVIDENCE: the grep printed eight lines, including the injectable option at `:43` and the aged-rank case's clock at `:490-502`.]
- [x] CHK-FIX-007 [P1] Evidence is pinned to the closing commit: `git log -1 --format=%H` prints the commit named in the handoff. [EVIDENCE: `git log -1 --format=%H` printed `2945cd75d71eb4ef617426dd94b9a284018bcc63`, the hash `scratch/handoff-notes.md` section Closeout names.]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] `--preempt` writes only the pause sentinel inside `lineages/<label>/` and appends to `orchestration-status.log` and the observability events file: the runner test asserts those three paths and that no other file changes. [EVIDENCE: `writes a research lineage its sentinel and one request row and changes nothing else` passes in the 281-test runner run, with the review sentinel case beside it at `fanout-run.vitest.ts:8826`.]
- [x] CHK-031 [P0] No preempt path signals a process: `rg -n 'signalIfPresent|process.kill' RT/scripts/fanout-run.cjs` prints no line inside the preempt functions. [EVIDENCE: every hit sits in the stop path at lines 1319-1604; the preempt functions run from `expireStalePreemptRequests` at 1624 to the resume block near 1780, and the grep prints nothing between them.]
- [x] CHK-032 [P1] A label that fails the lineage label pattern is refused before any file access, proven by the T024 case. [EVIDENCE: `refuses a label that escapes the lineages directory and writes nothing` and `refuses an empty label and writes nothing` both pass and assert no file was written.]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The pool page no longer says clamp: `rg -n -i 'clamp' RT/feature-catalog/fanout/fanout-pool.md` prints nothing. [EVIDENCE: the grep printed nothing and exited 1.]
- [x] CHK-041 [P1] The merge and run pages name the new fields and rows: T036 and T037 print their counts. [EVIDENCE: `rg -c '_corroboration|severityDisagreements'` on the merge page printed `2`, `rg -c 'preempt'` on the run page printed `11`, and `rg -c 'priority'` on the config schema page printed `4`.]
- [x] CHK-042 [P2] The playbook step checks the refusal: T038 prints nothing for the old wording. [EVIDENCE: `rg -n -i 'clamps concurrency'` on the playbook page printed nothing and exited 1.]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Working files stay in `scratch/`: no untracked file outside the runtime folder and this packet is created. [EVIDENCE: `git status --porcelain` listed no untracked file anywhere in the tree and no change under `.skilled/skills/system-deep-loop/runtime`; the only modified files are packet `tasks.md` files other workers hold.]
- [x] CHK-051 [P1] The new fixture sits with the other fixtures: `ls RT/tests/fixtures` lists `finding-clusters`. [EVIDENCE: the listing shows `finding-clusters` beside `golden-research-default` and `golden-review-default`.]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | 13/13 |
| P1 Items | 13 | 13/13 |
| P2 Items | 2 | 2/2 |

**Verification Date**: 2026-12-14
<!-- /ANCHOR:summary -->
