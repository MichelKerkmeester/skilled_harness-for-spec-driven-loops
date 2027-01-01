---
title: "system-deep-loop: Deep-loop mode routing"
description: "Feature catalog for the deep-loop mode routing category of the system-deep-loop skill."
version: 1.0.9.0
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

# system-deep-loop: Deep-loop mode routing

[All features](feature-catalog.md) · [Registry-Driven Deep-Loop Mode Classification](#registry-driven-deep-loop-mode-classification) · [Loop Mode (/deep:loop)](#loop-mode-deeploop) · [Depth mode flag (--depth-mode)](#depth-mode-flag---depth-mode) · [Completed-run extension flags (--extend, --extend-minutes)](#completed-run-extension-flags---extend---extend-minutes) · [Fan-Out Write Containment](#fan-out-write-containment) · [Compiled Routing And Legacy Fallback](#compiled-routing-and-legacy-fallback)

---

## Registry-Driven Deep-Loop Mode Classification

Use this to see how the hub turns a deep-loop request into a packet. `mode-registry.json` is the single source of truth for the three `workflowMode` packets. The hub classifies the intent, resolves the mode through the registry and loads `registry[mode].packet`, without re-deriving the mapping or holding per-mode logic itself.

### How it works

#### Three-Tier Discriminator

- Every packet carries `workflowMode`, the public mode key: `research`, `review` or `loop`.
- Every packet carries `runtimeLoopType`, the graph-backed convergence key consumed by `runtime/scripts/convergence.cjs` for research and review. It is null for loop.
- Every packet carries `backendKind`: `runtime-loop-type` for research and review, and `custom` for loop.
- Research and review use `backendKind: runtime-loop-type`. The loop mode uses `backendKind: custom` with `runtimeLoopType: null`, because its packet-owned `loop.cjs` runner does the work instead of `runtime/`.

#### Intent Classification

- The advisor routes any deep-loop query to the single identity `system-deep-loop`. The hub then classifies intent to a `workflowMode`, and a mode hint like `"research: ..."` overrides it.
- The hub guards `mode-registry.json` and loads the resolved packet.
- A second-layer surface router at the root `ROUTER.md` maps a resolved mode's intent to packet-qualified child leaves for router-replay benchmarking. It mirrors the equivalent surfaces in `sk-prompt` and `sk-code`. It never re-decides the mode and is not itself a runtime discovery surface.

#### Command Surfaces

- The `/deep:*` commands and native agent types are complementary surfaces that reach the same packets through their own static routers or agent definitions.
- Each command keeps its routing hardcoded, and a drift guard holds it equal to the registry projection.

### Limits

- The hub omits `discover_markdown_resources` and never selects hub-level `references/<key>/` or `assets/<key>/` resources by runtime key.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/SKILL.md` | Document | States the registry-driven classification contract and names the three discriminator keys as terms. |
| `.skilled/skills/system-deep-loop/mode-registry.json` | Config | Declarative registry for all three `workflowMode` packets. |
| `.skilled/skills/system-deep-loop/ROUTER.md` | Document | Second-layer intent-to-leaf mapping consumed by router-replay benchmarking and the three-tier discriminator section with its never-infer rule. |
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Test | Structural hub conformance, including the tool-surface-union invariant this hub's broad `allowed-tools` grant satisfies. |

### Related

- [Compiled Routing And Legacy Fallback](#compiled-routing-and-legacy-fallback) is the opt-in compiled-routing layer that resolves ahead of this registry-driven classification when enabled.

---

## Loop Mode (/deep:loop)

Use this to run a bounded, verified loop of work. The /deep:loop command routes the loop to a packet-owned contract and runner. The mode keeps the `Loop:` decision in `goal.md`, the item table in `loop.md` and the append-only `loop-state.jsonl` log beside the packet that owns the work.

### How it works

#### The Contract

- The loop contract defines a `Loop:` decision in `goal.md` and a six-column table in `loop.md`.
- A loop can be a list, a rotation across declared areas or a graph with dependency edges.
- Each decision also states a cap and a no-progress exit.

#### The Runner

- The `loop.cjs` runner provides `check`, `next`, `record`, `status` and `rebind`.
- It validates the contract before every command and returns ready work.
- It requires a verification command and zero exit for verified records, appends accepted records to `loop-state.jsonl` and reports the stop value.
- `status` also lists `open_items` and `findings`.
- `rebind` records a new contract digest after an intended edit to `goal.md` or `loop.md`.
- The assistant dispatches ready items and runs their verification commands. The runner itself checks the contract and reports progress without dispatching assistants or running verification commands.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/loop.md` | Document | Routes `/deep:loop` to the bounded loop workflow. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Owns the dispatch, verification and stop steps the command runs. |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Document | Defines how the assistant builds and runs the loop. |
| `.skilled/skills/system-deep-loop/deep-loop/ROUTER.md` | Document | Resolves which packet references load for a loop request. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Defines the goal row, item table, state records, runner commands and stop conditions. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Checks contracts and implements ready-item, record and status behavior. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers loop shapes, runner commands, verification guards and stop values. |
| [check-contract-shape.md](../../manual-testing-playbook/loop-mode/check-contract-shape.md) | Playbook | Checks valid rotation and invalid list contracts. |
| [single-writer-next.md](../../manual-testing-playbook/loop-mode/single-writer-next.md) | Playbook | Checks that next returns one ready mutating item. |
| [verified-record-guard.md](../../manual-testing-playbook/loop-mode/verified-record-guard.md) | Playbook | Checks verified-record requirements and unchanged state after refusal. |
| [rotation-stop-status.md](../../manual-testing-playbook/loop-mode/rotation-stop-status.md) | Playbook | Checks done and no-progress rotation status. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/verify-swap-needs-rebind.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/regular-state-file-guard.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/rebind-edited-contract.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/prompt-self-improvement-graph-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/migration-diamond-graph-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/feature-build-graph-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/doc-alignment-graph-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/blocked-graph-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-verified-guard.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-unknown-flag.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/next-single-writer.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/protected-file-change-refused.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/goal-lint-loop-cap.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/check-contract-shapes.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/always-true-verify-refused.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/confirm-setup-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/changed-contract-refusal-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-missing-situation-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/advisor-loop-offer-conversation.md` | Playbook | Scenario that names this feature |

### Related

- [Loop Contract](../../deep-loop/references/loop-contract.md) covers packet files, runner commands and stop conditions.
- [Manual Testing Playbook](../../manual-testing-playbook/manual-testing-playbook.md) holds operator scenarios for the loop runner.

---

## Depth mode flag (--depth-mode)

Use this when a research or review run needs more depth than the default. `--depth-mode` is a command-level option on `/deep:research` and `/deep:review` that takes `default` or `expansive`. The flag is not part of `mode-registry.json`, so the hub classifies a request into the same workflow mode with or without it.

### How it works

#### Classification Is Unchanged

- `mode-registry.json` carries the `workflowMode`, `runtimeLoopType` and `backendKind` discriminator for `research` and `review`, and it has no depth field. Routing resolves the same packet whether the flag is present or not.
- The behavior the flag turns on lives in the research and review packets.

#### Flag Routing

- The command workflow reads `--depth-mode` and binds it as `depth_mode`. The runtime acts only on the value `expansive`.
- `runtime/scripts/convergence.cjs` adds `depthMode` to its stop-decision config only when the value is `expansive`.
- `runtime/scripts/fanout-run.cjs` passes `depthMode` to fan-out lineages only when the value is `expansive`. A default run carries no depth key in either place.
- The same workflow reads `--frontier-max-depth` and `--frontier-max-nodes` as `frontier_max_depth` and `frontier_max_nodes`.
- Two companion flags set the caps when the config is created: `--frontier-max-depth=N` writes `expansiveDepth.maxDepth` and `--frontier-max-nodes=N` writes `expansiveDepth.maxFrontierNodes`. Both take a positive integer and need `--depth-mode=expansive` on a single-executor run.

#### Frontier Caps And Budget

- Admission caps the live frontier at half of `maxIterations`, or at `expansiveDepth.maxFrontierNodes` when the config sets it, and falls back to 10 when no config exists yet, as for a fan-out parent's seed.
- The seed pass is exempt from that cap, but every seeded node counts toward it afterwards, so a defaulted budget is sized from the seed: `min(24, max(loop default, 2 × c × (S + maxDepth − 1)))` for S seeded depth-1 nodes.
- c is 1 for research. For review it is the four canonical dimensions less traceability when the configured `reviewDimensions` list leaves it out, plus each custom name, each counted once.
- A fan-out lineage with no matrix `iterations` value is sized from its own seed share, with c fixed at the canonical four for review and maxDepth at its default of 3, since a lineage reviews only those.
- A run or fan-out lineage with no seeded node keeps its loop default.
- An explicit `--max-iterations` always wins, even below the derived value.
- Under expansive depth, `step_frontier_scope` records the touched files of a commit-range review target in `reviewScopeFiles` before admission, and every word of a proposal scope entry must lie inside the target.

#### Packet Behavior

- The expansive behavior is documented in the packet catalogs: [expansive depth mode for research](../../deep-research/references/feature-catalog/features--convergence.md#expansive-depth-mode---depth-modeexpansive) and [expansive depth mode for review](../../deep-review/references/feature-catalog/features--depth-and-convergence.md#expansive-depth-mode---depth-modeexpansive).

### Limits

- A value that is not a positive integer fails as `Usage error (frontier-cap-value)`.
- A cap value without expansive depth fails as `Usage error (frontier-cap-without-expansive)`.
- Either cap flag on a fan-out config fails as `Usage error (frontier-caps-with-fanout)`, because each lineage writes its own config.
- All three refuse before any lineage spawns or state changes.
- A resume or `--extend` run creates no config, so the flags have no effect there.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/mode-registry.json` | Config | Holds the discriminator for `research` and `review`, with no depth field. |
| `.skilled/commands/deep/research.md` | Document | The `--depth-mode`, `--frontier-max-depth` and `--frontier-max-nodes` flag rows for research. |
| `.skilled/commands/deep/review.md` | Document | The `--depth-mode`, `--frontier-max-depth` and `--frontier-max-nodes` flag rows for review. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | Adds `depthMode` to the stop-decision config only when expansive. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Code | Under expansive depth, passes `depthMode` to lineages, deals the seeded nodes round-robin and records the partition. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Code | Merges the lineage frontiers and runs the partition guard over the recorded deal. |
| `.skilled/skills/system-deep-loop/runtime/scripts/frontier-admit.cjs` | Code | Owns the node store and the seed, admit, close, block, graph and budget calls the flag turns on. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Code | Projects `registry.frontier`, the input the review stop veto reads. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Projects `registry.frontier` for research. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Binds `depth_mode` and the two frontier cap inputs and owns `step_frontier_seed` and `step_frontier_admit` for research. It also checks the cap values and ownership. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | Binds `depth_mode` and the two frontier cap inputs and owns `step_frontier_seed` and `step_frontier_admit` for review. It also checks the cap values and ownership. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/expansive-depth-flag-and-default-identity.md` | Playbook | DR-068: the flag defaults to `default`, and a default run matches the baseline once the golden test strips the expansive-only persona paragraph from a fan-out CLI lineage prompt. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/expansive-seed-writes-depth-one-nodes.md` | Playbook | DR-069: the seed writes depth-1 nodes before iteration 1. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-admission-prunes-with-reasons.md` | Playbook | DR-070: admission prunes with a named reason. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-focus-picks-shallowest-open-node.md` | Playbook | DR-071: Next Focus picks the shallowest open node. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/frontier-open-veto-holds-soft-stop.md` | Playbook | DR-072: the `frontierOpen` veto holds a soft stop. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/fanout/fanout-frontier-partition-round-robin.md` | Playbook | DR-073: fan-out deals the seeded nodes round-robin. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/expansive-depth-flag-and-default-identity.md` | Playbook | DRV-076: the review flag defaults to `default`, and a default run matches the baseline once the golden test strips the expansive-only persona paragraph from a fan-out CLI lineage prompt. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/initialization-and-state-setup/expansive-seed-writes-depth-one-nodes.md` | Playbook | DRV-077: the review seed writes depth-1 sub-target nodes. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-admission-prunes-with-reasons.md` | Playbook | DRV-078: review admission prunes with a named reason. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/frontier-focus-and-node-dimension-coverage.md` | Playbook | DRV-079: focus and per-node dimension coverage. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/frontier-open-veto-holds-review-stop.md` | Playbook | DRV-080: the veto holds a review stop. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/review-pivot-gates-on-terminal-frontier.md` | Playbook | DRV-081: the review pivot waits for a terminal frontier. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/fanout/fanout-frontier-partition-round-robin.md` | Playbook | DRV-082: review fan-out deals the seeded nodes round-robin. |

### Related

- [Registry-Driven Deep-Loop Mode Classification](#registry-driven-deep-loop-mode-classification) covers the mode classification this flag leaves unchanged.

---

## Completed-run extension flags (--extend, --extend-minutes)

Use this to continue a completed research or review run. `--extend=N` and `--extend-minutes=M` are command-level options on `/deep:research` and `/deep:review` that reopen a completed single-executor run in place. Neither flag changes the registry-driven `workflowMode`, `runtimeLoopType` and `backendKind` classification.

### How it works

#### Classification Is Unchanged

- `mode-registry.json` carries the `workflowMode`, `runtimeLoopType` and `backendKind` discriminator for `research` and `review`, and it has no extension field. Routing resolves the same packet whether the flags are present or not.
- The extension behavior lives in the research and review packets.

#### Flag Routing

- The command workflow binds `--extend=N` as `extend` with lineage mode `completed-continue`, and `--extend-minutes=M` as `extend_minutes`.
- Both take positive integers, and `--extend-minutes` is valid only with `--extend`.
- `--extend-minutes=M` adds minutes to the later of that run's duration budget and the time already elapsed since createdAt.
- The extension step sets `maxIterations` to the iterations run so far plus N and keeps the session and generation.

#### Packet Behavior

- The extension behavior is documented in the packet catalogs: [completed-run extension for research](../../deep-research/references/feature-catalog/features--loop-lifecycle.md#completed-run-extension---extend) and [completed-run extension for review](../../deep-review/references/feature-catalog/features--run-flow.md#completed-run-extension---extend).

### Limits

- A config with fan-out executors is refused before any lineage spawns.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/mode-registry.json` | Config | Holds the discriminator for `research` and `review`, with no extension field. |
| `.skilled/commands/deep/research.md` | Document | The `--extend` and `--extend-minutes` flag rows for research. |
| `.skilled/commands/deep/review.md` | Document | The `--extend` and `--extend-minutes` flag rows for review. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | `step_reject_extend_with_fanout` and `step_extend_completed_run` for research. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | `step_reject_extend_with_fanout` and `step_extend_completed_run` for review. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/extend-completed-research-run.md` | Playbook | DR-065: `--extend=N` on a completed research run. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/extend-completed-review-run.md` | Playbook | DRV-070: `--extend=N` on a completed review run. |

### Related

- [Registry-Driven Deep-Loop Mode Classification](#registry-driven-deep-loop-mode-classification) covers the mode classification these flags leave unchanged.
- [Depth mode flag (--depth-mode)](#depth-mode-flag---depth-mode) is the companion flag for run depth.

---

## Fan-Out Write Containment

Use this to keep a dispatched fan-out lane's writes inside its own directory on a shared checkout. A dispatched leaf is told to write only inside its lineage directory, but that boundary is carried in its prompt, not enforced by its sandbox. Containment makes the boundary structural: after a dispatch it diffs the working tree and reports what landed outside.

### How it works

#### Detection

- The guard compares the tree before and after a dispatch, subtracting paths that were already dirty so unrelated in-flight work is never counted against the lane.
- The guard needs the lineage directory to sit inside the git worktree it diffs.
- A churn detector watches for a burst of newly dirty paths between heartbeats. One writer's ordinary edits come and go. A burst is a second writer, and once that is proven the run latches preservation even if restore was requested.

#### Findings And Remedies

- Every lane runs in the shared checkout, so the guard watches the checkout itself. An out-of-scope write stays on disk and is reported as an advisory or a violation.
- The tree records that a file changed, never who changed it, and on a shared checkout the honest answer is frequently a second session.
- Undoing an unattributable change therefore destroys a neighbour's work while the run reports success.
- Preservation is the default for that reason: the bytes stay, a copy is quarantined under the lineage directory and the lane settles as completed with an advisory rather than failed.
- Restoring returns a path to its pre-dispatch bytes rather than to HEAD, so work already in flight survives either way.

#### Contested Paths

- A path that was already dirty before the dispatch and changed again during it has a second writer on record, because someone was editing it before the lane started.
- Its new bytes cannot be told from that editor's next save, so the path is not filed under the lane at all.
- Under the default remedy the guard reports it as contested: a `containment_contested` ledger event and a `containmentContested` field on the lineage output carry the paths and a note saying that the tree shows the bytes changed, not who wrote them.
- No quarantine copy, patch or revert is made, the file stays where it is and its pre-dispatch bytes remain in the baseline capture.
- The trade-off is stated, not hidden: a lane write to a file an operator already had open is reported only as contested.
- A path the lane itself quarantined on an earlier pass stays the lane's, and restore keeps the single-owner reading.
- A brand-new file a second session creates mid-run cannot be told apart this way and is still reported as a preserved advisory.

#### Copies And Baseline

- A copy is never replaced. A retried lane takes its snapshot over the copies its earlier attempt left, and by then the file may hold what that attempt wrote.
- When the bytes at a path differ from the copy, the new ones go to `.later/<n>/` in the same folder, so each attempt restores from what it saw and the operator's first text stays.
- A lane with such a folder always keeps its copies.
- When a lane passes and no attempt of it was reported as a finding, an advisory or a contested path, the runner compares its `containment/baseline` folder with the tree at close.
- It removes the folder when every copy has the same bytes and the same kind at the same path.
- A failed, stopped or reported lane keeps the folder, and so does a lane whose check lost to a held git lock, because that check read nothing.
- The comparison is needed because the guard reads git status before and after.
- A lane that restores the committed text of a file the operator had changed, or commits over it, leaves a clean status and no report, and the copy is then the only one left.
- The comparison may take two seconds per lane, and past that the copies stay.
- Whenever they stay for a reason found here, or because the removal failed, the ledger gets one `containment_baseline_kept` warning with the reason and the lane still passes.

### Limits

- When the repository is a worktree but the lineage directory lies outside it, the before-dispatch snapshot refuses with `artifact scope <dir> is outside the git worktree — containment cannot be enforced`, so no lane is spawned whose writes could never be checked.
- When there is no worktree at all, because git is unavailable or the repository root is not inside one, both checks are a no-op.
- Restoring is opt-in per run and safe only where one operator owns the checkout.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/lib/deep-loop/write-containment.ts` | Code | Detection, the preserve and restore remedies and the quarantine writer |
| `runtime/scripts/fanout-run.cjs` | Code | Wiring, the churn detector and the per-run flags |
| `runtime/tests/unit/write-containment.vitest.ts` | Test | Automated coverage of detection, the remedies and the quarantine writer |
| `runtime/tests/unit/fanout-run.vitest.ts` | Test | Automated coverage of the wiring, the churn detector and the per-run flags |
| `manual-testing-playbook/write-containment/shared-checkout-run.md` | Playbook | `WC-001`: a genuinely concurrent second writer on a shared checkout, the behavior that only appears outside a fixture |

### Related

- [Manual Testing Playbook](../../manual-testing-playbook/manual-testing-playbook.md) holds the operator scenarios for the containment guard.

---

## Compiled Routing And Legacy Fallback

Use this to see how the hub resolves a mode before the registry-driven classification runs. `system-deep-loop`'s `ROUTER.md` carries a default-on, flag-gated, additive directive that asks the compiled per-hub router contract to resolve the mode first.

**Example:** `node .skilled/bin/compiled-route-status.cjs --hub system-deep-loop`

### How it works

#### Resolution Order

- By default, and always when `SPECKIT_COMPILED_ROUTING=1`, the directive shells out to `node .skilled/bin/compiled-route.cjs --hub system-deep-loop --prompt-file <task-file>` before running the registry-driven routing. Write the task there with your file tool, never a heredoc.
- The front door is a thin, promoted delegate. It resolves `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` and calls `resolveRoute(hubId, taskText)`, which authorizes a compiled decision only when BOTH the tri-state runtime flag permits it AND `system-deep-loop`'s promoted activation manifest (`.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-deep-loop/manifest.json`) reports `servingAuthority: "compiled"`.
- Any other combination, or any error while resolving, prints the legacy sentinel `{"servingAuthority":"legacy"}` and `system-deep-loop` routes unchanged.
- The compiled front door resolves and `system-deep-loop` follows the returned decision directly. The promoted manifest already reports `servingAuthority: "compiled"` and `shadowOnly: false`.
- `system-deep-loop` is a member of the per-hub default-on cohort, so with the flag unset compiled routing serves by default, and `SPECKIT_COMPILED_ROUTING=0` is the only way to withhold it.
- Compiled routing is verified byte-identical to legacy on every scenario (`compiledRouting.subVerdict: 'compiled-serving'`), so this is a transparent implementation swap, not a behavior change.

#### Tri-State Flag

- `SPECKIT_COMPILED_ROUTING` is tri-state, parsed identically by the resolver and by the advisor-side consumption path.
- Both sides read one per-hub default-on cohort from the same hub registry, `.skilled/bin/lib/compiled-routing/hub-registry.json`. `system-deep-loop`, like all seven eligible hubs, is a member of the resolver's cohort, so its hub-routing directive resolves to compiled serving when the flag is unset.
- The advisor-side `compiledRoute` enrichment cohort, read in `system-skilled-advisor/runtime/lib/compiled-routing-flag.ts`, comes from that same hub registry.
- `1` force-enables compiled resolution wherever the manifest also authorizes it.
- `SPECKIT_COMPILED_ROUTING_DEBUG` gates optional stderr-only breadcrumbs for a fallback decision and never changes the served outcome.

#### Outcome Handling

- A served compiled decision returns one of four actions: `route` (use the returned `targets`), `clarify` or `defer` (disambiguate before proceeding), or `reject` (refuse). The `system-deep-loop` directive follows it directly.
- A `route` decision may also carry `resources`, the files the `ROUTER.md` map picks for the prompt. Read those and skip `ROUTER.md`. Without the key, read `ROUTER.md`.
- The same decision, when returned inside `advisor_recommend`, is additionally attached to that recommendation's `compiledRoute` field and threaded into brief rendering as `metadata.compiledRouteSummary`. See [advisor_recommend Command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command) for the shared advisor-side consumption path.

#### Serving Status And Drift

- The status probe reports `system-deep-loop`'s current serving posture as one stable JSON record with a `causeCode`.
- `compiled-serving` when the flag permits, the manifest authorizes and the engine actually routes.
- `flag-off` or `legacy-authority` when the manifest is ready but the flag or manifest authority withholds it. This is expected drift, not breakage.
- `missing-manifest` when no promoted manifest exists.
- `engine-throw` when the flag and manifest both authorize compiled serving but the engine itself fails. This is a genuine break, distinct from expected drift.
- See [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) for the `SPECKIT_COMPILED_ROUTING` flag-governance entry.

### Limits

- `0`, `false`, or `off` is an explicit fleet-wide kill-switch that forces legacy regardless of manifest state. `SPECKIT_COMPILED_ROUTING=0` forces `system-deep-loop` and every eligible hub back to legacy `mode-registry.json` classification. Any other value fails closed to legacy.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/ROUTER.md` | Document | Carries the default-on compiled-routing directive `system-deep-loop` follows. `SKILL.md` points at it. |
| `.skilled/bin/compiled-route.cjs` | Code | Promoted CLI front door the directive shells out to. |
| `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` | Code | Tri-state flag parsing and the manifest serving-authority gate. |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-deep-loop/manifest.json` | Config | `system-deep-loop`'s promoted activation manifest (serving authority, shadow status, selected policy). |
| `.skilled/bin/compiled-route-status.cjs` | Code | Per-hub serving-status probe with a drift-vs-break `causeCode`. |
| `.skilled/bin/compiled-routing-foundation.vitest.ts` | Test | Resolver, tri-state flag and promoted-closure parity coverage. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compiled-routing-consumption.vitest.ts` | Test | Advisor-side attach/consume/invalidate coverage shared by every eligible hub. |

### Related

- [Registry-Driven Deep-Loop Mode Classification](#registry-driven-deep-loop-mode-classification) is the registry-driven routing this directive resolves ahead of.
- [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) covers `SPECKIT_COMPILED_ROUTING` governance (phased defaults, eligibility, serving status, drift, kill-switch).
- [advisor_recommend Command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command) shows how `advisor_recommend` attaches or omits `compiledRoute`.
