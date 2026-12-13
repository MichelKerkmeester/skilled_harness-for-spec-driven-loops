---
title: "Decision Record: Benchmark and Experiment Labels"
description: "Five proposed design choices for labelling benchmark results, carrying the labels through the recorder, comparing two hub versions, keeping experiment records and measuring fan-out overhead."
trigger_phrases:
  - "benchmark and experiment labels decision record"
  - "benchmark provenance decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/011-benchmark-and-experiment-labels"
    last_updated_at: "2026-12-13T08:00:00Z"
    last_updated_by: "plan-worker"
    recent_action: "Recorded five proposed design decisions"
    next_safe_action: "Review the ADRs, then build WP1 in tasks.md"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "acceptance-criteria.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-benchmark-and-experiment-labels"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Benchmark and Experiment Labels

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: A version-independent provenance block on every result

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, for review by the build coordinator and the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

A behavior-benchmark result carries no grader, evidence class, execution state or scenario hash. The framework says a v1 scenario emits the v1 result shape with no v2 keys added and calls that identity a compatibility requirement [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:71-73]. Every current RSB and RVB scenario is v1, so a label that only v2 results carry would label none of them.

### Constraints

- Consumers must handle the `schemaVersion` they are given and reject unknown versions, so a new schema version would break them until each is updated.
- Phase 010 adds its `outcome` section to v2 results only and keeps v1 identity for it, so `provenance` must not move or rename any 010 field.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: Add one `provenance` block to v1 and v2 results and aggregates, and amend the identity rule to say this block is version-independent.

**How it works**: `buildProvenance` returns the four labels and `runOnce` and `runSamples` spread them in. The framework text states that `provenance` is the one key outside the v1 and v2 split, and that no other v1 shape change follows from it.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **One block on every version (chosen)** | Labels every existing scenario, one helper, no version bump | Amends a stated compatibility rule | 8/10 |
| Block on v2 results only | Keeps the identity rule untouched | Labels nothing that runs today | 4/10 |
| A new schema version 3 | Clean version boundary | Every consumer has to learn a third version for four fields | 3/10 |

**Why this one**: The labels exist to describe the runs people quote, and those are v1 today. An additive key breaks no consumer that reads by name.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A fake-executor run can no longer pass as a live run.
- A comparison can refuse two results whose scenario bytes differ.

**What it costs**:
- The framework's identity sentence changes. Mitigation: the amendment names `provenance` as the only exception and the v1 tests still assert every existing field.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A consumer compares result key sets exactly | M | Run the consumer inventory in `plan.md` before the edit and read each hit |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Results cannot say how they were produced today |
| 2 | **Beyond Local Maxima?** | PASS | Three placements were weighed |
| 3 | **Sufficient?** | PASS | One helper and one key |
| 4 | **Fits Goal?** | PASS | R29 and R46 read these labels |
| 5 | **Open Horizons?** | PASS | Later grader kinds fit the same `grader` field |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `behavior-bench-run.cjs` gains `buildProvenance` and writes `provenance` in both writers.
- `framework.md` defines the labels and amends the identity rule.

**How to roll back**: Revert the runner commit and the framework edit together, then rerun the three behavior-benchmark test files.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Recorder labels go in source.md rows, not index columns

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, for review by the build coordinator and the operator |

---

<!-- ANCHOR:adr-002-context -->
### Context

The report index is written by the sk-doc recorder, and its row has six fixed cells [SOURCE: .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs:351]. `insertIndexRow` finds the run table by its `| Executed | Folder |` header in any skill's index [SOURCE: .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs:45]. `source.md` already carries Executor and Base rows. The recorder only accepts scenario ids from a `manual-testing-playbook/` root, so it labels manual-testing-playbook runs. Behavior-benchmark results carry their labels in their own `provenance` block (ADR-001) and never pass through the recorder.

### Constraints

- The recorder is shared by every skill, so its index shape is a cross-skill contract.
- The build coordinator approved this cross-skill edit on the condition that the index row shape stays as it is.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: Add optional `--grader` and `--evidence-class` flags and a computed `Scenario hash` row to `source.md`, and leave `indexRow` and `insertIndexRow` untouched.

**How it works**: `parseArgs` reads the two flags and `renderSource` writes three rows through the existing `cell()` helper, so an absent value reads `not recorded`. The hash is a sha256 over the sorted scenario files the run recorded.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Rows in source.md (chosen)** | No index shape change, one file per run carries its labels | A reader opens the run folder to see them | 8/10 |
| New index columns | Labels visible in the index | Every other skill's index table would mismatch new rows | 2/10 |
| Labels inside the Result cell text | No new column | Mixes two facts in one cell and breaks the tally text | 3/10 |

