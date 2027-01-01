---
title: "runtime/: Fanout results and recovery"
description: "Feature catalog for fan-out."
version: 1.9.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "fan-out write-failure salvage"
  - "fanout-salvage.cjs"
  - "salvage fanout lineage"
  - "recover iteration from stdout"
  - "salvaged_from_stdout event"
  - "fan-out cross-lineage merge"
  - "fanout-merge.cjs"
  - "merge fanout lineages"
  - "strongest-restriction review merge"
  - "cross-model finding attribution"
  - "fan-out pair replay"
  - "score-fanout-pairs.cjs"
  - "fan-out pair census"
  - "near-line cross-body pairs"
  - "pair replay label gate"
  - "fan-out review coverage merge"
  - "mergeReviewRegistries coverage"
  - "review fan-out merged coverage"
  - "candidate dimension search coverage merge"
  - "fan-out config schema"
  - "parseFanoutConfig"
  - "configure fanout executors"
  - "lineage executor schema"
  - "expand lineages label collision"
  - "fan-out worker pool"
  - "fanout-pool.cjs"
  - "run capped pool"
  - "concurrency-capped fanout"
  - "orchestration status ledger"
  - "fixed-rate overrun accounting"
  - "fixed-rate-overrun-accounting"
  - "fixed-rate overrun accounting runtime"
  - "fan-out fixed-rate overrun accounting"
  - "fan-out stall watchdog"
  - "fanout-stall-watchdog"
  - "fan-out stall watchdog runtime"
  - "fan-out fan-out stall watchdog"
  - "persisted-wait crash resume"
  - "persisted-wait-crash-resume"
  - "persisted-wait crash resume runtime"
  - "fan-out persisted-wait crash resume"
---

# runtime/: Fanout results and recovery

