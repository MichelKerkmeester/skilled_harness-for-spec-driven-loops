---
title: "system-deep-loop: DEEP-LOOP MODE ROUTING"
description: "Feature catalog for the DEEP-LOOP MODE ROUTING category of the system-deep-loop skill."
version: 1.0.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "registry-driven deep-loop mode classification"
  - "system-deep-loop three-tier discriminator"
  - "workflowMode runtimeLoopType backendKind"
  - "system-deep-loop smart routing"
  - "Loop Mode (/deep:loop)"
  - "bounded verified loop"
  - "/deep:loop"
  - "loop contract and runner"
  - "--depth-mode"
  - "depth mode flag"
  - "expansive depth flag"
  - "deep loop depth mode"
  - "--extend"
  - "--extend-minutes"
  - "completed run extension flag"
  - "extend a completed deep loop run"
---

# system-deep-loop: DEEP-LOOP MODE ROUTING

## Registry-Driven Deep-Loop Mode Classification

**Registry-Driven Deep-Loop Mode Classification (system-deep-loop)**

`mode-registry.json` is the single source of truth for the hub's three `workflowMode` packets, each carrying a `workflowMode`/`runtimeLoopType`/`backendKind` three-tier discriminator.

`system-deep-loop` is a registry-driven, invokable hub. `mode-registry.json` is the single source of truth for its three `workflowMode` packets. The hub classifies a request, resolves the mode through the registry, and loads `registry[mode].packet` without re-deriving the mapping or holding per-mode logic itself.

The `/deep:*` commands and native agent types are complementary surfaces that reach the same packets through their own static routers or agent definitions. Each command keeps its routing hardcoded, and a drift guard holds it equal to the registry projection.

### How It Works

#### Three-Tier Discriminator

Every packet carries `workflowMode` (the public mode key: `research`, `review` or `loop`), `runtimeLoopType` (the graph-backed convergence key consumed by `runtime/scripts/convergence.cjs` for research and review, and null for loop), and `backendKind` (`runtime-loop-type` for research and review, and `custom` for loop).

#### Intent Classification, Not Keyed Resource Discovery

The advisor routes any deep-loop query to the single identity `system-deep-loop`; the hub then classifies intent to a `workflowMode` (a mode hint like `"research: ..."` overrides), guards `mode-registry.json`, and loads the resolved packet. It omits `discover_markdown_resources` and never selects hub-level `references/<key>/` or `assets/<key>/` resources by runtime key. A second-layer surface router at the root `ROUTER.md` (mirroring the equivalent surfaces in `sk-prompt` and `sk-code`) maps a resolved mode's intent to packet-qualified child leaves for router-replay benchmarking; it never re-decides the mode and is not itself a runtime discovery surface.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/SKILL.md` | Shared | States the registry-driven classification contract and names the three discriminator keys as terms. |
| `.skilled/skills/system-deep-loop/mode-registry.json` | Shared | Declarative registry for all three `workflowMode` packets. |
| `.skilled/skills/system-deep-loop/ROUTER.md` | Shared | Second-layer intent-to-leaf mapping consumed by router-replay benchmarking, and the three-tier discriminator section with its never-infer rule. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Automated test | Structural hub conformance, including the tool-surface-union invariant this hub's broad `allowed-tools` grant satisfies. |

### Related

