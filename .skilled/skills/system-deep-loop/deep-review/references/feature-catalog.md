---
title: "deep-review: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the deep-review review-loop system."
version: 1.11.16.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "deep-review feature catalog"
---

# deep-review: Feature Catalog

This document combines the current feature inventory for the `deep-review` system into a single reference. The root catalog acts as the system-level directory: it summarizes the loop lifecycle, state packet, review dimensions, and severity controls, and points to the category files that carry the deeper protocol and source anchors.

## OVERVIEW

Use this catalog as the canonical inventory for the live `deep-review` feature surface. The numbered sections below group the system by lifecycle, packet state, review coverage, and finding controls so readers can move from a top-level summary into category files without losing the contract behind each review phase.

| Category | Coverage | Primary Surfaces |
|---|---:|---|
| Loop lifecycle | 13 features | [`SKILL.md`](../SKILL.md), [`references/protocol/loop-protocol.md`](protocol/loop-protocol.md), deep-review workflows, fan-out runtime primitives |
| State management | 9 features | [`references/state/state-format.md`](state/state-format.md), review packet files, reducer outputs |
| Review dimensions | 5 features | `assets/review-mode-contract.yaml`, [`assets/deep-review-strategy.md`](../assets/deep-review-strategy.md) |
| Severity system | 9 features | [`references/convergence/convergence.md`](convergence/convergence.md), [`references/state/state-format.md`](state/state-format.md), review contract, divergent review pivots |

## LOOP LIFECYCLE

These entries cover the end-to-end review loop from spec-folder initialization through dispatch, stop evaluation, synthesis, and continuity save.

### Initialization

Creates the canonical review packet and seeds the first review charter.
Initialization classifies the prior state, resolves the target into files, orders the four review dimensions by risk priority, plans applicable core and overlay traceability protocols, and writes the config, JSONL log, findings registry, and strategy packet under `review/`.

