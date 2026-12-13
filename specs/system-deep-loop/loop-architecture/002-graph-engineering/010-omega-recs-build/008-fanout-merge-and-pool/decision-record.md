---
title: "Decision Record: Phase 8: fanout-merge-and-pool"
description: "Seven proposed design choices for the fan-out phase: where a bad width is refused, how findings cluster, where severity dissent lives, how width is measured, the priority shape and how a lineage is preempted."
trigger_phrases:
  - "fanout merge and pool decision record"
  - "finding cluster rule decision"
  - "fan-out preempt decision"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/008-fanout-merge-and-pool"
    last_updated_at: "2026-12-13T08:00:00Z"
    last_updated_by: "spec-worker"
    recent_action: "Recorded seven proposed design choices"
    next_safe_action: "Accept or amend the proposals, then build WP1"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-fanout-merge-and-pool"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 8: fanout-merge-and-pool

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Refuse a bad concurrency in the pool as well as the schema

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec worker for this phase, pending operator acceptance |

---

<!-- ANCHOR:adr-001-context -->
### Context

The pool turns any set concurrency below 1 or not a number into 1 at `fanout-pool.cjs:45-51`. The fan-out schema already refuses such a value at `executor-config.ts:1045`, which the probe in `spec.md` confirmed for 0, 9, "3", 2.5 and -1. A direct caller of `runCappedPool` still gets a silent serial run.

### Constraints

- Only `fanout-run.cjs` calls `runCappedPool` outside tests today, so the change affects tests and future callers.
- The width ceiling of 8 is a fan-out policy, not a property of a pool.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: Keep the schema refusal and make `normalizeConcurrency` throw a `TypeError` for a set value that is not a finite positive integer.

**How it works**: An unset value keeps meaning one at a time. A set value of 0, a negative, a fraction, NaN or a string throws before any worker runs, and the message names `concurrency` and the value. The pool does not copy the 8 ceiling.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Schema plus pool refusal (chosen)** | No caller can run a width nobody asked for | One test flips from clamp to refusal | 9/10 |
| Schema only, as today | No code change | A direct caller still clamps silently | 5/10 |
| Pool clamp with a warning event | Old callers keep running | A warning is easy to miss and the run still has the wrong width | 4/10 |

**Why this one**: The pool is the one place that turns the number into slots, so it is the place that must refuse.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A typo never becomes a serial run, whoever calls the pool.
- The error names the value, so the fix is obvious.

**What it costs**:
- The clamp test at `fanout-pool.vitest.ts:276` is rewritten. Mitigation: `plan.md` names it as one of the two tests changed on purpose.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A future caller passes a computed width of 0 | L | The throw surfaces it at the call, which is the intent |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The clamp exists at `fanout-pool.cjs:45-51` today |
| 2 | **Beyond Local Maxima?** | PASS | Three placements were weighed |
| 3 | **Sufficient?** | PASS | One function changes |
| 4 | **Fits Goal?** | PASS | It is R22 |
| 5 | **Open Horizons?** | PASS | Any future caller inherits the refusal |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `normalizeConcurrency` in `fanout-pool.cjs` throws instead of clamping
- `fanout-pool.vitest.ts` gains the refusal cases

**How to roll back**: Revert the WP1 commit, which restores the clamp and the old test.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Cluster findings by two signals, annotate and leave the semantic merge to synthesis

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec worker for this phase, pending operator acceptance |

---

<!-- ANCHOR:adr-002-context -->
### Context

Research findings carry `id`, `text`, `sources` and `addedAtIteration`, and the identity key at `fanout-merge.cjs:333-351` reads none of the text fields they use, so two lineages never match and all 124 findings of the 009 run show one lineage. The study asks to cluster near duplicates, rank by lineage count and mark single-lineage findings, and its open question 7 asks whether the merge or synthesis should own that. A prototype over the 009 registry, rerun with exactly the rule in the Decision below (5-character minimum tokens), measured each signal: text token overlap alone tops out at 0.230 across lineages, a shared `file:line` anchor alone joins 114 cross-lineage pairs because hub lines are cited everywhere, and both together at 0.15 join 3 cross-lineage pairs that read as true duplicates plus 6 same-lineage pairs. The three cross pairs are experiment policy with pre-registered claim (0.185), benchmark receipt with grader provenance (0.184) and grader provenance with evidence-class taxonomy (0.177). With a 4-character minimum the same rule joins 4 cross-lineage and 23 same-lineage pairs, and the fourth cross pair (final verification with protected-path firewall) is not a duplicate. The hand merge in section 11 folded 124 findings into 56 recommendations, which no lexical rule tried here comes close to.

