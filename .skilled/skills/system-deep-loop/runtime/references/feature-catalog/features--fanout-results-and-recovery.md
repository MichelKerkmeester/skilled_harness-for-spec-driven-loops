---
title: "runtime/: FANOUT RESULTS AND RECOVERY"
description: "Feature catalog for FAN-OUT."
version: 1.9.4.0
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

# runtime/: FANOUT RESULTS AND RECOVERY

**FAN-OUT**

These entries cover the opt-in multi-executor fan-out layer: config schema extensions, the
concurrency-capped pool primitive, the CLI lineage driver, write-failure salvage, and the
cross-lineage merge. Together they generalize the manual multi-model pattern proven in the
packet-122 prototype into a first-class command-driven feature.

**FAN-OUT**

These entries cover the opt-in multi-executor fan-out layer: config schema extensions, the
concurrency-capped pool primitive, the CLI lineage driver, write-failure salvage, and the
cross-lineage merge. Together they generalize the manual multi-model pattern proven in the
packet-122 prototype into a first-class command-driven feature.

## Fan-out write-failure salvage

Post-subprocess salvage that recovers missing or empty iteration `.md` files from captured subprocess stdout (opencode `--format json` text parts or raw fallback).

After a CLI lineage subprocess exits, some executors (weak CLIs, sandboxed write
restrictions) may not have written their iteration `.md` files. `runSalvageSweep` reads the
lineage state log to discover which iterations completed (`type == 'iteration'` records),
checks each expected `iteration-N.md`, and for missing or empty files: calls
`extractTextFromOpencodeJson` on the saved stdout (concatenates opencode
`{type:"text",part:{text:...}}` JSONL lines; falls back to raw stdout ≥50 chars), writes the
recovered text and appends a `salvaged_from_stdout` JSONL event to the state log. When no
content is recoverable, writes a `fanout_salvage_failed` HTML comment placeholder.

### Why This Matters

Proven mandatory from the packet-122 prototype: weak CLI executors intermittently fail to
write output files. Without salvage, those lineages contribute nothing to the final merge.

### How It Works

Fully shipped in `fanout-salvage.cjs`. Exports only, no CLI entry point —
`runSalvageSweep`, `extractTextFromOpencodeJson`, the timed log
reader `readTimedToolEvents`, the event helpers `isSourceRead` and `readPathsFromToolEvent`, and
the pass readers `passEvidence`, `readLineageCommits` and `readLineagePassSummary` — making it
fully testable via `require()`. `STATE_LOG_BY_LOOP_TYPE` maps `research` →
`deep-research-state.jsonl` and `review` → `deep-review-state.jsonl`.

#### Claude stream-json Logs

A `cli-claude-code` lineage runs with `--output-format stream-json --verbose`, so its log is one
JSON event per line. `extractTextFromOpencodeJson` reads such a log's final answer: the last
`result` event's text, or, when the stream ended before any result, the top-level assistant
text written so far. It returns that answer when it is longer than 50 characters and never the
raw event stream. Opencode text parts still come first, and a log that is neither keeps the raw
fallback.

#### Pass Evidence

