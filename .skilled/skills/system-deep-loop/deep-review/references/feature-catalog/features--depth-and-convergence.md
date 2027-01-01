---
title: "deep-review: Loop lifecycle, depth and convergence"
description: "Feature catalog for the loop lifecycle category of the deep-review skill."
version: 1.11.8.0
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

# deep-review: Loop lifecycle, depth and convergence

[All features](feature-catalog.md) · [Convergence check](#convergence-check) · [Refutation pass](#refutation-pass) · [Resource map emission](#resource-map-emission) · [Resource Map Coverage Gate](#resource-map-coverage-gate) · [Review minIterations floor](#review-miniterations-floor) · [Expansive depth mode (--depth-mode=expansive)](#expansive-depth-mode---depth-modeexpansive)

---

## Convergence check

This tells you whether the review loop keeps going, recovers or stops. The loop runs it after every iteration and exits only when the review is actually saturated.

### How it works

- It evaluates the review history after every iteration.
- It mixes hard stops, a weighted stop vote, legal-stop gates, graph-aware blockers, pause handling and stuck recovery.
- The weighted vote uses three core signals: rolling average, MAD noise floor and dimension coverage.
- A new P0 finding forces `newFindingsRatio` up to at least `0.50`, which blocks a premature stop.
- Even when the weighted vote requests STOP, the loop must still pass the review gate bundle.
- Failed gates persist a first-class `blocked_stop` event with `blockedBy`, `gateResults` and `recoveryStrategy`, then the loop continues.
- Graph convergence or a failed claim adjudication packet can veto the same stop path.
- Stuck recovery pivots toward the least-covered dimension instead of repeating the same exhausted pass.
- Outcomes are evaluated in this priority order:

1. Max iterations
2. All dimensions covered with stabilization
3. Stuck detection
4. Composite convergence
5. The legal-stop gate bundle
6. Default continue

### Source

| File | Type | Role |
|---|---|---|
| `references/convergence/convergence.md` | Document | Defines hard stops, stuck detection, composite vote, legal-stop gates, recovery strategies and convergence reporting. |
| `references/protocol/loop-protocol.md` | Document | Wires convergence, pause sentinel checks, blocked-stop persistence and loop-decision behavior into the lifecycle. |
| `references/state/state-format.md` | Document | Defines blocked-stop, graph-convergence, pause, recovery and synthesis event shapes in JSONL. |
| `assets/review-mode-contract.yaml` | Config | Declares convergence defaults, severity math, quality gates, verdicts and release-readiness states. |
| `manual-testing-playbook/convergence-and-recovery/stop-on-max-iterations.md` | Playbook | Verifies the hard iteration ceiling. |
| `manual-testing-playbook/convergence-and-recovery/composite-review-convergence-stop-behavior.md` | Playbook | Exercises the weighted stop vote. |
| `manual-testing-playbook/convergence-and-recovery/stuck-recovery-widens-dimension-focus.md` | Playbook | Verifies least-covered-dimension recovery behavior. |
| `manual-testing-playbook/convergence-and-recovery/graph-convergence-review.md` | Playbook | Verifies graph-assisted convergence and blockers. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Playbook | Confirms blocked-stop events surface into reducer-owned state. |

### Related

- [Iteration dispatch](features--run-flow.md#iteration-dispatch)
- [Synthesis](features--run-flow.md#synthesis)

---

## Refutation pass

This is the one challenge a presumed-clean verdict gets before it is committed. The run spends one more iteration trying to contradict its own provisional PASS or CONDITIONAL, because a review that found nothing is exactly the result a missed blocker hides behind.

### How it works

#### Admission

- `step_refutation_pass` sits between `step_adversarial_selfcheck` and `step_derive_verdict`.
- On a single-executor run it refreshes the registry and reads the provisional verdict from `review-verdict.cjs`.
- On PASS or CONDITIONAL it dispatches exactly one iteration in one dimension, with the same `config.executor.timeoutSeconds` as any iteration.
- The pass hunts for a P0 or P1 the earlier rounds ruled out too early.

#### Dimension focus

- The dimension is the refutation focus the registry carries in `dimensionYield.refutationFocus`.
- It is the dimension with the highest share of refuted plus abstained checks among its P0 and P1 claims, with ties and an empty yield broken by the canonical order.
- When the registry carries no yield or an empty focus, the pass takes the first canonical dimension present in `reviewDimensions`, in the order correctness, security, traceability and maintainability.
- It falls back to `correctness`, so a custom dimension never leads the pass.

#### Recording

- The pass records a `deep_review.refutation_pass` event with `dimension`, `outcome`, `findingIds` and `reason`.
- The outcome is `none-found` or `finding-raised` when the pass ran, and `skipped` when it did not.
- The reducer projects the latest event onto the findings registry as `refutationPass`.
- The iteration row carries `kind: refutation`, and `convergence.cjs` leaves that row out of `orderedIterationRecords`, the stuck count, the consecutive-failure count and the coverage signals.
- An extend or resume never counts the pass as a loop iteration or a coverage claim.
- Any P0 or P1 the pass raises passes the typed packet check and the self-check before `step_derive_verdict` reads the refreshed registry.

### Limits

- A provisional FAIL, a zero-iteration run and `--no-refutation` each append a `skipped` event with its reason and dispatch nothing.
- An iteration that times out or fails is recorded as a skipped pass, never as `none-found`, and is not retried.
- A fan-out root skips the step and states it in the report only, because the root has no state log before closeout.
- A dry run halts at the self-check's state-mutation boundary before the step.
- The pass never opens a new dimension and never widens the review target.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | Defines `step_refutation_pass`, its provisional-verdict branches and the event heredoc. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Code | Projects the latest event onto the registry as `refutationPass` and names the refutation focus in `dimensionYield`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | Leaves a `kind: refutation` row out of the iteration order, the stuck count, the failure count and the coverage signals. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts` | Code | Declares the `deep_review.refutation_pass` payload and its outcome enum. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts` | Code | Routes the stem and folds the event without changing the projected state. |
| `.skilled/skills/system-deep-loop/deep-review/assets/prompt-pack-iteration.md.tmpl` | Code | Carries the REFUTATION PASS instruction the dispatched iteration runs. |
| `references/protocol/loop-protocol.md` | Document | Defines the step, its skips and the event fields. |
| `references/state/state-format.md` | Document | Defines the event payload and the `kind: refutation` iteration marker. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts` | Test | Step placement, PASS and CONDITIONAL dispatch, the FAIL, zero-iteration and `--no-refutation` skips, the report-only fan-out skip and the focus fallback. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Test | Folds `finding-raised` (turns PASS into CONDITIONAL) and `none-found` (leaves PASS standing). |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts` | Test | A refutation row leaves the stuck count and the consecutive-failure count unchanged. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-reducers.vitest.ts` | Test | Folds the event without a throw. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-ledger-schema.vitest.ts` | Test | Accepts a valid payload and rejects an unknown outcome. |

### Related

- [Convergence check](#convergence-check)
- [Synthesis](features--run-flow.md#synthesis)

---

## Resource map emission

This gives you a flat path ledger of what the review covered, next to `review-report.md`. You get it without reconstructing file coverage from iteration markdown and JSONL state.

### How it works

- Synthesis writes a ten-category `resource-map.md`, grouped by category and annotated with per-file P0/P1/P2 counts.
- The contract is workflow-owned. Review iterations keep using the reducer for registry, dashboard and strategy refreshes.
- Synthesis triggers one explicit `--emit-resource-map` reducer pass that reads converged delta files and writes `{artifact_dir}/resource-map.md`.
- The emitter is enabled by default through `config.resource_map.emit = true`.

### Limits

- Operators can disable the write for a run with `--no-resource-map`.
- The reducer then skips cleanly without mutating or partially creating the output file.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/resource-map/extract-from-evidence.cjs` | Code | Normalizes review evidence and renders the ten-category resource map. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Code | Adds the `--emit-resource-map` path and honors `config.resource_map.emit`. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | Triggers emission during synthesis after the final adjudication pass, in both execution modes. |
| `.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md` | Document | Documents the convergence-to-synthesis emission step and operator opt-out. |
| `.skilled/skills/system-spec-kit/runtime/tests/resource-map-extractor.vitest.ts` | Test | Covers review-shape normalization, category classification and deterministic output. |
| `manual-testing-playbook/synthesis-save-and-guardrails/resource-map-emission.md` | Playbook | Verifies synthesis emits the review resource map and that opt-out skips cleanly. |

### Related

- [Resource Map Coverage Gate](#resource-map-coverage-gate)

---

## Resource Map Coverage Gate

Use this to see which expected surfaces the review never touched before the verdict is finalized. It compares the review with the artifacts declared in the spec folder's `resource-map.md`.

### How it works

- It is a conditional synthesis section, not a legal-stop gate.
- It appears in the review report only when a resource map was present at initialization.
- The gate is emitted only when `config.resource_map_present == true`, set when `{spec_folder}/resource-map.md` existed at init.
- It is inserted as section 8 of the review report, between `Traceability Status` and `Deferred Items`.
- It turns the question of whether the review looked everywhere the spec said it should into an explicit, auditable report.
- The section contains exactly three parts:

1. Touched entries, the resource-map rows the review actually examined.
2. Untouched entries, split into `expected-by-scope` versus `gap`.
3. Implementation paths the review touched that are absent from the map.

### Limits

- When no resource map was present at init, the section is omitted entirely and the review report carries its 9 core sections.
- The gate is descriptive. It does not by itself block STOP or force a verdict.
- An `expected-by-scope` untouched entry is a strong signal that the review scope was not fully exercised.

### Source

| File | Type | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Document | Defines the conditional insert of section 8 during synthesis and the three-part content rule. |
| `references/state/state-format.md` | Document | Documents the review-report section list and the `resource_map_present` condition. |
| `assets/review-mode-contract.yaml` | Config | Declares the `outputs.reviewReport` section set the synthesis step renders. |
| `features--depth-and-convergence.md#resource-map-emission` | Document | Companion feature that emits the resource-map coverage data this gate reports on. |
| `manual-testing-playbook/command-flow-stress-tests/resource-map-coverage-gate.md` | Playbook | Verifies the coverage gate section appears only when a resource map is present. |
| `manual-testing-playbook/synthesis-save-and-guardrails/resource-map-emission.md` | Playbook | Verifies resource-map coverage data is emitted during synthesis. |

### Related

- [Resource map emission](#resource-map-emission)

---

## Review minIterations floor

This keeps a young review run going when the convergence check wants to stop it. A configured floor holds the stop until the run has done enough iterations.

### How it works

- `config.minIterations` when present, else `antiConvergence.minIterations`, sets the floor, capped at `maxIterations`.
- The shipped default is 2. The floor applies to research and review alike.
- `runtime/scripts/convergence.cjs` returns `CONTINUE` with the reason `minIterationsNotReached` when a stop candidate forms while the iteration count is below a floor above 1.
- A stop candidate below the floor never ends the review.
- Below the floor with no candidate, the reason stays `noStopCandidate`.
- Stuck recovery, `convergenceModeOff` and `stopPolicyMaxIterations` return before the floor is checked.
- The review command's `step_check_convergence` places the floor in the fixed stop order after the candidate line and before the gates, so the floor is checked before any gate can end the run.

### Limits

- The iteration cap and the halt after three consecutive failed iterations come earlier in the stop order, so either can still end a run below the floor.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | The floor check that returns `CONTINUE` with `minIterationsNotReached`. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | The floor's position in the fixed stop order of `step_check_convergence`. |
| `.skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json` | Config | `antiConvergence.minIterations`, default 2. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts` | Test | The review floor case: `CONTINUE` with `minIterationsNotReached`. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/review-depth-convergence.vitest.ts` | Test | A configured floor above 2. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/review-stop-path-replay.vitest.ts` | Test | The shipped floor replays unchanged. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/review-min-iterations-floor.md` | Playbook | DRV-072: a review run holds below its minIterations floor. |

### Related

- [Convergence check](#convergence-check)
- [Semantic convergence signals](features--severity-system.md#semantic-convergence-signals)

---

## Expansive depth mode (--depth-mode=expansive)

`--depth-mode=expansive` is opt-in. It seeds depth-one sub-target nodes from the review target and holds a review stop while nodes stay open.

### How it works

#### Seeding and admission

- `--depth-mode` takes `default` or `expansive`. A review without the flag is unchanged.
- `expansive` seeds depth-one sub-target nodes from the review target before iteration 1.
- It admits leaf `frontier_proposal` rows under the research caps with two differences: a root-children cap of at least 8 against research's 6, and a relevance check that prunes a proposal scoped outside a file-list review target.
- Node status lives in `review/frontier-nodes.jsonl`, and open nodes count as `searchDebt`.
- `step_frontier_scope` runs right after config creation and records the files a commit-range target touches in `reviewScopeFiles` before admission reads them.
- Admission checks run in this order: relevance, dedupe, depth, fan-out, run-wide node cap, budget and cycle.
- A prune records the first failing check's name: `fanout` for a parent's children cap, `node-cap` for the run-wide cap.
- On a commit-range target, the seed prunes a merge commit with no diff of its own as `merge-no-own-diff` and a generated index rebuild as `generated-artifact`.
- A defaulted review budget is capped at 24, so the depth-1 band gets at most 12 iterations, which funds three nodes at four dimensions.
- With four or more depth-1 nodes, raise `--max-iterations` or use fan-out.

#### Dimension coverage

- The active node's next uncovered dimension is dispatched.
- The exception is the last iteration under a cap of 2 or more while a core traceability protocol is unfinished and `traceability` is among the run's dimensions. That iteration reviews `traceability`.
- A run whose `reviewDimensions` list leaves traceability out is not steered to it, so its last iteration reviews the configured set.
- A node needs one iteration per dimension in its universe: the four canonical dimensions less traceability when the configured `reviewDimensions` list leaves it out, plus each custom name.
- Only an evidence-bearing attempt counts as a frontier visit: `complete`, `insight`, `stuck` or a legacy row with no status.
- A `thought`, `error` or `timeout` record covers no dimension, spends no band share and does not count for the focus tie-break.
- Each depth band starts from its `budgetSplit` share of `--max-iterations` (0.5, 0.35 and 0.15), plus any share an earlier band left unspent once that band holds no open node.
- Set `--max-iterations` to at least `2 * ceil(nodes / lineages) * dimensions`, which gives the depth-1 band `ceil(nodes / lineages) * dimensions` iterations.
- A store row that does not parse is skipped. The reducer reports it on stderr and in the frontier projection's `warnings` with its file and line.
- The run-wide `maxFrontierNodes` cap defaults to half of `maxIterations`, and every seed that is not pruned counts toward it.
- `--frontier-max-depth=N` and `--frontier-max-nodes=N` set `maxDepth` and `maxFrontierNodes` when the config is created. Both take a positive integer and need `--depth-mode=expansive` on a single-executor run.
- When the cap is the seed option (`--max-iterations=seed`, or the seed answer to setup's cap question), the run sizes its budget from the seed: `min(24, max(7, 2 × D × (S + maxDepth − 1)))` iterations.
- S is the number of seeded depth-1 nodes. D is the four canonical dimensions less traceability when the config's `reviewDimensions` list leaves it out, plus each custom name it adds, each counted once.
- On a single-executor run the seed step prints the derived budget.
- Since D is never below three, the ceiling of 24 binds from the second seed at three and from the first at four or more, so one run cannot fund every node at every depth of a wide review.
- Split a wide review with fan-out. Each lineage with no matrix `iterations` value sizes its own budget from its share of the seed, with D fixed at the canonical four because a lineage reviews only those.
- A lineage dealt no seed node, or a run whose seeds were all pruned, runs at its loop default of 7 instead.
- A fan-out parent seeds before its root config exists, so its seed step prints no whole-seed budget. The runner writes the largest lineage cap into the root config's `maxIterations` and prints the run's budget table as one `[fanout-run] budget table:` line on stderr.
- The node cap stays half the budget, which leaves room for at least two nodes past depth 1.
- An explicit `--max-iterations`, marker, setup answer or fan-out matrix `iterations` value always wins, even below the derived value, and the seed warns when it leaves no room past depth 1.
- Iteration time varies by executor and model. A measured fan-out run took 0.5 to 5 minutes an iteration and committed reviews 1.5 to 3.7 minutes, so a 24-iteration review on the slowest of those can reach `maxDurationMinutes` (120) before its iteration cap.

#### Stop behavior

- A review stop candidate becomes another iteration while nodes stay open.
- The `frontierOpen` veto applies to the review stop candidates, including `all_dimensions_clean` and the composite stop, after the minIterations floor.
- Under expansive depth the stuck count is the active node's own, and a bound pass that recorded a new finding is progress whatever its ratio.
- A node closed `exhausted` or `blocked` short of its universe files blocked debt, so the verdict reads CONDITIONAL while `candidateCoverageGate` does not hold the stop on that debt.
- Once every node is closed and at least one was answered, a run that forms no other stop candidate gets `frontier_drained`, which the legal-stop gates still decide.

#### Dashboard

- An expansive run adds a `## 10B. FRONTIER` section to its review dashboard, and a default run renders no such section.
- The section reports the frontier size by status, the pruned count, the revisits that covered no new dimension, each budget band's spent and allotted iterations, and the active node with its next dimension.
- It also has one `Follow-up` line for each node closed `exhausted` or `blocked`, with the node's reason, scope and next uncovered dimension.
- It shows `Follow-up review work: none` when no node closed that way.
- The review report's Deferred Items section lists the same nodes as follow-up review work, read from `frontier.nodes` in the findings registry.
- A report whose registry has no frontier adds nothing there.

#### Pivot

- The divergent review pivot runs only once the frontier is terminal.
- It seeds only from nodes closed `exhausted` or `blocked`.
- An accepted candidate becomes the next review direction through `restoredFocus`.

#### Fan-out

- Fan-out lineages receive a share of the seeded nodes.
- `runtime/scripts/fanout-merge.cjs` returns the merged review frontier and runs the review fan-in guard over the recorded partition.
- A recorded partition with at least one dealt node builds the merged frontier even when no review lineage reports one, so a lost node still surfaces.
- Each fan-out CLI lineage keeps its coverage graph in `graph-db/` inside its own directory. `fanout-run.cjs` exports `DEEP_LOOP_COVERAGE_DB_DIR` to it, so the graph steps stay inside the lineage write surface instead of the shared runtime database.

### Limits

- `--frontier-max-depth=N` and `--frontier-max-nodes=N` are refused on a fan-out config.
- An `abstained` node is terminal but never seeds the pivot. The pivot writes no frontier node.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/review.md` | Document | The `--depth-mode`, `--frontier-max-depth` and `--frontier-max-nodes` flag rows. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | The `depth_mode` input, the frontier seed step and the config keys. |
| `.skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json` | Config | `antiConvergence.depthMode`, the `expansiveDepth` block and the locked `depthMode` field. |
| `.skilled/skills/system-deep-loop/runtime/scripts/frontier-admit.cjs` | Code | Admits review proposals as node-store rows. The reducer files the nodes it leaves open as `searchDebt`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Code | Reads the review frontier, the close rule and the per-node dimension cover. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | Applies the frontier-open veto to review stop candidates. |
| `.skilled/skills/system-deep-loop/deep-review/scripts/divergent-review-pivot.ts` | Code | Pivots only once the frontier is terminal. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Code | Returns the merged review frontier and runs the fan-in guard. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Code | Deals the open seed nodes round-robin, sizes each lineage budget from its share and exports `DEEP_LOOP_COVERAGE_DB_DIR` to a CLI lineage. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/frontier-admit-review.vitest.ts` | Test | Review admission into the node store. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Test | The review frontier projection, the dashboard frontier section, the band budget close, its roll-down and the torn-row warning. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/expansive-depth-flag-and-default-identity.md` | Playbook | DRV-076: the flag defaults to `default` and a default run matches the baseline. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/initialization-and-state-setup/expansive-seed-writes-depth-one-nodes.md` | Playbook | DRV-077: the seed writes depth-1 sub-target nodes. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-admission-prunes-with-reasons.md` | Playbook | DRV-078: admission prunes a proposal with its reason. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-focus-and-node-dimension-coverage.md` | Playbook | DRV-079: the frontier focus and per-node dimension coverage. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/frontier-open-veto-holds-review-stop.md` | Playbook | DRV-080: an open frontier node holds a review stop. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/review-pivot-gates-on-terminal-frontier.md` | Playbook | DRV-081: the review pivot waits for a terminal frontier. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/fanout/fanout-frontier-partition-round-robin.md` | Playbook | DRV-082: a review fan-out deals seeded nodes round-robin. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/frontier-drained-stops-review.md` | Playbook | DRV-083: a drained frontier forms the `frontier_drained` stop. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/live-expansive-review-two-node-frontier.md` | Playbook | Scenario that names this feature |

### Related

- [Convergence check](#convergence-check)
- [Fan-out loop dispatch](features--run-flow.md#fan-out-loop-dispatch)
