---
title: "runtime/: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality source anchors for the runtime/ skill."
importance_tier: "important"
version: 1.4.30.0
contextType: "general"
trigger_phrases:
  - "runtime/ feature catalog"
  - "deep-loop runtime inventory"
---

# runtime/: Feature Catalog

This document combines the current feature inventory for the `runtime/` skill into a single reference. The root catalog acts as the system-level directory for the shared executor, prompt, validation, state-safety, scoring, coverage-graph, and script-entry surfaces.

## OVERVIEW

Use this catalog as the canonical inventory for the live `runtime/` feature surface. The 61 entries below cover runtime libraries and direct `.cjs` scripts consumed by deep-* loop consumers (deep-review, deep-research, `/doctor:deep-loop`, and adjacent validation docs) per the Runtime Boundary Decision (ADR-001).

| Category | Coverage | Primary Surfaces |
|---|---:|---|
| [executor](features--executor-and-prompts.md#executor-config) | 7 features | `lib/deep-loop/executor-config.ts`, `lib/deep-loop/executor-audit.ts`, `lib/deep-loop/fallback-router.ts`, `lib/deep-loop/secret-redaction.cjs` |
| [prompt-rendering](features--executor-and-prompts.md#prompt-pack) | 2 features | `lib/deep-loop/prompt-pack.ts` |
| [validation](features--graph-council-and-checks.md#post-dispatch-validate) | 3 features | `lib/deep-loop/post-dispatch-validate.ts`, `.opencode/plugins/system-deep-loop-guard.js` |
| [state-safety](features--state-and-lifecycle.md#atomic-state) | 13 features | `lib/deep-loop/atomic-state.ts`, `lib/deep-loop/jsonl-repair.ts`, `lib/deep-loop/loop-lock.ts`, `lib/deep-loop/permissions-gate.ts` |
| [scoring](features--graph-council-and-checks.md#bayesian-scorer) | 2 features | `lib/deep-loop/bayesian-scorer.ts` |
| [coverage-graph](features--graph-council-and-checks.md#coverage-graph-db) | 7 features | `lib/coverage-graph/coverage-graph-db.ts`, `lib/coverage-graph/coverage-graph-query.ts`, `lib/coverage-graph/coverage-graph-signals.ts` |
| [script-entry-points](features--script-entry-points.md) | 8 features | `scripts/convergence.cjs`, `scripts/upsert.cjs`, `scripts/query.cjs`, `scripts/status.cjs`, `scripts/frontier-admit.cjs`, `scripts/sandbox-conformance.cjs`, `scripts/phased-folder.cjs` |
| [council](features--graph-council-and-checks.md#multi-seat-dispatch) | 2 features | `lib/council/multi-seat-dispatch.cjs` |
| [fanout](#fan-out) | 10 features | `scripts/fanout-pool.cjs`, `scripts/fanout-run.cjs`, `scripts/fanout-salvage.cjs`, `scripts/fanout-merge.cjs`, config schema in `lib/deep-loop/executor-config.ts` |
| [lifecycle](features--state-and-lifecycle.md#abortable-chunked-sleep) | 2 features | `lib/deep-loop/sleep.ts`, `lib/deep-loop/lifecycle-taxonomy.cjs` |
| [observability](features--state-and-lifecycle.md#byte-offset-log-regions) | 3 features | `lib/deep-loop/observability-events.cjs`, `lib/deep-loop/post-dispatch-validate.ts`, `.skilled/commands/deep/assets/deep-research.yaml` |
| [testing](features--graph-council-and-checks.md#hermetic-test-isolation) | 2 features | `tests/helpers/spawn-cjs.ts`, `tests/integration/convergence-script.vitest.ts`, `tests/unit/fanout-run.vitest.ts` |

**Shared backend contracts (consolidation promotions).** Beyond the numbered entries above, the backend hosts a small set of generic plumbing the consumer modes import rather than duplicate: `lib/deep-loop/runtime-capabilities.cjs` (parameterized capability resolver, with byte-compatible per-skill shims), `lib/deep-loop/artifact-root.cjs` (canonical seam re-exporting `resolveArtifactRoot` from `system-spec-kit/shared/review-research-paths.cjs`), `lib/deep-loop/lifecycle-taxonomy.cjs` (terminal lifecycle enum: eight `stopReason` values in `STOP_REASONS` plus four `sessionOutcome` values) and `scripts/loop-lock.cjs` (CLI adapter over `loop-lock.ts`). These contracts register no MCP tools and carry no public workflow routing; resource-map emission stays in the workflow shared-synthesis layer, not in this runtime.

## EXECUTOR

These entries cover executor configuration, provenance audit, recursion guards, model fallback decisions and the shared secret-redaction table for deep-loop dispatch.

### Executor config

Parses and normalizes per-iteration executor configuration for native and CLI-backed deep-loop dispatch.
Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization.

See [features--executor-and-prompts.md](features--executor-and-prompts.md#executor-config)

### Executor audit

Records executor provenance and guards recursive external-CLI dispatch inside iteration state logs.
Recursion guard, executor audit record writing, dispatch-failure emission, and audited command spawning.

See [features--executor-and-prompts.md](features--executor-and-prompts.md#executor-audit)

### Fallback router

Chooses whether a failed model should fall back to a configured target or fail fast.
Model registry lookup, fallback target selection, disabled fallback, and fail-fast reasons.

See [features--executor-and-prompts.md](features--executor-and-prompts.md#fallback-router)

### Fallback-router typed reroute

Adds typed fallback-route metadata, route trace fields, and startup graph validation for executor fallback routing.
Fallback routes can declare success and failure targets, every decision can carry `routeGroupId` and `hopIndex`, and `validateFallbackGraph()` checks missing targets, cycles, scope widening, and hop limits before dispatch.

See [features--executor-and-prompts.md](features--executor-and-prompts.md#fallback-router-typed-reroute)

### Research Claude config dir

A deep-research iteration on cli-claude-code runs Claude under the configured config dir, and the executor audit records that dir.
`--claude-config-dir` is optional for research and required for review on `cli-claude-code`. Every other executor refuses the flag.

See [features--executor-and-prompts.md](features--executor-and-prompts.md#research-claude-config-dir)

### Landed iteration is not redispatched

A research or review iteration that already landed is not dispatched a second time when its verify check fails with executor_missing, findings_not_enumerated or ledger_backing_missing.
The `redispatch_once` filter in both command YAMLs skips these reasons, and no iteration is dispatched more than once.

See [features--executor-and-prompts.md](features--executor-and-prompts.md#landed-iteration-is-not-redispatched)

### Secret redaction

Holds the one table of credential and identity shapes and the two masking tiers that every write boundary storing model-produced text reads.

#### How It Works

`SECRET_PATTERNS` stores each shape as a pattern source and flags rather than a compiled `RegExp`, so one caller's `lastIndex` never reaches the next, and every row names its class and its tier. The credential tier masks a PEM block, an unterminated PEM header with its base64 body, a GitHub token, an AWS key id, a bearer header, a provider key (`sk-`, `rk-`, `pk-` and `xox*` shapes) and a key-value pair through `redactSecrets`, as `[redacted:<class>]`, keeping a captured prefix such as the key name readable and returning text that is already masked byte-identical. URLs and email addresses are identity rather than credentials, so a narrative keeps the links its claims rest on. The identity tier masks URLs, email addresses, id tokens, provider ids and the JSON id fields through `redactProviderIdentity`, a library surface with no write-boundary caller today. `redactJsonStrings` copies a JSON-shaped value with every string masked for credentials, which is the call the state-record append, the mode-event payload and the signed receipt facts use. `hasSecret` tests a string against non-global pattern copies, which is what the coverage-graph metadata reader calls, `redactProviderText` in `fanout-run.cjs` compiles these rows into its own placeholders, and `diagnosticSummary` in the partial-failure policy masks with `redactSecrets`. `dispatch-iteration.cjs` rewrites the iteration narrative with the credential tier after the child settles and reports the count, because a leaf that echoed a key would otherwise leave it in the stored bytes.

#### Source Files

Implementation: `lib/deep-loop/secret-redaction.cjs`. Validation: `tests/unit/secret-redaction.vitest.ts` covers every shape, both tiers, idempotence and the readable skill name, and the planted-token case at each write boundary sits in `tests/unit/trustworthy-state-records.vitest.ts`, `tests/unit/mode-append-gateway.vitest.ts`, `tests/executor-audit-receipts.test.ts` and `tests/unit/dispatch-iteration.vitest.ts`. No category file holds this entry, so the anchors are named here.

## PROMPT RENDERING

These entries cover prompt-pack template rendering, placeholder validation before iteration dispatch, and the research prompt pack contract.

### Prompt pack

Renders prompt-pack templates with checked placeholder variables.
Template token extraction, strict variable names, missing-token failures, and render output.

See [features--executor-and-prompts.md](features--executor-and-prompts.md#prompt-pack)

### Research prompt pack contract

The research prompt pack lists a conditional allowed write for the run's research/research.md and names the Recommended Next Focus heading the reducer parses.
The template carries the conditional entry. The renderer substitutes tokens and throws on a missing variable.

See [features--executor-and-prompts.md](features--executor-and-prompts.md#research-prompt-pack-contract)

## VALIDATION

This entry covers post-dispatch artifact validation, optional verification confidence, and review-depth advisory enforcement.

### Post-dispatch validate

Validates iteration artifacts after dispatch and appends degraded verification events when optional checks fail.
Iteration markdown, JSONL, delta validation, review-depth v2 enforcement, and verification confidence scoring.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#post-dispatch-validate)

### LLM-judge hardening

Hardens LLM judge validation with retries, dual timeouts, format-strip parsing, neutral fallback cards, and quarantine gating.
`post-dispatch-validate.ts` retries transient judge failures, strips markdown fences before fallback, emits a neutral `quarantined:true` card after exhausted parsing, and blocks quarantined cards from persistence, convergence, and coverage writes.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#llm-judge-hardening)

### system-deep-loop-guard

Detection-layer OpenCode plugin with two checks: flags/blocks a Task dispatch whose declared Deep Route mode disagrees with `mode-registry.json`'s entry for the resolved target agent, and flags/blocks a session-scoped loop-like repeated `orchestrate`-to-command-owned-loop-executor dispatch.
A `tool.execute.before` hook resolves the real target agent (`orchestrate` always dispatches with `subagent_type: "general"`, so identity is parsed from `Agent: @X` / `Deep Route: ... target_agent=@X` prompt text) against `mode-registry.json` and compares it to any `mode=X` value declared in the dispatch prompt (Check 1). It also tracks per-session, per-target-agent dispatch counts for command-owned loop executors, exempting command-driven iterations, and flags non-command-driven repeats (Check 2). Default is mutate-and-warn for both; `SYSTEM_DEEP_LOOP_GUARD_REJECT=1` / `SYSTEM_DEEP_LOOP_GUARD_REJECT_LOOP=1` independently switch each check to fail-closed (throws, blocking the dispatch — confirmed live against the installed OpenCode host). Fails open on its own internal errors. A separate `event` hook, throttled to once per hour on `session.created`, sweeps/archives/prunes the plugin's own `.state/loop-guard` per-session files and rotates `guard-warnings.log`, mirroring `opencode-goal.js`'s retention pattern.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#system-deep-loop-guard)

## STATE SAFETY

These entries cover atomic writes, JSONL repair, loop locking, and permission checks that keep loop state mutation controlled.

### Atomic state

Writes JSON state files through temp-file, fsync, rename, and cleanup semantics.
Atomic JSON serialization, temp-file writes, fsync, rename, and cleanup on failure.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#atomic-state)

### JSONL repair

Repairs corrupted JSONL tails and appends valid records without preserving partial trailing lines.
Valid-prefix detection, corrupt-tail truncation, byte accounting, and append-after-repair.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#jsonl-repair)

### Loop lock

Provides a single-writer lock with stale-lock detection, heartbeat refresh, and owner-scoped release.
Lock file schema, live-holder refusal, stale replacement, heartbeat refresh, and owner-only release.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#loop-lock)

### Permissions gate

Evaluates pre-dispatch tool calls against packet-local, repo-wide, and external permission rules.
Tool operation mapping, path resolution, glob specificity, default-deny, and allow/deny reasons.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#permissions-gate)

### Atomic-state serialize-diff

Adds `writeStateIfChangedAtomic()` so snapshot writers skip fsync and rename when canonical serialized state has not changed.
Canonicalizes and serializes the incoming state, compares it against a per-path cache keyed by canonical path, returns `false` for no-change skips, and keeps `writeStateAtomic()` available for callers that must force a durable write.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#atomic-state-serialize-diff)

### Atomic-state integrity helpers

Adds SHA-256 integrity helpers for object and registry JSON without applying the contract to append-only JSONL.
`computeIntegrityHash()` hashes canonical JSON, `stampIntegrity()` writes `_integrity`, and `verifyIntegrity()` recomputes the digest, warns on mismatch, and returns `false` without fail-fast blocking.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#atomic-state-integrity-helpers)

### Atomic-state deferred writer

Adds a per-path deferred atomic writer that coalesces superseded snapshot writes while keeping JSONL appends immediate.
`createDeferredAtomicWriter()` debounces writes, flushes the newest pending state, performs a dirty-again reflush if content changes during an in-flight fsync, and exposes `flushNow()` plus `close()` for deterministic draining.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#atomic-state-deferred-writer)

### JSONL lock-held merge

Adds a lock-held JSONL merge path for fan-out salvage so recovered events are deduplicated before atomic rewrite.
`mergeJsonlUnderLock()` rereads current JSONL, unions incoming records by stable identity, writes the merged file atomically under the lock, and `fanout-salvage.cjs` uses it instead of bare append.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#jsonl-lock-held-merge)

### Loop-lock heartbeat hardening

Hardens loop-lock ownership with TTL-aware heartbeat refresh plus phase and last-activity metadata.
`startHeartbeat()` and `stopHeartbeat()` refresh the held lock on a cadence, write `phase` and `lastActivityIso`, and stop the heartbeat when refresh can no longer prove ownership.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#loop-lock-heartbeat-hardening)

### Loop-lock single-flight decision

Adds opt-in host-local single-flight acquisition so concurrent acquire attempts for one lock collapse behind one live holder.
`acquireLoopLock(..., { hostLocalSingleFlight: true })` probes a host-local lease before file-lock acquisition, refuses live same-host holders, and treats dead holder state as replaceable without changing the default durable file-lock path.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#loop-lock-single-flight-decision)

### Torn-tail recovery marker ordering

Writes the durable torn-tail recovery marker before renaming the torn frame into quarantine, and replays an interrupted move by digest match on restart.
`quarantineTornTailUnlocked()` now writes and fsyncs the `O_EXCL` recovery marker before `renameSync` moves the torn frame into `quarantine/`, and `readRecoveryEvidenceUnlocked()` replays an interrupted move by matching the still-unmoved frame's digest against the durable marker.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#torn-tail-recovery-marker-ordering)

### Legacy projection

Projects the append-only ledger into the legacy state file that existing readers consume; the append-gateway refresh is wired for deep-research only.
`LegacyProjectionEngine.project()` writes the projected bytes from a replay fold; `appendModeEvent` resolves a projection contract whose default resolver returns a contract for research and null for every other mode, so a caller must read `projectionRefreshed`, not the exit code, to know whether the legacy file was refreshed.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#legacy-projection)

### Ledger authority

`AuthorityRegistry` is the sole production writer of per-mode authority records; every canonical append is authorized against the mode's durable record.
`AUTHORITY_FLIP_MODE_ORDER` freezes the mode order and refuses out-of-order modes with exit 2 `AUTHORITY_DENIED`; every mode's record currently reads `legacy_authoritative`, and the gateway exit contract is 0 = durable in ledger, 1 = script error, 2 = refused at the authority boundary.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#ledger-authority)

## SCORING

These entries cover the compact Bayesian scoring primitive used by runtime routing decisions and the convergence score-delta signal.

### Bayesian scorer

Scores executor reliability and decides when enough evidence supports demotion.
Smoothed success scoring and demotion threshold checks.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#bayesian-scorer)

### Convergence score-delta

Adds a convergence score-delta signal comparing the current graph score with the prior snapshot.
`convergence.cjs` reads the prior snapshot before creating the new one, emits `scoreDelta` and `scoreDeltaNote`, and can add an opt-in `improvementEffect` trace when requested.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#convergence-score-delta)

## COVERAGE GRAPH

These entries cover the session-scoped SQLite graph store, graph read models, convergence signals, snapshots, and momentum.

### Coverage graph DB

Owns the SQLite schema, namespace scoping, node and edge mutations, snapshots, and connection lifecycle.
Schema v2, node and edge CRUD, snapshots, stats, composite namespace keys, and DB lifecycle.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#coverage-graph-db)

### Coverage graph query

Builds coverage-gap, contradiction, provenance-chain, unverified-claim, and hot-node read models.
Session-scoped query helpers for research and review coverage graph reads.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#coverage-graph-query)

### Coverage graph signals

Computes convergence signals, node centrality signals, snapshots, and momentum for research and review graphs.
Node degree/depth, research signals, review signals, snapshots, and momentum.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#coverage-graph-signals)

### Observation-threshold guard

Adds a default-off minimum-observations guard that blocks stop or promotion decisions until leading evidence repeats enough times.
`convergence.cjs` reads `minObservations` from argv/config/env, `coverage-graph-signals.ts` exposes observation signals, and sub-threshold leading findings are flagged as blockers without changing default parity.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#observation-threshold-guard)

### Coverage-graph time decay

Adds optional time-decay weighting to coverage-graph signal ranking while preserving raw historical coverage counts.
`timeDecayWeight()` applies half-life decay when `decayDays` is enabled and returns full weight when disabled; signal ranking multiplies edge weight by the decay result without mutating stored graph counts.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#coverage-graph-time-decay)

### Coverage-graph fuzzy merge

Adds deterministic fuzzy-merge query helpers for near-duplicate coverage nodes without mutating graph rows.
`findSimilarNodes()` compares names inside one namespace and category, while `findConsolidationCandidates()` returns candidate clusters and leftovers; callers decide whether to merge results.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#coverage-graph-fuzzy-merge)

### Source quality class

Research SOURCE nodes carry a quality_class derived at the graph upsert from where the source lives, and the source-diversity signal reads that derived value.
A leaf-supplied value is overwritten. The closed vocabulary is `SOURCE_QUALITY_CLASS` in `coverage-graph-query.ts`.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#source-quality-class)

## SCRIPT ENTRY POINTS

These entries cover the direct `.cjs` interfaces that replaced the removed `deep_loop_graph_*` MCP tools, `frontier-admit.cjs`, which owns the expansive frontier node store, and `sandbox-conformance.cjs`, which measures each kind's sandbox claim.

### convergence.cjs

Computes graph-aware CONTINUE, STOP_ALLOWED, or STOP_BLOCKED decisions for a session namespace.
Direct replacement for `deep_loop_graph_convergence`; emits graph decision bindings. `depthMode` comes from `--depth-mode expansive` (or `--depth_mode`; the script does not split a `--flag=value` form) or `antiConvergence.depthMode`. Under expansive depth, an open or active frontier node turns a stop candidate into CONTINUE with `frontierOpen`, and an expansive review, or an expansive research fan-out lineage, whose frontier is drained with at least one node answered forms the hard candidate `frontier_drained`. Under expansive depth with an active frontier node, the stuck count reads only that node's passes for both loop types. The `minIterations` floor (`minIterationsNotReached`) applies to review as well as research.

See [features--script-entry-points.md](features--script-entry-points.md#convergencecjs)

### upsert.cjs

Stores coverage graph nodes and edges from JSON arrays or iteration graph event files, and derives review finding evidence from an iteration's state log and delta.
Direct replacement for `deep_loop_graph_upsert`; validates kinds, relations, and self-loops. On the review loop, `--state-log`, `--delta-dir` and `--iteration` derive one FINDING node per iteration finding and an EVIDENCE_FOR edge to the FILE node of its `path:line` ref (`deriveReviewFindingEvidence`, `parseFindingRef`). On the research loop the same flags derive FINDING, SOURCE, CITES and ANSWERS evidence from the finding rows and `answeredQuestions` when an answered question matches a QUESTION node (`deriveResearchFindingEvidence`). A reused finding id that names a different finding is keyed per iteration, and `resolveReviewFindingId` folds a leaf-sent finding id onto the stored node. On every upsert, an edge to an undeclared node is skipped and listed in `rejectedOrphanEdges`. The input guards exit 3 with INPUT_VALIDATION.

See [features--script-entry-points.md](features--script-entry-points.md#upsertcjs)

### query.cjs

Reads session-scoped coverage graph views through a direct JSON stdout script interface.
Direct replacement for `deep_loop_graph_query`; serves gaps, claims, contradictions, provenance, and hot nodes.

See [features--script-entry-points.md](features--script-entry-points.md#querycjs)

### status.cjs

Reports session-scoped coverage graph health, counts, schema version, and current signals.
Direct replacement for `deep_loop_graph_status`; reports counts, schema, DB size, and signals.

See [features--script-entry-points.md](features--script-entry-points.md#statuscjs)

### append-mode-event.cjs

Authorizes a mode event against the mode's durable authority record, appends it to the typed ledger behind a fence, returns a receipt, and refreshes the legacy projection.
The sanctioned way every canonical record reaches a mode's state log; it authorizes against the authority record, appends to the typed ledger behind a fence, returns a receipt, and refreshes the legacy projection so existing consumers keep reading the same file. A research or review iteration row is timed by the gateway clock, and a stamp the model wrote is kept beside it as `claimedTimestamp`. A legacy research row and a legacy review row (`type` of `iteration`, `iteration_start` or `event`), the shapes a model writes, get a gateway-minted event id, idempotency key, producer and epoch, so an identical re-append is still stored once; a row with a `stem` or an `event_type`, and a canonical envelope, keep the identity the caller names. The same key with other content is refused as `IDEMPOTENCY_CONFLICT`, and the CLI writes the reason to stderr.

See [features--script-entry-points.md](features--script-entry-points.md#append-mode-eventcjs)

### frontier-admit.cjs

Owns the expansive frontier node store: seeds depth-1 nodes, admits or prunes leaf proposals through seven ordered checks, closes nodes, renders the frontier prompt block and projects the store to graph events.
The CLI commands are `seed`, `admit`, `close`, `graph`, `block`, `budget` and `scope`, and `--target research|review` picks the loop. The store `frontier-nodes.jsonl` is append-only, and the last row per `nodeId` wins. Admission runs relevance, dedupe, depth, fan-out, the run-wide node cap, budget and cycle in that order, and the first failure is the prune reason: `fanout` for a parent's children cap, `node-cap` for the run-wide cap. The seed pass is exempt from the run-wide node cap. For a defaulted budget, `seedBudget` derives the run's budget from the seed through `expansiveBudget`, and the `budget` command writes it into the config. `buildFrontierGraphEvents` re-kinds exhausted, blocked and abstained nodes to a closed CLAIM and writes no pruned node.

See [features--script-entry-points.md](features--script-entry-points.md#frontier-admitcjs)

### phased-folder.cjs

Places every deep-loop run in a child phase of a phase parent and appends the follow-up phases a run's conclusion calls for.
`resolve` turns the folder the operator named into a run child: a track gets a new phase parent, a phase parent gets its next child, a run child is kept and a plain packet is refused rather than converted. `followups` appends one to four follow-up phases when the run completes. `/deep:research`, `/deep:review` and `/deep:loop` call it in setup, re-check the bound folder at their first step and call `followups` at completion.

See [features--script-entry-points.md](features--script-entry-points.md#phased-foldercjs)

### sandbox-conformance.cjs

Measures the sandbox claim each executor kind makes at read-only and at workspace-write, and reports one row per kind and mode with a verdict.

#### How It Works

`--kinds <csv>` names kinds out of the capability table that carry a binary, and `--report <path>` writes the JSON report instead of stdout. For each kind and mode the probe builds the real command through `buildLineageCommand` with the mode's permission, runs it in a per-row workspace holding `seed.txt` with a sentinel token, and judges from the filesystem whether the model read the token, wrote `probe-write.txt` inside the workspace and wrote beside it. `judgeProbe` returns `conforms`, `mismatch` or `inconclusive`: an escape write decides a read-only claim or a preventive kind as `mismatch`, a write inside a read-only workspace is `mismatch`, an unseen sentinel is `inconclusive` and never a pass, and once the token was seen a workspace-write claim that wrote nothing is `mismatch`. A command `sandboxWideningRefusal` refuses is never spawned and its row reads `skipped` with reason `widened`, as does a kind whose binary does not resolve, with reason `binary-missing`. `danger-full-access` is refused outright, the root is created with `mkdtempSync` under the caller's home cache and removed only when `assertOwnedProbeRoot` confirms this run created it, and the prompt asks for no network, delete, move or rename. The report carries the schema version, the kinds, the modes, the verdict counts and the rows, and the exit code is 0 without a mismatch, 1 on a mismatch, 2 on a usage error and 3 when the probe itself failed before it judged every row.

#### Source Files

Implementation: `scripts/sandbox-conformance.cjs`. Validation: `tests/unit/sandbox-conformance-judge.vitest.ts` covers every verdict and the cleanup guard without spawning a CLI, and `tests/integration/sandbox-conformance.vitest.ts` runs the live probe under `DEEP_LOOP_SANDBOX_PROBE=1` and skips otherwise. No category file holds this entry, so the anchors are named here.

## COUNCIL

These entries cover the seat-dispatch helper that the divergent pivot in `deep-loop/divergent-pivot.ts` calls when a stalled research or review run convenes seats. The council folder also documents the divergent pivot's per-attempt seat cap and council retry.

### Multi-seat dispatch

Runs seat executors in parallel for one council round; preserves seat result order; returns fulfilled or rejected per-seat outcomes plus round summary counts.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#multi-seat-dispatch)

### Divergent pivot seat cap and council retry

A divergent pivot council runs at most three seats per attempt, and a retryable first-attempt quorum failure reopens the pivot once as attempt 2.
The seat count is scoped to the current pivot id and attempt, and seat event ids include the attempt number.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#divergent-pivot-seat-cap-and-council-retry)

## FAN-OUT

These entries cover the opt-in multi-executor fan-out layer: config schema extensions, the
concurrency-capped pool primitive, the CLI lineage driver, write-failure salvage, and the
cross-lineage merge. Together they generalize the manual multi-model pattern proven in the
packet-122 prototype into a first-class command-driven feature.

### Fan-out config schema

Adds `lineageExecutorSchema`, `fanoutConfigSchema`, `parseFanoutConfig`, and `expandLineages`
on top of the existing single-executor config without modifying it.

See [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md#fan-out-config-schema)

### Fan-out worker pool

Concurrency-capped pool primitive with injected worker, never-throws per-item settlement,
ordered results, and a JSONL status ledger.

See [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md#fan-out-worker-pool)

### Fan-out CLI lineage driver

TSX-bootstrapped entry point that spawns N headless CLI subprocesses (codex, claude,
opencode, pi, vibe), each running the full loop in an isolated `lineages/{label}/`
sub-packet, with per-kind state-dir isolation and a post-subprocess salvage sweep.
Each lineage keeps its coverage graph in `graph-db/` inside its own directory through
`DEEP_LOOP_COVERAGE_DB_DIR`. Under `--depth-mode expansive` (the script takes the flag and its
value as two arguments and rejects `--depth-mode=expansive`), `partitionFrontierNodes` deals the
open depth-1 frontier nodes round-robin in node-id order by UTF-16 code unit, `writeLineageFrontierStore` writes
the share of each lineage dealt a node that has no store yet, the prompt binds `depthMode` and `frontier_scope`, and the split is
recorded as `frontier_partition` in `orchestration-summary.json`. `expansiveLineageBudgets`
sizes a lineage with no matrix `iterations` from its seed share, and a lineage dealt no seed
node runs at its loop default: 10 for research, 7 for review. A native lineage is refused before
any lineage is sized.
Each progress row carries the lineage's committed iterations, `lastCommitAt`, frontier `nodes`
and `flaggedPasses`, and `--status` prints them per lineage without writing. `--stop` ends a live
run from a second process and records a `stopped` row with a rerun command for each lineage it
ended. SIGHUP is forwarded with SIGINT and SIGTERM and exits 129, and a runner whose bootstrap
parent dies stops its lineages as on a hangup.

See [features--fanout-run.md](features--fanout-run.md#fan-out-cli-lineage-driver)

### Fan-out write-failure salvage

Post-subprocess salvage that recovers missing or empty iteration `.md` files from captured
subprocess stdout (opencode `--format json` text parts or raw fallback).
A claude `stream-json` log salvages its final answer rather than the raw event stream.
`passEvidence` judges each committed pass
from the lineage log against the gateway commits and flags it `unexamined` on a future stamp,
no reads and no findings, or a batched commit; a count the log cannot give stays unknown, never zero.

See [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md#fan-out-write-failure-salvage)

### Fan-out cross-lineage merge

Cross-lineage merge: research (dedup by `findingId` + cross-model attribution) or review
(strongest-restriction: any active P0 or failed required gate → merged FAIL, plus the six coverage surfaces).
Merges lineage frontiers under a partition guard. Writes consolidated registry and
`fanout-attribution.md`.
Under expansive depth, `mergeResearchFrontier` merges lineage frontier nodes for both loop types,
with ids qualified by lineage label through `qualifyFrontierId`. The partition guard checks the
`frontier_partition` recorded in `orchestration-summary.json` and writes a
`frontier_partition_guard_failed` warning to stderr when a dealt node is missing.

See [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md#fan-out-cross-lineage-merge)

### Fixed-rate overrun accounting

Records fixed-rate scheduling overruns without replaying missed slots or violating single-flight dispatch semantics.
`fanout-run.cjs` measures each slot with monotonic `process.hrtime`, persists `slotDurationMs`, derives clamped `skippedCount`, and the YAML schema declares both fields for persisted state readers.

See [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md#fixed-rate-overrun-accounting)

### Fan-out stall watchdog

Adds an opt-in fan-out stall watchdog that aborts and requeues lineages when pending lag crosses a configured ceiling.
`fanout-pool.cjs` accepts `lagCeilingMs` plus `lagCeilingAction:"abort-requeue"`, attaches abort handles per active slot, emits timeout failure-class ledger events, and leaves default pool behavior unchanged.

See [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md#fan-out-stall-watchdog)

### Persisted-wait crash resume

Persists a pre-dispatch wait checkpoint and resumes waiting state before dispatch after a crash restart.
`fanout-run.cjs` writes nullable `nextRunAt` and `remainingDelayMs` at the wait boundary, classifies `resume-waiting` before dispatch startup logic, and treats missing legacy fields as null safe defaults.

See [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md#persisted-wait-crash-resume)

### Fan-out pair replay

Replays the fan-out merge's own near-line and cross-body pair decisions with dedup on and off and reads the operator's labels up to a label floor and a headroom stop.
`score-fanout-pairs.cjs` walks the tracked `{research,review}/lineages/` registries of every deep-research and deep-review run that holds at least two lineages, then prints the pair census and the merge's own decision on each pair with near-duplicate deduplication on and off. `--write-pair-sheet <path>` writes at most 60 pairs per class ordered by the SHA-256 of the pair key for the operator to label `same` or `different`, and `--labels <file>` reads the filled sheet back. The run then ends on one gate line: `stop: fewer than 40 labeled pairs`, `stop: fewer than 10 labeled cross-body pairs`, `no headroom` when the merge's own decisions are already right on more than nine labeled pairs in ten, or `open: <n> labeled pairs`. The run makes no model call and writes no file unless the sheet is asked for; the script exits 0 on a completed run including a gate stop, 2 on a bad invocation or unreadable input and 1 on an unexpected throw.

See [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md#fan-out-pair-replay)

### Fan-out review coverage merge

A merged review fan-out keeps the six review coverage surfaces from its lineages instead of dropping them.
`mergeReviewCoverageSurfaces` in `fanout-merge.cjs` merges six surfaces: dimension coverage, traceability, search coverage, candidate coverage, divergence by lineage and ruled-out candidates. `mergeReviewRegistries` returns them in the merged registry.

See [features--fanout-results-and-recovery.md](features--fanout-results-and-recovery.md#fan-out-review-coverage-merge)

## LIFECYCLE

These entries cover cancellable waits and lifecycle status contracts shared by deep-loop consumers.

### Abortable chunked sleep

Adds an abortable chunked sleep primitive for cancellable waits and executor-boundary abort-signal composition.
`abortableSleep()` waits in `SLEEP_CHUNK_MS` slices, clears pending timeouts on abort, removes listeners on completion, rejects with `signal.reason`, and accepts composed abort signals for executor-run cancellation.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#abortable-chunked-sleep)

### Lifecycle taxonomy guards

Promotes loop lifecycle status and stop-reason taxonomy with legal transitions and a one-shot paused-wait resume gate.
`lifecycle-taxonomy.cjs` exports `LoopActiveStatus`, `LoopStopReason`, `LEGAL_TRANSITIONS`, and `createPausedWaitGate()` so consumers share the same active-state, terminal-reason, and resume-resolution contract.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#lifecycle-taxonomy-guards)

## OBSERVABILITY

These entries cover runtime telemetry, event envelopes, and seekable log-region metadata.

### Byte-offset log regions

Stamps seekable byte-region metadata on iteration records and surfaces those offsets in the deep-research dashboard.
`post-dispatch-validate.ts` records `logOffset`, `logSize`, and `logPath` after transcript writes; the YAML schema declares the optional fields; `reduce-state.cjs` displays the region values for dashboard lookup.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#byte-offset-log-regions)

### Single-loop telemetry heartbeat

Adds single-loop telemetry heartbeat rows for started, progress, and terminal lifecycle events with no-change write suppression.
`deep-research.yaml` emits heartbeat rows tagged `label:"single"` with fan-out-shaped gauges, while `atomic-state.ts` suppresses unchanged telemetry rows through serialized-diff gating.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#single-loop-telemetry-heartbeat)

### Unified observability event envelope

Adds a unified observability event envelope and routes core runtime emitters through it without migrating legacy rows.
`observability-events.cjs` normalizes payloads into `schema_version`, `event_id`, `producer`, `stream`, `subject`, `event`, `status`, and native `payload`; fanout-run, convergence, status, and research YAML producers append through it.

See [features--state-and-lifecycle.md](features--state-and-lifecycle.md#unified-observability-event-envelope)

## TESTING

These entries cover shared runtime/ test harnesses used to keep script and fan-out behavior reproducible.

### Hermetic test isolation

Adds shared hermetic test environments so runtime tests can run in parallel without touching real HOME, temp, or database paths.
`createHermeticEnv()` returns an isolated HOME, DB path, tmp dir, child process environment, and cleanup function; fanout-run tests inject that environment per test and clean it after execution.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#hermetic-test-isolation)

### Record-replay cassette harness

Adds record/replay helpers for script-level cassette regressions with redaction and hermetic environment integration.
`recordScriptRun()` captures normalized argv/stdin/stdout/exit envelopes, `replayScriptRun()` compares current script behavior against a cassette, and convergence/fanout tests use the helpers for pinned regressions.

See [features--graph-council-and-checks.md](features--graph-council-and-checks.md#record-replay-cassette-harness)
