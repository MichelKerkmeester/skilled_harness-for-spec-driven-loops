---
title: "deep-review: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the deep-review review-loop system."
version: 1.11.20.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "deep-review feature catalog"
---

# deep-review: Feature Catalog

## Overview

deep-review runs an iterative review loop that audits a target across correctness, security, traceability and maintainability, tracks findings by severity and stops only when the evidence supports a verdict. An operator runs it when a change needs an independent review.

| Category | Features | Details |
|---|---|---|
| [Loop lifecycle](#loop-lifecycle) | 13 | [features--run-flow.md](features--run-flow.md), [features--depth-and-convergence.md](features--depth-and-convergence.md) |
| [State management](#state-management) | 9 | [features--state-management.md](features--state-management.md) |
| [Review dimensions](#review-dimensions) | 5 | [features--review-dimensions.md](features--review-dimensions.md) |
| [Severity system](#severity-system) | 9 | [features--severity-system.md](features--severity-system.md) |

---

## Loop lifecycle

| Feature | What it does |
|---|---|
| [Initialization](features--run-flow.md#initialization) | Creates the canonical review packet and seeds the first review charter. |
| [Iteration dispatch](features--run-flow.md#iteration-dispatch) | Runs one fresh-context review cycle against the current focus dimension and file set. |
| [Convergence check](features--depth-and-convergence.md#convergence-check) | Decides after each iteration whether the review loop continues, recovers or stops, and only lets it exit when the review is saturated. |
| [Refutation pass](features--depth-and-convergence.md#refutation-pass) | Runs one extra iteration before a clean provisional verdict locks, hunting for a P0 or P1 that earlier rounds ruled out too early. |
| [Synthesis](features--run-flow.md#synthesis) | Compiles iteration output into the final review report, verdict and terminal state. |
| [Memory save](features--run-flow.md#memory-save) | Preserves the completed review context for future recovery outside the verdict path. |
| [Resource map emission](features--depth-and-convergence.md#resource-map-emission) | Writes a resource map when the review converges, grouped by category with per-file P0, P1 and P2 counts, and lets you opt out per run. |
| [Resource Map Coverage Gate](features--depth-and-convergence.md#resource-map-coverage-gate) | Adds a conditional report section showing which spec resource map artifacts the review touched and which it left untouched. |
| [Executor selection contract](features--run-flow.md#executor-selection-contract) | Chooses the executor for each iteration and rejects unsupported flags before dispatch. |
| [Fan-out loop dispatch](features--run-flow.md#fan-out-loop-dispatch) | Runs one review across several CLI lineages and merges their findings into one verdict. |
| [Completed-run extension (--extend)](features--run-flow.md#completed-run-extension---extend) | Adds N iterations to a completed run under --extend=N and keeps its session and generation. |
| [Review minIterations floor](features--depth-and-convergence.md#review-miniterations-floor) | Turns a stop candidate into more iterations while the run is below its configured minimum iteration floor. |
| [Expansive depth mode (--depth-mode=expansive)](features--depth-and-convergence.md#expansive-depth-mode---depth-modeexpansive) | Seeds sub-target nodes from the review target and holds a review stop while any node stays open. |

---

## State management

| Feature | What it does |
|---|---|
| [JSONL state log](features--state-management.md#jsonl-state-log) | Keeps the append-only execution history of a review run as one ordered JSONL event stream. |
| [Strategy tracking](features--state-management.md#strategy-tracking) | Carries the loop's working memory and learned context across fresh agent dispatches. |
| [Config management](features--state-management.md#config-management) | Defines the immutable packet contract and core parameters for one review run. |
| [Findings registry](features--state-management.md#findings-registry) | Holds the reducer-owned view of active, resolved, repeated and blocked findings. |
| [Dimension yield](features--state-management.md#dimension-yield) | Reports per-dimension claim outcomes and picks the dimension the refutation pass hunts next. |
| [Dashboard](features--state-management.md#dashboard) | Publishes the current review status as a machine-owned summary page. |
| [Graph convergence event](features--state-management.md#graph-convergence-event) | Gates the final STOP on an independent graph decision beside the inline vote. |
| [Pause sentinel](features--state-management.md#pause-sentinel) | Halts an autonomous review loop between iterations when its sentinel file exists. |
| [Next Focus free-text guard](features--state-management.md#next-focus-free-text-guard) | Chooses the next review dimension and blocks free text from hijacking the focus. |

---

## Review dimensions

| Feature | What it does |
|---|---|
| [Correctness](features--review-dimensions.md#correctness) | Checks that the reviewed system does what it claims, covering logic errors, invariants, state transitions and edge cases. |
| [Security](features--review-dimensions.md#security) | Checks the target for vulnerabilities through input handling, authn or authz drift, secrets leakage and exploit paths. |
| [Traceability](features--review-dimensions.md#traceability) | Checks that claims and linked artifacts line up with shipped behavior using core and overlay evidence protocols. |
| [Maintainability](features--review-dimensions.md#maintainability) | Judges codebase clarity and how safely the system can change after the review, covering patterns and documentation quality. |
| [Custom review dimensions](features--review-dimensions.md#custom-review-dimensions) | Lets a setup name extra review dimensions beyond the canonical four and tracks them like the others through to the clean stop. |

---

## Severity system

| Feature | What it does |
|---|---|
| [Severity classification](features--severity-system.md#severity-classification) | Assigns P0, P1 or P2 meaning and weight to each finding and feeds convergence math and verdict routing. |
| [Adversarial self-check](features--severity-system.md#adversarial-self-check) | Re-reads the cited evidence and tries to disprove each P0 before it can shape the verdict. |
| [Claim adjudication](features--severity-system.md#claim-adjudication) | Turns each new P0 or P1 finding into a typed claim packet with evidence and downgrade rules. |
| [Verdicts](features--severity-system.md#verdicts) | Maps active findings and gate status into a FAIL, CONDITIONAL or PASS verdict and routes the next step. |
| [Quality gates](features--severity-system.md#quality-gates) | Blocks a stop or a clean verdict while any required quality gate fails. |
| [Cross-mode anti-convergence contract](features--severity-system.md#cross-mode-anti-convergence-contract) | Sets a floor of 2 iterations, a default convergence mode and a fail-closed stop policy for review runs. |
| [Divergent convergence mode](features--severity-system.md#divergent-convergence-mode) | Turns an eligible clean stop into a bounded read-only pivot toward a new in-target review direction. |
| [Semantic convergence signals](features--severity-system.md#semantic-convergence-signals) | Measures conceptual novelty and finding-set stability as two extra signals for the legal-stop decision. |
| [Security-sensitive fix overrides](features--severity-system.md#security-sensitive-fix-overrides) | Spec-only contract that tightens stop thresholds and replays closed gates after security-sensitive fixes. |