- [Compiled Routing And Legacy Fallback](feature-catalog.md#compiled-routing-and-legacy-fallback) — the opt-in compiled-routing layer that resolves ahead of this registry-driven classification when enabled.

## Loop Mode (/deep:loop)

The /deep:loop command routes bounded, verified workflow loops to a packet-owned contract and runner.

The mode keeps its goal decision, ordered work table and append-only state log beside the packet that owns the work. Its runner checks the contract and reports progress without dispatching assistants or running verification commands.

### How It Works

The loop contract defines a `Loop:` decision in `goal.md` and a six-column table in `loop.md`. A loop can be a list, a rotation across declared areas or a graph with dependency edges. Each decision also states a cap and a no-progress exit.

The `loop.cjs` runner provides `check`, `next`, `record`, `status` and `rebind`. It validates the contract before every command, returns ready work, requires a verification command and zero exit for verified records, appends accepted records to `loop-state.jsonl` and reports the stop value. The assistant dispatches ready items and runs their verification commands. `status` also lists `open_items` and `findings`, and `rebind` records a new contract digest after an intended edit to `goal.md` or `loop.md`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/loop.md` | Command | Routes `/deep:loop` to the bounded loop workflow. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Owns the dispatch, verification and stop steps the command runs. |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Packet | Defines how the assistant builds and runs the loop. |
| `.skilled/skills/system-deep-loop/deep-loop/ROUTER.md` | Packet | Resolves which packet references load for a loop request. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Defines the goal row, item table, state records, runner commands and stop conditions. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Checks contracts and implements ready-item, record and status behavior. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers loop shapes, runner commands, verification guards and stop values. |
| [check-contract-shape.md](../../manual-testing-playbook/loop-mode/check-contract-shape.md) | Manual playbook | Checks valid rotation and invalid list contracts. |
| [single-writer-next.md](../../manual-testing-playbook/loop-mode/single-writer-next.md) | Manual playbook | Checks that next returns one ready mutating item. |
| [verified-record-guard.md](../../manual-testing-playbook/loop-mode/verified-record-guard.md) | Manual playbook | Checks verified-record requirements and unchanged state after refusal. |
| [rotation-stop-status.md](../../manual-testing-playbook/loop-mode/rotation-stop-status.md) | Manual playbook | Checks done and no-progress rotation status. |

### Related

- [Loop Contract](../../deep-loop/references/loop-contract.md) - packet files, runner commands and stop conditions.
- [Manual Testing Playbook](../../manual-testing-playbook/manual-testing-playbook.md) - operator scenarios for the loop runner.

## Depth mode flag (--depth-mode)

The --depth-mode flag on /deep:research and /deep:review selects default or expansive depth, and leaves the registry-driven workflowMode, runtimeLoopType and backendKind classification unchanged.

`--depth-mode` is a command-level option on `/deep:research` and `/deep:review`. It takes `default` or `expansive`. The flag is not part of `mode-registry.json`, so the hub classifies a request into the same workflow mode with or without it. The behavior the flag turns on lives in the research and review packets. Admission caps the live frontier at half of `maxIterations`, or at `expansiveDepth.maxFrontierNodes` when the config sets it, and falls back to 10 when no config exists yet, as for a fan-out parent's seed. Two companion flags set those caps when the config is created: `--frontier-max-depth=N` writes `expansiveDepth.maxDepth` and `--frontier-max-nodes=N` writes `expansiveDepth.maxFrontierNodes`. Both take a positive integer and need `--depth-mode=expansive` on a single-executor run, and a fan-out run refuses either one because each lineage writes its own config. The seed pass is exempt from that cap, but every seeded node counts toward it afterwards, so a defaulted budget is sized from the seed: `min(24, max(loop default, 2 × c × (S + maxDepth − 1)))` for S seeded depth-1 nodes, with c 1 for research and, for review, the four canonical dimensions less traceability when the configured `reviewDimensions` list leaves it out, plus each custom name, each counted once. A fan-out lineage with no matrix `iterations` value is sized from its own seed share with c fixed at the canonical four for review and maxDepth at its default of 3, since a lineage reviews only those. A run or fan-out lineage with no seeded node keeps its loop default. An explicit `--max-iterations` always wins, even below the derived value. Under expansive depth, `step_frontier_scope` records the touched files of a commit-range review target in `reviewScopeFiles` before admission, and every word of a proposal scope entry must lie inside the target.

### How It Works

#### Hub Classification Unchanged

`mode-registry.json` carries the `workflowMode`, `runtimeLoopType` and `backendKind` discriminator for `research` and `review`, and it has no depth field. Routing resolves the same packet whether the flag is present or not.

#### Flag Routing

The command workflow reads `--depth-mode` and binds it as `depth_mode`. The runtime acts only on the value `expansive`. `runtime/scripts/convergence.cjs` adds `depthMode` to its stop-decision config only when the value is `expansive`, and `runtime/scripts/fanout-run.cjs` passes `depthMode` to fan-out lineages only when the value is `expansive`. A default run carries no depth key in either place.

The same workflow reads `--frontier-max-depth` and `--frontier-max-nodes` as `frontier_max_depth` and `frontier_max_nodes`. When it creates the config, it writes the first to `expansiveDepth.maxDepth` and the second to `expansiveDepth.maxFrontierNodes`. A value that is not a positive integer fails as `Usage error (frontier-cap-value)`, a value without expansive depth fails as `Usage error (frontier-cap-without-expansive)`, and either flag on a fan-out config fails as `Usage error (frontier-caps-with-fanout)`; all three refuse before any lineage spawns or state changes. A resume or `--extend` run creates no config, so the flags have no effect there.

#### Packet Behavior

The expansive behavior is documented in the packet catalogs: [expansive depth mode for research](../../deep-research/references/feature-catalog/features--convergence.md#expansive-depth-mode---depth-modeexpansive) and [expansive depth mode for review](../../deep-review/references/feature-catalog/features--depth-and-convergence.md#expansive-depth-mode---depth-modeexpansive).

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/mode-registry.json` | Registry | Holds the discriminator for `research` and `review`, with no depth field. |
| `.skilled/commands/deep/research.md` | Command doc | The `--depth-mode`, `--frontier-max-depth` and `--frontier-max-nodes` flag rows for research. |
| `.skilled/commands/deep/review.md` | Command doc | The `--depth-mode`, `--frontier-max-depth` and `--frontier-max-nodes` flag rows for review. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Script | Adds `depthMode` to the stop-decision config only when expansive. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Script | Under expansive depth, passes `depthMode` to lineages, deals the seeded nodes round-robin and records the partition. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Script | Merges the lineage frontiers and runs the partition guard over the recorded deal. |
| `.skilled/skills/system-deep-loop/runtime/scripts/frontier-admit.cjs` | Script | Owns the node store and the seed, admit, close, block, graph and budget calls the flag turns on. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Script | Projects `registry.frontier`, the input the review stop veto reads. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Script | Projects `registry.frontier` for research. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Binds `depth_mode` and the two frontier cap inputs, checks the cap values and ownership, and owns `step_frontier_seed` and `step_frontier_admit` for research. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Workflow | Binds `depth_mode` and the two frontier cap inputs, checks the cap values and ownership, and owns `step_frontier_seed` and `step_frontier_admit` for review. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/expansive-depth-flag-and-default-identity.md` | Manual playbook | DR-068: the flag defaults to `default`, and a default run matches the baseline once the golden test strips the expansive-only persona paragraph from a fan-out CLI lineage prompt. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/expansive-seed-writes-depth-one-nodes.md` | Manual playbook | DR-069: the seed writes depth-1 nodes before iteration 1. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-admission-prunes-with-reasons.md` | Manual playbook | DR-070: admission prunes with a named reason. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-focus-picks-shallowest-open-node.md` | Manual playbook | DR-071: Next Focus picks the shallowest open node. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/frontier-open-veto-holds-soft-stop.md` | Manual playbook | DR-072: the `frontierOpen` veto holds a soft stop. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/fanout/fanout-frontier-partition-round-robin.md` | Manual playbook | DR-073: fan-out deals the seeded nodes round-robin. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/expansive-depth-flag-and-default-identity.md` | Manual playbook | DRV-076: the review flag defaults to `default`, and a default run matches the baseline once the golden test strips the expansive-only persona paragraph from a fan-out CLI lineage prompt. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/initialization-and-state-setup/expansive-seed-writes-depth-one-nodes.md` | Manual playbook | DRV-077: the review seed writes depth-1 sub-target nodes. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-admission-prunes-with-reasons.md` | Manual playbook | DRV-078: review admission prunes with a named reason. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-focus-and-node-dimension-coverage.md` | Manual playbook | DRV-079: focus and per-node dimension coverage. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/frontier-open-veto-holds-review-stop.md` | Manual playbook | DRV-080: the veto holds a review stop. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/review-pivot-gates-on-terminal-frontier.md` | Manual playbook | DRV-081: the review pivot waits for a terminal frontier. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/fanout/fanout-frontier-partition-round-robin.md` | Manual playbook | DRV-082: review fan-out deals the seeded nodes round-robin. |

### Related

- [Registry-Driven Deep-Loop Mode Classification](#registry-driven-deep-loop-mode-classification) - Registry-driven mode classification

## Completed-run extension flags (--extend, --extend-minutes)

The --extend=N flag on /deep:research and /deep:review reopens a completed single-executor run in place, and --extend-minutes=M, valid only with --extend, adds minutes to the later of that run's duration budget and the time already elapsed since createdAt. Neither flag changes the registry-driven workflowMode, runtimeLoopType and backendKind classification.

`--extend=N` and `--extend-minutes=M` are command-level options on `/deep:research` and `/deep:review`. They reopen a completed run in place. The flags are not part of `mode-registry.json`, so the hub classifies a request into the same workflow mode with or without them. The extension behavior lives in the research and review packets.

### How It Works

#### Hub Classification Unchanged

`mode-registry.json` carries the `workflowMode`, `runtimeLoopType` and `backendKind` discriminator for `research` and `review`, and it has no extension field. Routing resolves the same packet whether the flags are present or not.

#### Flag Routing

The command workflow binds `--extend=N` as `extend` with lineage mode `completed-continue`, and `--extend-minutes=M` as `extend_minutes`. Both take positive integers, and `--extend-minutes` is valid only with `--extend`. The extension step sets `maxIterations` to the iterations run so far plus N and keeps the session and generation. A config with fan-out executors is refused before any lineage spawns.

#### Packet Behavior

The extension behavior is documented in the packet catalogs: [completed-run extension for research](../../deep-research/references/feature-catalog/features--loop-lifecycle.md#completed-run-extension---extend) and [completed-run extension for review](../../deep-review/references/feature-catalog/features--run-flow.md#completed-run-extension---extend).

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/mode-registry.json` | Registry | Holds the discriminator for `research` and `review`, with no extension field. |
| `.skilled/commands/deep/research.md` | Command doc | The `--extend` and `--extend-minutes` flag rows for research. |
| `.skilled/commands/deep/review.md` | Command doc | The `--extend` and `--extend-minutes` flag rows for review. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | `step_reject_extend_with_fanout` and `step_extend_completed_run` for research. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Workflow | `step_reject_extend_with_fanout` and `step_extend_completed_run` for review. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/extend-completed-research-run.md` | Manual playbook | DR-065: `--extend=N` on a completed research run. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/extend-completed-review-run.md` | Manual playbook | DRV-070: `--extend=N` on a completed review run. |

### Related

- [Registry-Driven Deep-Loop Mode Classification](#registry-driven-deep-loop-mode-classification) - Registry-driven mode classification
- [Depth mode flag (--depth-mode)](#depth-mode-flag---depth-mode) - Depth mode flag
