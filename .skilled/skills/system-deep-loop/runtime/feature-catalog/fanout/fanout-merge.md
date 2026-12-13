---
title: "Fan-out cross-lineage merge"
description: "Cross-lineage merge: research (dedup by findingId + cross-model attribution) or review (strongest-restriction: any active P0 or failed required gate → merged FAIL, plus the six coverage surfaces). Merges lineage frontiers under a partition guard. Writes consolidated registry and fanout-attribution.md."
trigger_phrases:
  - "fan-out cross-lineage merge"
  - "fanout-merge.cjs"
  - "merge fanout lineages"
  - "strongest-restriction review merge"
  - "cross-model finding attribution"
version: 1.4.12.0
---

# Fan-out cross-lineage merge

---

## 1. OVERVIEW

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
[fanout-review-coverage-merge.md](fanout-review-coverage-merge.md) for the per-surface rules.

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
label, kind, model, iterations, convergence score, salvaged event count, and verdict, followed
by a provider cost table (USD per lineage, `unknown` for a missing log or one with no cost
record, so a native lineage reads `unknown`) and a run total that reads `unknown` while any
lineage is unknown. A merge handed the merged registry also prints a corroboration section with
the cluster count, the finding count with its corroborated count, the uncorroborated count,
and the five clusters holding the most lineages, each printing its key, count and lineages. That
five-cluster list appears only when a cluster exists. The section then lists the near-miss
candidates the rule left apart, reading `none recorded` when there are none. For a review merge
it adds a severity disagreement section with the kept severity and every lineage's call. A
caller that passes no registry keeps the per-lineage and cost tables alone.

### Why This Matters

The merge step is what makes fan-out useful — without it, N lineages produce N separate
reports with no cross-lineage synthesis. The strongest-restriction policy ensures a P0
finding, or a required gate still failing, in ANY lineage surfaces to the final review verdict.

---

## 2. HOW IT WORKS

Fully shipped. Dual-mode script: exports `mergeResearchRegistries`, `mergeResearchFrontier`,
`mergeReviewRegistries`, `buildAttributionMd` for unit testing; `main()` executes when
`require.main === module`. CLI: `--loop-type research|review --artifact-dir <path>
[--enable-near-duplicate-dedup [1|true|yes|on]]`. The dedup flag turns on the same near-duplicate
collapse as `SPECKIT_FANOUT_NEAR_DUP_DEDUP` and wins over it when given; a bare flag is on, and
any other value is off. Any other flag is refused. Exit codes: 0=ok, 3=input validation error
(an unknown flag, a missing or invalid `--loop-type` or `--artifact-dir`, a linked lineage
directory), 1=any other error.

---

## 3. SOURCE FILES

### Implementation

| File | Role |
|---|---|
| `scripts/fanout-merge.cjs` | `mergeResearchRegistries`, `mergeReviewRegistries`, `buildAttributionMd`, `main()` (guarded behind `require.main === module`); near-dup dedup via `nearDuplicateContentKey`, `titleOverlap` and the title-aware `getFindingBucket` behind `SPECKIT_FANOUT_NEAR_DUP_DEDUP`; review coverage surfaces via `mergeReviewCoverageSurfaces`; frontier merge and partition guard via `qualifyFrontierId` and `mergeResearchFrontier`; lineage trust via `readLineageTrust`, with the seal re-derive in `readLineageSealMismatches` and the deferred coverage in `readLineageUnreadCitations`; evidence tiers via `collectResearchEvidenceFindings`, `readReviewEvidenceFindings` and `listReadCoverage` |

### Validation

| File | Role |
|---|---|
| `tests/unit/fanout-merge.vitest.ts` | Research dedup/attribution (dedup by id + cross-lineage tracking, iteration count aggregation, null registry handled), review strongest-restriction (clean+P0→FAIL, all clean→PASS, P1-only→CONDITIONAL, duplicate escalates severity, non-active excluded) and script e2e (no lineages dir → ok, 2-lineage review fixture → merged FAIL + attribution.md) |
| `tests/unit/fanout-merge.vitest.ts` | Expansive and coverage groups: `research frontier merge`, `review frontier merge` and the `mergeReviewRegistries` coverage surfaces |
| `tests/unit/fanout-merge-lineage-trust.vitest.ts` | Seal mismatch untrusts only the pass whose bytes moved, and a deferred pass's unread citations are computed from the lineage log at merge time |

---

## 4. SOURCE METADATA

- Group: Fan-Out
- Catalog source: `feature-catalog/fanout/fanout-merge.md`
- Primary source files: `scripts/fanout-merge.cjs`
Related references:
- [fanout-salvage.md](../../feature-catalog/fanout/fanout-salvage.md) — Fan-out write-failure salvage