`passEvidence(log, commits)` judges each committed pass from the runner's own log instead of the
row the model wrote. A pass is the tool calls between the previous gateway commit and its own;
the run-start commit only opens the first window. Calls are timed from opencode events
(epoch ms, placed by the call's start time) or claude assistant events (ISO stamps). A shell
call counts as a source read when one of its commands prints or searches files. Each pass row
carries `toolCalls`, `sourceReads`, `commitGapMs`, `skewMs` (the row's stamp minus commit time),
`findings`, `unexamined` and `reasons`. A pass is `unexamined: true` for any of these reasons:

| Reason | Condition |
|---|---|
| `future_stamp` | The row's stamp is later than the gateway commit |
| `no_reads_no_findings` | No source read and zero findings |
| `batched_commit` | Committed under 15 s after the previous commit with no tool call between |

A log with no timed event, such as a plain-text log, cannot place a call in a pass, so its
counts are null rather than zero, and a pass no rule flags reads as `unexamined: null`, not
clean, while a count it needs is unknown.

`readTimedToolEvents(log)` yields the calls a log times, and `isSourceRead(event)` judges one of
them: a read tool such as `Read` or `Grep` counts, and a shell call counts only when one of its
commands prints or searches files. `readPathsFromToolEvent(event)` returns the file paths one
call names, read from all three input keys the executors use — claude's `file_path`, and
opencode's `filePath` for a file tool and `path` for a directory one — so a caller comparing a
citation with a pass's reads sees every supported format's path.

`readLineageCommits(lineageDir)` reads the lineage's gateway frames from
`deep-research-ledger/frames` or `deep-review-ledger/frames`: the run start, and each iteration
row with its commit time, its stamp and its findings count. The stamp is the model's claim: the
row's `claimedTimestamp`, else its own `timestamp`, else the event's `occurred_at`. The gateway
keeps a research row's stamp as `claimedTimestamp`, and a review frame keeps the model's record
whole, so both are judged by the stamp the model wrote. A frame with neither falls back to the
event time. A torn frame is skipped.
`readLineagePassSummary` feeds the fan-out progress row. It judges every lineage log on disk
plus the running attempt's stdout, and returns `iterations` (distinct committed iterations),
`lastCommitAt` and `flaggedPasses`. `flaggedPasses` is null while any pass cannot be judged, and
one untimed attempt log, such as a plain-text log from an older run, leaves every pass's call
counts unknown.

### Implementation

| File | Role |
|---|---|
| `scripts/fanout-salvage.cjs` | `extractTextFromOpencodeJson`, `runSalvageSweep`, `STATE_LOG_BY_LOOP_TYPE`, `readTimedToolEvents`, `isSourceRead`, `readPathsFromToolEvent`, `passEvidence`, `readLineageCommits`, `readLineagePassSummary` |
| `scripts/lib/cli-guards.cjs` | `readClaudeStreamFinalText`, the final-answer reader the salvage shares with the pending-question and quota checks |

### Validation And Tests

| File | Role |
|---|---|
| `tests/unit/fanout-salvage.vitest.ts` | 18 tests: `extractTextFromOpencodeJson` (5: null input, opencode JSON parts, raw fallback, too-short fallback, non-text JSON skipped); `readPathsFromToolEvent` (4: opencode `filePath`, claude `file_path`, every path key an input carries, a call that names none); `runSalvageSweep` unit (8: no state log, all files present, salvage from opencode stdout, failed marker when no content, zero-padded failed filenames, unrecognized loop type, no stdout stamped into every missing iteration, mixed present/missing); coverage-graph per-sessionId isolation (1) |
| `tests/unit/fanout-claude-stream-json.vitest.ts` | Claude stream-json argv, final-answer salvage, and the pending-question and quota checks reading the final answer |
| `tests/unit/fanout-pass-evidence.vitest.ts` | `passEvidence` windows and the three `unexamined` reasons, claude event timing, unknown counts for an untimed log, and `readLineageCommits` / `readLineagePassSummary` on research and review frames |

### Related

- Catalog source: `features--fanout-results-and-recovery.md#fan-out-write-failure-salvage`
- Primary source files: `scripts/fanout-salvage.cjs`
- [Fan-out CLI lineage driver](features--fanout-run.md#fan-out-cli-lineage-driver)
- [Fan-out cross-lineage merge](#fan-out-cross-lineage-merge)

## Fan-out cross-lineage merge

Cross-lineage merge: research (dedup by findingId + cross-model attribution) or review (strongest-restriction: any active P0 or failed required gate → merged FAIL, plus the six coverage surfaces). Merges lineage frontiers under a partition guard. Writes consolidated registry and fanout-attribution.md.

`fanout-merge.cjs` reads every `{artifact_dir}/lineages/{label}/` sub-packet registry and
state log to produce a consolidated registry at the base artifact dir.

**Research merge**: deduplicates `keyFindings` by `id` field (first entry wins; subsequent
lineages are added to a `_lineages` attribution array), aggregates total
`iterationsCompleted`, averages `convergenceScore`, deduplicates `openQuestions` and
`ruledOutDirections`.

**Near-duplicate dedup (opt-in, title-aware)**: the default-off
`SPECKIT_FANOUT_NEAR_DUP_DEDUP` flag collapses findings that different workers restate under
different ids when their bodies match, keeping the strongest severity. The collapse is gated
by `titleOverlap`, a Jaccard overlap of stopword-stripped title tokens, at
`TITLE_DISTINCT_OVERLAP_THRESHOLD = 0.15`: two same-body findings collapse only when their
title token sets overlap at or above that threshold, so disjoint titles that name different
specific subjects stay separate while a paraphrased restatement that shares its subject noun
still collapses. The bucketer `getFindingBucket` is title-aware to match. With the flag off
the merge never calls the title-aware match or bucketer, so the off path is byte-identical.

**Review merge (strongest-restriction)**: iterates active findings across all lineages,
escalates to highest severity for duplicate `findingId` using `SEVERITY_RANK` (P0=3 > P1=2
> P2=1), counts active P0/P1/P2, derives `mergedVerdict` (FAIL if `activeP0 > 0` or any lineage still has a failed
required gate in `failedRequiredGateIds`, CONDITIONAL if `activeP1 > 0` or open search debt remains,
PASS otherwise). The merge also unions `searchDebt` across lineages, one entry per bug class. Non-active
findings (resolved,
`resolved_false_positive`) are excluded from counts.

**Severity by lineage**: a merged review finding keeps `_severity_by_lineage`, each lineage's
call on it. `severityDisagreements` lists every finding id or identity key whose lineages gave
different severities, with the kept severity and each call, so a later step reads the split
without parsing markdown. The merged verdict rule is unchanged.

**Cross-lineage clusters**: both merges annotate every finding with a `_cluster_id` and a
`_corroboration` count of the distinct lineages whose own report of a cluster member carries
no untrust reason, and mark a finding whose cluster holds one lineage `_uncorroborated: true`.
Two findings join a cluster when the Jaccard overlap of their token sets is at least 0.15 and
they share at least one anchor. The anchors are the `sources` entries plus, for a review row,
`file` joined with `line` when both are present, normalized by removing a leading `./` and
turning backslashes into slashes; an entry that does not end in `:<line>` is not an anchor,
and one ending in `:1` is dropped. The tokens are the first of `title`, `summary`, `text`,
`finding` and `description` present, with `[SOURCE: ...]` tags removed, lowercased and split
on non-alphanumerics, keeping tokens of five or more characters. The merged registry lists
`findingClusters` sorted by lineage count then key, and `clusterCandidates`, the cross-lineage
pairs that meet one signal of the rule but not both, sorted by text overlap descending and then
by the two finding keys, cut to the first 50. The step only annotates: no finding is removed or
rewritten, and the review identity and verdict count keep the existing file plus 0.5 title rule.

**Lineage trust**: a lineage is untrusted when the runner's `orchestration-summary.json` rejected
it, when its log flags a pass `unexamined: true`, or when a pass's sealed bytes no longer derive
the reference its `evidence/iter-NNN.json` sidecar recorded. A lineage with no summary entry is not
rejected, a pass that cannot be judged is not flagged, and a sidecar with no seal is an unsealed
capture rather than a broken one. The seal reason names the pass it fails,
`evidence_seal_mismatch:<n>`, so editing iteration 1's narrative after capture untrusts that
pass's findings while a later pass with no seal stays trusted. Both merges keep an untrusted
lineage's findings in the list and in the severity counts, so its P1 still moves the verdict, and
label a merged finding `_untrusted` with the reasons only when every lineage that reported it is
untrusted. Coverage is withheld only from a lineage the runner rejected or whose log flags a pass:
the review merge builds `dimensionCoverage`, `searchCoverage` and `candidateCoverage` from the
remaining lineages, and in the research merge only such a lineage's answer resolves a question.
The merged registry lists them as `untrustedLineages` and stdout as `untrusted_lineages`, both
omitted when every lineage is trusted; a seal mismatch alone untrusts findings without withholding
coverage or joining that list.

**Evidence blocks**: both merges carry a merged `evidenceIntegrity.findings` list and a
`readCoverage` list, each omitted when empty. The research merge concatenates every lineage
registry's `evidenceIntegrity` rows after the flatten, tags each row with its lineage and orders
the findings `strong`, `medium`, `weak`, `unrated`; its `citations`, `contaminatedIterations` and
`malformed` rows are carried the same way and deduplicated. A research finding whose tier reads
`strong` is read down to `medium`, because capture runs before any second executor can confirm a
claim. The review merge reads each lineage's own `evidence/iter-NNN.json` sidecars instead and
raises a finding to `strong` only when that lineage's `deep-review-state.jsonl` holds a later
`claim_adjudication` row for its `findingId` with `verifierRelation: cross-executor` and
`checkStatus: confirmed`; a row whose last adjudication for that finding refutes it keeps its
sidecar tier, and a row from an untrusted pass stays `unrated`. `readCoverage` holds one row per
lineage and iteration for a sidecar that recorded `readCoverage: {status: "deferred", logFormat}`,
because a lineage writes its log only after its subprocess returns. The merge reads
`logs/fanout-lineage.out`, takes each pass's tool calls between the previous gateway commit and its
own, and lists the file citations no read covered as `unreadCitations`; a missing log or an
unparsed format is recorded `unsupported`, and a miss the log cannot time is marked `uncertain`.

**Review coverage surfaces**: the review merge also spreads the result of
`mergeReviewCoverageSurfaces` into the merged registry: `dimensionCoverage`, `traceability`,
`searchCoverage`, `candidateCoverage`, `divergenceByLineage` and `ruledOutCandidates`. Each
surface walks lineages in label order and sorts its output. See
[Fan-out review coverage merge](#fan-out-review-coverage-merge) for the per-surface rules.

**Frontier merge (expansive depth)**: both merges add a merged `frontier` when any lineage
registry carries `frontier.nodes`, or when the recorded `frontier_partition` dealt at least one
node. `mergeResearchFrontier` builds it for both loop types, and `mergeReviewRegistries` calls
the same function rather than a review-specific one. Lineages
number the nodes they admit from their own store, so two lineages can both name a node
`F-2-002`. `qualifyFrontierId` prefixes each node id and its `parentId` with the lineage label
(`{label}:{nodeId}`), leaving `root` and empty ids as they are. Each merged node keeps its
original id as `lineageNodeId` and its label as `lineage`. The merged `frontier.stats` counts
the total and each node status. Nodes from an untrusted lineage stay listed with
`_untrusted: true`, and count neither in the frontier stats nor toward the partition guard.

**Partition guard**: `main()` reads `frontier_partition` from `orchestration-summary.json` and
passes it to the merge as `frontierPartition`. The guard runs inside the frontier merge, and a
recorded partition with at least one dealt node builds that merge even when no lineage reports a
frontier, so the guard cannot go silent on a lost node. When the partition names any node,
`frontier.partitionGuard` records `passed` and `missing`: every dealt node id that no lineage
reports as a `lineageNodeId`. When the guard fails, the script writes a
`{"warning":"frontier_partition_guard_failed","missing":[...]}` JSON line to stderr. The stdout
summary carries `frontier_partition_guard` for both loop types, and the exit code stays 0.

Both modes write `{artifact_dir}/fanout-attribution.md`: a per-lineage Markdown table with
label, kind, model, iterations, convergence score, salvaged event count, and verdict. A merge
handed the merged registry also prints a corroboration section with
the cluster count, the finding count with its corroborated count, the uncorroborated count,
and the five clusters holding the most lineages, each printing its key, count and lineages. That
five-cluster list appears only when a cluster exists. The section then lists the near-miss
candidates the rule left apart, reading `none recorded` when there are none. For a review merge
it adds a severity disagreement section with the kept severity and every lineage's call. A
caller that passes no registry keeps the per-lineage table alone.

### Why This Matters

The merge step is what makes fan-out useful — without it, N lineages produce N separate
reports with no cross-lineage synthesis. The strongest-restriction policy ensures a P0
finding, or a required gate still failing, in ANY lineage surfaces to the final review verdict.

### How It Works

Fully shipped. Dual-mode script: exports `mergeResearchRegistries`, `mergeResearchFrontier`,
`mergeReviewRegistries`, `buildAttributionMd` for unit testing; `main()` executes when
`require.main === module`. CLI: `--loop-type research|review --artifact-dir <path>
[--enable-near-duplicate-dedup [1|true|yes|on]]`. The dedup flag turns on the same near-duplicate
collapse as `SPECKIT_FANOUT_NEAR_DUP_DEDUP` and wins over it when given; a bare flag is on, and
any other value is off. Any other flag is refused. Exit codes: 0=ok, 3=input validation error
(an unknown flag, a missing or invalid `--loop-type` or `--artifact-dir`, a linked lineage
directory), 1=any other error.

### Implementation

| File | Role |
|---|---|
| `scripts/fanout-merge.cjs` | `mergeResearchRegistries`, `mergeReviewRegistries`, `buildAttributionMd`, `main()` (guarded behind `require.main === module`); near-dup dedup via `nearDuplicateContentKey`, `titleOverlap` and the title-aware `getFindingBucket` behind `SPECKIT_FANOUT_NEAR_DUP_DEDUP`; review coverage surfaces via `mergeReviewCoverageSurfaces`; frontier merge and partition guard via `qualifyFrontierId` and `mergeResearchFrontier`; lineage trust via `readLineageTrust`, with the seal re-derive in `readLineageSealMismatches` and the deferred coverage in `readLineageUnreadCitations`; evidence tiers via `collectResearchEvidenceFindings`, `readReviewEvidenceFindings` and `listReadCoverage` |

### Validation And Tests

| File | Role |
|---|---|
| `tests/unit/fanout-merge.vitest.ts` | Research dedup/attribution (dedup by id + cross-lineage tracking, iteration count aggregation, null registry handled), review strongest-restriction (clean+P0→FAIL, all clean→PASS, P1-only→CONDITIONAL, duplicate escalates severity, non-active excluded) and script e2e (no lineages dir → ok, 2-lineage review fixture → merged FAIL + attribution.md) |
| `tests/unit/fanout-merge.vitest.ts` | Expansive and coverage groups: `research frontier merge`, `review frontier merge` and the `mergeReviewRegistries` coverage surfaces |
| `tests/unit/fanout-merge-lineage-trust.vitest.ts` | Seal mismatch untrusts only the pass whose bytes moved, and a deferred pass's unread citations are computed from the lineage log at merge time |

### Related

- Catalog source: `features--fanout-results-and-recovery.md#fan-out-cross-lineage-merge`
- Primary source files: `scripts/fanout-merge.cjs`
- [Fan-out write-failure salvage](#fan-out-write-failure-salvage)

## Fan-out pair replay

Replays the fan-out merge's own near-line and cross-body pair decisions with dedup on and off and reads the operator's labels up to a label floor and a headroom stop.

`score-fanout-pairs.cjs` reads the tracked fan-out lineage registries of every
deep-research and deep-review run that holds at least two lineages and prints the
census of candidate duplicate pairs the merge judged, together with the merge's own
decision on each pair with near-duplicate deduplication on and off. It requires
`fanout-merge.cjs` and calls the merge's own functions, and that merge is unchanged.

**The two pair classes** follow the merge's own body key: `near-line` pairs share a
body key and carry a title overlap in `[0.05, 0.30)`, `cross-body` pairs differ in
body and reach a title or text overlap of `0.5` or more. A pair is `undecidable` when
the merge drops either finding on its own before comparing (a review finding that is
not active, or a finding with no id or title), since a one-finding result then says
nothing about the pair. The run makes no model call and writes no file.

### Why This Matters

The merge decides what happens to every candidate duplicate pair, so its own behavior
under both deduplication settings is the first thing the replay shows. The labels then
say whether a comparison has a sample worth opening: the gate reports the floor and the
merge's remaining headroom, and claims no verdict about either side.

### How It Works

With no switch the script is a census only. It walks the tracked
`{research,review}/lineages/<label>/` registries into runs keyed `<loop>:<runDir>`,
keeps the runs with at least two lineages, classifies each candidate pair, and prints
`runs: research=<n> review=<n>`, `pairs: research=<n> review=<n>`,
`class near-line: research=<n> review=<n>`, `class cross-body: research=<n> review=<n>`,
one `merge decisions: <class> <loop> dedup-on same=<n> different=<n> dedup-off same=<n> different=<n>`
line per class and loop, `title rule: <loop>=<n> of <n> findings carry a title` and
`body fields: <loop>=<n> of <n> findings carry a body field` for each loop, and
`merge undecidable: <n>`. Each `merge decisions:` line counts what the merge's own
collapse does to those pairs under each deduplication setting.

`--write-pair-sheet <path>` writes one JSONL row per pair, at most the first 60 of
each class in ascending SHA-256 of the pair key, each row carrying both findings'
text, their lineages, the run path and an empty `label` for the operator to fill with
`same` or `different`. A path resolving inside the repository prints
`refusing to write the pair sheet inside the repository`, exits 2 and writes no file.
`--labels <file>` reads the filled sheet back, an unreadable file prints
`cannot read labels: <reason>` and exits 2, a bad row prints `labels row <n>: ...`
and exits 2, and a pair key the census no longer sees is dropped from the gate count
and the baseline. The label gate then prints one line: `stop: fewer than 40 labeled
pairs`, `stop: fewer than 10 labeled cross-body pairs`, `no headroom` when the merge's
own decisions are already right on more than nine pairs in ten, or `open: <n> labeled
pairs`. A gate stop is a completed run at exit 0.

The usage line is `usage: score-fanout-pairs.cjs [--labels <file>] [--write-pair-sheet <path>]`,
and the script exits 0 on every completed run including a gate stop, 2 on a bad
invocation or unreadable input, and 1 on an unexpected throw.

### Implementation

| File | Role |
|---|---|
| `scripts/score-fanout-pairs.cjs` | `walkRuns`, `selectCandidates`, `classifyPair`, `mergeDecision`, `readBaseline`, `writePairSheet`, `parseLabels`, `gateState`, `main()` (guarded behind `require.main === module`). It calls the merge's own functions from `fanout-merge.cjs`, which stays unchanged |

### Validation And Tests

| File | Role |
|---|---|
| `tests/unit/score-fanout-pairs.vitest.ts` | 27 tests: the walker (3), the selection (7), the merge oracle (6), parity (2), the sheet, labels and gate (7), and the run (2), on temp fixture registries |

### Related

- Catalog source: `features--fanout-results-and-recovery.md#fan-out-pair-replay`
- Primary source files: `scripts/score-fanout-pairs.cjs`
- [Fan-out cross-lineage merge](#fan-out-cross-lineage-merge)

## Fan-out review coverage merge

A merged review fan-out keeps the six review coverage surfaces from its lineages instead of dropping them.

A review fan-out runs its lineages in parallel and merges their registries into one. The merge carries six coverage surfaces forward from the lineages: dimension coverage, traceability, search coverage, candidate coverage, divergence by lineage and ruled-out candidates.

### How It Works

#### Merged Surfaces

`runtime/scripts/fanout-merge.cjs` `mergeReviewCoverageSurfaces` returns six surfaces, and `mergeReviewRegistries` spreads them into the returned registry:

- `dimensionCoverage`: a dimension counts as covered when any lineage covered it.
- `traceability`: the strictest status wins per protocol, an undecided status (`pending`, `deferred`, `skipped`) never replaces a decided one, and the summary is recounted from the merged results. `unfinishedCoreProtocols` is the union across lineages.
- `searchCoverage`: the required bug classes and the `covered`, `ruledOut`, `deferred` and `blocked` buckets are unioned. `graphCoverageMode` is kept only when every lineage shares it, else it is null.
- `candidateCoverage`: the buckets are unioned. A bug class two lineages share has each flag ORed, its iterations unioned, and a `lineages` list that names its sources.
- `divergenceByLineage`: each lineage's `divergence` object is kept whole under its label, because pivot state belongs to one lineage.
- `ruledOutCandidates`: one entry per lineage and candidate id, tagged with its `lineage`.

#### Merge Behavior

The surfaces are combined across lineages rather than read from one lineage alone, so the merged registry reflects coverage from every lineage in the fan-out, except that `dimensionCoverage`, `searchCoverage` and `candidateCoverage` take only lineages the runner accepted and whose log flags no pass `unexamined`. Every merge walks lineages in label order and sorts its output, so arrival order never changes the merged registry.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Script | Merges the six review coverage surfaces in `mergeReviewCoverageSurfaces` and returns them from `mergeReviewRegistries`. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts` | Vitest | Per-surface merge cases. |
| `.skilled/skills/system-deep-loop/runtime/tests/fanout-review-focus.vitest.ts` | Vitest | End-to-end merged-coverage case for a review fan-out. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/fanout/fan-out-merged-coverage-surfaces.md` | Manual playbook | DRV-071: a merged two-lineage review keeps its coverage surfaces. |

### Related

- [Fan-out cross-lineage merge](#fan-out-cross-lineage-merge) - Fan-out merge
- [Fan-out CLI lineage driver](features--fanout-run.md#fan-out-cli-lineage-driver) - Fan-out run

## Fan-out config schema

Adds `lineageExecutorSchema`, `fanoutConfigSchema`, `parseFanoutConfig`, and `expandLineages` on top of the existing single-executor config without modifying it.

Adds the opt-in multi-executor config representation above the existing `executorConfigSchema`.
Defines `lineageExecutorSchema` (executorConfigSchema extended with a dir-safe `label`
matching `/^[a-z0-9][a-z0-9-]*$/`, `count` int≥1 default 1, `iterations` int≥1|null default
null), `fanoutConfigSchema` (`executors[]` min 1, `concurrency` int≥1 default 2),
`parseFanoutConfig` (delegates each entry's executor subset to the existing
`parseExecutorConfig` — reuses all kind/model/flag rules — then enforces unique labels and
collision-safe count expansion), and `expandLineages` (count=1 keeps base label; count>1
yields `label-1…label-N`, each with count:1).

A lineage may set `priority` from 0 (most urgent) to 9, which the pool uses to pick among
queued lineages; an unset priority ranks as 5 while any queued lineage sets one. The fan-out
control shape adds two positive-integer durations: `priorityAgeUpMs` (default 600000), the wait
after which a queued lineage's rank drops by one, and `preemptGraceMs` (default 1800000), how
long a preempt request may stand before it expires. `parseFanoutConfig` passes both through,
and a manifest branch and its replicas carry `priority`.

### Why This Matters

Foundation for all fan-out dispatch. If this schema drifts, all downstream pool, CLI driver,
salvage, and merge primitives will receive malformed lineage descriptors.

### How It Works

Fully shipped in `executor-config.ts`. `parseFanoutConfig` validates uniqueness of declared
labels AND of expanded labels (e.g. a base label `x` with count:3 must not collide with
another declared label `x-2`). The optional `lineageId` field on
`RunAuditedExecutorCommandInput` and `buildExecutorAuditRecord` is a companion addition —
conditionally spread so records are byte-identical when absent (parity guaranteed).

### Implementation

| File | Role |
|---|---|
| `lib/deep-loop/executor-config.ts` | `lineageExecutorSchema` (~L294), `fanoutConfigSchema` (~L304), `parseFanoutConfig` (~L323), `expandLineages` (~L381) |
| `lib/deep-loop/executor-audit.ts` | Optional `lineageId` on `RunAuditedExecutorCommandInput` (~L106) and `buildExecutorAuditRecord` (~L491); conditional spread preserves byte-identical single-executor records |

### Validation And Tests

| File | Role |
|---|---|
| `tests/unit/executor-config.vitest.ts` | 9 fan-out tests added to the existing 27: happy path, unique-label enforcement, expanded-label collision detection, count expansion (label-1…label-N), per-entry kind validation reuse (cli-opencode requires model) |

### Related

- Catalog source: `features--fanout-results-and-recovery.md#fan-out-config-schema`
- Primary source files: `lib/deep-loop/executor-config.ts`, `lib/deep-loop/executor-audit.ts`
- [Fan-out worker pool](#fan-out-worker-pool)

## Fan-out worker pool

Concurrency-capped pool primitive with injected worker, never-throws per-item settlement, ordered results, and a JSONL status ledger.

Pure pool primitive — the worker function is injected by the caller so this module is
agnostic to what work it is running. `runCappedPool` keeps at most `concurrency` promises
in flight at any time, settles every item individually with timing metadata, emits ledger
events via an optional `onEvent` callback, and returns ordered results regardless of
completion order. `settleItem` wraps each worker call in a try/catch so one rejection
never sinks the pool. `appendStatusLedger` and `writeOrchestrationSummary` generalize the
packet-122 orchestration-status.log/orchestration-summary.json pattern into reusable helpers.

### Why This Matters

Reusable concurrency primitive. Any future parallel workload in the deep-loop stack can use
this pool without reimplementing the concurrency cap, settlement contract, or ledger shape.

### How It Works

Fully shipped in `fanout-pool.cjs`. Pure CJS (no TSX bootstrap), no CLI entry point, exports
only. A `concurrency` that is set must be a finite positive integer; when it is not,
`runCappedPool` throws a `TypeError` naming `concurrency` and the received value before any
worker runs. An unset value runs one item at a time. The results array is pre-sized to
preserve index order. `all_failed` is true only when every item fails — callers check this
before writing a partial summary.

The summary carries a `concurrency` block: `configured`, the width the pool ran at,
`observed_peak`, the most workers in flight at once, and `mean_in_flight`, the time-weighted
mean occupancy over the run, so a slot held for a moment by a skipped item still shows.
`orchestration-summary.json` carries the same block; a stopped run records `configured` only.

A queued item may carry a `priority` from 0 (most urgent) to 9. When any queued item sets
one, `pump` starts the entry with the lowest effective rank, where the rank drops by one for
each full `priorityAgeUpMs` waited since the item's first enqueue and floors at 0; ties fall
to index order and a retry keeps its first enqueue time. An unset priority ranks as 5 while
any queued item has one. The queue is fixed at pool start, so aging cannot reorder entries
until ranks floor to 0, where index order decides; with no priority set the start order is
plain index order.

The pool also learns a `preempted` outcome: a worker result that reports it is not counted
failed, keeps its retry count and is requeued with no retry charge, so the item runs again on
its next turn. A `preempted` ledger row closes the attempt for the readers that decide
orphans and retries.

An optional lag-ceiling stall detector watches for a hung worker rather than queue
backpressure. The lag metric is time-since-last-completion-while-work-is-pending, tracked
through `lastProgressAtMs` and reset on every settlement, so a healthy fan-out wider than its
concurrency keeps the clock reset and the gauge stays silent. When `lagCeilingMs > 0` and the
oldest-pending lag reaches the ceiling, the pool emits a single `lag_ceiling_exceeded` event
carrying `metric: 'time_since_last_completion'`. The committed `lagCeilingMs` default is 0
(disabled), so the gauge is opt-in. The recommended production value is 120000ms.

### Implementation

| File | Role |
|---|---|
| `scripts/fanout-pool.cjs` | `runCappedPool`, `settleItem`, `buildPoolSummary`, `appendStatusLedger`, `writeOrchestrationSummary` |

### Validation And Tests

| File | Role |
|---|---|
| `tests/unit/fanout-pool.vitest.ts` | Concurrency cap respected under gated workers, single-failure isolation, all-fail summary flag, ordered results, `onEvent` ledger emission, empty pool |
| `tests/unit/fanout-pool.vitest.ts` | Refusal, width, priority and preempt: a `TypeError` naming `concurrency` before any worker runs, one item at a time when the width is unset, the configured width and the peak slots held and the mean in flight for a serial worker under a wider width, index order when no queued priority is set, the most urgent lineage starting first with its rank on the `started` event, an unset priority ranking 5, every aged rank flooring to 0 after nine age-up windows, a retried entry keeping its first enqueue time, an equal-rank tie broken by item index, a preempted attempt requeued with no retry spent and succeeding on its next turn, one lineage preempted twice counted once, a lineage rejected once its preempt requeues pass the cap, and a `preempted` row closing the attempt with no orphan and no retry charge |

### Related

- Catalog source: `features--fanout-results-and-recovery.md#fan-out-worker-pool`
- Primary source files: `scripts/fanout-pool.cjs`
- [Fan-out config schema](#fan-out-config-schema)
- [Fan-out CLI lineage driver](features--fanout-run.md#fan-out-cli-lineage-driver)

## Fixed-rate overrun accounting

Records fixed-rate scheduling overruns without replaying missed slots or violating single-flight dispatch semantics.

This feature belongs to the fan-out group and is catalogued as F037 in the `runtime/` inventory.

### How It Works

`fanout-run.cjs` measures each slot with monotonic `process.hrtime`, persists `slotDurationMs`, derives clamped `skippedCount`, and the YAML schema declares both fields for persisted state readers.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `scripts/fanout-run.cjs` | Runtime | fixed-rate overrun accounting. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Integration | fixed-rate overrun accounting. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fanout-run.vitest.ts` | Automated test | Primary regression coverage for Fixed-rate overrun accounting. |

### Related

- Primary sources: `scripts/fanout-run.cjs`, `.skilled/commands/deep/assets/deep-research.yaml`, `tests/unit/fanout-run.vitest.ts`
- [fanout](feature-catalog.md#fan-out) — Fan-out category

## Fan-out stall watchdog

Adds an opt-in fan-out stall watchdog that aborts and requeues lineages when pending lag crosses a configured ceiling.

This feature belongs to the fan-out group and is catalogued as F044 in the `runtime/` inventory.

### How It Works

`fanout-pool.cjs` accepts `lagCeilingMs` plus `lagCeilingAction:"abort-requeue"`, attaches abort handles per active slot, emits timeout failure-class ledger events, and leaves default pool behavior unchanged.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `scripts/fanout-pool.cjs` | Runtime | fanout stall watchdog. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fanout-pool.vitest.ts` | Automated test | Primary regression coverage for Fan-out stall watchdog. |

### Related

- Primary sources: `scripts/fanout-pool.cjs`, `tests/unit/fanout-pool.vitest.ts`
- [fanout](feature-catalog.md#fan-out) — Fan-out category

## Persisted-wait crash resume

Persists a pre-dispatch wait checkpoint and resumes waiting state before dispatch after a crash restart.

This feature belongs to the fan-out group and is catalogued as F045 in the `runtime/` inventory.

### How It Works

`fanout-run.cjs` writes nullable `nextRunAt` and `remainingDelayMs` at the wait boundary, classifies `resume-waiting` before dispatch startup logic, and treats missing legacy fields as null safe defaults.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `scripts/fanout-run.cjs` | Runtime | persisted-wait crash resume. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Integration | persisted-wait crash resume. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fanout-run.vitest.ts` | Automated test | Primary regression coverage for Persisted-wait crash resume. |

### Related

- Primary sources: `scripts/fanout-run.cjs`, `.skilled/commands/deep/assets/deep-research.yaml`, `tests/unit/fanout-run.vitest.ts`
- [fanout](feature-catalog.md#fan-out) — Fan-out category