### Constraints

- The merge must stay deterministic, so the same input always gives the same clusters and keys.
- The review verdict must not move.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: Join two findings when their text token overlap is at least 0.15 and they share one normalized `file:line` anchor, group with union-find and annotate every finding without collapsing one. Hand near misses to synthesis as `clusterCandidates`.

**How it works**: The content text is the first of `title`, `summary`, `text`, `finding` and `description` present, with `[SOURCE: ...]` tags removed, lowercased and split on non-alphanumerics. Only tokens of 5 or more characters count, and the overlap is the Jaccard index of the two token sets. The anchors are the `sources` entries plus, for review rows, `file` joined with `line` when both are present, normalized by removing a leading `./` and turning backslashes into slashes. An entry that does not end in `:<line>` is not an anchor, and an anchor ending in `:1` is dropped as a file-level cite. Review rows use the same rule for `_cluster_id` and `_corroboration`, while `findingIdentities` and the verdict count keep the existing file plus 0.5 title rule. `groupFindingClusters` in `finding-identity.cjs` builds the clusters with an order-independent key built like the `groupFindingIdentities` key but prefixed `fcl-`, so a cluster key never reads as a `fid-` identity key. `clusterCandidates` is sorted by overlap descending and then by the two finding keys ascending, then cut to the first 50. The merge writes `_cluster_id`, `_corroboration` and `_uncorroborated` and counts only trusted lineages toward corroboration. It adds `findingClusters` and `clusterCandidates`. `contentIdentityKey` stays as it is in this phase.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Text overlap and shared anchor, annotate (chosen)** | Deterministic, measured on real data, cannot lose a finding | Low recall, most real duplicates stay apart | 8/10 |
| Text overlap alone | Simple | Joined related but distinct findings at 0.10 and found almost nothing at 0.20 | 5/10 |
| Shared anchor alone | Uses data already present | 114 cross-lineage pairs on hub lines | 3/10 |
| Embeddings or a model judge | Higher recall | Not deterministic and adds a dependency to the merge | 4/10 |
| Collapse matched findings into one record | Shorter registry | A false join loses a finding | 3/10 |

**Why this one**: Precision matters more than recall in a merge that every later step trusts, and annotation keeps a false join cheap to undo.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- Agreement across lineages becomes visible where the rule can prove it.
- Synthesis gets a short list of candidates instead of 124 unrelated rows.

**What it costs**:
- Most real duplicates still look single-lineage. Mitigation: the attribution text says "not corroborated by this rule" and synthesis keeps the semantic merge.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A chain of pairs joins two unrelated findings | M | The fixture from the 009 registry guards the threshold and a reader sees the members of every cluster |
| Changing `contentIdentityKey` later moves exact dedupe | L | Left out of scope and named here so a later phase decides it on purpose |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | 124 findings with zero overlap is the measured problem |
| 2 | **Beyond Local Maxima?** | PASS | Five options weighed with numbers |
| 3 | **Sufficient?** | PASS | One function and four fields |
| 4 | **Fits Goal?** | PASS | It is R23 |
| 5 | **Open Horizons?** | PASS | A later quorum rule can read `_corroboration` instead of recomputing it |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `finding-identity.cjs` gains `groupFindingClusters`
- `fanout-merge.cjs` annotates both merges and prints a corroboration section

**How to roll back**: Revert the WP6 commit. The annotations are additive, so no reader depends on them until it is built.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: Record severity dissent on the record and in a registry list

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec worker for this phase, pending operator acceptance |

---

<!-- ANCHOR:adr-003-context -->
### Context

The review merge keeps the strongest severity and drops the lower call at `fanout-merge.cjs:596-625`, and the identity layer takes the highest severity of a group the same way. Omega's debate module records a dissent naming the members that disagreed. The operator cannot see where the fleet split.

### Constraints

- The strongest-restriction verdict must stay.
- A deep compare of records must not change because of the new field.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: Keep `_severity_by_lineage` on each merged review finding, list every split in `severityDisagreements` in the merged registry and print that list in `fanout-attribution.md`.

