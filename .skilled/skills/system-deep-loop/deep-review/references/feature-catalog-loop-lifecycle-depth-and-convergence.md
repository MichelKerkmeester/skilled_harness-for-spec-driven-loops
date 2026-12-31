---
title: "deep-review: LOOP LIFECYCLE"
description: "Feature catalog for the LOOP LIFECYCLE category of the deep-review skill."
version: 1.11.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "convergence check"
  - "check review convergence"
  - "legal stop decision"
  - "weighted stop vote"
  - "blocked-stop event"
  - "refutation pass"
  - "step_refutation_pass"
  - "kind: refutation"
  - "no-refutation"
  - "deep_review.refutation_pass"
  - "resource map emission"
  - "emit resource map"
  - "resource-map.md"
  - "review coverage ledger"
  - "P0 P1 P2 per-file counts"
  - "resource map coverage gate"
  - "coverage gate"
  - "untouched resource map entries"
  - "review scope coverage report"
  - "resource_map_present"
  - "review minIterations"
  - "minIterationsNotReached"
  - "review iteration floor"
  - "antiConvergence minIterations review"
  - "--depth-mode=expansive review"
  - "expansive depth review"
  - "review frontier mode"
  - "review frontier-nodes"
---

# deep-review: LOOP LIFECYCLE

These entries cover the end-to-end review loop from spec-folder initialization through dispatch, stop evaluation, synthesis, and continuity save.

## Convergence check

Determines whether the loop continues, recovers, or stops.

Determines whether the review loop continues, enters recovery, or stops legally.

This phase evaluates the review history after every iteration. It mixes hard stops, a weighted stop vote, legal-stop gates, graph-aware blockers, pause handling, and stuck recovery so the loop only exits when the review is actually saturated.

### How It Works

The live convergence model evaluates outcomes in priority order: max iterations, all dimensions covered with stabilization, stuck detection, composite convergence, legal-stop gate bundle, then default continue. The weighted vote uses rolling average, MAD noise floor, and dimension coverage as its three core signals. A new P0 finding forces `newFindingsRatio` up to at least `0.50`, which blocks premature stop.

Even when the weighted vote requests STOP, the loop still has to pass the review gate bundle. Failed gates persist a first-class `blocked_stop` event with `blockedBy`, `gateResults`, and `recoveryStrategy`, then continue the loop. The same stop path can be vetoed by graph convergence or by a failed claim adjudication packet, and stuck recovery pivots toward the least-covered dimension instead of repeating the same exhausted pass.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/convergence/convergence.md` | Protocol | Defines hard stops, stuck detection, composite vote, legal-stop gates, recovery strategies, and convergence reporting. |
| `references/protocol/loop-protocol.md` | Protocol | Wires convergence, pause sentinel checks, blocked-stop persistence, and loop-decision behavior into the lifecycle. |
| `references/state/state-format.md` | Schema | Defines blocked-stop, graph-convergence, pause, recovery, and synthesis event shapes in JSONL. |
| `assets/review-mode-contract.yaml` | Contract | Declares convergence defaults, severity math, quality gates, verdicts, and release-readiness states. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/convergence-and-recovery/stop-on-max-iterations.md` | Manual playbook | Verifies the hard iteration ceiling. |
| `manual-testing-playbook/convergence-and-recovery/composite-review-convergence-stop-behavior.md` | Manual playbook | Exercises the weighted stop vote. |
| `manual-testing-playbook/convergence-and-recovery/stuck-recovery-widens-dimension-focus.md` | Manual playbook | Verifies least-covered-dimension recovery behavior. |
| `manual-testing-playbook/convergence-and-recovery/graph-convergence-review.md` | Manual playbook | Verifies graph-assisted convergence and blockers. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Manual playbook | Confirms blocked-stop events surface into reducer-owned state. |

### Related

- Primary sources: `references/convergence/convergence.md`, `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `assets/review-mode-contract.yaml`
- [Iteration dispatch](feature-catalog-loop-lifecycle-run-flow.md#iteration-dispatch)
- [Synthesis](feature-catalog-loop-lifecycle-run-flow.md#synthesis)

## Refutation pass

Dispatches one bounded extra iteration before a clean provisional verdict locks, hunting for a P0 or P1 the earlier rounds ruled out too early.

The pass is the one challenge a presumed-clean verdict gets before the verdict is committed. A review that found nothing is exactly the result a missed blocker hides behind, so the run spends one more iteration trying to contradict its own provisional PASS or CONDITIONAL instead of trusting the rounds that produced it.

### How It Works

#### Admission

`step_refutation_pass` sits between `step_adversarial_selfcheck` and `step_derive_verdict`. On a single-executor run it refreshes the registry, reads the provisional verdict from `review-verdict.cjs`, and on PASS or CONDITIONAL dispatches exactly one iteration in one dimension with the same `config.executor.timeoutSeconds` as any iteration. The pass hunts for a P0 or P1 the earlier rounds ruled out too early; it never opens a new dimension and never widens the review target.

#### Dimension Focus

The dimension is the refutation focus the registry carries in `dimensionYield.refutationFocus`, the one with the highest share of refuted plus abstained checks among its P0 and P1 claims, with ties and an empty yield broken by the canonical order. When the registry carries no yield or an empty focus, the pass takes the first canonical dimension present in `reviewDimensions`, in the order correctness, security, traceability and maintainability, and falls back to `correctness`, so a custom dimension never leads the pass.

#### Recording And Skips

The pass records a `deep_review.refutation_pass` event with `dimension`, `outcome` (`none-found` or `finding-raised` when it ran, `skipped` when it did not), `findingIds` and `reason`, and the reducer projects the latest event onto the findings registry as `refutationPass`. Its iteration row carries `kind: refutation`, and `convergence.cjs` leaves that row out of `orderedIterationRecords`, the stuck count, the consecutive-failure count and the coverage signals, so an extend or resume never counts the pass as a loop iteration or a coverage claim. Any P0 or P1 the pass raises passes the typed packet check and the self-check before `step_derive_verdict` reads the refreshed registry.

A provisional FAIL, a zero-iteration run and `--no-refutation` each append a `skipped` event with its reason and dispatch nothing; an iteration that times out or fails is recorded as a skipped pass, never as `none-found`, and is not retried. A fan-out root skips the step and states it in the report only, because the root has no state log before closeout, and a dry run halts at the self-check's state-mutation boundary before the step.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | Defines `step_refutation_pass`, its provisional-verdict branches and the event heredoc. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Script | Projects the latest event onto the registry as `refutationPass` and names the refutation focus in `dimensionYield`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Script | Leaves a `kind: refutation` row out of the iteration order, the stuck count, the failure count and the coverage signals. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts` | Schema | Declares the `deep_review.refutation_pass` payload and its outcome enum. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts` | Shared | Routes the stem and folds the event without changing the projected state. |
| `.skilled/skills/system-deep-loop/deep-review/assets/prompt-pack-iteration.md.tmpl` | Asset | Carries the REFUTATION PASS instruction the dispatched iteration runs. |
| `references/protocol/loop-protocol.md` | Protocol | Defines the step, its skips and the event fields. |
| `references/state/state-format.md` | Schema | Defines the event payload and the `kind: refutation` iteration marker. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts` | Vitest | Step placement, PASS and CONDITIONAL dispatch, the FAIL, zero-iteration and `--no-refutation` skips, the report-only fan-out skip and the focus fallback. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | Folds `finding-raised`, which turns PASS into CONDITIONAL, and `none-found`, which leaves PASS standing. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts` | Vitest | A refutation row leaves the stuck count and the consecutive-failure count unchanged. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-reducers.vitest.ts` | Vitest | Folds the event without a throw. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-ledger-schema.vitest.ts` | Vitest | Accepts a valid payload and rejects an unknown outcome. |

### Related

- [Convergence check](#convergence-check)
- [Synthesis](feature-catalog-loop-lifecycle-run-flow.md#synthesis)

## Resource map emission

Emits a convergence-time resource-map.md from review delta evidence with a clean opt-out path.

Emits a convergence-time `resource-map.md` from review delta evidence with a clean opt-out path.

This feature gives the review loop a flat path ledger alongside `review-report.md`. Instead of forcing operators to reconstruct file coverage from iteration markdown and JSONL state, synthesis writes a ten-category `resource-map.md` grouped by category and annotated with per-file P0/P1/P2 counts.

### How It Works

The live contract is workflow-owned. Review iterations keep using the reducer for registry, dashboard, and strategy refreshes, while synthesis triggers one explicit `--emit-resource-map` reducer pass that reads converged delta files and writes `{artifact_dir}/resource-map.md`.

The emitter is enabled by default through `config.resource_map.emit = true`. Operators can disable the write for a run with `--no-resource-map`, and the reducer will skip cleanly without mutating or partially creating the output file.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/resource-map/extract-from-evidence.cjs` | Shared script | Normalizes review evidence and renders the ten-category resource map. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Reducer | Adds the `--emit-resource-map` path and honors `config.resource_map.emit`. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Workflow | Triggers emission during synthesis after the final adjudication pass, in both execution modes. |
| `.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md` | Reference | Documents the convergence-to-synthesis emission step and operator opt-out. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/tests/resource-map-extractor.vitest.ts` | Vitest | Covers review-shape normalization, category classification, and deterministic output. |
| `manual-testing-playbook/synthesis-save-and-guardrails/resource-map-emission.md` | Manual playbook | Verifies synthesis emits the review resource map and that opt-out skips cleanly. |

### Related

- Primary sources: `.skilled/skills/system-spec-kit/runtime/cli/resource-map/extract-from-evidence.cjs`, `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs`, `.skilled/commands/deep/assets/deep-review.yaml`
- [Memory save](feature-catalog-loop-lifecycle-run-flow.md#memory-save)
- [Resource Map Coverage Gate](#resource-map-coverage-gate)

## Resource Map Coverage Gate

Reports how well the review covered the artifacts declared in the spec folder's `resource-map.md` before a verdict is finalized.

Reports how well the review covered the artifacts declared in the spec folder's `resource-map.md`, so a reviewer can see which expected surfaces went untouched before a verdict is finalized.

The Resource Map Coverage Gate is a conditional synthesis section, not a legal-stop gate. It appears in the review report only when a resource map was present at initialization. It turns "did the review look everywhere the spec said it should" into an explicit, auditable report rather than an implicit assumption.

### How It Works

The gate is emitted only when `config.resource_map_present == true` (set when `{spec_folder}/resource-map.md` existed at init). It is inserted as section 8 of the review report, between `Traceability Status` and `Deferred Items`. The section contains exactly three parts: touched entries (resource-map rows the review actually examined), untouched entries split into `expected-by-scope` versus `gap`, and implementation paths the review touched that are absent from the map.

When no resource map was present at init, the section is omitted entirely and the review report carries its 9 core sections. The gate is descriptive: it does not by itself block STOP or force a verdict, but an `expected-by-scope` untouched entry is a strong signal that the review scope was not fully exercised.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Protocol | Defines the conditional insert of section 8 during synthesis and the three-part content rule. |
| `references/state/state-format.md` | Schema | Documents the review-report section list and the `resource_map_present` condition. |
| `assets/review-mode-contract.yaml` | Contract | Declares the `outputs.reviewReport` section set the synthesis step renders. |
| `feature-catalog-loop-lifecycle-depth-and-convergence.md#resource-map-emission` | Catalog | Companion feature that emits the resource-map coverage data this gate reports on. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/command-flow-stress-tests/resource-map-coverage-gate.md` | Manual playbook | Verifies the coverage gate section appears only when a resource map is present. |
| `manual-testing-playbook/synthesis-save-and-guardrails/resource-map-emission.md` | Manual playbook | Verifies resource-map coverage data is emitted during synthesis. |

### Related

- Primary sources: `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `assets/review-mode-contract.yaml`
- [Resource map emission](#resource-map-emission)
- [Executor selection contract](feature-catalog-loop-lifecycle-run-flow.md#executor-selection-contract)

## Review minIterations floor

A review run with a configured minIterations floor turns a stop candidate into CONTINUE with minIterationsNotReached until its iteration count reaches the floor, so no stop candidate ends a review before the floor. The iteration cap and the halt after three consecutive failed iterations are checked first and can still stop it earlier.

The review convergence check holds a stop below the configured floor. `config.minIterations` when present, else `antiConvergence.minIterations`, sets the floor, capped at `maxIterations`; the shipped default is 2. The floor applies to research and review alike.

### How It Works

#### Floor Check

`runtime/scripts/convergence.cjs` returns `CONTINUE` with the reason `minIterationsNotReached` when a stop candidate forms while the iteration count is below a floor above 1. Below the floor with no candidate the reason stays `noStopCandidate`, and stuck recovery, `convergenceModeOff` and `stopPolicyMaxIterations` return before the floor is checked. A stop candidate below the floor never ends the review. The iteration cap and the three-failure halt come earlier in the stop order, so either can still end a run below the floor.

#### Stop Order

The review command's `step_check_convergence` places the floor in the fixed stop order after the candidate line and before the gates, so the floor is checked before any gate can end the run.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Script | The floor check that returns `CONTINUE` with `minIterationsNotReached`. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | The floor's position in the fixed stop order of `step_check_convergence`. |
| `.skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json` | Config | `antiConvergence.minIterations`, default 2. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts` | Vitest | The review floor case: `CONTINUE` with `minIterationsNotReached`. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/review-depth-convergence.vitest.ts` | Vitest | A configured floor above 2. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/review-stop-path-replay.vitest.ts` | Vitest | The shipped floor replays unchanged. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/review-min-iterations-floor.md` | Manual playbook | DRV-072: a review run holds below its minIterations floor. |

### Related

- [Convergence check](#convergence-check)
- [Semantic convergence signals](feature-catalog-severity-system.md#semantic-convergence-signals) - Convergence signals

## Expansive depth mode (--depth-mode=expansive)

Opt-in --depth-mode=expansive on deep-review seeds depth-one sub-target nodes from the review target, keeps node status in review/frontier-nodes.jsonl, and holds a review stop while nodes stay open.

`--depth-mode` takes `default` or `expansive`. A review without the flag is unchanged. `expansive` seeds depth-one sub-target nodes from the review target before iteration 1, admits leaf `frontier_proposal` rows under the research caps with two differences, a root-children cap of at least 8 against research's 6 and a relevance check that prunes a proposal scoped outside a file-list review target, keeps node status in `review/frontier-nodes.jsonl`, and holds open nodes as `searchDebt`. This page describes the shipped code and its tests.

### How It Works

#### Seeding And Admission

The expansive run seeds depth-one sub-target nodes from the review target before iteration 1. `step_frontier_scope` runs right after config creation and records the files a commit-range target touches in `reviewScopeFiles` before admission reads them. Leaf `frontier_proposal` rows are admitted under relevance, dedupe, depth, fan-out, run-wide node cap, budget and cycle checks, in that order, and a prune records the first failing check's name: `fanout` for a parent's children cap, `node-cap` for the run-wide cap. On a commit-range target, the seed prunes a merge commit with no diff of its own as `merge-no-own-diff` and a generated index rebuild as `generated-artifact`.

A defaulted review budget is capped at 24, so the depth-1 band gets at most 12 iterations, which funds three nodes at four dimensions. With four or more depth-1 nodes, raise `--max-iterations` or use fan-out.

#### Dimension Coverage

The active node's next uncovered dimension is dispatched, apart from the last iteration under a cap of 2 or more while a core traceability protocol is unfinished and `traceability` is among the run's dimensions, which reviews `traceability`. A run whose `reviewDimensions` list leaves traceability out is not steered to it, so its last iteration reviews the configured set. A node needs one iteration per dimension in its universe, the four canonical dimensions less traceability when the configured `reviewDimensions` list leaves it out, plus each custom name. Only an evidence-bearing attempt counts as a frontier visit: `complete`, `insight`, `stuck` or a legacy row with no status. A `thought`, `error` or `timeout` record covers no dimension, spends no band share and does not count for the focus tie-break. Each depth band starts from its `budgetSplit` share of `--max-iterations` (0.5, 0.35 and 0.15), plus any share an earlier band left unspent once that band holds no open node, so set `--max-iterations` to at least `2 * ceil(nodes / lineages) * dimensions`, which gives the depth-1 band `ceil(nodes / lineages) * dimensions` iterations. A store row that does not parse is skipped, and the reducer reports it on stderr and in the frontier projection's `warnings` with its file and line. The run-wide `maxFrontierNodes` cap defaults to half of `maxIterations`, and every seed that is not pruned counts toward it. `--frontier-max-depth=N` and `--frontier-max-nodes=N` set `maxDepth` and `maxFrontierNodes` when the config is created; both take a positive integer, need `--depth-mode=expansive` on a single-executor run, and are refused on a fan-out config. When the cap is the seed option (`--max-iterations=seed`, or the seed answer to setup's cap question), the run sizes its budget from the seed: `min(24, max(7, 2 × D × (S + maxDepth − 1)))` iterations for S seeded depth-1 nodes and D the four canonical dimensions less traceability when the config's `reviewDimensions` list leaves it out, plus each custom name it adds, each counted once, and on a single-executor run the seed step prints the derived budget. Since D is never below three, the ceiling of 24 binds from the second seed at three and from the first at four or more, so one run cannot fund every node at every depth of a wide review; split a wide review with fan-out, where each lineage with no matrix `iterations` value sizes its own budget from its share of the seed, with D fixed at the canonical four because a lineage reviews only those. A lineage dealt no seed node, or a run whose seeds were all pruned, runs at its loop default of 7 instead. A fan-out parent seeds before its root config exists, so its seed step prints no whole-seed budget: the runner writes the largest lineage cap into the root config's `maxIterations` and prints the run's budget table as one `[fanout-run] budget table:` line on stderr. The node cap stays half the budget, which leaves room for at least two nodes past depth 1. An explicit `--max-iterations`, marker, setup answer or fan-out matrix `iterations` value always wins, even below the derived value, and the seed warns when it leaves no room past depth 1. Iteration time varies by executor and model: a measured fan-out run took 0.5 to 5 minutes an iteration and committed reviews 1.5 to 3.7 minutes, so a 24-iteration review on the slowest of those can reach `maxDurationMinutes` (120) before its iteration cap.

#### Stop Behavior

A review stop candidate becomes another iteration while nodes stay open. The `frontierOpen` veto applies to the review stop candidates, including `all_dimensions_clean` and the composite stop, after the minIterations floor. Under expansive depth the stuck count is the active node's own, and a bound pass that recorded a new finding is progress whatever its ratio. A node closed `exhausted` or `blocked` short of its universe files blocked debt, so the verdict reads CONDITIONAL while `candidateCoverageGate` does not hold the stop on that debt. Once every node is closed and at least one was answered, a run that forms no other stop candidate gets `frontier_drained`, which the legal-stop gates still decide.

#### Dashboard

An expansive run adds a `## 10B. FRONTIER` section to its review dashboard, and a default run renders no such section. The section reports the frontier size by status, the pruned count, the revisits that covered no new dimension, each budget band's spent and allotted iterations, and the active node with its next dimension. It also has one `Follow-up` line for each node closed `exhausted` or `blocked`, with the node's reason, scope and next uncovered dimension, or `Follow-up review work: none` when no node closed that way. The review report's Deferred Items section lists the same nodes as follow-up review work, read from `frontier.nodes` in the findings registry. A report whose registry has no frontier adds nothing there.

#### Pivot

The divergent review pivot runs only once the frontier is terminal. It seeds only from nodes closed `exhausted` or `blocked`; an `abstained` node is terminal but never seeds it, and an accepted candidate becomes the next review direction through `restoredFocus`. The pivot writes no frontier node.

#### Fan-Out

Fan-out lineages receive a share of the seeded nodes. `runtime/scripts/fanout-merge.cjs` returns the merged review frontier and runs the review fan-in guard over the recorded partition. A recorded partition with at least one dealt node builds the merged frontier even when no review lineage reports one, so a lost node still surfaces. Each fan-out CLI lineage keeps its coverage graph in `graph-db/` inside its own directory: `fanout-run.cjs` exports `DEEP_LOOP_COVERAGE_DB_DIR` to it, so the graph steps stay inside the lineage write surface instead of the shared runtime database.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/review.md` | Command doc | The `--depth-mode`, `--frontier-max-depth` and `--frontier-max-nodes` flag rows. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | The `depth_mode` input, the frontier seed step and the config keys. |
| `.skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json` | Config | `antiConvergence.depthMode`, the `expansiveDepth` block and the locked `depthMode` field. |
| `.skilled/skills/system-deep-loop/runtime/scripts/frontier-admit.cjs` | Script | Admits review proposals as node-store rows; the reducer files the nodes it leaves open as `searchDebt`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Script | Reads the review frontier, the close rule and the per-node dimension cover. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Script | Applies the frontier-open veto to review stop candidates. |
| `.skilled/skills/system-deep-loop/deep-review/scripts/divergent-review-pivot.ts` | Script | Pivots only once the frontier is terminal. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Script | Returns the merged review frontier and runs the fan-in guard. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Script | Deals the open seed nodes round-robin, sizes each lineage budget from its share and exports `DEEP_LOOP_COVERAGE_DB_DIR` to a CLI lineage. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/frontier-admit-review.vitest.ts` | Vitest | Review admission into the node store. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | The review frontier projection, the dashboard frontier section, the band budget close and its roll-down, and the torn-row warning. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/expansive-depth-flag-and-default-identity.md` | Manual playbook | DRV-076: the flag defaults to `default` and a default run matches the baseline. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/initialization-and-state-setup/expansive-seed-writes-depth-one-nodes.md` | Manual playbook | DRV-077: the seed writes depth-1 sub-target nodes. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-admission-prunes-with-reasons.md` | Manual playbook | DRV-078: admission prunes a proposal with its reason. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-focus-and-node-dimension-coverage.md` | Manual playbook | DRV-079: the frontier focus and per-node dimension coverage. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/frontier-open-veto-holds-review-stop.md` | Manual playbook | DRV-080: an open frontier node holds a review stop. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/review-pivot-gates-on-terminal-frontier.md` | Manual playbook | DRV-081: the review pivot waits for a terminal frontier. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/fanout/fanout-frontier-partition-round-robin.md` | Manual playbook | DRV-082: a review fan-out deals seeded nodes round-robin. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/frontier-drained-stops-review.md` | Manual playbook | DRV-083: a drained frontier forms the `frontier_drained` stop. |

### Related

- [Convergence check](#convergence-check)
- [Fan-out loop dispatch](feature-catalog-loop-lifecycle-run-flow.md#fan-out-loop-dispatch) - Fan-out dispatch
