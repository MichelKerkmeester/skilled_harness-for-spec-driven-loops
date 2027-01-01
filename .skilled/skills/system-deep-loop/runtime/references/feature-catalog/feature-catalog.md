---
title: "runtime/: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality source anchors for the runtime/ skill."
importance_tier: "important"
version: 1.4.32.0
contextType: "general"
trigger_phrases:
  - "runtime/ feature catalog"
  - "deep-loop runtime inventory"
---

# runtime/: Feature Catalog

## Overview

The `runtime/` skill holds the shared libraries and direct `.cjs` scripts that run the deep-loop commands. Deep-research, deep-review, `/doctor:deep-loop` and the adjacent validation docs consume them under the Runtime Boundary Decision (ADR-001).

| Category | Features | Details |
|---|---|---|
| [Executor](#executor) | 7 | [features--executor-and-prompts.md](features--executor-and-prompts.md) |
| [Prompt rendering](#prompt-rendering) | 2 | [features--executor-and-prompts.md](features--executor-and-prompts.md) |
| [Validation](#validation) | 3 | [features--graph-council-and-checks.md](features--graph-council-and-checks.md) |
| [State safety](#state-safety) | 13 | [features--state-and-lifecycle.md](features--state-and-lifecycle.md) |
| [Scoring](#scoring) | 2 | [features--graph-council-and-checks.md](features--graph-council-and-checks.md) |
| [Coverage graph](#coverage-graph) | 7 | [features--graph-council-and-checks.md](features--graph-council-and-checks.md) |
| [Script entry points](#script-entry-points) | 8 | [features--script-entry-points.md](features--script-entry-points.md), [features--graph-council-and-checks.md](features--graph-council-and-checks.md) |
| [Council](#council) | 2 | [features--graph-council-and-checks.md](features--graph-council-and-checks.md) |
| [Fan-out](#fan-out) | 10 | [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md), [features--fanout-run.md](features--fanout-run.md) |
| [Lifecycle](#lifecycle) | 2 | [features--state-and-lifecycle.md](features--state-and-lifecycle.md) |
| [Observability](#observability) | 3 | [features--state-and-lifecycle.md](features--state-and-lifecycle.md) |
| [Testing](#testing) | 2 | [features--graph-council-and-checks.md](features--graph-council-and-checks.md) |

---

## Executor

| Feature | What it does |
|---|---|
| [Executor config](features--executor-and-prompts.md#executor-config) | Normalizes per-iteration executor settings for native and CLI dispatch, with per-kind capability records and context budgets. |
| [Executor audit](features--executor-and-prompts.md#executor-audit) | Writes executor provenance into iteration logs, blocks recursive CLI dispatch and spawns audited child commands with masked receipts. |
| [Fallback router](features--executor-and-prompts.md#fallback-router) | Decides whether a failed model falls back to a separate account pool or fails fast, and runs single-call failover across the pools. |
| [Fallback-router typed reroute](features--executor-and-prompts.md#fallback-router-typed-reroute) | Adds typed route metadata and trace fields, and checks the fallback graph before dispatch. |
| [Research Claude config dir](features--executor-and-prompts.md#research-claude-config-dir) | Runs a research iteration on cli-claude-code under the configured Claude config dir and records that dir in the audit. |
| [Landed iteration is not redispatched](features--executor-and-prompts.md#landed-iteration-is-not-redispatched) | Skips the one allowed redispatch when a verify failure means the iteration already landed. |
| [Secret redaction](features--executor-and-prompts.md#secret-redaction) | Maps credential and identity shapes to two masking tiers, with write boundaries applying the credential tier to stored model text. |

---

## Prompt rendering

| Feature | What it does |
|---|---|
| [Prompt pack](features--executor-and-prompts.md#prompt-pack) | Substitutes checked placeholder variables into prompt templates and trims sections that run over budget. |
| [Research prompt pack contract](features--executor-and-prompts.md#research-prompt-pack-contract) | Defines the research pack contract: the conditional research.md write, the Recommended Next Focus heading and the read rules. |

---

## Validation

| Feature | What it does |
|---|---|
| [Post-dispatch validate](features--graph-council-and-checks.md#post-dispatch-validate) | Validates iteration artifacts after dispatch and appends degraded verification events when optional checks fail. |
| [LLM-judge hardening](features--graph-council-and-checks.md#llm-judge-hardening) | Hardens LLM judge validation with retries, dual timeouts, fence stripping, neutral fallback cards and quarantine gating. |
| [system-deep-loop-guard](features--graph-council-and-checks.md#system-deep-loop-guard) | Flags or blocks deep-loop Task dispatches whose declared mode mismatches the registry or that repeat like a loop. |

---

## State safety

| Feature | What it does |
|---|---|
| [Atomic state](features--state-and-lifecycle.md#atomic-state) | Writes JSON state files through a temp file, fsync and rename so a crash never leaves a half-written file. |
| [JSONL repair](features--state-and-lifecycle.md#jsonl-repair) | Repairs a corrupted JSONL tail by truncating it and appends new valid records after the repair. |
| [Loop lock](features--state-and-lifecycle.md#loop-lock) | Gives one writer at a time access to loop state through a lock file with stale-lock detection and heartbeat refresh. |
| [Permissions gate](features--state-and-lifecycle.md#permissions-gate) | Evaluates pre-dispatch tool calls against packet-local, repo-wide and external permission rules with default-deny. |
| [Atomic-state serialize-diff](features--state-and-lifecycle.md#atomic-state-serialize-diff) | Skips the fsync and rename when the canonical serialized state has not changed since the last write. |
| [Atomic-state integrity helpers](features--state-and-lifecycle.md#atomic-state-integrity-helpers) | Adds SHA-256 integrity helpers for object and registry JSON where verify warns on mismatch instead of blocking. |
| [Atomic-state deferred writer](features--state-and-lifecycle.md#atomic-state-deferred-writer) | Coalesces superseded snapshot writes per path into one deferred atomic write while JSONL appends stay immediate. |
| [JSONL lock-held merge](features--state-and-lifecycle.md#jsonl-lock-held-merge) | Merges recovered fan-out events into JSONL under the lock, deduplicated by stable identity before an atomic rewrite. |
| [Loop-lock heartbeat hardening](features--state-and-lifecycle.md#loop-lock-heartbeat-hardening) | Refreshes a held loop lock on a cadence with TTL-aware heartbeats plus phase and last-activity metadata. |
| [Loop-lock single-flight decision](features--state-and-lifecycle.md#loop-lock-single-flight-decision) | Collapses concurrent acquire attempts for one lock behind one live holder through an opt-in host-local lease. |
| [Torn-tail recovery marker ordering](features--state-and-lifecycle.md#torn-tail-recovery-marker-ordering) | Writes the durable recovery marker before quarantining a torn frame and replays an interrupted move by digest match. |
| [Legacy projection](features--state-and-lifecycle.md#legacy-projection) | Projects the append-only ledger into the legacy state file, with the append-gateway refresh wired for deep-research only. |
| [Ledger authority](features--state-and-lifecycle.md#ledger-authority) | Authorizes every canonical append against the mode's durable authority record, written only by AuthorityRegistry. |

---

## Scoring

| Feature | What it does |
|---|---|
| [Bayesian scorer](features--graph-council-and-checks.md#bayesian-scorer) | Scores executor reliability with smoothed success rates and checks when enough evidence supports demotion. |
| [Convergence score-delta](features--graph-council-and-checks.md#convergence-score-delta) | Compares the current graph score with the prior snapshot and emits the score delta with an optional improvement trace. |

---

## Coverage graph

| Feature | What it does |
|---|---|
| [Coverage graph DB](features--graph-council-and-checks.md#coverage-graph-db) | Owns the SQLite store behind a run's coverage graph, from schema and namespace scoping to snapshots and the connection lifecycle. |
| [Coverage graph query](features--graph-council-and-checks.md#coverage-graph-query) | Builds the read models over a session's coverage graph: coverage gaps, contradictions, provenance chains, unverified claims and hot nodes. |
| [Coverage graph signals](features--graph-council-and-checks.md#coverage-graph-signals) | Computes convergence and centrality signals, snapshots and momentum for the research and review coverage graphs. |
| [Observation-threshold guard](features--graph-council-and-checks.md#observation-threshold-guard) | An off-by-default guard that blocks stop or promotion decisions until leading evidence repeats enough times. |
| [Coverage-graph time decay](features--graph-council-and-checks.md#coverage-graph-time-decay) | Weights signal ranking by age with an optional half-life decay while stored coverage counts stay raw. |
| [Coverage-graph fuzzy merge](features--graph-council-and-checks.md#coverage-graph-fuzzy-merge) | Finds near-duplicate coverage nodes with deterministic fuzzy-merge helpers without mutating graph rows. |
| [Source quality class](features--graph-council-and-checks.md#source-quality-class) | Derives a closed-vocabulary quality class for each research source node at upsert and feeds the source-diversity signal. |

---

## Script entry points

| Feature | What it does |
|---|---|
| [convergence.cjs](features--script-entry-points.md#convergencecjs) | Decides whether a loop run continues or stops, from the session's coverage graph and its stop rules. |
| [upsert.cjs](features--script-entry-points.md#upsertcjs) | Stores coverage graph nodes and edges, and derives finding evidence from an iteration's state log and delta. |
| [query.cjs](features--script-entry-points.md#querycjs) | Reads session-scoped coverage graph views and prints them as JSON on stdout. |
| [status.cjs](features--script-entry-points.md#statuscjs) | Reports coverage graph health, counts, schema version, DB size and current signals. |
| [append-mode-event.cjs](features--script-entry-points.md#append-mode-eventcjs) | Appends a mode event to the typed ledger behind a fence, with an authority check, a receipt and a legacy projection refresh. |
| [frontier-admit.cjs](features--script-entry-points.md#frontier-admitcjs) | Owns the expansive frontier node store: seeds nodes, admits or prunes proposals through seven checks, and projects the store to graph events. |
| [phased-folder.cjs](features--script-entry-points.md#phased-foldercjs) | Places each deep-loop run in a child phase of a phase parent and appends the follow-up phases at completion. |
| [sandbox-conformance.cjs](features--graph-council-and-checks.md#sandbox-conformancecjs) | Probes each executor kind at read-only and workspace-write and reports a verdict row per kind and mode. |

---

## Council

The divergent pivot in `deep-loop/divergent-pivot.ts` calls the seat-dispatch helper when a stalled research or review run convenes seats.

| Feature | What it does |
|---|---|
| [Multi-seat dispatch](features--graph-council-and-checks.md#multi-seat-dispatch) | Runs the seats of one council round in parallel and returns per-seat outcomes in seat order plus round summary counts. |
| [Divergent pivot seat cap and council retry](features--graph-council-and-checks.md#divergent-pivot-seat-cap-and-council-retry) | Caps a divergent pivot council at three seats per attempt and reopens the pivot once as attempt 2 after a retryable quorum failure. |

---

## Fan-out

| Feature | What it does |
|---|---|
| [Fan-out config schema](features--fanout-results-and-recovery.md#fan-out-config-schema) | Adds the fan-out config schema, label rules, count expansion and lineage priority on top of the single-executor config. |
| [Fan-out worker pool](features--fanout-results-and-recovery.md#fan-out-worker-pool) | Runs work items with a concurrency cap, per-item settlement, ordered results, priorities, preemption and a status ledger. |
| [Fan-out CLI lineage driver](features--fanout-run.md#fan-out-cli-lineage-driver) | Spawns N headless CLI subprocesses that each run the full loop in an isolated lineage sub-packet, with per-kind state dirs and a salvage sweep. |
| [Fan-out write-failure salvage](features--fanout-results-and-recovery.md#fan-out-write-failure-salvage) | Recovers missing or empty iteration files from captured subprocess stdout after a lineage exits, and judges each committed pass from the lineage log. |
| [Fan-out cross-lineage merge](features--fanout-results-and-recovery.md#fan-out-cross-lineage-merge) | Merges every lineage registry of a fan-out run into one consolidated registry and writes the attribution file, for research and for review. |
| [Fixed-rate overrun accounting](features--fanout-results-and-recovery.md#fixed-rate-overrun-accounting) | Records fixed-rate scheduling overruns without replaying missed slots or violating single-flight dispatch semantics. |
| [Fan-out stall watchdog](features--fanout-results-and-recovery.md#fan-out-stall-watchdog) | Aborts and requeues lineages when pending lag crosses a configured ceiling, as an opt-in watchdog. |
| [Persisted-wait crash resume](features--fanout-results-and-recovery.md#persisted-wait-crash-resume) | Persists a pre-dispatch wait checkpoint and resumes the waiting state before dispatch after a crash restart. |
| [Fan-out pair replay](features--fanout-results-and-recovery.md#fan-out-pair-replay) | Replays the merge's own duplicate-pair decisions with dedup on and off and reads the operator's labels up to a floor and a headroom stop. |
| [Fan-out review coverage merge](features--fanout-results-and-recovery.md#fan-out-review-coverage-merge) | Keeps the six review coverage surfaces from the lineages when a review fan-out merges into one registry. |

---

## Lifecycle

| Feature | What it does |
|---|---|
| [Abortable chunked sleep](features--state-and-lifecycle.md#abortable-chunked-sleep) | Waits in abortable chunks so callers can cancel, rejecting with the abort signal's reason. |
| [Lifecycle taxonomy guards](features--state-and-lifecycle.md#lifecycle-taxonomy-guards) | Shares one loop status and stop-reason taxonomy with legal transitions and a one-shot paused-wait resume gate. |

---

## Observability

| Feature | What it does |
|---|---|
| [Byte-offset log regions](features--state-and-lifecycle.md#byte-offset-log-regions) | Stamps seekable byte-region offsets on iteration records and shows them in the deep-research dashboard. |
| [Single-loop telemetry heartbeat](features--state-and-lifecycle.md#single-loop-telemetry-heartbeat) | Emits single-loop telemetry heartbeat rows for lifecycle events and suppresses writes when nothing changed. |
| [Unified observability event envelope](features--state-and-lifecycle.md#unified-observability-event-envelope) | Normalizes runtime events into one envelope with schema version, ids, producer, stream, subject, event, status and payload. |

---

## Testing

| Feature | What it does |
|---|---|
| [Hermetic test isolation](features--graph-council-and-checks.md#hermetic-test-isolation) | Gives runtime tests an isolated HOME, DB path, temp dir and child process environment so they can run in parallel. |
| [Record-replay cassette harness](features--graph-council-and-checks.md#record-replay-cassette-harness) | Records and replays script runs as cassettes with redaction so script-level regressions stay pinned. |

---

## Notes

- The backend also hosts shared plumbing that the consumer modes import rather than duplicate.
- `lib/deep-loop/runtime-capabilities.cjs` is a parameterized capability resolver with byte-compatible per-skill shims.
- `lib/deep-loop/artifact-root.cjs` is the canonical seam that re-exports `resolveArtifactRoot` from `system-spec-kit/shared/review-research-paths.cjs`.
- `lib/deep-loop/lifecycle-taxonomy.cjs` holds the terminal lifecycle enum: eight `stopReason` values in `STOP_REASONS` plus four `sessionOutcome` values.
- `scripts/loop-lock.cjs` is a CLI adapter over `loop-lock.ts`.
- These contracts register no MCP tools and carry no public workflow routing. Resource-map emission stays in the workflow shared-synthesis layer, not in this runtime.

| Category |
|---|
| [executor](features--executor-and-prompts.md#executor-config) |
| [prompt-rendering](features--executor-and-prompts.md#prompt-pack) |
| [validation](features--graph-council-and-checks.md#post-dispatch-validate) |
| [state-safety](features--state-and-lifecycle.md#atomic-state) |
| [scoring](features--graph-council-and-checks.md#bayesian-scorer) |
| [coverage-graph](features--graph-council-and-checks.md#coverage-graph-db) |
| [script-entry-points](features--script-entry-points.md) |
| [council](features--graph-council-and-checks.md#multi-seat-dispatch) |
| [lifecycle](features--state-and-lifecycle.md#abortable-chunked-sleep) |
| [observability](features--state-and-lifecycle.md#byte-offset-log-regions) |
| [testing](features--graph-council-and-checks.md#hermetic-test-isolation) |