**How it works**: `addReviewFinding` and the near-duplicate path add each lineage's call to the map. After `countDistinctFindings`, splits across ids of one identity join the list. `comparableRecord` ignores the map.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Record field plus registry list (chosen)** | A later step reads it without parsing markdown | Two places to keep in step | 9/10 |
| Attribution markdown only | Smallest change | Machine readers must parse markdown | 5/10 |
| Lower the kept severity to a majority call | Reflects the fleet | Breaks the strongest-restriction verdict | 2/10 |

**Why this one**: The registry is what later steps read, and the attribution file is what the operator reads, so both get it.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- Every severity split is listed with each lineage's call.
- The verdict rule is untouched.

**What it costs**:
- One more field on every merged review finding. Mitigation: `comparableRecord` drops it so conflict markers do not change.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A reader that checks a closed key set rejects the new field | L | The consumer inventory in `plan.md` finds such readers before the change |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The drop is visible at `fanout-merge.cjs:617-624` |
| 2 | **Beyond Local Maxima?** | PASS | Three options weighed |
| 3 | **Sufficient?** | PASS | One map and one list |
| 4 | **Fits Goal?** | PASS | It is R24 |
| 5 | **Open Horizons?** | PASS | Later second-opinion work can read the list |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `fanout-merge.cjs` keeps the map, builds the list and prints a section

**How to roll back**: Revert the WP5 commit.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: Measure workers in flight as pool slot occupancy

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec worker for this phase, pending operator acceptance |

---

<!-- ANCHOR:adr-004-context -->
### Context

The pool tracks `active` but keeps no peak, and `orchestration-summary.json` of the 009 run holds no width at all, neither configured nor observed. Nothing in the summary would show it if a width-2 run in which one lineage failed fast had in practice run serially.

### Constraints

- The pool must stay a generic primitive with no knowledge of subprocesses.
- The number must be honest for wall-time and cost comparisons.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: Record `configured`, `observed_peak` and a time-weighted `mean_in_flight` of slot occupancy in the pool summary.

**How it works**: `runCappedPool` updates a peak after each start and an occupancy integral at each start and settle, and passes the three numbers to `buildPoolSummary`. A stopped run records `configured` only.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Slot peak plus time-weighted mean (chosen)** | Pool-owned and deterministic, the mean exposes short slots | A slot held by a skipped lineage counts toward the peak | 8/10 |
| Slot peak only | Smallest change | A peak of 2 hides a run that was serial most of the time | 5/10 |
| Live subprocess count from the runner | Closer to what really ran | Tied to one caller and to process liveness polling | 6/10 |

**Why this one**: The pool owns the slots, and the mean answers the question the peak cannot.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- Wall-time and cost comparisons can name the width that ran.
- Phase 012's run index row does not carry the block. A reader takes it from `orchestration-summary.json`.

**What it costs**:
- Two numbers to explain in the catalog page. Mitigation: the page says what each one counts.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A reader takes the peak as the width that ran all along | L | The mean sits beside it |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The summary holds no width today |
| 2 | **Beyond Local Maxima?** | PASS | Three options weighed |
| 3 | **Sufficient?** | PASS | Three numbers from one counter |
| 4 | **Fits Goal?** | PASS | It is R44 |
| 5 | **Open Horizons?** | PASS | 011 can read it from `orchestration-summary.json` |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `runCappedPool` and `buildPoolSummary` in `fanout-pool.cjs`
- `writeStoppedSummary` in `fanout-run.cjs` adds `configured`

**How to roll back**: Revert the WP2 commit.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: Integer priority with aging whenever a priority is set

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec worker for this phase, pending operator acceptance |

---

<!-- ANCHOR:adr-005-context -->
### Context

`pump` takes `queue.shift()` at `fanout-pool.cjs:910` and a retry goes to the back at 750, so a short urgent lineage waits behind every long one listed before it. Omega's scheduler drops a rank by one band for each full age-up window waited. The fan-out pool differs from omega's scheduler: its queue is built once at start (`fanout-pool.cjs:550`) and no item arrives later, so every entry waits from the same start time and effective ranks shift together. Aging cannot move one entry ahead of another until ranks floor to 0, where the pick falls back to index order. Priority alone cannot starve a finite queue with no arrivals.

### Constraints

- A run with no priority must keep today's order exactly.
- Priority must not collide with the existing `serviceTier` value named `priority`.
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: Add `priority` as an integer 0 to 9 per lineage and `priorityAgeUpMs` per run, apply aging whenever any queued lineage has a priority and let a retry keep its first enqueue time.