See [feature-catalog-loop-lifecycle-run-flow.md](feature-catalog-loop-lifecycle-run-flow.md#initialization)

### Iteration dispatch

Runs one fresh-context review cycle against the current focus.
Each loop pass reads the packet state, generates a compact state summary, dispatches `@deep-review` with one focus dimension and file set, requires write-once iteration output plus JSONL and strategy updates, and keeps the agent leaf-only and read-only against the target code.

See [feature-catalog-loop-lifecycle-run-flow.md](feature-catalog-loop-lifecycle-run-flow.md#iteration-dispatch)

### Convergence check

Determines whether the loop continues, recovers, or stops.
The stop path combines hard stops, a three-signal weighted vote, blocked-stop persistence, graph-assisted review gates, and stuck recovery. STOP is legal only when convergence math and the review gate bundle agree.

See [feature-catalog-loop-lifecycle-depth-and-convergence.md](feature-catalog-loop-lifecycle-depth-and-convergence.md#convergence-check)

### Refutation pass

Dispatches one bounded extra iteration before a clean provisional verdict locks, hunting for a P0 or P1 the earlier rounds ruled out too early.
On a single-executor run whose provisional verdict from `review-verdict.cjs` is PASS or CONDITIONAL, `step_refutation_pass` dispatches exactly one iteration in the dimension the registry names in `dimensionYield.refutationFocus`, with ties and an empty yield broken by the canonical order. The pass records a `deep_review.refutation_pass` event whose outcome is `none-found`, `finding-raised` or `skipped`, and its iteration row carries `kind: refutation`, which `convergence.cjs` leaves out of the iteration order, the stuck and failure counts and the coverage signals. A provisional FAIL, a zero-iteration run, `--no-refutation` and a fan-out root dispatch nothing and say why.

See [feature-catalog-loop-lifecycle-depth-and-convergence.md](feature-catalog-loop-lifecycle-depth-and-convergence.md#refutation-pass)

### Synthesis

Compiles iteration output into the final review report and terminal state.
Synthesis deduplicates findings across iteration files, reconciles adjudicated severities, replays the JSONL audit trail, writes the nine-section `review-report.md`, determines PASS or CONDITIONAL or FAIL, and appends the terminal synthesis event.

See [feature-catalog-loop-lifecycle-run-flow.md](feature-catalog-loop-lifecycle-run-flow.md#synthesis)

### Memory save

Preserves the completed review context for future recovery.
The save phase treats `generate-context.js` as the supported handoff boundary, keeps the on-disk review packet as ground truth, and does not discard review results when the continuity save step fails.

See [feature-catalog-loop-lifecycle-run-flow.md](feature-catalog-loop-lifecycle-run-flow.md#memory-save)

### Resource map emission

Emits a convergence-time `resource-map.md` from review delta evidence with a clean opt-out path.
The reducer runs an explicit `--emit-resource-map` pass during synthesis that reads converged delta files and writes `{artifact_dir}/resource-map.md`, grouped by category and annotated with per-file P0/P1/P2 counts. Enabled by default via `config.resource_map.emit = true`. Operators can disable per run with `--no-resource-map`.

See [feature-catalog-loop-lifecycle-depth-and-convergence.md](feature-catalog-loop-lifecycle-depth-and-convergence.md#resource-map-emission)

### Resource Map Coverage Gate

Reports how well the review covered the artifacts declared in the spec folder's `resource-map.md` before a verdict is finalized.
A conditional synthesis section emitted only when `config.resource_map_present == true`, inserted as section 8 of the review report. It reports touched entries, untouched entries (`expected-by-scope` vs `gap`), and implementation paths absent from the map. It is descriptive and does not by itself block STOP.

See [feature-catalog-loop-lifecycle-depth-and-convergence.md](feature-catalog-loop-lifecycle-depth-and-convergence.md#resource-map-coverage-gate)

### Executor selection contract

Resolves which executor runs each iteration and enforces per-kind flag compatibility before dispatch.
`parseExecutorConfig` resolves `config.executor.kind` into its dispatch branch: `native` dispatches the agent, and every CLI kind runs through `dispatch-iteration.cjs`. Unsupported flags throw `ExecutorConfigError` at parse time. All branches share prompt rendering, output validation, and executor audit append.

See [feature-catalog-loop-lifecycle-run-flow.md](feature-catalog-loop-lifecycle-run-flow.md#executor-selection-contract)

### Fan-out loop dispatch

Opt-in fan-out dispatch layer: `step_resolve_artifact_root` artifact-dir override branch,
`step_fanout_spawn` (CLI pool only; a native lineage is refused), and `step_fanout_merge`
with strongest-restriction verdict binding at the top of `phase_synthesis`. Single-executor
path is byte-identical to pre-change behavior.
Three new YAML steps gated on `config.fanout` presence. CLI lineages run via `fanout-run.cjs`
(pool-capped headless subprocesses). A lineage whose kind is `native` is refused before any
lineage spawns, because OpenCode 2 `run` cannot start the registered `deep/review` command
that adapter needed; `native` runs only as the single executor. `step_fanout_merge` produces
a consolidated `deep-review-findings-registry.json`
using strongest-restriction (any active P0 → `mergedVerdict=FAIL`) and binds
`p0_count/p1_count/p2_count` from the merged result for `step_derive_verdict`. This
binding is review-specific: without it, `step_derive_verdict` would read zero counts from an
empty single-executor state log. Command flags: `--executor` (repeatable), `--executors
<json>`, `--concurrency N`. Review verdict: strongest-restriction across all lineages.

See [feature-catalog-loop-lifecycle-run-flow.md](feature-catalog-loop-lifecycle-run-flow.md#fan-out-loop-dispatch)

### Completed-run extension (--extend)

A completed deep-review run extends in place by N iterations under --extend=N, keeps its session identifier and generation, and keeps the prior review report as a snapshot before re-synthesis.
The run continues under lineage mode `completed-continue`, keeps the prior review report as a snapshot before re-synthesis and takes `--extend-minutes=M` on the duration budget. Extension is refused with fan-out.

See [feature-catalog-loop-lifecycle-run-flow.md](feature-catalog-loop-lifecycle-run-flow.md#completed-run-extension---extend)

### Review minIterations floor

A review run with a configured minIterations floor turns a stop candidate into CONTINUE with minIterationsNotReached until its iteration count reaches the floor, so no stop candidate ends a review before the floor. The iteration cap and the halt after three consecutive failed iterations are checked first and can still stop it earlier.
`convergence.cjs` returns `CONTINUE` with `minIterationsNotReached` when a stop candidate forms below the floor, and the command's fixed stop order checks the floor before the gates. The shipped default is 2.

See [feature-catalog-loop-lifecycle-depth-and-convergence.md](feature-catalog-loop-lifecycle-depth-and-convergence.md#review-miniterations-floor)

### Expansive depth mode (--depth-mode=expansive)

Opt-in --depth-mode=expansive on deep-review seeds depth-one sub-target nodes from the review target, keeps node status in review/frontier-nodes.jsonl, and holds a review stop while nodes stay open.
Node status lives in `review/frontier-nodes.jsonl`, open nodes count as `searchDebt`, and the divergent pivot waits for a terminal frontier.

See [feature-catalog-loop-lifecycle-depth-and-convergence.md](feature-catalog-loop-lifecycle-depth-and-convergence.md#expansive-depth-mode---depth-modeexpansive)

## STATE MANAGEMENT

These entries describe the review packet files, how they change over time, and how reducer-owned state feeds the loop, dashboard, and synthesis surfaces.

### JSONL state log

Stores the append-only execution history for the review lineage.
`deep-review-state.jsonl` begins with a config record, appends iteration records with severity-weighted findings and coverage data, records pause and blocked-stop and synthesis events, and can carry graph convergence and graph event payloads for review-aware coverage tracking.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#jsonl-state-log)

### Strategy tracking

Maintains the mutable review brain across fresh agent dispatches.
`deep-review-strategy.md` tracks remaining and completed dimensions, running findings, worked and failed approaches, cross-reference status, files under review, and the next focus anchor that steers the next iteration.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#strategy-tracking)

### Config management

Defines the immutable packet contract for the current review lineage.
`deep-review-config.json` captures the topic, target type, configured dimensions, lineage fields, thresholds, protection levels, and reducer contract. It is written once during init and becomes the stable reference for the rest of the run.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#config-management)

### Findings registry

Holds the reducer-owned view of active, resolved, repeated, and blocked findings.
`deep-review-findings-registry.json` is regenerated after each iteration and lifecycle transition, keeps severity totals and dimension coverage, stores blocked-stop and graph convergence history, and fail-closes when corruption or missing machine-owned anchors break the reducer contract.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#findings-registry)

### Dimension yield

The registry's advisory per-dimension account of what the review raised and what its checks made of it.
`dimensionYield` sits on `deep-review-findings-registry.json` with one entry per configured dimension and a block-level `refutationFocus` scalar. Each entry counts the dimension's P0 and P1 claims as `raised`, `confirmed`, `refuted`, `abstained`, `falsePositive` and `refutationRaised`, and reports `missRate` as `refutationRaised / max(1, confirmed + refutationRaised)` plus `sampleSize`. The focus is the dimension with the highest `(refuted + abstained) / max(1, raised)`, with ties and an empty yield broken by the canonical order. The block is advisory: it picks the refutation dimension and appears in the dashboard and the report, and no convergence weight, gate or verdict reads it.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#dimension-yield)

### Dashboard

Publishes the current review status as a machine-owned summary surface.
`deep-review-dashboard.md` is regenerated from the JSONL log, strategy file, and findings registry after each iteration. It surfaces the provisional verdict, findings deltas, coverage progress, trend signals, and active risks without becoming a manual editing surface.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#dashboard)

### Graph convergence event

A first-class `deep-review-state.jsonl` event recording the graph-assisted STOP decision before the inline vote can finalize STOP.
The workflow appends a `graph_convergence` event carrying a `decision` enum (`STOP_ALLOWED`, `STOP_BLOCKED`, `CONTINUE`), a signal snapshot, and blockers. Final STOP is legal only when the inline decision says STOP and the latest graph decision is `STOP_ALLOWED`. The reducer rolls these into the findings-registry graph-convergence history.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#graph-convergence-event)

### Pause sentinel

File-based graceful suspension that halts the autonomous loop between iterations and emits a normalized `userPaused` event.
Step 2a checks for `review/.deep-review-pause` before each dispatch. When present, the loop logs a `userPaused` event and halts until the operator deletes the file, then resumes from persisted state. A normalization rule rewrites raw `paused` and `stuck_recovery` conditions to `userPaused` and `stuckRecovery` before they are persisted.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#pause-sentinel)

### Next Focus free-text guard

Deep-review Next Focus keeps a leaf's free-text focus only when it names an uncovered dimension or every dimension is covered, so free text cannot hijack the review focus.
The strategy focus block and the dashboard apply the same rule in `reduce-state.cjs`.

See [feature-catalog-state-management.md](feature-catalog-state-management.md#next-focus-free-text-guard)

## REVIEW DIMENSIONS

These entries capture the four canonical audit dimensions, plus any configured custom dimension, that define loop coverage and shape findings, convergence, and the strategy checklist.

### Correctness

Audits logic, invariants, and behavior against observable intent.
Correctness is the first-priority dimension, covers logic and state transitions and edge cases, and is required for severity coverage and for a legal clean stop. It leads the default dimension ordering in both the strategy template and the review contract.

See [feature-catalog-review-dimensions.md](feature-catalog-review-dimensions.md#correctness)

### Security

Audits trust boundaries, exploit paths, and exposure risk.
Security is the second-priority dimension, checks authn and authz behavior, input handling, secrets exposure, and exploitability, and is a required coverage dimension with direct impact on P0 and P1 classification.

See [feature-catalog-review-dimensions.md](feature-catalog-review-dimensions.md#security)

### Traceability

Audits whether claims and artifacts line up with shipped behavior.
Traceability is the third review dimension and owns spec-to-code checks, checklist evidence, and overlay protocols such as skill-agent, feature-catalog, and playbook alignment. Its protocol results feed both convergence and final traceability status reporting.

See [feature-catalog-review-dimensions.md](feature-catalog-review-dimensions.md#traceability)

### Maintainability

Audits codebase clarity and the safety of follow-on change.
Maintainability is the fourth default dimension and covers patterns, documentation quality, clarity, and change cost. It is still required for full coverage even though it carries lower default risk priority than correctness and security.

See [feature-catalog-review-dimensions.md](feature-catalog-review-dimensions.md#maintainability)

### Custom review dimensions

A review run accepts configured custom dimensions after the four canonical ones, tracks them in dimension coverage, and lets a covered custom dimension reach the all-dimensions-clean stop.
Custom names are ordered after the four canonical dimensions, judged by their own name and not required for severity coverage, though each must be covered before a clean stop like any configured dimension. They apply to a single-executor run only, since a fan-out run binds `review_dimensions: all` in every lineage.

See [feature-catalog-review-dimensions.md](feature-catalog-review-dimensions.md#custom-review-dimensions)

## SEVERITY SYSTEM

These entries cover how the loop classifies findings, verifies blocker claims, adjudicates evidence, determines verdicts, and blocks premature stop attempts.

### Severity classification

Assigns P0 or P1 or P2 meaning and severity weight to each finding.
The review loop uses a three-level severity contract with weights `10.0 / 5.0 / 1.0`, requires file-line evidence for every level, uses severity-weighted `newFindingsRatio`, and applies the P0 override to prevent premature convergence when a new blocker is found.

See [feature-catalog-severity-system.md](feature-catalog-severity-system.md#severity-classification)

### Adversarial self-check

Re-reads blocker evidence before a P0 can shape the verdict.
Every P0 must be rechecked before it is accepted as final. The rule appears in the skill contract, iteration checklist, and success criteria, and is treated as a required guard before a FAIL verdict is finalized.

See [feature-catalog-severity-system.md](feature-catalog-severity-system.md#adversarial-self-check)

### Claim adjudication

Turns new P0 and P1 findings into typed, review-visible claims.
Each new blocker or required finding must carry a typed adjudication packet with evidence, counterevidence search, alternative explanation, final severity, confidence, and transition history. Missing or failing packets trip `claimAdjudicationGate` and veto STOP.

See [feature-catalog-severity-system.md](feature-catalog-severity-system.md#claim-adjudication)

### Verdicts

Maps active finding state into FAIL or CONDITIONAL or PASS.
Verdicts are derived from active findings plus gate state: unresolved P0 or failed required gates yield FAIL, active P1 without P0 or open search debt yields CONDITIONAL, and PASS requires no active P0 or P1 and no open search debt while recording `hasAdvisories=true` when P2 remains.

See [feature-catalog-severity-system.md](feature-catalog-severity-system.md#verdicts)

### Quality gates

Prevents the loop from stopping or passing on weak evidence.
The legal-stop bundle combines evidence, scope, coverage, P0 resolution, evidence density, hotspot saturation, and claim adjudication checks. When a stop vote fails those checks, the loop persists a `blocked_stop` event and continues with a recovery hint instead of silently stopping.

See [feature-catalog-severity-system.md](feature-catalog-severity-system.md#quality-gates)

### Cross-mode anti-convergence contract

Applies the shared minimum-iteration floor, fail-closed stop policy and runtime capability validation to review mode.
`deep-review-config.json` declares `antiConvergence.minIterations = 2`, `convergenceMode = "default"`, and `stopPolicy = "fail-closed"`. The runtime capability matrix repeats the fail-closed policy, and the shared resolver rejects missing or permissive policy.

See [feature-catalog-severity-system.md](feature-catalog-severity-system.md#cross-mode-anti-convergence-contract)

### Divergent convergence mode

Turns an eligible clean review STOP into a bounded read-only pivot toward a new in-target review direction.
After the existing nine legal-stop gates pass, `convergenceMode: "divergent"` translates only `all_dimensions_clean` into a native one-round, three-seat Council transaction. Candidates come from persisted review coverage and search gaps, and mutation-shaped candidates are rejected. A successful selection continues the review; verdict derivation remains exclusively in synthesis and the target remains read-only.

See [feature-catalog-severity-system.md](feature-catalog-severity-system.md#divergent-convergence-mode)

### Semantic convergence signals

Two supplementary stop signals (semanticNovelty and findingStability) that measure conceptual novelty and finding-set stability beyond the severity-weighted composite vote.
`semanticNovelty` measures conceptually new insight per iteration, and a plateau below 0.15 for 2+ consecutive evidence iterations supports STOP as a diagnostic sub-check. `findingStability` measures unchanged-finding ratio across iterations, where 0.85 and above supports STOP and below 0.50 prevents it. Both feed the legal-stop gate evaluation rather than the composite stop-score.

See [feature-catalog-severity-system.md](feature-catalog-severity-system.md#semantic-convergence-signals)

### Security-sensitive fix overrides

A spec-only contract for tighter convergence thresholds and closed-gate replay on review reruns after security-sensitive fixes.
SPEC ONLY. The runtime does not auto-detect security sensitivity or apply these overrides today, and operators must enforce them manually. The target contract raises `minStabilizationPasses` to 2 and turns on `requiredClosedFindingReplay` and `requiredFixCompletenessGate`, requiring a closed-gate replay table before STOP once implemented.

See [feature-catalog-severity-system.md](feature-catalog-severity-system.md#security-sensitive-fix-overrides)
