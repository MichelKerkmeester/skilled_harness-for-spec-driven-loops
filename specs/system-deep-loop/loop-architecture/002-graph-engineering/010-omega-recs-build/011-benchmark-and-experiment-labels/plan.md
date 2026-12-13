---
title: "Implementation Plan: Benchmark and Experiment Labels"
description: "This phase labels every behavior-benchmark result with its grader, evidence class, execution state and scenario hash, carries the labels into the recorder's source.md, adds an experiments policy, a paired comparison tool over phase 010's outcome results and an opt-in fan-out overhead benchmark on stub executors."
trigger_phrases:
  - "benchmark and experiment labels plan"
  - "benchmark provenance plan"
  - "compare variants plan"
  - "fan-out overhead plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Benchmark and Experiment Labels

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS, TypeScript tests and Markdown |
| **Framework** | Node test runner and plain assertion scripts for the benchmark and the recorder, vitest for the runtime |
| **Storage** | Result JSON files in a run's `--out-dir`, `source.md` in each report folder, Markdown records under `benchmark/experiments/` |
| **Testing** | The three behavior-benchmark test files, the recorder tests, the runtime vitest suite and strict spec validation |

### Overview
The runner gains one pure helper, `buildProvenance`, and writes its block into every result and aggregate. The sk-doc recorder gains two optional flags and one computed row in `source.md`. Two new scripts follow: `compare-variants.cjs` reads two result directories and returns a verdict, and `bench-fanout-overhead.cjs` drives the fan-out runner with stub executors. Two new Markdown files hold the experiment policy and the decision template. Every change is additive and no runtime caller depends on the new scripts. Code comments will carry no task ids, finding ids, recommendation ids or spec paths.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Dependencies are installed in the worktree (they are today), so the recorder test loads `@spec-kit/shared` and the runtime suite loads vitest.
- [ ] The baseline is recorded: `behavior-bench-run.test.cjs` prints `all assertions passed`, the two node:test files print `ℹ pass 8` and `ℹ fail 0`, the recorder test prints five `PASS` lines (happy path 8, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions) and `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts` prints its pass count and no failure (43 at HEAD, more after phase 008).
- [ ] The drift check's pre-existing error is captured verbatim: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exits 1 with one `report index mismatch` line.
- [ ] Phase 010 is built with its `outcome` section and at least one `ofx-*` fixture before this phase starts.
- [ ] Phase 003 is built with `trial-stats.cjs` and an exported `wilsonInterval` before this phase starts.
- [ ] Phase 008 is built with its pool fairness and preemption changes before this phase starts. The parent spec (`../spec.md`, Build Order) holds the full order.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] The behavior-benchmark tests, `compare-variants.test.cjs`, the recorder tests and the runtime unit tests named in section 5 pass with no failures and counts at or above the baseline.
- [ ] The drift check reports the same single error and no new one.
- [ ] `python3 .skilled/skills/sk-doc/scripts/validate_document.py` passes on every edited or created Markdown file in the skill.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Additive labelling at the producer, a pure comparison tool over labelled outputs and an opt-in measurement script. Labels are written once by the code that knows them and read by everything after.

### Key Components
- **`behavior-bench-run.cjs`**: `runOnce` builds the result object and `runSamples` builds the aggregate. A new exported `buildProvenance({ scenarioPath, spawnOverride, bucket, samplesRequested, samplesCompleted, samples })` returns the four labels, and both writers spread it in as `provenance`. `crypto` is already required at the top of the file.
- **`record-playbook-run.cjs`** (sk-doc): `parseArgs` gains `--grader` and `--evidence-class`. `renderSource` gains three rows. The scenario hash is computed from the scenario files `collectScenarioIds` already maps. `indexRow` and `insertIndexRow` are not touched.
- **`compare-variants.cjs`**: Pure functions `loadResults(dir)`, `pairResults(incumbent, challenger)`, `primaryMetric(outcome)` and `verdict(counts, opts)`, plus a CLI. It requires `wilsonInterval(successes, runs, z)` from `../../deep-loop/scripts/trial-stats.cjs`, which phase 003 owns, uses its lower bound and keeps no copy. It owns no copy of 010's scoring. It reads `outcome.metrics` as 010 writes it. The primary metric is `recall` for the review and research families and `gainFraction` for the loop family. `loadResults` skips aggregate files, which are the ones carrying `samplesRequested`, and pairs only per-sample and single-sample results. `loadResults` reads only the top-level `*.result.json` files of a directory and never descends into the `<scenario>-<leg><suffix>-artifacts/` folders phase 010 writes, which hold other JSON files. A row whose `outcome.split` is not `heldout` is dropped and counted.
- **`bench-fanout-overhead.cjs`**: Writes stub executor binaries into a temp directory in the shape `fanout-run.vitest.ts` uses, builds a temp spec folder and fanout config, spawns `fanout-run.cjs` per width and run, then reads `orchestration-summary.json` and `orchestration-status.log` from the run's artifact directory.
- **`benchmark/experiments/`**: The policy README and the template. A record is named `<YYYY-MM-DD>--<question-slug>.md`.

### Data Flow
A benchmark cell runs and its result carries `provenance` beside 010's `outcome`. Behavior-benchmark results carry their labels in their own `provenance` block. Manual-testing-playbook runs, which the recorder writes, carry theirs in `source.md` through `--grader`, `--evidence-class` and the computed scenario hash. To justify a hub change, the operator opens an experiment record from the template, runs the incumbent and the challenger on the same outcome fixtures into two directories and runs `compare-variants.cjs`. Its JSON goes into the record's Result section and the reviewer writes the decision. Separately, `bench-fanout-overhead.cjs` writes an overhead report that an experiment record can cite before any concurrency advice changes.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `shared/behavior-benchmark/behavior-bench-run.cjs` | Writes result and aggregate JSON | Update | The fake-leg test asserts each provenance field |
| `shared/behavior-benchmark/framework.md` | Normative contract, holds the v1 identity rule | Update | `rg -n 'provenance' framework.md` prints the label section and the amended rule |
| `shared/behavior-benchmark/compare-variants.cjs` | Does not exist | Create | `compare-variants.test.cjs` passes |
| `sk-doc/.../record-playbook-run.cjs` | Writes every skill's report folder and index row | Update | Recorder test and runner hand-off test pass, index row unchanged |
| `benchmark/experiments/` | Does not exist | Create | `validate_document.py` passes on both files |
| `benchmark/README.md` and `benchmark/reports/README.md` | Describe the archive and the index | Update | `rg -n 'experiments/' benchmark/README.md` prints the pointer |
| `runtime/scripts/bench-fanout-overhead.cjs` | Does not exist | Create | `bench-fanout-overhead.vitest.ts` passes |

Required inventories:
- Consumers of the result JSON: `rg -n "result.json|schemaVersion" .skilled/skills/system-deep-loop .skilled/skills/sk-doc/sk-create-benchmark`. A consumer that rejects unknown keys would break on `provenance`, so each hit is read before the runner edit.
- Producers of an index row: `rg -n "Executed \\| Folder" .skilled/skills --glob '*.cjs'`. Only `record-playbook-run.cjs` writes one today, so the index shape stays its contract.
- Fields shared with phase 010: `outcome.status`, `outcome.split`, `outcome.grader`, `outcome.keyId`, `outcome.keyVersion` and `outcome.metrics` are owned by 010. This phase reads them and writes none of them. `provenance.grader` uses the same `script` value as `outcome.grader`.
- Matrix axes: schema version (v1, v2 without `outcome`, v2 with `outcome`), spawn (leg table, fake seam), samples (one, several complete, several cut short by `env_error`), comparison pair (both graded, one ungraded or void, one not held-out, hash differs, key version differs), width (1, 2, 4, 8, 9), `PATH` (stub directory first, another directory first).
- Algorithm invariant: a verdict of `adopt` exists only when both sides ran the same scenario bytes against the same key version, both sides were held-out rows, both were graded and executed, the pair count met the minimum and the challenger's discordant wins cleared 0.5 at the lower bound with regressions inside the cap.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the dependencies installed in the worktree load, records the baseline counts and the drift check's single error and confirms phase 010's `outcome` shape in its landed code.

Implementation follows `tasks.md` in this order. WP1 adds runner provenance and its tests (REQ-001), because R29 and R46 use its labels. WP2 edits the sk-doc recorder through sk-doc in its own commit (REQ-002). WP3 writes the experiments policy and template and the README pointer (REQ-003). WP4 builds `compare-variants.cjs` on the phase 010 outcome fields and the phase 003 Wilson interval, both built before this phase starts (REQ-004). WP5 builds the overhead script (REQ-005). WP6 updates the framework and README docs (REQ-006). WP3, WP5 and WP2 do not depend on each other and may run in parallel after WP1.

Verification reruns every suite in section 5, the drift check and the document validator, then closes the packet with strict validation.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit and CLI | Provenance on the fake leg, the live default, v1 and v2 results and an incomplete sample run | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` |
| Regression | Git timeout and marker rules unchanged | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs` |
| Unit | Pairing, metric choice, interval and verdicts | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs` |
| Cross-skill | Recorder rows, defaults and the unchanged index row | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/record-playbook-run.test.cjs` and `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs` |
| Unit | Overhead report shape, the refused width and the refused `PATH` | from `.skilled/skills/system-deep-loop/runtime`: `npx vitest run --no-coverage tests/unit/bench-fanout-overhead.vitest.ts` |
| Regression | Pool and runner behavior unchanged | from `.skilled/skills/system-deep-loop/runtime`: `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts tests/unit/fanout-run.vitest.ts` |
| Docs | Edited and created Markdown | `python3 .skilled/skills/sk-doc/scripts/validate_document.py <file>` and `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` |
| Packet | This folder passes its own gates | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` |

Tests to add, each with a happy path and one edge case:
- `behavior-bench-run.test.cjs`: a fake-leg run asserts `provenance.grader` is `script`, `evidenceClass` is `fake-executor`, `executionState` is `executed` and `scenarioSha256` equals the sha256 of the scenario file the test passed as `--scenario` (the `scenarioPath` that `writeScenario` returns). A `buildProvenance` call with no spawn override returns `live-provider`. A two-sample run whose fake leg prints a quota rejection fast writes `executionState: "incomplete"` on the aggregate. A two-sample run whose second sample is env_error writes `executionState: "incomplete"` on the aggregate.
- `compare-variants.test.cjs` with synthetic result files: 12 pairs with b 12 and c 0 give `adopt`, b 3 and c 2 give `inconclusive`, fewer than the minimum gives `inconclusive`, c above the cap with no gain gives `reject`, a differing scenario hash or key version exits 2, ungraded, non-heldout and incomplete rows are dropped and counted and an aggregate file is skipped.
- `record-playbook-run.test.cjs`: the two flags land in `source.md`, absent flags render `not recorded`, the scenario hash row is 64 hex characters and the index row equals the row the same inputs produce today.
- `bench-fanout-overhead.vitest.ts`: `--widths 2 --runs 1` runs the width 1 baseline and then two stub lineages and writes a report to the `--out` temp file with a finite ratio, an integer contention count, `evidenceClass: "fake-executor"` and an unknown cost. Width 9 is refused, and a run with `--extra-path-first <dir>` is refused because the stub directory does not lead `PATH`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 010 `outcome` section and fixtures | Internal | Planned, built before this phase starts | This phase cannot start |
| Phase 003 `trial-stats.cjs` | Internal | Planned, built before this phase starts | This phase cannot start |
| Phase 008 pool fairness and preemption | Internal | Planned, built before this phase starts | This phase cannot start, and overhead numbers before 008 are not comparable after it |
| sk-doc recorder and its tests | Internal, cross-skill | Available | WP2 stays unverified |
| Worktree `node_modules` for sk-doc, system-spec-kit and the deep-loop runtime | Internal | Installed | Recorder and runtime suites cannot load |
| Stub executor shape in `fanout-run.vitest.ts` | Internal | Available | WP5 must write its own stub shape |

No new package dependency is planned. The new scripts use `node:` built-ins only, except that `compare-variants.cjs` requires `deep-loop/scripts/trial-stats.cjs` from phase 003.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A consumer rejects a result that carries `provenance`, the recorder changes an index row or a suite count falls.
- **Procedure**: Revert the work package's commit. The runner edit and the recorder edit are separate commits, so either can be reverted alone. The two new scripts and the experiments folder have no caller, so removing them changes no other behavior. Rerun the suites in section 5 after a revert.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

This phase starts once phases 003, 008 and 010 are built. The parent spec (`../spec.md`, Build Order) holds the full order.

```
Phases 003, 008, 010 ──► Setup ──► WP1 ──┬──► WP2 ──┐
                                         ├──► WP3 ──┤
                                         ├──► WP4 ──┤
                                         └──► WP5 ──┴──► WP6 ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 003, 008 and 010 built | WP1 |
| WP1 runner provenance | Setup | WP2 to WP5 |
| WP2 recorder rows | WP1 | WP6 |
| WP3 experiments policy | WP1 | WP6 |
| WP4 compare-variants | WP1 | WP6 |
| WP5 overhead benchmark | WP1 | WP6 |
| WP6 docs | WP2 to WP5 | Verification |
| Verification | WP6 | Phase handoff |
<!-- /ANCHOR:phase-deps -->