**How it works**: The effective rank is the priority minus one per full `priorityAgeUpMs` waited, floored at 0, and ties fall to index order. `priorityAgeUpMs` is a positive integer with default 600000. An unset priority ranks as 5 when any queued lineage has one, and when no lineage has one the pool takes the plain FIFO path. Because every entry waits from t0, aging reorders nothing until ranks floor to 0, and from then the start order is index order. An injectable `nowMs` keeps the tests deterministic.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Integer 0 to 9 with aging on (chosen)** | Simple to write in a config, falls back to index order once ranks floor | Aging depends on wall time | 8/10 |
| Named bands like omega | Readable | A second vocabulary beside `serviceTier` | 6/10 |
| Priority without aging | Fully reproducible | A long run keeps strict priority order to the end and never returns to index order | 5/10 |
| Reset the enqueue time on retry | Simple | A retried lineage loses the wait it earned | 4/10 |

**Why this one**: Aging bounds how long a priority order holds before the pool returns to index order, and an integer is the smallest shape a config needs.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- An urgent lineage starts first.
- A run with no priority is unchanged.

**What it costs**:
- Start order with priorities is less reproducible. Mitigation: aging only applies when a priority is set and tests inject the clock.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Many lineages at priority 0 hold the slots ahead of the rest | L | The queue is finite and fixed at start, so every entry still starts, and once ranks floor to 0 the order is index order |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Plain order is at `fanout-pool.cjs:910` |
| 2 | **Beyond Local Maxima?** | PASS | Four options weighed |
| 3 | **Sufficient?** | PASS | One field, one control and one pick |
| 4 | **Fits Goal?** | PASS | It is R45 |
| 5 | **Open Horizons?** | PASS | An automatic preempt can build on it later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- `lineageMetadataShape` and `fanoutControlShape` in `executor-config.ts`
- `pump` in `fanout-pool.cjs` and the pool call in `fanout-run.cjs`

**How to roll back**: Revert the WP3 commits for the pool and the schema together.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:adr-006 -->
## ADR-006: Preempt through the existing pause sentinel, settle as preempted and cancel at expiry

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec worker for this phase, pending operator acceptance |

---

<!-- ANCHOR:adr-006-context -->
### Context

The research and review workflows already stop at each iteration boundary when `{artifact_dir}/.deep-research-pause` or `.deep-review-pause` exists (`deep-research.yaml:1072`, `deep-review.yaml:1248`), and a fan-out lineage's `artifact_dir` is its own lineage folder (`fanout-run.cjs:2972`). Nothing in the runner writes or reads that sentinel. The only slot release today is `--stop`, which signals every lineage mid-iteration. How a paused lineage settles in the pool today is not traced, so T005 confirms it first.

### Constraints

- No finished work may be lost.
- A pause step that the model follows is cooperative, not enforced by code.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: Write the lineage's own pause sentinel from `--preempt <label>`, settle a lineage whose state log holds its loop's pause record after the request as a new `preempted` outcome that charges no retry, remove the sentinel before its next dispatch and cancel the preempt once `preemptGraceMs` passes, without a signal.

**How it works**: The pause record is `event: "userPaused"` for research and stem `deep_review.pause_recorded` with `data.normalizedStopReason: "userPaused"` for review. The runner returns a preempted result only when a `preempt_requested` row for the label was written after this dispatch's latest `started` row, no `preempted` or `preempt_expired` row follows it and the pause record is later than the request. A `preempted` row consumes its request, so a later exit of the resumed lineage settles as today. The runner appends `preempt_requested`, `preempted`, `resumed_after_preempt`, `preempt_expired` and `preempt_uncertain` rows. The pool requeues a preempted result with its retry count and its first enqueue time kept. A `preempted` row closes the attempt in `collectOpenLineages`, and `writeStoppedSummary` gives a queued preempted lineage a `stopped` row, so a restart neither marks it orphaned nor charges a retry. The fan-out config may set `preemptGraceMs` (positive integer, default 1800000). The running runner reads `preempt_requested` rows for its live lineages on each progress heartbeat, and once `preemptGraceMs` has passed since a request with no `preempted` row after it, removes the sentinel and appends `preempt_expired`. The resumed lineage continues its stored session, so its recorded iterations stay.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Reuse the pause sentinel, cancel at expiry (chosen)** | The safe point already exists and nothing is killed | Depends on the model following the step | 8/10 |
| A new preempt file the lineage prompt watches | Separate from operator pauses | A second safe point to teach every executor | 5/10 |
| SIGTERM then resume, as `--stop` does | Enforced | Loses the iteration in flight | 3/10 |
| Kill once `preemptGraceMs` passes | Always frees the slot | Breaks the rule that no finished work is lost | 3/10 |
| Reuse the `stopped` status | No new status | A stopped lineage is closed, a preempted one is queued | 4/10 |

**Why this one**: The safe point is already in both workflows, and cancelling is the only expiry that keeps every finished iteration.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- One lineage can give up its slot without losing work.
- A preempt is legible in the ledger apart from an operator pause.

**What it costs**:
- Five new ledger rows for status readers. Mitigation: T022 maps them and `fanout-status.vitest.ts` covers a preempted lineage.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A preempt lands between an iteration write and its state row | M | `preempt_uncertain` records the gap. No phase in this parent repairs it, and 007's index does not cover an unvalidated iteration |
| The lineage never reaches the check | M | Once `preemptGraceMs` passes the runner cancels the preempt and the slot stays with that lineage |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Only whole-run stop exists today |
| 2 | **Beyond Local Maxima?** | PASS | Five options weighed |
| 3 | **Sufficient?** | PASS | Reuses an existing safe point |
| 4 | **Fits Goal?** | PASS | It is R47 |
| 5 | **Open Horizons?** | PASS | An automatic preempt by priority can call the same verb later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- `--preempt`, the settle check and the sentinel cleanup in `fanout-run.cjs`
- The `preempted` branch in `fanout-pool.cjs`

**How to roll back**: Revert the WP4 commits. A leftover sentinel from a test run is removed by hand from the lineage folder.
<!-- /ANCHOR:adr-006-impl -->
<!-- /ANCHOR:adr-006 -->

---

<!-- ANCHOR:adr-007 -->
## ADR-007: Operator-triggered preempt only in this phase

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec worker for this phase, pending operator acceptance |

---

<!-- ANCHOR:adr-007-context -->
### Context

R45 and R47 together allow a queued urgent lineage to evict a running one. The study names priority fan-out without lost work as the gain and less reproducible scheduling as the cost. Neither the priority pick nor the preempt has run in practice yet.

### Constraints

- Every automatic eviction depends on the cooperative safe point.
- Phase 011 benchmarks fan-out after this phase and needs stable behavior to compare.
<!-- /ANCHOR:adr-007-context -->

---

<!-- ANCHOR:adr-007-decision -->
### Decision

**We chose**: Ship the `--preempt` verb for the operator and leave automatic eviction by priority out of scope.

**How it works**: Nothing in the pool calls the preempt path on its own. The verb and its rows are the interface an automatic policy can call in a later phase.
<!-- /ANCHOR:adr-007-decision -->

---

<!-- ANCHOR:adr-007-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Operator verb only (chosen)** | Small, observable, no surprise evictions | An urgent lineage still waits unless the operator acts | 8/10 |
| Automatic eviction when a higher priority waits | Fully hands-off | Two new behaviors land untested together and churn running lineages | 4/10 |

**Why this one**: One mechanism at a time keeps a failure attributable to one change.
<!-- /ANCHOR:adr-007-alternatives -->

---

<!-- ANCHOR:adr-007-consequences -->
### Consequences

**What improves**:
- Benchmarks in phase 011 compare against predictable scheduling.

**What it costs**:
- An urgent lineage may wait for a free slot. Mitigation: priority with aging already puts it first in the queue.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| An operator never uses the verb | L | The catalog page documents it beside `--stop` |
<!-- /ANCHOR:adr-007-consequences -->

---

<!-- ANCHOR:adr-007-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study pairs R45 and R47 |
| 2 | **Beyond Local Maxima?** | PASS | Two options weighed |
| 3 | **Sufficient?** | PASS | No policy code in this phase |
| 4 | **Fits Goal?** | PASS | Keeps the phase to the six rows |
| 5 | **Open Horizons?** | PASS | The verb is the hook a later policy needs |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-007-five-checks -->

---

<!-- ANCHOR:adr-007-impl -->
### Implementation

**What changes**:
- Out-of-scope line in `spec.md`
- No pool code calls the preempt path

**How to roll back**: Nothing to roll back, since no automatic path is built.
<!-- /ANCHOR:adr-007-impl -->
<!-- /ANCHOR:adr-007 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.
<!-- /ANCHOR:operator-answers-verbatim -->
