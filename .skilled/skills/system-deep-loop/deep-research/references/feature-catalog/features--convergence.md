---
title: "deep-research: Convergence"
description: "Feature catalog for the convergence category of the deep-research skill."
version: 1.14.12.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "three-signal model"
  - "rolling novelty MAD"
  - "stop vote signals"
  - "question coverage convergence"
  - "newInfoRatio weighted vote"
  - "anti-convergence floor"
  - "minIterations convergence"
  - "convergenceMode off"
  - "min_iterations_guard_pass"
  - "premature research stop guard"
  - "stuck detection"
  - "detect stuck loop"
  - "no-progress recovery"
  - "stuckCount threshold"
  - "research circling recovery"
  - "quality guards"
  - "premature stop prevention"
  - "legal-stop bundle"
  - "source diversity check"
  - "blocked-stop event"
  - "graph convergence"
  - "coverage-graph stop"
  - "graph_convergence event"
  - "graph-aware legal stop"
  - "edge density answer coverage"
  - "research divergent convergence"
  - "research pivot council"
  - "composite_converged pivot"
  - "all_questions_answered pivot"
  - "--depth-mode=expansive"
  - "expansive depth research"
  - "research frontier mode"
  - "frontier admission research"
---

# deep-research: Convergence

[All features](feature-catalog.md) · [Three-signal model](#three-signal-model) · [Anti-convergence floor](#anti-convergence-floor) · [Stuck detection](#stuck-detection) · [Quality guards](#quality-guards) · [Graph convergence](#graph-convergence) · [Divergent convergence mode](#divergent-convergence-mode) · [Expansive depth mode (--depth-mode=expansive)](#expansive-depth-mode---depth-modeexpansive)

---

## Three-signal model

Read this to understand when the loop decides it has gathered enough evidence. The model is the statistical core of the stop decision and weighs three signals into one vote.

### How it works

- The live algorithm starts with hard stops for `maxIterations` and all questions answered.
- If neither applies, it evaluates a weighted vote across the rolling average of recent `newInfoRatio` values, the MAD noise floor and question entropy coverage.
- The weights are `0.30`, `0.35` and `0.35`. A normalized stop score above `0.60` nominates STOP.
- The model judges diminishing returns without relying on a single novelty threshold.
- `thought` iterations are ignored for signal math and stuck detection because they add no external evidence.
- `insight` iterations keep low-ratio conceptual breakthroughs from being treated as dead time.
- Signal values can be written back into the iteration record under `convergenceSignals`, which gives the reducer and later analysis tools a stable machine-readable view of the vote.

### Limits

- A STOP nomination is not final. The legal-stop gates must also pass before the loop stops.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Document | Defines hard stops, weighted signals, the stop-score threshold and status handling. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Document | Defines the `convergenceSignals` payload written into iteration records. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Places the statistical vote inside the live loop order before guard evaluation. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/composite-convergence-stop-behavior.md` | Playbook | Verifies weighted convergence stop behavior. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/insight-status-prevents-false-stuck.md` | Playbook | Verifies that `insight` status prevents false stuck classification. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/thought-status-convergence-handling.md` | Playbook | Verifies that `thought` iterations are excluded from convergence math. |

### Related

- [Stuck detection](#stuck-detection)

---

## Anti-convergence floor

Use this to keep the loop from ending after a shallow early signal. It sets a minimum iteration floor that a convergence STOP must clear.

### How it works

- The config template defines `antiConvergence.minIterations` with a default of `3` and `antiConvergence.convergenceMode` with a default of `default`.
- The workflow writes those values into the config record and validates older or malformed configs at read time.
- It clamps the effective floor to the hard `maxIterations` cap when needed.
- During convergence checking, a STOP candidate is blocked while the completed iteration count is below the effective floor (`iterationCount < minIterations`).
- When the floor clears, the workflow emits `min_iterations_guard_pass`, keeping attribution separate from quality-guard events.

### Limits

- `convergenceMode: "off"` disables convergence-driven STOP. Max iterations, pause and other explicit halts stay active.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Config | Defines the anti-convergence defaults and locked config fields. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Writes the floor into the config and emits floor events. convergence.cjs enforces the floor before a STOP. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-convergence-floor.vitest.ts` | Test | Verifies config shape, floor behavior and backward-compatible missing-field handling. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/anti-convergence-floor.md` | Playbook | Verifies the operator-visible floor and `convergenceMode` contract. |

### Related

- [Three-signal model](#three-signal-model)
- [Quality guards](#quality-guards)

---

## Stuck detection

Use this when research circles without new findings. It counts consecutive no-progress runs and moves the loop into a recovery branch with a different angle.

### How it works

- convergence.cjs computes `stuckCount` from the JSONL history.
- It increments the counter when an evidence iteration's ratio falls below the configured convergence threshold.
- A self-reported `stuck` status is evidence-bearing but does not increment by itself.
- `insight` resets the counter because a conceptual breakthrough still counts as progress.
- `thought` is skipped because it is not evidence gathering.
- Under expansive depth with an active frontier node, the count reads only the passes bound to the node the reducer publishes as `registry.frontier.activeNodeId`. A default run keeps the run-wide count.
- When the counter reaches the configured threshold, the recovery protocol classifies the failure mode before changing direction.
- The classification labels the problem as shallow sources, contradictory evidence, topic too broad, repetitive findings or source exhaustion.
- That classification feeds one of the targeted recovery strategies, such as trying opposites, combining prior findings or auditing low-value iterations.
- If the recovery pass still fails to beat the threshold, the loop exits to synthesis with the remaining gaps documented.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Document | Defines stuck counting, failure-mode classification and recovery strategy selection. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Places stuck recovery in the live loop state machine. |
| `.skilled/agents/deep-research.md` | Document | Defines recovery-mode behavior for the iteration agent when the dispatcher marks a run as recovery. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/stuck-recovery-widens-focus-and-continues.md` | Playbook | Verifies that stuck recovery changes the approach and continues on renewed progress. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/insight-status-prevents-false-stuck.md` | Playbook | Verifies that `insight` resets the stuck counter. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/thought-status-convergence-handling.md` | Playbook | Verifies that `thought` does not increase the stuck counter. |

### Related

- [Three-signal model](#three-signal-model)
- [Quality guards](#quality-guards)

---

## Quality guards

Read this to know what must pass before research may stop. The guards sit after the convergence vote and before synthesis. They make sure a statistically quiet loop still has enough evidence quality and question coverage to stop safely.

### How it works

#### The legal-stop bundle

- The bundle is explicit. convergence.cjs checks that each key question has evidence-backed coverage.
- It also checks that research stayed aligned with the key question list in the latest iteration record.
- The bundle carries a reserved single-weak-source entry that reports `notEvaluated`.
- When the graph reads cleanly but holds no answered question, source diversity reports `insufficient` with `passed: false` instead of a pass.
- `notEvaluated` there means the graph read failed.

#### When a guard fails

- convergence.cjs reports the failed guard as `qualityGuardFailed` and names it in `stop_decision.blockedBy`.
- The workflow logs the failed guard names when it continues.
- A failed guard writes no `guard_violation` event.
- It returns BLOCKED and records the same `blocked_stop` row a graph `STOP_BLOCKED` records.
- convergence.cjs appends that event itself through the append gateway.
- The event carries gate results, blockers, recovery guidance, session identifier and generation, so the reducer and dashboard can show why the loop had to continue.

### Limits

- Only a guard whose status is `failed` blocks a stop. `insufficient` reports missing evidence without changing the decision.
- A stop is legal only when both the convergence gate and these guard checks pass together.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Document | Defines the legal-stop gate bundle and the source-diversity and focus-alignment rules. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Defines when the guards run and how blocked-stop events are persisted. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Runs convergence.cjs with `--record-blocked-stop` on a live run and persists `blocked_stop` events. A dry run passes `--read-only` instead, so it appends no blocked-stop row, persists no snapshot and writes no observability event. It also logs failed guard names. Confirm mode adds approval gates. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Surfaces blocked-stop history and recovery hints into strategy and dashboard outputs. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/quality-guard-source-diversity.md` | Playbook | Verifies the source-diversity guard blocking weakly sourced stops. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/quality-guard-focus-alignment.md` | Playbook | Verifies the focus-alignment guard catching drift from the original charter. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/quality-guard-no-single-weak-source.md` | Playbook | Verifies that tentative single-source answers cannot close the loop. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/convergence-passes-guard-fails-override.md` | Playbook | Verifies that a guard failure turns a stop nomination into BLOCKED and records the blocked_stop row. |

### Related

- [Stuck detection](#stuck-detection)
- [Graph convergence](#graph-convergence)

---

## Graph convergence

Read this to see how graph events change the stop decision. The loop can ask whether the question graph looks connected enough to stop, not only whether novelty is low.

### How it works

- It extends the default stop logic with structural evidence from coverage-graph nodes and edges.
- When iteration records carry `graphEvents`, or finding rows reach a run that has a question graph, the iteration graph upsert derives FINDING, SOURCE and CITES evidence plus an ANSWERS edge for each answered question that matches a QUESTION node.
- The workflow then runs convergence.cjs, which evaluates the coverage graph and computes the stop decision.
- The workflow writes a `graph_convergence` event into the JSONL log.
- The live graph signals include component count, isolated nodes, edge density and answer coverage.
- Those signals become part of the legal-stop evaluation instead of living only in notes.
- The reducer consumes the newest `graph_convergence` event and surfaces its verdict in the synchronized packet outputs.
- `findings-registry.json` stores graph score, decision and blockers. `deep-research-dashboard.md` renders those values for operators.

### Limits

- If no graph decision exists, convergence.cjs answers a non-terminal STOP candidate with CONTINUE and the reason detail `graphDecisionMissing`, and the reducer defaults those fields.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Document | Defines the graph-aware convergence model and graph-specific stop support signals. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Runs convergence.cjs and appends `graph_convergence` events. Confirm mode adds approval gates. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Reads the latest graph event and exposes graph score, decision and blockers. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | Produces the graph convergence verdict that the workflow records and the reducer consumes. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/graph-aware-stop.vitest.ts` | Test | Verifies graph convergence events reach the reducer and dashboard correctly. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/graph-convergence-signals.md` | Playbook | Verifies that graph convergence signals are derived and exposed correctly. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/graph-aware-stop-gate.md` | Playbook | Verifies graph-aware stop gates blocking or allowing synthesis. |

### Related

- [Quality guards](#quality-guards)

---

## Divergent convergence mode

Read this to understand the opt-in pivot mode. It changes what happens after an eligible legal STOP.

### How it works

- `convergenceMode: "divergent"` is an opt-in convergence-mode modifier. It keeps the normal research convergence and legal-stop checks, then changes only the handling of an eligible legal STOP.
- The workflow admits the exact reasons `composite_converged` and `all_questions_answered`.
- A successful pivot selects a new focus from persisted adjacent questions, contradiction or verification gaps, missing source classes, alternate evidence methods and independent finding checks.
- The shared adapter runs three native seats in one round.
- A first-attempt quorum miss gets a one-time quorum retry of the same three seats, so one pivot uses at most six seat outputs.
- The adapter persists the transaction under `<artifactRoot>/divergent/pivots/<pivotId>/council/**`, restores the selected focus and continues the loop.

### Limits

- `maxIterationsReached`, `blockedStop`, `stuckRecovery`, `minIterationsNotReached`, `error`, `manualStop`, `userPaused` and `maxDurationReached` do not pivot.
- Under `--depth-mode=expansive` the pivot is eligible only once the frontier holds no open or active node.
- A pivot failure follows the existing synthesis path.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Routes an eligible stop returned by convergence.cjs into native seat dispatch, continuation and fail-closed synthesis. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/divergent-research-pivot.ts` | Code | Builds bounded research candidates and the three research seat mandates. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/divergent-pivot.ts` | Code | Owns the mechanics-only pivot transaction, event vocabulary, quorum, agreement and artifact layout. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | Validates the four-value convergence-mode enum without translating STOP decisions. |
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Document | Defines the operator-facing convergence-mode and cost contract. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/divergent-convergence-mode.md` | Playbook | Verifies eligibility, hard boundaries, continuation and existing-mode isolation. |

### Related

- [Anti-convergence floor](#anti-convergence-floor)
- [Quality guards](#quality-guards)

---

## Expansive depth mode (--depth-mode=expansive)

Use this to run research that branches into a frontier of sub-questions instead of one flat list. It is opt in through `--depth-mode=expansive`.

### How it works

#### Seeding and admission

- `--depth-mode` takes `default` or `expansive`. A run without the flag is unchanged.
- `expansive` turns on a research frontier. The run seeds depth-one nodes from the topic before iteration 1.
- Each iteration's leaf `frontier_proposal` rows go through `runtime/scripts/frontier-admit.cjs`, which admits each proposal into the node store.
- Admission applies the relevance, dedupe, depth, fan-out, run-wide node cap, budget and cycle checks in that order.
- It records the name of the first failing check as the reason for each prune: `fanout` for a parent's children cap, `node-cap` for the run-wide cap.

#### Configuration

- `expansiveDepth` in `deep-research-config.json` sets `maxDepth` to 3 and `maxChildrenPerNode` to 6.
- It sets a 50/35/15 iteration budget across depths.
- It sets `maxFrontierNodes` to null, which admission resolves to half of `maxIterations` (10 when no config exists yet, as on a fan-out parent).
- `--frontier-max-depth=N` and `--frontier-max-nodes=N` set `maxDepth` and `maxFrontierNodes` when the config is created.
- Both take a positive integer. They need `--depth-mode=expansive` on a single-executor run and are refused on a fan-out config.
- The depth-1 seed answers only to the root-children cap, but every seed that is not pruned counts toward the run cap.
- When the cap is the seed option (`--max-iterations=seed`, or the seed answer to setup's cap question), the run sizes its budget from the seed.
- The budget is `min(24, max(10, 2 × (S + maxDepth − 1)))` iterations for S seeded depth-1 nodes, 16 at the full six seeds.
- On a single-executor run the seed step prints the derived budget.
- A fan-out parent seeds before its root config exists, so its seed step prints no whole-seed budget.
- The runner sizes each lineage from its own seed share and writes the largest lineage cap into the root config's `maxIterations`.
- It prints the run's budget table as one `[fanout-run] budget table:` line on stderr.
- The node cap stays half that budget, which leaves room for at least two nodes past depth 1.
- An explicit `--max-iterations`, marker, setup answer or fan-out matrix `iterations` value always wins, even below the derived value, and the seed warns when it leaves no room past depth 1.
- `antiConvergence.depthMode` defaults to `default`.
- The convergence script adds `depthMode` to its stop-decision config only when the value is `expansive`.

#### Frontier graph mirror

- After the iteration graph upsert, the workflow step `step_frontier_graph_upsert` in `deep-research.yaml` mirrors the frontier node store into the coverage graph, so traversal does not depend on the leaf emitting graph events.
- It runs `frontier-admit.cjs graph`, which writes `frontier-graph-events.json` from `buildFrontierGraphEvents`, and then `upsert.cjs --events` on that file.
- When the graph command reports zero nodes in its JSON result, the upsert is skipped.
- `buildFrontierGraphEvents` never writes a pruned node.
- A node that closed `exhausted`, `blocked` or `abstained` is re-kinded from QUESTION to a CLAIM with `verification_status: 'closed'`, so it stops lowering question coverage and source diversity, which both divide by every QUESTION node.
- Open, active and answered nodes stay QUESTION nodes.
- Every written node below depth 1 gets a DERIVED_FROM edge to its parent, closed CLAIMs included, unless that parent was pruned and so never written.
- A depth-1 node, whose parent is `root`, gets no edge.
- In a fan-out lineage the step writes to the lineage's own `graph-db/` store.
- A failure is logged as a `config_warning` event and the run continues, since the node store and registry stay authoritative.

#### Stop and next focus

- While a frontier node is open, a stop candidate, whether `all_questions_answered` or a composite convergence stop, becomes another iteration.
- Next Focus steers to the shallowest open node. A tie goes to the node with the fewest visits, then to the oldest, then to the lower node id.
- The focus reads `Frontier node <id> (depth N, scope S): <question>`.
- Stuck recovery closes the node the reducer publishes as `registry.frontier.activeNodeId`, and the stuck count reads only that node's passes.
- A fan-out lineage owns only its share of the frontier, so its topic questions never all close inside it.
- Once its share holds at least one answered node and none open or active, it forms the hard stop candidate `frontier_drained` instead of working nodes other lineages own.
- The floor, the quality guards and the graph decision still settle it.

#### Budget and dashboard

- The reducer splits `maxIterations` 50/35/15 across the depth bands.
- Once a band's visits reach its share, it closes the band's open and active nodes as `exhausted` with reason `budget`.
- A node already answered stays answered.
- Only an evidence-bearing record counts as a visit: `complete`, `insight`, `stuck` or a legacy row with no status.
- A `thought`, `error` or `timeout` record spends no band share, and the focus pick and the dashboard count visits the same way.
- A band's unspent share rolls down to the next band only once the band holds no open node, and it never rolls up.
- The dashboard adds a `## 6B. FRONTIER` section on an expansive run only: the frontier size by status, the pruned count, the revisits and each band's spent and allotted iterations.
- A store row that does not parse is skipped, and the reducer reports it on stderr and in the projection's `warnings` with its file and line.

#### Fan-out

- Fan-out lineages each receive a share of the seeded nodes.
- `runtime/scripts/fanout-run.cjs` passes `depthMode` to a lineage only when it is `expansive`.
- `runtime/scripts/fanout-merge.cjs` merges the lineage frontiers and runs a fan-in guard over the recorded partition.
- A recorded partition with at least one dealt node builds the merged frontier even when no lineage reports one, so a lost node still surfaces.

### Limits

- The iteration cap, consecutive failures, the anti-convergence floor, stuck recovery, pause, the max-duration stop, `--convergence-mode=off` and the max-iterations policy decide before the frontier veto, so the frontier never extends a run past them.
- A single-executor expansive run forms no `frontier_drained` candidate.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Document | The `--depth-mode`, `--frontier-max-depth` and `--frontier-max-nodes` flag rows. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | The `depth_mode` input, the preflight check, the config keys and the `step_frontier_graph_upsert` frontier graph mirror. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Config | `antiConvergence.depthMode` and the `expansiveDepth` block. |
| `.skilled/skills/system-deep-loop/runtime/scripts/frontier-admit.cjs` | Code | Seeds, admits and closes frontier nodes. Its `graph` command builds the frontier graph events through `buildFrontierGraphEvents`, its `block` command renders the FRONTIER prompt block and its `budget` command writes the derived seed budget into the mode config. |
| `.skilled/skills/system-deep-loop/runtime/scripts/upsert.cjs` | Code | Stores the frontier graph events in the coverage graph through `--events`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | Applies the frontier-open veto and passes `depthMode` into the stop-decision config when expansive. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Builds the opt-in `frontier` registry and the question close rule, closes a spent band's nodes, picks the frontier focus and renders the `6B. FRONTIER` dashboard section. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Code | Passes `depthMode` to lineages only when expansive. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Code | Merges the lineage frontiers and runs the partition guard. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/frontier-admit.vitest.ts` | Test | Admission, prune reasons and the close rule for the frontier writer. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts` | Test | The `frontierOpen` veto table and its precedence. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision-yaml-contract.vitest.ts` | Test | The `depth_mode` input and the depth-mode argument on the stop-decision call. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Test | The frontier projection, the band budget and its roll-down, the focus pick, the `6B. FRONTIER` section and the torn-row warning. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/research-depth-mode-golden.vitest.ts` | Test | A default run keeps its output. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Test | The round-robin deal, the per-lineage store and the seed-share lineage budget. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts` | Test | The merged frontier and the partition guard. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/expansive-depth-flag-and-default-identity.md` | Playbook | DR-068: the flag defaults to `default` and a default run matches the baseline. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/expansive-seed-writes-depth-one-nodes.md` | Playbook | DR-069: the seed writes depth-one nodes before iteration 1. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-admission-prunes-with-reasons.md` | Playbook | DR-070: admission prunes each proposal with its reason. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-focus-picks-shallowest-open-node.md` | Playbook | DR-071: Next Focus picks the shallowest open node. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/frontier-open-veto-holds-soft-stop.md` | Playbook | DR-072: an open frontier node turns a composite convergence stop into another iteration. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/fanout/fanout-frontier-partition-round-robin.md` | Playbook | DR-073: fan-out deals the seeded nodes round-robin. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-graph-mirror-closes-unanswered-nodes.md` | Playbook | DR-074: the graph mirror closes unanswered nodes as claims. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-band-budget-rolls-down.md` | Playbook | DR-075: a spent band closes its open nodes and an unspent share rolls down, never up. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-dashboard-section.md` | Playbook | DR-076: the `6B. FRONTIER` dashboard section appears on an expansive run only. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/live-expansive-research-two-node-frontier.md` | Playbook | Scenario that names this feature |

### Related

- [Divergent convergence mode](#divergent-convergence-mode)
- [Anti-convergence floor](#anti-convergence-floor)
