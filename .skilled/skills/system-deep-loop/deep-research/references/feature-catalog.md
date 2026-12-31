---
title: "deep-research: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the deep-research autonomous research loop."
version: 1.14.18.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "deep-research feature catalog"
---

# deep-research: Feature Catalog

This document combines the current feature inventory for the `deep-research` system into a single reference. The root catalog acts as the system-level directory. It summarizes the live loop lifecycle, packet state surfaces, convergence controls, and research outputs, then points to the category files that hold the deeper implementation and validation anchors.

## OVERVIEW

Use this catalog as the canonical inventory for the live `deep-research` feature surface. The numbered sections below group the system by capability area so readers can move from a top-level summary into category files without losing the implementation and validation context behind each loop behavior.

| Category | Coverage | Primary Runtime Surface |
|---|---:|---|
| Loop lifecycle | 11 features | [`.skilled/commands/deep/research.md`](../../../../commands/deep/research.md), the `deep-research.yaml` workflow across both execution modes, fan-out runtime primitives, operator controls |
| State management | 10 features | `research/deep-research-*.json`, `research/findings-registry.json`, reducer-owned strategy and dashboard surfaces |
| Convergence | 7 features | [`references/convergence/convergence.md`](convergence/convergence.md), workflow legal-stop gates, graph convergence hooks, minimum-iteration floor, divergent pivots |
| Research output | 2 features | the research synthesis under `research/`, iteration files, reducer-backed negative knowledge surfaces |

## LOOP LIFECYCLE

These entries cover the command-managed loop from spec-folder setup through final continuity save.

### Initialization

Sets up a research packet and locks the lineage contract before the first iteration runs.
Initialization classifies the packet as fresh, resume, completed-session, or invalid-state before writing anything. It then creates canonical `deep-research-*` artifacts, seeds the reducer-owned findings registry, validates the research charter sections, and exposes `new`, `resume`, `restart`, and `completed-continue` (set by `--extend=N`) as runtime-supported lineage modes.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#initialization)

### Iteration dispatch

Runs one fresh-context research cycle through the LEAF agent and reducer sync path.
The loop reads config, JSONL state, and strategy state, generates a compact state summary, checks the pause sentinel, and dispatches `../../../../agents/deep-research.md` for one iteration only. After the agent writes the iteration file and appends one JSONL line, the workflow runs the reducer to refresh `findings-registry.json`, the machine-owned strategy sections, and the dashboard.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#iteration-dispatch)

### Convergence check

Chooses whether the loop continues, enters stuck recovery, or reaches a legal stop.
The loop first applies hard stops and the three-signal `shouldContinue()` vote, then runs the legal-stop gate bundle and optional graph convergence check before accepting STOP. When a gate, the quality guard included, blocks a stop, convergence.cjs records a first-class `blocked_stop` event through the append gateway and the loop keeps running with an explicit recovery hint. A failed quality guard reports reasonDetail `qualityGuardFailed`.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#convergence-check)

### Synthesis

Consolidates the iteration trail into the canonical research document.
Synthesis owns the final `research/research.md` output. It reads all iteration files and the final strategy state, compiles the standard 17-section research document, adds the required `Eliminated Alternatives` table, marks the config status complete, and appends a `synthesis_complete` event to the JSONL log.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#synthesis)

### Memory save

Preserves the finished packet through the supported continuity save boundary.
The save phase calls `generate-context.js` with a JSON payload, the spec folder and `--full-auto`, and treats that command as the live continuity boundary. Manual authoring under `memory/` is explicitly disallowed, and the workflow expects the save step to refresh the support artifact after synthesis completes.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#memory-save)

### Fan-out loop dispatch