[All features](feature-catalog.md) · [Fan-out write-failure salvage](#fan-out-write-failure-salvage) · [Fan-out cross-lineage merge](#fan-out-cross-lineage-merge) · [Fan-out pair replay](#fan-out-pair-replay) · [Fan-out review coverage merge](#fan-out-review-coverage-merge) · [Fan-out config schema](#fan-out-config-schema) · [Fan-out worker pool](#fan-out-worker-pool) · [Fixed-rate overrun accounting](#fixed-rate-overrun-accounting) · [Fan-out stall watchdog](#fan-out-stall-watchdog) · [Persisted-wait crash resume](#persisted-wait-crash-resume)

---

## Fan-out write-failure salvage

After a CLI lineage subprocess exits, some executors (weak CLIs, sandboxed write restrictions) may not have written their iteration `.md` files. The salvage recovers them from the captured stdout.

### How it works

- `runSalvageSweep` reads the lineage state log to discover which iterations completed (`type == 'iteration'` records), checks each expected `iteration-N.md`, and recovers missing or empty files from the saved stdout.
- `extractTextFromOpencodeJson` concatenates the opencode `--format json` text parts (`{type:"text",part:{text:...}}` JSONL lines) and falls back to raw stdout of 50 chars or more.
- The recovered text is written and a `salvaged_from_stdout` JSONL event is appended to the state log. When no content is recoverable, a `fanout_salvage_failed` HTML comment placeholder is written.
- `STATE_LOG_BY_LOOP_TYPE` maps `research` to `deep-research-state.jsonl` and `review` to `deep-review-state.jsonl`.
- Fully shipped in `fanout-salvage.cjs`. Proven mandatory from the packet-122 prototype: weak CLI executors intermittently fail to write output files, and without salvage those lineages contribute nothing to the final merge.

#### Claude stream-json logs

- A `cli-claude-code` lineage runs with `--output-format stream-json --verbose`, so its log is one JSON event per line.
- `extractTextFromOpencodeJson` reads such a log's final answer: the last `result` event's text, or the top-level assistant text written so far when the stream ended before any result.
- It returns that answer when it is longer than 50 characters and never the raw event stream. Opencode text parts still come first, and a log that is neither keeps the raw fallback.

#### Pass evidence

- `passEvidence(log, commits)` judges each committed pass from the runner's own log instead of the row the model wrote. A pass is the tool calls between the previous gateway commit and its own. The run-start commit only opens the first window.
- Calls are timed from opencode events (epoch ms, placed by the call's start time) or claude assistant events (ISO stamps). A shell call counts as a source read when one of its commands prints or searches files.
- Each pass row carries `toolCalls`, `sourceReads`, `commitGapMs`, `skewMs` (the row's stamp minus commit time), `findings`, `unexamined` and `reasons`.
- A pass is `unexamined: true` for any of these reasons:

| Reason | Condition |
|---|---|
| `future_stamp` | The row's stamp is later than the gateway commit |
| `no_reads_no_findings` | No source read and zero findings |
| `batched_commit` | Committed under 15 s after the previous commit with no tool call between |

- `readTimedToolEvents(log)` yields the calls a log times. `isSourceRead(event)` judges one of them: a read tool such as `Read` or `Grep` counts, and a shell call counts only when one of its commands prints or searches files.
- `readPathsFromToolEvent(event)` returns the file paths one call names, from all three input keys the executors use: claude's `file_path`, opencode's `filePath` for a file tool and `path` for a directory one. A caller comparing a citation with a pass's reads sees every supported format's path.
- `readLineageCommits(lineageDir)` reads the lineage's gateway frames from `deep-research-ledger/frames` or `deep-review-ledger/frames`: the run start, and each iteration row with its commit time, its stamp and its findings count.
- The stamp is the model's claim: the row's `claimedTimestamp`, else its own `timestamp`, else the event's `occurred_at`. The gateway keeps a research row's stamp as `claimedTimestamp`, and a review frame keeps the model's record whole, so both are judged by the stamp the model wrote. A frame with neither falls back to the event time. A torn frame is skipped.
- `readLineagePassSummary` feeds the fan-out progress row. It judges every lineage log on disk plus the running attempt's stdout, and returns `iterations` (distinct committed iterations), `lastCommitAt` and `flaggedPasses`. `flaggedPasses` is null while any pass cannot be judged, and one untimed attempt log, such as a plain-text log from an older run, leaves every pass's call counts unknown.

### Limits

- No CLI entry point. The module exports only, so every function is testable via `require()`.
- A log with no timed event, such as a plain-text log, cannot place a call in a pass. Its counts are null rather than zero, and a pass no rule flags reads as `unexamined: null`, not clean, while a count it needs is unknown.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-salvage.cjs` | Code | `extractTextFromOpencodeJson`, `runSalvageSweep`, `STATE_LOG_BY_LOOP_TYPE`, `readTimedToolEvents`, `isSourceRead`, `readPathsFromToolEvent`, `passEvidence`, `readLineageCommits`, `readLineagePassSummary` |
| `scripts/lib/cli-guards.cjs` | Code | `readClaudeStreamFinalText`, the final-answer reader the salvage shares with the pending-question and quota checks |
| `tests/unit/fanout-salvage.vitest.ts` | Test | 18 tests. `extractTextFromOpencodeJson` (5: null input, opencode JSON parts, raw fallback, too-short fallback, non-text JSON skipped). `readPathsFromToolEvent` (4: opencode `filePath`, claude `file_path`, every path key an input carries, a call that names none). `runSalvageSweep` unit (8: no state log, all files present, salvage from opencode stdout, failed marker when no content, zero-padded failed filenames, unrecognized loop type, no stdout stamped into every missing iteration, mixed present/missing). Coverage-graph per-sessionId isolation (1) |
| `tests/unit/fanout-claude-stream-json.vitest.ts` | Test | Claude stream-json argv, final-answer salvage, and the pending-question and quota checks reading the final answer |
| `tests/unit/fanout-pass-evidence.vitest.ts` | Test | `passEvidence` windows and the three `unexamined` reasons, claude event timing, unknown counts for an untimed log, and `readLineageCommits` / `readLineagePassSummary` on research and review frames |
| `manual-testing-playbook/fanout/fanout-salvage-recovery.md` | Playbook | DLR-026: recovers missing iteration files from opencode stdout, writes the state log event, and writes the failed marker when no content is recoverable |

### Related

- [Fan-out CLI lineage driver](features--fanout-run.md#fan-out-cli-lineage-driver)
- [Fan-out cross-lineage merge](#fan-out-cross-lineage-merge)

---

## Fan-out cross-lineage merge

After a fan-out run each lineage holds its own registry and state log under `{artifact_dir}/lineages/{label}/`. The merge reads them into one consolidated registry at the base artifact dir, plus `{artifact_dir}/fanout-attribution.md`. Research merges by dedup, review by strongest-restriction.

### How it works

#### Research merge

- The research merge deduplicates `keyFindings` by `id` field. The first entry wins and subsequent lineages are added to a `_lineages` attribution array.
- It aggregates total `iterationsCompleted`, averages `convergenceScore`, and deduplicates `openQuestions` and `ruledOutDirections`.

#### Near-duplicate dedup

- Opt-in and off by default. The `SPECKIT_FANOUT_NEAR_DUP_DEDUP` flag collapses findings that different workers restate under different ids when their bodies match, keeping the strongest severity.
- The collapse is gated by `titleOverlap`, a Jaccard overlap of stopword-stripped title tokens, at `TITLE_DISTINCT_OVERLAP_THRESHOLD = 0.15`. Two same-body findings collapse only when their title token sets overlap at or above that threshold, so disjoint titles that name different specific subjects stay separate while a paraphrased restatement that shares its subject noun still collapses.
- The bucketer `getFindingBucket` is title-aware to match. With the flag off the merge never calls the title-aware match or bucketer, so the off path is byte-identical.

#### Review merge

- Strongest-restriction. The merge iterates active findings across all lineages and escalates to the highest severity for a duplicate `findingId` using `SEVERITY_RANK` (P0=3 > P1=2 > P2=1).
- It counts active P0/P1/P2 and derives `mergedVerdict`. FAIL if `activeP0 > 0` or any lineage still has a failed required gate in `failedRequiredGateIds`. CONDITIONAL if `activeP1 > 0` or open search debt remains. PASS otherwise.
- The merge also unions `searchDebt` across lineages, one entry per bug class. Non-active findings (resolved, `resolved_false_positive`) are excluded from counts.
- A merged review finding keeps `_severity_by_lineage`, each lineage's call on it. `severityDisagreements` lists every finding id or identity key whose lineages gave different severities, with the kept severity and each call, so a later step reads the split without parsing markdown. The merged verdict rule is unchanged.

#### Cross-lineage clusters

- Both merges annotate every finding with a `_cluster_id` and a `_corroboration` count of the distinct lineages whose own report of a cluster member carries no untrust reason. A finding whose cluster holds one lineage is marked `_uncorroborated: true`.
- Two findings join a cluster when the Jaccard overlap of their token sets is at least 0.15 and they share at least one anchor. The anchors are the `sources` entries plus, for a review row, `file` joined with `line` when both are present, normalized by removing a leading `./` and turning backslashes into slashes. An entry that does not end in `:<line>` is not an anchor, and one ending in `:1` is dropped.
- The tokens are the first of `title`, `summary`, `text`, `finding` and `description` present, with `[SOURCE: ...]` tags removed, lowercased and split on non-alphanumerics, keeping tokens of five or more characters.
- The merged registry lists `findingClusters` sorted by lineage count then key, and `clusterCandidates`, the cross-lineage pairs that meet one signal of the rule but not both, sorted by text overlap descending and then by the two finding keys, cut to the first 50.

#### Lineage trust

- A lineage is untrusted when the runner's `orchestration-summary.json` rejected it, when its log flags a pass `unexamined: true`, or when a pass's sealed bytes no longer derive the reference its `evidence/iter-NNN.json` sidecar recorded.
- A lineage with no summary entry is not rejected, a pass that cannot be judged is not flagged, and a sidecar with no seal is an unsealed capture rather than a broken one.
- The seal reason names the pass it fails, `evidence_seal_mismatch:<n>`, so editing iteration 1's narrative after capture untrusts that pass's findings while a later pass with no seal stays trusted.
- Both merges keep an untrusted lineage's findings in the list and in the severity counts, so its P1 still moves the verdict. A merged finding is labeled `_untrusted` with the reasons only when every lineage that reported it is untrusted.
- Coverage is withheld only from a lineage the runner rejected or whose log flags a pass. The review merge builds `dimensionCoverage`, `searchCoverage` and `candidateCoverage` from the remaining lineages, and in the research merge only such a lineage's answer resolves a question.
- The merged registry lists them as `untrustedLineages` and stdout as `untrusted_lineages`, both omitted when every lineage is trusted. A seal mismatch alone untrusts findings without withholding coverage or joining that list.

#### Evidence blocks

- Both merges carry a merged `evidenceIntegrity.findings` list and a `readCoverage` list, each omitted when empty.
- The research merge concatenates every lineage registry's `evidenceIntegrity` rows after the flatten, tags each row with its lineage and orders the findings `strong`, `medium`, `weak`, `unrated`. Its `citations`, `contaminatedIterations` and `malformed` rows are carried the same way and deduplicated.
- A research finding whose tier reads `strong` is read down to `medium`, because capture runs before any second executor can confirm a claim.
- The review merge reads each lineage's own `evidence/iter-NNN.json` sidecars instead. It raises a finding to `strong` only when that lineage's `deep-review-state.jsonl` holds a later `claim_adjudication` row for its `findingId` with `verifierRelation: cross-executor` and `checkStatus: confirmed`. A row whose last adjudication for that finding refutes it keeps its sidecar tier, and a row from an untrusted pass stays `unrated`.
- `readCoverage` holds one row per lineage and iteration for a sidecar that recorded `readCoverage: {status: "deferred", logFormat}`, because a lineage writes its log only after its subprocess returns.
- The merge reads `logs/fanout-lineage.out`, takes each pass's tool calls between the previous gateway commit and its own, and lists the file citations no read covered as `unreadCitations`. A missing log or an unparsed format is recorded `unsupported`, and a miss the log cannot time is marked `uncertain`.

#### Review coverage surfaces

- The review merge also spreads the result of `mergeReviewCoverageSurfaces` into the merged registry: `dimensionCoverage`, `traceability`, `searchCoverage`, `candidateCoverage`, `divergenceByLineage` and `ruledOutCandidates`. Each surface walks lineages in label order and sorts its output. See [Fan-out review coverage merge](#fan-out-review-coverage-merge) for the per-surface rules.

#### Frontier merge and partition guard

- Both merges add a merged `frontier` when any lineage registry carries `frontier.nodes`, or when the recorded `frontier_partition` dealt at least one node. `mergeResearchFrontier` builds it for both loop types, and `mergeReviewRegistries` calls the same function rather than a review-specific one.
- Lineages number the nodes they admit from their own store, so two lineages can both name a node `F-2-002`. `qualifyFrontierId` prefixes each node id and its `parentId` with the lineage label (`{label}:{nodeId}`), leaving `root` and empty ids as they are. Each merged node keeps its original id as `lineageNodeId` and its label as `lineage`.
- The merged `frontier.stats` counts the total and each node status. Nodes from an untrusted lineage stay listed with `_untrusted: true`, and count neither in the frontier stats nor toward the partition guard.
- `main()` reads `frontier_partition` from `orchestration-summary.json` and passes it to the merge as `frontierPartition`. The guard runs inside the frontier merge, and a recorded partition with at least one dealt node builds that merge even when no lineage reports a frontier, so the guard cannot go silent on a lost node.
- When the partition names any node, `frontier.partitionGuard` records `passed` and `missing`: every dealt node id that no lineage reports as a `lineageNodeId`.
- When the guard fails, the script writes a `{"warning":"frontier_partition_guard_failed","missing":[...]}` JSON line to stderr. The stdout summary carries `frontier_partition_guard` for both loop types, and the exit code stays 0.

#### Attribution file

- Both modes write `{artifact_dir}/fanout-attribution.md`: a per-lineage Markdown table with label, kind, model, iterations, convergence score, salvaged event count and verdict.
- A merge handed the merged registry also prints a corroboration section with the cluster count, the finding count with its corroborated count, the uncorroborated count and, when a cluster exists, the five clusters holding the most lineages, each printing its key, count and lineages.
- The section then lists the near-miss candidates the rule left apart, reading `none recorded` when there are none. For a review merge it adds a severity disagreement section with the kept severity and every lineage's call. A caller that passes no registry keeps the per-lineage table alone.

#### CLI and exit codes

- Fully shipped. Dual-mode script: exports `mergeResearchRegistries`, `mergeResearchFrontier`, `mergeReviewRegistries` and `buildAttributionMd` for unit testing. `main()` executes when `require.main === module`.
- CLI: `--loop-type research|review --artifact-dir <path> [--enable-near-duplicate-dedup [1|true|yes|on]]`. The dedup flag turns on the same near-duplicate collapse as `SPECKIT_FANOUT_NEAR_DUP_DEDUP` and wins over it when given. A bare flag is on. Any other value is off.
- Exit codes: 0=ok, 3=input validation error (an unknown flag, a missing or invalid `--loop-type` or `--artifact-dir`, a linked lineage directory), 1=any other error.
- Without the merge, N lineages produce N separate reports with no cross-lineage synthesis. The strongest-restriction policy ensures a P0 finding, or a required gate still failing, in any lineage surfaces to the final review verdict.

### Limits

- The cluster step only annotates. No finding is removed or rewritten, and the review identity and verdict count keep the existing file plus 0.5 title rule.
- Any CLI flag other than the documented ones is refused.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-merge.cjs` | Code | Exports `mergeResearchRegistries`, `mergeReviewRegistries`, `buildAttributionMd` and `main()` (guarded behind `require.main === module`). Near-dup dedup via `nearDuplicateContentKey`, `titleOverlap` and the title-aware `getFindingBucket` behind `SPECKIT_FANOUT_NEAR_DUP_DEDUP`. Review coverage surfaces via `mergeReviewCoverageSurfaces`. Frontier merge and partition guard via `qualifyFrontierId` and `mergeResearchFrontier`. Lineage trust via `readLineageTrust`, with the seal re-derive in `readLineageSealMismatches` and the deferred coverage in `readLineageUnreadCitations`. Evidence tiers via `collectResearchEvidenceFindings`, `readReviewEvidenceFindings` and `listReadCoverage` |
| `tests/unit/fanout-merge.vitest.ts` | Test | Research dedup and attribution (dedup by id + cross-lineage tracking, iteration count aggregation, null registry handled), review strongest-restriction (clean+P0→FAIL, all clean→PASS, P1-only→CONDITIONAL, duplicate escalates severity, non-active excluded) and script e2e (no lineages dir → ok, 2-lineage review fixture → merged FAIL + attribution.md) |
| `tests/unit/fanout-merge.vitest.ts` | Test | Expansive and coverage groups: `research frontier merge`, `review frontier merge` and the `mergeReviewRegistries` coverage surfaces |
| `tests/unit/fanout-merge-lineage-trust.vitest.ts` | Test | Seal mismatch untrusts only the pass whose bytes moved. A deferred pass's unread citations are computed from the lineage log at merge time |
| `manual-testing-playbook/fanout/fanout-merge-research.md` | Playbook | DLR-027: validates research dedup by `id`, the `_lineages` attribution array, `iterationsCompleted` aggregation and `convergenceScore` averaging |
| `manual-testing-playbook/fanout/fanout-merge-review-strongest-restriction.md` | Playbook | DLR-028: validates the strongest-restriction verdict combinations, duplicate `findingId` escalation and non-active exclusion |

### Related

- [Fan-out write-failure salvage](#fan-out-write-failure-salvage)

---

## Fan-out pair replay

Shows what the merge did with every candidate duplicate pair, with dedup on and off, and collects the operator's labels on a sample. `score-fanout-pairs.cjs` requires `fanout-merge.cjs` and calls the merge's own functions, and that merge is unchanged.

### How it works

- Reads the tracked fan-out lineage registries of every deep-research and deep-review run that holds at least two lineages. It prints the census of candidate duplicate pairs the merge judged, with the merge's own decision on each pair under both dedup settings.
- The two pair classes follow the merge's own body key. `near-line` pairs share a body key and carry a title overlap in `[0.05, 0.30)`. `cross-body` pairs differ in body and reach a title or text overlap of `0.5` or more.
- A pair is `undecidable` when the merge drops either finding on its own before comparing (a review finding that is not active, or a finding with no id or title), since a one-finding result then says nothing about the pair.
- With no switch the script is a census only. It walks the tracked `{research,review}/lineages/<label>/` registries into runs keyed `<loop>:<runDir>`, keeps the runs with at least two lineages, classifies each candidate pair, and prints:

```text
runs: research=<n> review=<n>
pairs: research=<n> review=<n>
class near-line: research=<n> review=<n>
class cross-body: research=<n> review=<n>
merge decisions: <class> <loop> dedup-on same=<n> different=<n> dedup-off same=<n> different=<n>
title rule: <loop>=<n> of <n> findings carry a title
body fields: <loop>=<n> of <n> findings carry a body field
merge undecidable: <n>
```

- Each `merge decisions:` line, one per class and loop, counts what the merge's own collapse does to those pairs under each deduplication setting. `title rule:` and `body fields:` print once per loop.
- `--write-pair-sheet <path>` writes one JSONL row per pair, at most the first 60 of each class in ascending SHA-256 of the pair key. Each row carries both findings' text, their lineages, the run path and an empty `label` for the operator to fill with `same` or `different`.
- `--labels <file>` reads the filled sheet back. An unreadable file prints `cannot read labels: <reason>` and exits 2. A bad row prints `labels row <n>: ...` and exits 2. A pair key the census no longer sees is dropped from the gate count and the baseline.
- The label gate then prints one line. `stop: fewer than 40 labeled pairs` or `stop: fewer than 10 labeled cross-body pairs` when the sample is too small. `no headroom` when the merge's own decisions are already right on more than nine pairs in ten. `open: <n> labeled pairs` otherwise. A gate stop is a completed run at exit 0.
- The usage line is `usage: score-fanout-pairs.cjs [--labels <file>] [--write-pair-sheet <path>]`. Exit codes: 0 on every completed run including a gate stop, 2 on a bad invocation or unreadable input, 1 on an unexpected throw.
- The merge decides every candidate duplicate pair, so its behavior under both dedup settings is the first thing the replay shows. The labels say whether a comparison has a sample worth opening. The gate reports the floor and the remaining headroom. It claims no verdict about either side.

### Limits

- The run makes no model call and writes no file, unless the pair sheet is asked for.
- A pair sheet path that resolves inside the repository is refused. The script prints `refusing to write the pair sheet inside the repository`, exits 2 and writes no file.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/score-fanout-pairs.cjs` | Code | `walkRuns`, `selectCandidates`, `classifyPair`, `mergeDecision`, `readBaseline`, `writePairSheet`, `parseLabels`, `gateState`, `main()` (guarded behind `require.main === module`). It calls the merge's own functions from `fanout-merge.cjs`, which stays unchanged |
| `tests/unit/score-fanout-pairs.vitest.ts` | Test | 27 tests: the walker (3), the selection (7), the merge oracle (6), parity (2), the sheet, labels and gate (7) and the run (2), on temp fixture registries |
| `manual-testing-playbook/fanout/fanout-pair-replay.md` | Playbook | DLR-059: runs the zero-call census and confirms the run stops at the label gate below 40 labeled pairs |

### Related

- [Fan-out cross-lineage merge](#fan-out-cross-lineage-merge)

---

## Fan-out review coverage merge

A review fan-out runs its lineages in parallel and merges their registries into one. The merge keeps the coverage each lineage recorded instead of dropping it.

### How it works

#### The six surfaces

- `mergeReviewCoverageSurfaces` in `runtime/scripts/fanout-merge.cjs` returns six surfaces, and `mergeReviewRegistries` spreads them into the returned registry.
- `dimensionCoverage`: a dimension counts as covered when any lineage covered it.
- `traceability`: the strictest status wins per protocol, an undecided status (`pending`, `deferred`, `skipped`) never replaces a decided one, and the summary is recounted from the merged results. `unfinishedCoreProtocols` is the union across lineages.
- `searchCoverage`: the required bug classes and the `covered`, `ruledOut`, `deferred` and `blocked` buckets are unioned. `graphCoverageMode` is kept only when every lineage shares it, else it is null.
- `candidateCoverage`: the buckets are unioned. A bug class two lineages share has each flag ORed, its iterations unioned, and a `lineages` list that names its sources.
- `divergenceByLineage`: each lineage's `divergence` object is kept whole under its label, because pivot state belongs to one lineage.
- `ruledOutCandidates`: one entry per lineage and candidate id, tagged with its `lineage`.

#### Merge behavior

- The surfaces are combined across lineages rather than read from one lineage alone, so the merged registry reflects coverage from every lineage in the fan-out. `dimensionCoverage`, `searchCoverage` and `candidateCoverage` take only lineages the runner accepted and whose log flags no pass `unexamined`.
- Every merge walks lineages in label order and sorts its output, so arrival order never changes the merged registry.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Code | Merges the six review coverage surfaces in `mergeReviewCoverageSurfaces` and returns them from `mergeReviewRegistries` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts` | Test | Per-surface merge cases for the six coverage surfaces |
| `.skilled/skills/system-deep-loop/runtime/tests/fanout-review-focus.vitest.ts` | Test | End-to-end merged-coverage case for a review fan-out |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/fanout/fan-out-merged-coverage-surfaces.md` | Playbook | DRV-071: a merged two-lineage review keeps its coverage surfaces |

### Related

- [Fan-out cross-lineage merge](#fan-out-cross-lineage-merge)
- [Fan-out CLI lineage driver](features--fanout-run.md#fan-out-cli-lineage-driver)

---

## Fan-out config schema

Defines the opt-in multi-executor config and validates it into lineage descriptors for the pool and the CLI driver. Fully shipped in `executor-config.ts`.

### How it works

- `lineageExecutorSchema` extends `executorConfigSchema` with a dir-safe `label` matching `/^[a-z0-9][a-z0-9-]*$/`, `count` int≥1 default 1, and `iterations` int≥1|null default null.
- `fanoutConfigSchema` takes `executors[]` min 1 and `concurrency` int≥1 default 2.
- `parseFanoutConfig` delegates each entry's executor subset to the existing `parseExecutorConfig`, reusing all kind/model/flag rules. It then enforces unique labels and collision-safe count expansion.
- `expandLineages` keeps the base label when count is 1 and yields `label-1…label-N` when count is above 1, each with count:1.
- `parseFanoutConfig` validates uniqueness of declared labels and of expanded labels. A base label `x` with count:3 must not collide with another declared label `x-2`.
- A lineage may set `priority` from 0 (most urgent) to 9, which the pool uses to pick among queued lineages. An unset priority ranks as 5 while any queued lineage sets one.
- The fan-out control shape adds two positive-integer durations. `priorityAgeUpMs` (default 600000) is the wait after which a queued lineage's rank drops by one. `preemptGraceMs` (default 1800000) is how long a preempt request may stand before it expires. `parseFanoutConfig` passes both through, and a manifest branch and its replicas carry `priority`.
- The optional `lineageId` field on `RunAuditedExecutorCommandInput` and `buildExecutorAuditRecord` is a companion addition. It is conditionally spread so records are byte-identical when absent (parity guaranteed).
- Foundation for all fan-out dispatch. If this schema drifts, all downstream pool, CLI driver, salvage and merge primitives will receive malformed lineage descriptors.

### Limits

- The existing single-executor `executorConfigSchema` is not modified. The fan-out representation sits above it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/executor-config.ts` | Code | `lineageExecutorSchema` (~L294), `fanoutConfigSchema` (~L304), `parseFanoutConfig` (~L323), `expandLineages` (~L381) |
| `lib/deep-loop/executor-audit.ts` | Code | Optional `lineageId` on `RunAuditedExecutorCommandInput` (~L106) and `buildExecutorAuditRecord` (~L491). Conditional spread preserves byte-identical single-executor records |
| `tests/unit/executor-config.vitest.ts` | Test | 9 fan-out tests added to the existing 27: happy path, unique-label enforcement, expanded-label collision detection, count expansion (label-1…label-N), per-entry kind validation reuse (cli-opencode requires model) |
| `manual-testing-playbook/fanout/fanout-config-schema.md` | Playbook | DLR-023: validates `parseFanoutConfig` and `expandLineages`, unique-label enforcement, collision detection, count expansion and `lineageId` byte-identity when absent |

### Related

- [Fan-out worker pool](#fan-out-worker-pool)

---

## Fan-out worker pool

Runs work items with at most `concurrency` promises in flight. The worker function is injected by the caller, so any parallel workload in the deep-loop stack can use the pool without reimplementing the concurrency cap, settlement contract or ledger shape.

### How it works

#### Settlement and results

- `runCappedPool` keeps at most `concurrency` promises in flight, settles every item individually with timing metadata, emits ledger events via an optional `onEvent` callback, and returns ordered results regardless of completion order.
- `settleItem` wraps each worker call in a try/catch so one rejection never sinks the pool.
- `appendStatusLedger` and `writeOrchestrationSummary` generalize the packet-122 orchestration-status.log/orchestration-summary.json pattern into reusable helpers.
- A `concurrency` that is set must be a finite positive integer. When it is not, `runCappedPool` throws a `TypeError` naming `concurrency` and the received value before any worker runs. An unset value runs one item at a time.
- The results array is pre-sized to preserve index order. `all_failed` is true only when every item fails, and callers check this before writing a partial summary.
- The summary carries a `concurrency` block: `configured`, the width the pool ran at, `observed_peak`, the most workers in flight at once, and `mean_in_flight`, the time-weighted mean occupancy over the run, so a slot held for a moment by a skipped item still shows. `orchestration-summary.json` carries the same block, and a stopped run records `configured` only.

#### Priority and preemption

- A queued item may carry a `priority` from 0 (most urgent) to 9. When any queued item sets one, `pump` starts the entry with the lowest effective rank. The rank drops by one for each full `priorityAgeUpMs` waited since the item's first enqueue and floors at 0. Ties fall to index order and a retry keeps its first enqueue time. An unset priority ranks as 5 while any queued item has one.
- The queue is fixed at pool start, so aging cannot reorder entries until ranks floor to 0, where index order decides. With no priority set the start order is plain index order.
- The pool also learns a `preempted` outcome. A worker result that reports it is not counted failed, keeps its retry count and is requeued with no retry charge, so the item runs again on its next turn. A `preempted` ledger row closes the attempt for the readers that decide orphans and retries.

#### Stall detection

- An optional lag-ceiling stall detector watches for a hung worker rather than queue backpressure. The lag metric is time-since-last-completion-while-work-is-pending, tracked through `lastProgressAtMs` and reset on every settlement, so a healthy fan-out wider than its concurrency keeps the clock reset and the gauge stays silent.
- When `lagCeilingMs > 0` and the oldest-pending lag reaches the ceiling, the pool emits a single `lag_ceiling_exceeded` event carrying `metric: 'time_since_last_completion'`. The recommended production value is 120000ms.

### Limits

- No CLI entry point. Fully shipped in `fanout-pool.cjs` as pure CJS (no TSX bootstrap), exports only.
- The stall gauge is opt-in. The committed `lagCeilingMs` default is 0 (disabled).

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-pool.cjs` | Code | `runCappedPool`, `settleItem`, `buildPoolSummary`, `appendStatusLedger`, `writeOrchestrationSummary` |
| `tests/unit/fanout-pool.vitest.ts` | Test | Concurrency cap respected under gated workers, single-failure isolation, all-fail summary flag, ordered results, `onEvent` ledger emission, empty pool |
| `tests/unit/fanout-pool.vitest.ts` | Test | Refusal, width, priority and preempt. A `TypeError` naming `concurrency` before any worker runs, one item at a time when the width is unset, the configured width and the peak slots held and the mean in flight for a serial worker under a wider width, index order when no queued priority is set, the most urgent lineage starting first with its rank on the `started` event, an unset priority ranking 5, every aged rank flooring to 0 after nine age-up windows, a retried entry keeping its first enqueue time, an equal-rank tie broken by item index, a preempted attempt requeued with no retry spent and succeeding on its next turn, one lineage preempted twice counted once, a lineage rejected once its preempt requeues pass the cap and a `preempted` row closing the attempt with no orphan and no retry charge |
| `manual-testing-playbook/fanout/fanout-pool-concurrency-cap.md` | Playbook | DLR-024: validates the concurrency cap, the width refusal, priority order, preempt requeue with no retry charge, per-item failure isolation and ordered results |

### Related

- [Fan-out config schema](#fan-out-config-schema)
- [Fan-out CLI lineage driver](features--fanout-run.md#fan-out-cli-lineage-driver)

---

## Fixed-rate overrun accounting

Keeps a fixed-rate fan-out schedule honest when a slot overruns. Missed slots are counted, not replayed, and single-flight dispatch semantics stay intact. It belongs to the fan-out group and is catalogued as F037 in the `runtime/` inventory.

### How it works

- `fanout-run.cjs` measures each slot with monotonic `process.hrtime`, persists `slotDurationMs`, and derives clamped `skippedCount`.
- The schema in `.skilled/commands/deep/assets/deep-research.yaml` declares both fields for persisted state readers.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-run.cjs` | Code | Measures each slot with monotonic `process.hrtime`, persists `slotDurationMs` and derives clamped `skippedCount` |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Declares `slotDurationMs` and `skippedCount` for persisted state readers |
| `tests/unit/fanout-run.vitest.ts` | Test | Covers `slotDurationMs` and clamped `skippedCount` on completed dispatch slots |
| `manual-testing-playbook/fanout/fixed-rate-overrun-accounting.md` | Playbook | DLR-039: confirms the overrun accounting behaves as documented against its implementation and tests |

### Related

- [Fan-out category](feature-catalog.md#fan-out)

---

## Fan-out stall watchdog

Watches pending lag in a fan-out and acts when a worker hangs. It aborts and requeues lineages once lag crosses the configured ceiling. Opt-in. It belongs to the fan-out group and is catalogued as F044 in the `runtime/` inventory.

### How it works

- `fanout-pool.cjs` accepts `lagCeilingMs` plus `lagCeilingAction:"abort-requeue"`, attaches abort handles per active slot, and emits timeout failure-class ledger events.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Limits

- Opt-in. Default pool behavior is unchanged.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-pool.cjs` | Code | Accepts `lagCeilingMs` plus `lagCeilingAction:"abort-requeue"`, attaches abort handles per active slot and emits timeout failure-class ledger events |
| `tests/unit/fanout-pool.vitest.ts` | Test | Covers the lag ceiling event and the abort-requeue action on a hung worker |
| `manual-testing-playbook/fanout/fanout-stall-watchdog.md` | Playbook | DLR-046: confirms the stall watchdog behaves as documented against its implementation and tests |

### Related

- [Fan-out category](feature-catalog.md#fan-out)

---

## Persisted-wait crash resume

Saves where a pre-dispatch wait stood, so a crash restart can pick the wait up again before dispatch. It belongs to the fan-out group and is catalogued as F045 in the `runtime/` inventory.

### How it works

- `fanout-run.cjs` writes nullable `nextRunAt` and `remainingDelayMs` at the wait boundary.
- It classifies `resume-waiting` before dispatch startup logic and treats missing legacy fields as null safe defaults.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-run.cjs` | Code | Writes nullable `nextRunAt` and `remainingDelayMs` at the wait boundary and classifies `resume-waiting` before dispatch startup logic |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Treats missing wait-checkpoint fields as null safe defaults |
| `tests/unit/fanout-run.vitest.ts` | Test | Covers the wait checkpoint, the `resume-waiting` classification and the null defaults after resume |
| `manual-testing-playbook/fanout/persisted-wait-crash-resume.md` | Playbook | DLR-047: confirms the crash resume behaves as documented against its implementation and tests |

### Related

- [Fan-out category](feature-catalog.md#fan-out)