**Why this one**: It labels every recorded run without touching any other skill's index.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- A recorded run names its grader, its evidence class and the scenario bytes it used.
- Absent labels are visible as `not recorded` instead of silent.

**What it costs**:
- The labels are one click away from the index. Mitigation: the reports storage rule says where they live.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A future index change adds columns anyway | L | Leave the index to the sk-doc owner and point at `source.md` from the storage rule |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The index cannot show provenance today |
| 2 | **Beyond Local Maxima?** | PASS | Three placements were weighed |
| 3 | **Sufficient?** | PASS | Two flags and one computed row |
| 4 | **Fits Goal?** | PASS | Matches the coordinator's condition |
| 5 | **Open Horizons?** | PASS | The same rows serve every skill |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `record-playbook-run.cjs` gains two flags and three `source.md` rows.
- `record-playbook-run.test.cjs` asserts the rows and an unchanged index row.

**How to roll back**: Revert the recorder commit on its own and rerun the recorder and runner hand-off tests.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: A paired sign rule with a Wilson interval decides a comparison

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, for review by the build coordinator and the operator |

---

<!-- ANCHOR:adr-003-context -->
### Context

Nothing in the deep-loop skill compares two versions on the same tests. omega promotes a challenger when its Wilson lower bound clears the incumbent rate with at least 12 trials each [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:50], and notes that a rate test cannot fire near a ceiling, so it also keeps a paired discordant rule with a floor [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:88-97]. Phase 010 scores review and research fixtures by recall and the loop fixture by a gain fraction, so per-pair outcomes are not always pass or fail.

### Constraints

- Phase 010 starts with one fixture per family, so pair counts stay small for a while.
- The tool must make no model call and give the same verdict for the same inputs.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: Pair results by scenario and sample index, keeping only rows that carry `outcome.status: "graded"`, `outcome.split: "heldout"` and `provenance.executionState: "executed"`, count b pairs where the challenger's primary metric is higher and c where it is lower, and decide from the Wilson interval of b over b plus c with a pair minimum and a regression cap.

**How it works**: `adopt` needs at least the minimum pairs (default 12), a lower bound above 0.5 and c within the cap (default 0). `reject` follows an upper bound below 0.5 or c above the cap with no gain. Everything else is `inconclusive`. `iterate` stays a reviewer's call in the decision record. A row whose `outcome.split` is not `heldout` is dropped and counted, so dev-split fixtures can never justify an adopt.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Paired sign rule with a Wilson interval (chosen)** | Paired, works on recall and gain fractions, deterministic, falls back to inconclusive | Ties drop out, so a near-ceiling set needs more pairs | 8/10 |
| Unpaired Wilson lower bound against the incumbent rate | Simple, mirrors omega's ranking signal | Ignores the pairing, needs pass or fail outcomes | 5/10 |
| Absolute new-solves floor | Fires near a ceiling | Binary only and one lucky solve can adopt | 5/10 |
| Seeded paired bootstrap | Handles any metric | Harder to read and to reproduce by hand | 6/10 |

**Why this one**: It keeps the pairing that cancels fixture difficulty, handles fractional metrics and says inconclusive instead of guessing on small sets.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- A single good run can no longer justify a hub change.
- Each verdict carries the counts a reviewer can check by hand.

**What it costs**:
- Small fixture sets will mostly return inconclusive. Mitigation: pairs count per sample index and the framework states the minimum.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Fixtures leak into prompts and lift both sides | M | Phase 010's canary and separate key tree, and a key version check in the comparison |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No comparison rule exists today |
| 2 | **Beyond Local Maxima?** | PASS | Four statistics were weighed |
| 3 | **Sufficient?** | PASS | Counts and one interval |
| 4 | **Fits Goal?** | PASS | R29 needs a verdict a record can hold |
| 5 | **Open Horizons?** | PASS | Larger fixture sets tighten the same rule |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `compare-variants.cjs` holds the pairing and the verdict and requires `wilsonInterval` from phase 003's `deep-loop/scripts/trial-stats.cjs`, keeping no copy.
- `framework.md` gains a comparison paragraph in its rerun policy.

**How to roll back**: Delete `compare-variants.cjs` and its test. No other code calls them.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: The experiment policy lives in the deep-loop benchmark folder

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, for review by the build coordinator and the operator |

---

<!-- ANCHOR:adr-004-context -->
### Context

The benchmark README ends at "There is no re-run path" [SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:58]. omega freezes the question and the inputs before a run and records adopt, reject, iterate or inconclusive afterwards, superseding rather than revising [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:29-31]. sk-create-benchmark keeps one-off experiments lane-local [SOURCE: .skilled/skills/sk-doc/sk-create-benchmark/SKILL.md:70].

### Constraints

- The policy must stay light enough that a hotfix needs no record.
- Only the deep-loop hub has a comparison tool to feed a record.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: Add `benchmark/experiments/README.md` and `TEMPLATE.md` in the deep-loop skill and point the benchmark README at them.

**How it works**: A record is named `<YYYY-MM-DD>--<question-slug>.md`, carries the comparison JSON in its Result section and names any record it supersedes.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **deep-loop `benchmark/experiments/` (chosen)** | Beside the runs it judges, no cross-skill review | Other hubs do not get it | 8/10 |
| A template in sk-create-benchmark for every skill | Wide reach | No second consumer yet, cross-skill review for a new format | 4/10 |
| The packet's own `decision-record.md` | Exists already | Ties the decision to a packet, not to the hub's benchmark history | 5/10 |

**Why this one**: It sits where the evidence sits and costs two small files.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- Each comparison that changes the hub has a frozen question and a decision.
- The README no longer ends at a dead end.

**What it costs**:
- Other hubs keep no such record. Mitigation: promote the template to sk-create-benchmark once a second hub uses it.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Records drift into a second report index | L | Keep records separate from run folders and link runs from them |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No record exists today |
| 2 | **Beyond Local Maxima?** | PASS | Three homes were weighed |
| 3 | **Sufficient?** | PASS | Two Markdown files |
| 4 | **Fits Goal?** | PASS | R29's verdict needs a home |
| 5 | **Open Horizons?** | PASS | Promotion to sk-create-benchmark stays open |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `benchmark/experiments/README.md` and `TEMPLATE.md` are created.
- `benchmark/README.md` points at them.

**How to roll back**: Delete the experiments folder and restore the README section from the previous commit.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: The overhead benchmark drives the full fan-out runner with stub executors

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, for review by the build coordinator and the operator |

---

<!-- ANCHOR:adr-005-context -->
### Context

The pool runs lineages with a concurrency cap [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:532], the schema allows up to 8 with a default of 2 [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:1045] and git index contention is already logged as `containment_git_contention` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5873-5876]. omega measures fan-out overhead on a zero-latency stub, each run in a fresh child, and labels the result a deterministic fixture [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/fan-out-overhead/run.mjs:2-4]. The runtime tests already put stub executor binaries on `PATH` [SOURCE: .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts:222].

### Constraints

- The study rates the cost Medium for spend and says to start with stub executors.
- Phase 008 changes pool fairness, so numbers need their commit to be comparable.
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: Spawn `fanout-run.cjs` per width and run with stub binaries leading `PATH`, at widths 1, 2, 4 and 8 and read its summary and status ledger.

**How it works**: The script writes its own stub binaries and temp spec folder, refuses to start when its stub directory does not lead `PATH` and writes a report labelled `fake-executor` with wall time, lineage time, overhead ratio, contention count and cost kept unknown when the summary has none.

No ledger event reports state-write contention today, so the report counts `containment_git_contention`, the only contention signal the runner emits, and says so. The script lives in `runtime/scripts/` beside `fanout-run.cjs`, which it drives, instead of the study's `benchmark/` target, and its reports are cited from experiment records under `benchmark/experiments/`.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Full runner with stub binaries (chosen)** | Pays the spawn, gateway and containment costs a real run pays, zero spend | Slower and noisier than an in-process run | 8/10 |
| In-process `runCappedPool` with a fake worker | Fast and precise | Measures the pool only, not what a lineage costs | 5/10 |
| Live executors | Real numbers | Model spend and provider noise | 3/10 |

**Why this one**: The concurrency advice is about real runs, and the full path with stubs is the cheapest measure that includes their fixed costs.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- The default of 2 and the cap of 8 can be judged against measured overhead.
- Contention events get counted per width.

**What it costs**:
- Stub runs say nothing about model latency. Mitigation: `--stub-latency-ms` and the `fake-executor` label.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Timing noise on a shared machine | M | Fresh children, three runs for a quoted number, median and spread |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No overhead measurement exists today |
| 2 | **Beyond Local Maxima?** | PASS | Three drive levels were weighed |
| 3 | **Sufficient?** | PASS | One opt-in script |
| 4 | **Fits Goal?** | PASS | R46 asks for 2, 4 and N lineages |
| 5 | **Open Horizons?** | PASS | A live mode can follow under an experiment record |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- `runtime/scripts/bench-fanout-overhead.cjs` and its vitest file are created.
- `vitest.config.ts` lists the test as serial.

**How to roll back**: Delete the script and its test and remove the `SERIAL_FILES` entry.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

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

---
