---
title: "Feature Specification: Benchmark and Experiment Labels"
description: "A deep-loop benchmark result cannot say who graded it, whether a live model ran it or which scenario bytes it used, so a fake-executor run reads like a live one. No rule compares an old and a new hub version on the same tests before a change is adopted, no record keeps the question and the decision and nothing measures what running more lineages at once costs."
trigger_phrases:
  - "benchmark and experiment labels"
  - "benchmark result provenance"
  - "paired variant comparison"
  - "experiment decision record"
  - "fan-out overhead benchmark"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Benchmark and Experiment Labels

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
| **Phase** | 11 of 12 |
| **Predecessor** | 010-outcome-quality-fixtures |
| **Successor** | 012-doc-truth-and-run-scheduling |
| **Handoff Criteria** | Every acceptance criterion is `Met`, the behavior-benchmark tests, the recorder tests and the fanout pool tests pass with no failures and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is phase 11 of the phase parent `010-omega-recs-build`, which builds the omega study recommendations for the system-deep-loop hub. This phase starts once phases 003, 008 and 010 are built. It runs after 010 because its paired comparison reads the outcome fixtures 010 adds, after 003 because that comparison requires the Wilson interval from 003's `trial-stats.cjs` and after 008 because its overhead numbers and pool test baseline follow 008's pool changes. Phase 012 starts after it, as 012 starts after every other phase. The parent spec (`../spec.md`, Build Order) holds the full order.

**Scope Boundary**: The four benchmark recommendations R18, R29, R30 and R46 from the omega study. They label benchmark results, compare two hub versions on the same outcome fixtures, write down the question and the decision behind a change and measure fan-out overhead with stub executors. No outcome fixture is authored here, no live model run is planned and no default concurrency changes.

**Dependencies**:
- Phase 010 (R9), which adds the `outcome` result section and the `ofx-*` fixtures with their keys. R29 reads that section as it is and does not reshape it.
- Phase 003 (R27), whose `trial-stats.cjs` owns `wilsonInterval`. R29 requires it from `compare-variants.cjs`, keeps no copy and builds after 003.
- Phase 008 (R44, R45, R47), which changes pool fairness and preemption. R46 numbers are only comparable across runs at the same commit, so this phase builds after 008 and its first recorded overhead run is taken on a commit that includes 008.
- The sk-doc recorder `record-playbook-run.cjs`, a cross-skill file. The build coordinator approved planning the R18 edit to it here, routed through sk-doc and its own tests.

**Deliverables**:
- A `provenance` block on every behavior-benchmark result: grader, evidence class, execution state and scenario hash.
- Optional grader, evidence-class and scenario-hash rows in the recorder's `source.md`, with the index row shape unchanged.
- An experiments policy, a decision template and a pointer from the benchmark README.
- A `compare-variants.cjs` tool that returns adopt, reject or inconclusive from paired outcome results.
- An opt-in `bench-fanout-overhead.cjs` that measures wall time, overhead ratio and contention at 1, 2, 4 and 8 lineages with stub executors.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A behavior-benchmark result records the scenario, the leg, timings, scores and the bucket, but no grader, evidence class, execution state or scenario hash [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1498-1520]. The `BEHAVIOR_BENCH_SPAWN_JSON` seam replaces the real leg with any command [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1254], yet the result still names the requested leg, so a fake-executor run reads like a live provider run. The report index is written by the sk-doc recorder, whose row carries date, folder, runtime, result, verdict and source only [SOURCE: .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs:351]. No tool compares two hub versions on the same tests, the benchmark README ends at "There is no re-run path" [SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:58], no experiment policy or decision record exists and the fan-out pool caps concurrency at 8 with a default of 2 [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:1045] that no measurement backs.