Opt-in fan-out dispatch layer: `step_resolve_artifact_root` artifact-dir override branch,
`step_fanout_spawn` (CLI pool only; a native lineage is refused), and `step_fanout_merge`
at the top of `phase_synthesis`. Single-executor path is byte-identical to pre-change
behavior.
Three new YAML steps gated on `config.fanout` presence. CLI lineages run via `fanout-run.cjs`
(pool-capped headless subprocesses). A lineage whose kind is `native` is refused before any
lineage spawns, because OpenCode 2 `run` cannot start the registered `deep/research` command
that adapter needed; `native` runs only as the single executor. `step_fanout_merge` produces
a consolidated `deep-research-findings-registry.json`
before `step_compile_research` runs. Command flags: `--executor` (repeatable), `--executors
<json>`, `--concurrency N`. Default policy: 0–1 executor, or an `--executors` matrix that expands to one lineage →
`config.executor`; two or more lineages or `count>1` → `config.fanout`. A direct runner
call that expands to one research or review lineage is refused with exit 3.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#fan-out-loop-dispatch)

### Run-now control

Consumes a one-shot sentinel to force the next iteration out of cadence.
`step_run_now_check` detects `{artifact_dir}/.deep-research-run-now` before dispatch, emits `run_now_requested`, checks pause precedence, and consumes the sentinel atomically when accepted. If the loop is paused, it emits `run_now_rejected` and leaves the sentinel present; if the operator recreates the sentinel mid-run, `step_run_now_restore_check` records `run_now_restored` for the next loop boundary.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#run-now-control)

### Per-iteration lineage context refresh

Refreshes the next prompt's context line from lineage-local state.
After iteration validation, reducer refresh, and graph upsert, the workflow reads the dashboard, findings registry and strategy file the reducer has just rewritten, and turns them into the context line for the next dispatch prompt. A missing or unreadable state file is advisory: the previous context line stands and the loop continues.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#per-iteration-lineage-context-refresh)

### Loop-wide dry-run

Previews workflow work while halting before mutation boundaries.
`--dry-run` is normalized as a workflow input, not a third execution mode. The workflow can perform safe setup, focus selection, prompt rendering and convergence reads, then emits `dry_run_halt` preview events before dispatch, state mutation, reducer refresh, child-spawn, memory, and other persistent side effects.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#loop-wide-dry-run)

### Resource Map Emission

Emits a convergence-time `resource-map.md` from research delta evidence with a clean opt-out path.
Synthesis turns citation evidence from converged delta files into a ten-category `resource-map.md`, grouped by category and annotated with per-file citation counts. The emitter is enabled by default through `config.resource_map.emit = true`, and the `--no-resource-map` flag disables the write cleanly for a run.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#resource-map-emission)

### Completed-run extension (--extend)

A completed deep-research run extends in place by N iterations under --extend=N, keeps its session identifier and generation, and records one run_extended event.
The run continues under lineage mode `completed-continue`, keeps the prior synthesis as a snapshot and takes `--extend-minutes=M` on the duration budget. Extension is refused with fan-out.

See [feature-catalog-loop-lifecycle.md](feature-catalog-loop-lifecycle.md#completed-run-extension---extend)

## STATE MANAGEMENT

These entries describe the packet files that carry continuity across fresh-context iterations. Strategy tracking also covers the reducer-owned findings registry that stays in sync with the iteration trail.

### JSONL state log

Acts as the append-only ledger for config, iteration, and lifecycle events.
`deep-research-state.jsonl` stores the config record, iteration records, and typed events such as `resumed`, `restarted`, `blocked_stop`, `graph_convergence`, and `synthesis_complete`. Iteration lines can carry `ruledOut`, `noveltyJustification`, `convergenceSignals`, `focusTrack`, `sourceStrength`, and `graphEvents`, and the reader contract explicitly tolerates malformed lines by skipping them with defaults.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#jsonl-state-log)

### Strategy tracking

Keeps the persistent research brain and the synchronized reducer surfaces aligned.
`deep-research-strategy.md` holds the readable packet state, while the reducer owns the machine-managed sections such as answered questions, worked and failed approaches, ruled-out directions, and next focus. The same reducer pass also refreshes `findings-registry.json` and `deep-research-dashboard.md`, so the strategy, registry, and dashboard stay aligned with the newest iteration and event trail.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#strategy-tracking)

### Config management

Defines the immutable loop contract, tunable thresholds, and runtime capability pointers.
`deep-research-config.json` is written at initialization and treated as read-only after that point. It records iteration budgets, convergence and stuck thresholds, lineage metadata, file protection rules, pause sentinel and reducer paths, and the runtime capability matrix paths that let the same skill describe OpenCode, Claude, and OpenCode mirrors without changing the packet contract.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#config-management)

### Injection inbox provenance

Adds `research/inbox.jsonl` as the canonical late-question injection surface.
The reducer reads append-only inbox records on every reduce step and carries `origin`, `source`, `injectedAtIteration`, and related provenance into the registry, strategy, and dashboard. Direct markdown edits to the key-question block remain compatible but are attributed as `legacy-import` so operators can distinguish supported injections from old-style edits.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#injection-inbox-provenance)

### Question conflict ownership

Records inbox and registry question disagreements as explicit conflict events.
Inbox rows are immutable input, the registry is canonical question state, and the reducer is the sole renderer of generated key-question markdown. When an injected row disagrees with an existing registry question, the reducer keeps the registry value, stores an operator-decision record, and surfaces `question_conflict` with both inbox and registry values.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#question-conflict-ownership)

### Rejected-pattern cache

Suppresses rejected candidates before they re-enter next-focus or recovery selection.
JSONL rejection events derive a bounded active cache with exact and category-compatible fuzzy matching. The reducer exposes rejected patterns and suppressed candidates, while the workflow checks those surfaces before selecting next-focus, recovery, or ideas-backed candidates. Removal and reset events can re-admit a previously rejected direction.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#rejected-pattern-cache)

### Ideas backlog lifecycle

Promotes recurring ideas through reducer-owned threshold and ranking rules.
Leaf agents may emit `idea_observed` only when idea capture is explicitly allowed. The reducer groups observations, promotes ideas after `minIdeaObservations`, ranks promoted ideas, and applies rejected-pattern suppression so rejected ideas do not return as future focus candidates until cleared.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#ideas-backlog-lifecycle)

### Dashboard sparkline trend

Renders dashboard sparklines for novelty and score history.
`renderSparkline()` turns reducer history into compact trend lines in the dashboard's `## 5. TREND` section. The reducer renders separate new-information and score sparklines and can emit `trend_flatline` as advisory evidence when recent history stops moving.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#dashboard-sparkline-trend)

### Next Focus free-text guard

Deep-research Next Focus skips answered questions and status sentences and reads the latest leaf's Recommended Next Focus, so free text cannot hijack the next focus.
The carried-forward question list drops answered keys and status sentences, and the focus reads the leaf's `Recommended Next Focus`.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#next-focus-free-text-guard)

### Findings gate and focusAlignment read leaf fields

The deep-research findings gate and the focusAlignment guard judge the leaf fields the projected state-log row keeps, so both checks fire on every default research run.
The findings gate reads the projected `findingsCount` and fails with `findings_not_enumerated` when nothing is enumerated. The `focusAlignment` guard judges only the latest record that carries both question lists, so a later aligned iteration clears one off-focus iteration.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#findings-gate-and-focusalignment-read-leaf-fields)

## CONVERGENCE

These entries cover the stop logic, recovery logic, guard rails, and graph-aware extension that control when research can end.

### Three-signal model

Uses statistical novelty and question coverage signals to nominate STOP or CONTINUE.
The live algorithm checks hard stops first, then computes a weighted vote from rolling average, MAD noise floor, and question entropy coverage. `thought` iterations are excluded from the signal math, `insight` iterations keep low-ratio breakthroughs from looking stuck, and a stop score above `0.60` only nominates STOP until the legal-stop gates also pass.

See [feature-catalog-convergence.md](feature-catalog-convergence.md#three-signal-model)

### Anti-convergence floor

Blocks convergence STOP until the configured minimum iteration floor clears.
The config template defines the anti-convergence defaults and the workflow reads them before accepting a convergence STOP. A STOP candidate is overridden while `iterationCount < minIterations`; when the floor clears, the workflow emits `min_iterations_guard_pass`. `convergenceMode: "off"` disables convergence STOP while preserving hard caps, pause, and halt behavior.

See [feature-catalog-convergence.md](feature-catalog-convergence.md#anti-convergence-floor)

### Stuck detection

Detects consecutive no-progress runs and switches the loop into recovery mode.
The loop increments `stuckCount` when an evidence iteration's ratio falls below the configured threshold, while `insight` resets the counter, `thought` is ignored as non-evidence and a self-reported `stuck` status is evidence-bearing but does not increment by itself. Under expansive depth with an active frontier node, the count reads only that node's passes. Once the threshold is reached, the recovery protocol classifies the failure mode, injects a targeted recovery prompt, and either resets the loop on renewed progress or exits to synthesis with gaps documented.

See [feature-catalog-convergence.md](feature-catalog-convergence.md#stuck-detection)

### Quality guards

Blocks weak or incomplete STOP decisions even after convergence math votes to stop.
The legal-stop bundle checks coverage, evidence density, and research quality before STOP becomes final. Current guard behavior requires source diversity and focus alignment between the answered questions and the key questions in the same iteration record. The bundle also carries a reserved single-weak-source entry that reports `notEvaluated`. A failed guard returns BLOCKED with reasonDetail `qualityGuardFailed` and records `blocked_stop`, as a graph `STOP_BLOCKED` does.

See [feature-catalog-convergence.md](feature-catalog-convergence.md#quality-guards)

### Graph convergence

Adds coverage-graph evidence to the stop decision when iterations emit graph events.
When `graphEvents` are present, or finding rows reach a run that has a question graph so the iteration graph upsert derives FINDING, SOURCE and CITES evidence from them, plus an ANSWERS edge for each answered question that matches a QUESTION node, the workflow runs convergence.cjs, appends a `graph_convergence` event, and folds graph score and blockers into the legal-stop gate path. The reducer surfaces the latest graph decision and blockers in `findings-registry.json` and `deep-research-dashboard.md`. Without a graph decision, a non-terminal STOP candidate continues with the reason detail `graphDecisionMissing`.

See [feature-catalog-convergence.md](feature-catalog-convergence.md#graph-convergence)

### Divergent convergence mode

Turns an eligible, legally converged research direction into a bounded scope-expansion pivot instead of immediate synthesis.
`convergenceMode: "divergent"` preserves the existing convergence computation and legal-stop gates. Only `composite_converged` and `all_questions_answered` STOP reasons enter a native one-round, three-seat Council transaction. The selected state-grounded candidate becomes the next focus; hard terminal reasons remain terminal, and pivot artifacts are isolated under the loop artifact root.

See [feature-catalog-convergence.md](feature-catalog-convergence.md#divergent-convergence-mode)

### Expansive depth mode (--depth-mode=expansive)

Opt-in --depth-mode=expansive on deep-research seeds depth-one frontier nodes from the topic, admits proposals under caps, and keeps a convergence stop open while frontier nodes stay open.
`default` is the value when the flag is absent and runs unchanged. `frontier-admit.cjs` admits proposals into the node store, and the iteration cap, consecutive failures, the floor, stuck recovery, pause, the max-duration stop, convergence off and the max-iterations policy decide before the frontier veto. A fan-out lineage whose frontier share has drained, with at least one node answered and none open or active, forms the hard stop candidate `frontier_drained`.

See [feature-catalog-convergence.md](feature-catalog-convergence.md#expansive-depth-mode---depth-modeexpansive)

## RESEARCH OUTPUT

These entries cover the canonical `research/research.md` surface and the negative-knowledge contract that keeps dead ends visible.

### Progressive synthesis

Keeps `research/research.md` live during the loop and reconciles it at the end.
`progressiveSynthesis` defaults to `true`, so the agent may create or extend `research/research.md` during each iteration while the workflow still owns the final cleanup pass. If the flag is disabled, iteration work leaves the file alone and the synthesis phase creates it from scratch, but in both cases `research/research.md` stays the canonical workflow-owned research output.

See [feature-catalog-research-output.md](feature-catalog-research-output.md#progressive-synthesis)

### Negative knowledge

Treats failed paths and ruled-out approaches as first-class research output.
Iteration files include `Ruled Out` and `Dead Ends` sections, JSONL records can carry structured `ruledOut` entries, and the reducer promotes those failed paths into the strategy and findings registry. Final synthesis then consolidates them into the required `Eliminated Alternatives` section so later iterations and later readers do not repeat dead paths.

See [feature-catalog-research-output.md](feature-catalog-research-output.md#negative-knowledge)