### Purpose
A reader can tell a script from a judge and a fixture from a live run, a hub change is adopted only after a paired win on held-out fixtures with its question and decision on record and the concurrency advice rests on a measured overhead.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs
behavior-bench-run.test.cjs: all assertions passed
$ node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs
ℹ tests 24
ℹ pass 24
ℹ fail 0
$ rg -c 'provenance' .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs
3
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs
"report index mismatch: folders=[...nine report folders...] index=[...five of them...]"
exit 1
$ ls .skilled/skills/system-deep-loop/benchmark
README.md
experiments
reports
```

Before the build the same probes found no provenance field (that grep exited 1 with no output), no `experiments` folder and a `node:test` pair of 8 cases. The block above records the closing state on 2026-12-14: the runner carries its three `provenance` references, the three `node:test` files hold 24 cases, and `benchmark/` gained its `experiments` folder. The drift check still fails on the same pre-existing cause, that its link regex does not match the recorder's `./folder/README.md` link form [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:124]. That failure is not this phase's to fix, so this phase required the same single error and no new one, and that is what it reports. With dependencies installed, the recorder test passes in this worktree (five PASS lines: happy path 15, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions) and the fanout pool suite passes 56 tests.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a version-independent `provenance` block to every result and aggregate `behavior-bench-run.cjs` writes, so a fake-executor run and an incomplete run say what they are (R18).
- Add optional `--grader` and `--evidence-class` flags and a computed scenario hash to the sk-doc recorder's `source.md`, keeping the index row shape (R18).
- Add an experiments policy and a decision template under `benchmark/experiments/` and point the benchmark README at them (R30).
- Add `compare-variants.cjs`, which pairs graded outcome results from two directories and returns adopt, reject or inconclusive (R29).
- Add an opt-in `bench-fanout-overhead.cjs` that drives the real fan-out runner with stub executors at 1, 2, 4 and 8 lineages (R46).

### Out of Scope
- Authoring outcome fixtures or keys - phase 010 owns them and this phase reads its result section as written.
- A live-provider overhead run - it spends money, so it waits for an experiment record under R30.
- Changing the default or maximum concurrency - this phase measures, it does not decide.
- Fixing the pre-existing report index mismatch. No phase in 010-omega-recs-build owns it, and 012 records it only as a baseline (012 spec.md:100, :123), so it is reported to the operator as an open item.
- Correcting the stale compiled-routing path at `benchmark/README.md:66`, which phase 012 owns through its REQ-002 named-path rule and its Files to Change row for `benchmark/README.md`.
- A paired comparison over process scenarios without an `outcome` section - R29 targets outcome fixtures, and a pass bucket is not a found-versus-planted measure.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs | Modify | Add `buildProvenance` and write the `provenance` block in `runOnce` and `runSamples` |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs | Modify | Assert provenance for the fake leg, the live default and an incomplete sample run |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md | Modify | Define the four labels, amend the v1 identity rule and add the variant comparison rule |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md | Modify | List the new tool and its test command |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md | Modify | List `compare-variants.test.cjs`, what it covers and its run command |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs | Create | Pair graded outcome results and return a verdict with its counts and interval |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs | Create | Cover adopt, reject, inconclusive and the refusals |
| .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs | Modify | Add `--grader`, `--evidence-class` and a scenario hash row to `source.md` |
| .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/record-playbook-run.test.cjs | Modify | Assert the new rows, the `not recorded` default and an unchanged index row |
| .skilled/skills/system-deep-loop/benchmark/experiments/README.md | Create | The experiment policy and the record naming rule |
| .skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md | Create | The decision record template |
| .skilled/skills/system-deep-loop/benchmark/README.md | Modify | Replace the dead-end re-run sentence with a pointer to `experiments/` |
| .skilled/skills/system-deep-loop/benchmark/reports/README.md | Modify | Say in the storage rule where a run's labels live |
| .skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs | Create | Drive `fanout-run.cjs` with stub executors and write the overhead report |
| .skilled/skills/system-deep-loop/runtime/tests/unit/bench-fanout-overhead.vitest.ts | Create | Prove the report shape on a two-lineage stub run, the refused width and the refused `PATH` |
| .skilled/skills/system-deep-loop/runtime/vitest.config.ts | Modify | Add the new test to `SERIAL_FILES` |
| .skilled/skills/system-deep-loop/runtime/scripts/README.md | Modify | Describe the overhead script and its opt-in use |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | R18. Every result and aggregate JSON from `behavior-bench-run.cjs` carries `provenance: { grader, evidenceClass, executionState, scenarioSha256 }` for schema v1 and v2. `grader` is `script`. `evidenceClass` is `fake-executor` when `BEHAVIOR_BENCH_SPAWN_JSON` is set and `live-provider` otherwise. `executionState` is `incomplete` for a result whose bucket is `env_error`, and for an aggregate when `samplesCompleted` is below `samplesRequested` or any entry in `samples` has `classification: "env_error"`. It is `executed` otherwise. `scenarioSha256` is the sha256 of the scenario file bytes. |
| REQ-007 | The behavior-benchmark tests, the recorder tests and the fanout pool tests pass with no failures after every work package, no existing assertion is deleted and the drift check reports the same single pre-existing error and no new one. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | R18. `record-playbook-run.cjs` accepts optional `--grader <text>` and `--evidence-class <text>` and writes them as `Grader` and `Evidence class` rows in `source.md`, plus a `Scenario hash` row holding the sha256 over the sorted scenario files the run recorded. An absent flag renders `not recorded`. The index row is byte-identical to today's for the same inputs. |
| REQ-003 | R30. `benchmark/experiments/README.md` states the policy and `TEMPLATE.md` holds Question, Evidence class, Allowed claim, Non-claim, Owner, Reproduction, Result and Decision. Any comparison that justifies a runtime change to the hub needs one record with a decision of `adopt`, `reject`, `iterate` or `inconclusive`, a date and a reviewer. A fix for a failing test or a crash needs none. A record is never edited after its decision and a new record supersedes it by name. |
| REQ-004 | R29. `compare-variants.cjs --incumbent <dir> --challenger <dir>` pairs results by `scenarioId` and sample index, keeps only pairs where both sides carry `outcome.status: "graded"`, `outcome.split: "heldout"` and `provenance.executionState: "executed"`, refuses with exit 2 a pair whose `provenance.scenarioSha256`, `outcome.keyId` or `outcome.keyVersion` differ and compares each pair on the family's primary metric. It prints JSON with the pair counts, the dropped count, the Wilson interval and a verdict of `adopt`, `reject` or `inconclusive` under the rule in ADR-003. |
| REQ-005 | R46. `bench-fanout-overhead.cjs` runs `fanout-run.cjs` with stub executor binaries on `PATH` at concurrency 1, 2, 4 and 8 with lineage count equal to concurrency, at least `--runs` fresh runs each and writes a JSON report with wall time, the sum of lineage `duration_ms`, the overhead ratio against the concurrency 1 run, the count of `containment_git_contention` events and, at this phase's close, `provider_cost_usd` kept unknown when the summary has none, labelled `evidenceClass: "fake-executor"`. Phase 014 later removed `provider_cost_usd` from the overhead report and the fan-out summary, so the current report carries no cost field. It accepts `--widths <csv>` (default `1,2,4,8`, and width 1 always runs first as the baseline), `--runs <n>`, `--stub-latency-ms <ms>` and `--out <file>` (default a file in the run's temp directory). Before each spawn it checks that the child env's first PATH entry is its stub directory, and an `--extra-path-first <dir>` test hook exists to prove the refusal. |
| REQ-006 | `framework.md`, the behavior-benchmark README, the benchmark README, the reports index storage rule and the runtime scripts README describe the labels, the comparison rule, the experiments folder and the overhead script. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The design choices the work packages leave open are fixed here and repeated in `decision-record.md`. All are Proposed until the build starts.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | Where provenance lives in the result JSON | One `provenance` block on v1 and v2 results, with the v1 identity rule amended to say it is version-independent. All 16 current RSB and RVB scenarios are v1, so a v2-only block would label none of them. |
| ADR-002 | Where the recorder puts the labels | Rows in each run's `source.md`, not new index columns. The recorder inserts rows under any `\| Executed \| Folder \|` header in every skill's index, so a new column would break every other index. |
| ADR-003 | The comparison statistic | Only held-out, graded and executed rows pair. Paired sign rule: b pairs where the challenger scores higher, c where it scores lower. Adopt when pairs reach the minimum, the Wilson lower bound of b over b plus c is above 0.5 and c is within the regression cap. Reject when the upper bound is below 0.5 or c passes the cap with no gain. Otherwise inconclusive. |
| ADR-004 | Where the experiment policy lives | `benchmark/experiments/` in the deep-loop skill. A template for every skill in sk-create-benchmark has no second consumer yet. |
| ADR-005 | How deep the overhead benchmark drives | The full `fanout-run.cjs` path with stub binaries on `PATH`, which pays the spawn, gateway and containment costs a real run pays. An in-process pool with a fake worker measures only the pool, and live executors spend money. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A result written through the fake-executor seam reads `provenance.evidenceClass: "fake-executor"`, and one written without it reads `live-provider`.
- **SC-002**: A recorded run's `source.md` names its grader, evidence class and scenario hash, and the index row matches today's bytes.
- **SC-003**: Two directories with 12 graded pairs that are all challenger wins (b 12, c 0) return `adopt`, and a 3 to 2 split returns `inconclusive`.
- **SC-004**: `bench-fanout-overhead.cjs` at concurrency 2 with stub executors writes a report whose overhead ratio is a finite number and whose cost is not reported as zero.
- **SC-005**: `benchmark/experiments/TEMPLATE.md` exists and the benchmark README links it.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 010 `outcome` section and `ofx-*` fixtures | R29 has nothing to pair without them | Start this phase only after phase 010 is built and read `outcome.status`, `outcome.split`, `outcome.keyId`, `outcome.keyVersion` and `outcome.metrics` as 010 writes them |
| Dependency | Cross-skill edit to the sk-doc recorder `record-playbook-run.cjs` | Every skill's reports go through it | Route the task through sk-doc, keep the index row byte-identical and run the recorder test and the runner hand-off test |
| Dependency | Phase 008 pool fairness and preemption | Overhead numbers taken before 008 lands are not comparable after it | Build this phase after 008, record the commit in every report and quote no number from a commit before 008 |
| Dependency | `node_modules` in the worktree | The recorder and runtime suites cannot load without them | Installed in the worktree. Setup confirms the suites load and records the counts |
| Risk | An author labels a judge-scored or hand-graded run as `script` | A reader trusts a weaker grader | `grader` is fixed by the runner for its own scorer, and the recorder flag defaults to `not recorded` instead of guessing |
| Risk | Three starter fixtures cannot reach 12 pairs | R29 returns `inconclusive` until more samples or fixtures exist | State this as intended in `framework.md`, and allow pairs per sample index so four samples of three fixtures reach the minimum |
| Risk | Timing noise on a shared machine | Overhead ratios vary run to run | Run each width in a fresh child, require three runs for a quoted number and report median and spread |
| Risk | Stub runs show no contention | A reader concludes contention never happens | Label the report `fake-executor` and state that stub runs measure runner overhead only |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: `buildProvenance` reads the scenario file once per result, adding one sha256 of a file under 20 KB.
- **NFR-P02**: `compare-variants.cjs` makes no model call and no network call.

### Security
- **NFR-S01**: The scenario hash covers scenario files only, so no outcome key content reaches a result, a report or a decision record.
- **NFR-S02**: The overhead script never resolves a real executor binary. It refuses to start unless its stub directory comes first on `PATH`.

### Reliability
- **NFR-R01**: Every new field is additive, so a consumer that ignores unknown keys keeps working.
- **NFR-R02**: `compare-variants.cjs` is deterministic: the same two directories give the same verdict.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `compare-variants.cjs` over two directories with no graded pair prints `inconclusive` with zero pairs and exits 0. A recorder run with no grader flag writes `not recorded`.
- Maximum input: `bench-fanout-overhead.cjs` stops at width 8, the schema maximum, and a width above 8 is refused with the schema error, not a crash.
- Failure path: a scenario hash or key version that differs between the two sides exits 2 and names the scenario. A sample run cut short by `env_error` writes `executionState: "incomplete"` and the comparison drops it.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 9/25 | Two new scripts, one runner edit, one cross-skill recorder edit and five docs |
| Risk | 6/25 | Every change is additive and no runtime caller depends on the new scripts |
| Research | 6/20 | The omega study, the runner, the recorder, the fan-out pool and the 010 note were read before authoring |
| **Total** | **21/70** | Level 2 |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocking. The five design choices are decided in `## Rule Decisions` above as Proposed ADRs and repeated in `decision-record.md`.
<!-- /ANCHOR:questions -->

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, rows R18, R29, R30 and R46
- Fixture phase: ../010-outcome-quality-fixtures/
- Runner: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs
- Recorder: .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs
