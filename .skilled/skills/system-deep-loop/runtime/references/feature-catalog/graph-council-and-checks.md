---
title: "runtime/: GRAPH COUNCIL AND CHECKS"
description: "Feature catalog for COVERAGE GRAPH, COUNCIL, SCORING, VALIDATION and TESTING."
version: 1.4.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "coverage graph db"
  - "coverage-graph-db.ts"
  - "initialize coverage graph"
  - "sqlite namespace scoping"
  - "node edge crud graph"
  - "coverage graph query"
  - "coverage-graph-query.ts"
  - "query coverage gaps"
  - "provenance chain lookup"
  - "hot-node read model"
  - "coverage graph signals"
  - "coverage-graph-signals.ts"
  - "compute convergence signals"
  - "node centrality momentum"
  - "research review graph signals"
  - "observation-threshold guard"
  - "observation-threshold-guard"
  - "observation-threshold guard runtime"
  - "coverage graph observation-threshold guard"
  - "coverage-graph time decay"
  - "coverage-graph-time-decay"
  - "coverage-graph time decay runtime"
  - "coverage graph coverage-graph time decay"
  - "coverage-graph fuzzy merge"
  - "coverage-graph-fuzzy-merge"
  - "coverage-graph fuzzy merge runtime"
  - "coverage graph coverage-graph fuzzy merge"
  - "source quality class"
  - "quality_class"
  - "source diversity quality"
  - "source node quality class"
  - "multi-seat dispatch"
  - "multi-seat-dispatch.cjs"
  - "dispatch council seats"
  - "parallel seat execution"
  - "per-seat outcome aggregation"
  - "divergent pivot seat cap"
  - "council quorum retry"
  - "maxCouncilSeatOutputs"
  - "pivot attempt 2"
  - "bayesian scorer"
  - "bayesian-scorer.ts"
  - "score executor reliability"
  - "laplace smoothing success probability"
  - "demotion threshold check"
  - "convergence score-delta"
  - "convergence-score-delta"
  - "convergence score-delta runtime"
  - "scoring convergence score-delta"
  - "post-dispatch validate"
  - "post-dispatch-validate.ts"
  - "validate after dispatch"
  - "verification confidence scoring"
  - "degraded verification events"
  - "llm-judge hardening"
  - "llm-judge-hardening"
  - "llm-judge hardening runtime"
  - "validation llm-judge hardening"
  - "system-deep-loop-guard"
  - "deep route guard plugin"
  - "tool.execute.before dispatch guard"
  - "Deep Route mode mismatch detection"
  - "loop-like repeated dispatch detection"
  - "loop-guard state cleanup"
  - "loop-guard state retention"
  - "hermetic test isolation"
  - "hermetic-test-isolation"
  - "hermetic test isolation runtime"
  - "testing hermetic test isolation"
  - "record-replay cassette harness"
  - "record-replay-cassette-harness"
  - "record-replay cassette harness runtime"
  - "testing record-replay cassette harness"
---

# runtime/: GRAPH COUNCIL AND CHECKS

**COVERAGE GRAPH**

These entries cover the session-scoped SQLite graph store, graph read models, convergence signals, snapshots, and momentum.

**COUNCIL**

These entries cover the seat-dispatch helper that the divergent pivot in `deep-loop/divergent-pivot.ts` calls when a stalled research or review run convenes seats. The council folder also documents the divergent pivot's per-attempt seat cap and council retry.

**SCORING**

These entries cover the compact Bayesian scoring primitive used by runtime routing decisions and the convergence score-delta signal.

**VALIDATION**

This entry covers post-dispatch artifact validation, optional verification confidence, and review-depth advisory enforcement.

**TESTING**

These entries cover shared runtime/ test harnesses used to keep script and fan-out behavior reproducible.

## Coverage graph DB

Owns the SQLite schema, namespace scoping, node and edge mutations, snapshots, and connection lifecycle.

This feature belongs to the coverage graph group and is catalogued as F011 in the `runtime/` inventory.

### How It Works

Schema v2, node and edge CRUD, snapshots, stats, composite namespace keys, and DB lifecycle.

Each fan-out CLI lineage keeps its coverage graph in `graph-db/` inside its own directory: `fanout-run.cjs` exports `DEEP_LOOP_COVERAGE_DB_DIR` to it, so the graph steps stay inside the lineage write surface instead of the shared runtime database.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-db.ts` | Runtime | Schema v2, node and edge CRUD, snapshots, stats, composite namespace keys, and DB lifecycle. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/lifecycle/db-open-close.vitest.ts` | Automated test | Primary regression coverage for Coverage graph DB. |
| `tests/integration/upsert-script.vitest.ts` | Integration | Storage behavior through public script. |
| `tests/integration/review-depth-graph.vitest.ts` | Integration | Review graph fixture coverage. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-db.ts`, `tests/lifecycle/db-open-close.vitest.ts`
- [Coverage graph query](#coverage-graph-query)

## Coverage graph query

Builds coverage-gap, contradiction, provenance-chain, unverified-claim, and hot-node read models.

This feature belongs to the coverage graph group and is catalogued as F012 in the `runtime/` inventory.

### How It Works

Session-scoped query helpers for research and review coverage graph reads.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-query.ts` | Runtime | Session-scoped query helpers for research and review coverage graph reads. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/integration/query-script.vitest.ts` | Automated test | Primary regression coverage for Coverage graph query. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-query.ts`, `tests/integration/query-script.vitest.ts`
- [Coverage graph DB](#coverage-graph-db)
- [Coverage graph signals](#coverage-graph-signals)

## Coverage graph signals

Computes convergence signals, node centrality signals, snapshots, and momentum for research and review graphs.

This feature belongs to the coverage graph group and is catalogued as F013 in the `runtime/` inventory.

### How It Works

Node degree/depth, research signals, review signals, snapshots, and momentum.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-signals.ts` | Runtime | Node degree/depth, research signals, review signals, snapshots, and momentum. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/integration/convergence-script.vitest.ts` | Automated test | Primary regression coverage for Coverage graph signals. |
| `tests/integration/status-script.vitest.ts` | Integration | Status signal coverage. |
| `tests/integration/review-depth-convergence.vitest.ts` | Integration | Review-depth convergence fixture coverage. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-signals.ts`, `tests/integration/convergence-script.vitest.ts`
- [Coverage graph query](#coverage-graph-query)

## Observation-threshold guard

Adds a default-off minimum-observations guard that blocks stop or promotion decisions until leading evidence repeats enough times.

This feature belongs to the coverage graph group and is catalogued as F039 in the `runtime/` inventory.

### How It Works

`convergence.cjs` reads `minObservations` from argv/config/env, `coverage-graph-signals.ts` exposes observation signals, and sub-threshold leading findings are flagged as blockers without changing default parity.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-signals.ts` | Runtime | observation-threshold guard. |
| `scripts/convergence.cjs` | Runtime | observation-threshold guard. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/integration/convergence-script.vitest.ts` | Automated test | Primary regression coverage for Observation-threshold guard. |
| `tests/unit/convergence-score-delta.vitest.ts` | Automated test | Primary regression coverage for Observation-threshold guard. |
| `tests/unit/coverage-graph-signals.vitest.ts` | Automated test | Primary regression coverage for Observation-threshold guard. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-signals.ts`, `scripts/convergence.cjs`, `tests/integration/convergence-script.vitest.ts`, `tests/unit/convergence-score-delta.vitest.ts`, `tests/unit/coverage-graph-signals.vitest.ts`
- [coverage graph](#coverage-graph-db) — Coverage graph category

## Coverage-graph time decay

Adds optional time-decay weighting to coverage-graph signal ranking while preserving raw historical coverage counts.

This feature belongs to the coverage graph group and is catalogued as F040 in the `runtime/` inventory.

### How It Works

`timeDecayWeight()` applies half-life decay when `decayDays` is enabled and returns full weight when disabled; signal ranking multiplies edge weight by the decay result without mutating stored graph counts.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-signals.ts` | Runtime | coverage-graph time decay. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/coverage-graph-signals.vitest.ts` | Automated test | Primary regression coverage for Coverage-graph time decay. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-signals.ts`, `tests/unit/coverage-graph-signals.vitest.ts`
- [coverage graph](#coverage-graph-db) — Coverage graph category

## Coverage-graph fuzzy merge

Adds deterministic fuzzy-merge query helpers for near-duplicate coverage nodes without mutating graph rows.

This feature belongs to the coverage graph group and is catalogued as F041 in the `runtime/` inventory.

### How It Works

`findSimilarNodes()` compares names inside one namespace and category, while `findConsolidationCandidates()` returns candidate clusters and leftovers; callers decide whether to merge results.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-query.ts` | Runtime | coverage-graph fuzzy merge. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/coverage-graph-query.vitest.ts` | Automated test | Primary regression coverage for Coverage-graph fuzzy merge. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-query.ts`, `tests/unit/coverage-graph-query.vitest.ts`
- [coverage graph](#coverage-graph-db) — Coverage graph category

## Source quality class

**Source quality class (quality_class)**

Research SOURCE nodes carry a quality_class derived at the graph upsert from where the source lives, and the source-diversity signal reads that derived value.

The graph upsert sets `quality_class` on each research SOURCE node from where the source lives. A `quality_class` the leaf supplies is overwritten, so a leaf cannot raise source diversity by naming a class. The source-diversity signal reads the derived value.

### How It Works

#### Derivation

`runtime/scripts/upsert.cjs` `deriveSourceQualityClass` derives the class from the source `path`, then `name`, then `label`, then `id`, and writes it on research SOURCE nodes. `classifySourceLocation` classifies each field in turn, and the first field that names a real location decides the class. A free-text field, such as a name with spaces, classifies as `unclassified` and falls through to the next field. The derived value replaces any leaf-supplied `quality_class`.

Only a `.jsonl` path, or a `.json` path whose file name mentions a ledger, is `ledger-state`. A `.ts`, `.cjs` or doc file whose name mentions a ledger keeps its code, spec or doc class, so citing a ledger schema or a ledger script does not add a ledger source kind.

#### Closed Vocabulary

`runtime/lib/coverage-graph/coverage-graph-query.ts` exports the frozen `SOURCE_QUALITY_CLASS` vocabulary: `repo-code`, `repo-test`, `repo-spec`, `skill-doc`, `ledger-state`, `external-doc`, `external-other` and `unclassified`.

#### Diversity Signal

The source-diversity signal counts the distinct derived classes a question's cited sources reach, not a value the leaf wrote. It skips `unclassified`, which names no location, so an unclassified source adds no source kind and does not raise the count. The stored class on each source is unchanged.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/upsert.cjs` | Script | Derives and writes `quality_class` in the node loop for research SOURCE nodes. |
| `.skilled/skills/system-deep-loop/runtime/lib/coverage-graph/coverage-graph-query.ts` | Shared | Exports the closed `SOURCE_QUALITY_CLASS` vocabulary and the safe metadata keys. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/integration/upsert-script.vitest.ts` | Vitest | Derivation and strip cases. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-graph-upsert.vitest.ts` | Vitest | A leaf-supplied value does not survive the research upsert path. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/coverage-graph-signals.vitest.ts` | Vitest | Fixtures seeded through `upsert` whose source names derive distinct classes. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/convergence-script.vitest.ts` | Vitest | An unclassified source is not counted as a distinct source kind. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/source-quality-class-derivation.md` | Manual playbook | DLR-061: derived `quality_class` on research SOURCE nodes. |

### Related

- [Coverage graph signals](#coverage-graph-signals)
- [Coverage graph query](#coverage-graph-query)

## Multi-seat dispatch

Runs seat executors in parallel for one council round; preserves seat result order; returns fulfilled or rejected per-seat outcomes plus round summary counts.

This feature belongs to the council group and is catalogued as F018 in the `runtime/` inventory.

### How It Works

Promise.allSettled-based fan-out across N seats per council round. Each seat receives the round prompt and an isolated workspace; results are preserved in seat order regardless of completion order. Per-round summary counts (fulfilled / rejected / total) emitted to the round JSONL alongside per-seat outcomes.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/council/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/council/multi-seat-dispatch.cjs` | Runtime | Parallel seat dispatcher with order-preserving result aggregation. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/council/multi-seat-dispatch.vitest.ts` | Automated test | Primary regression coverage for Multi-seat dispatch. |

### Related

- Primary sources: `lib/council/multi-seat-dispatch.cjs`, `tests/council/multi-seat-dispatch.vitest.ts`

## Divergent pivot seat cap and council retry

A divergent pivot council runs at most three seats per attempt, and a retryable first-attempt quorum failure reopens the pivot once as attempt 2.

A divergent pivot runs a council of seats. The seat cap is three per council attempt. When the first attempt misses council quorum in a retryable way, the workflow reopens the pivot once as attempt 2, and that retry is the only re-entry.

### How It Works

#### Seat Cap

`maxCouncilSeatOutputs` defaults to 3 in `runtime/lib/deep-loop/divergent-pivot.ts`. The research and review pivot scripts scope the seat count to the current pivot id and attempt.

#### One Retry

When finalize reports a retryable council quorum failure, the research and review command workflows reopen the pivot once as attempt 2. The skip condition stops any further retry, so attempt 2 never reopens.

#### Attempt Identity

Seat event ids include the attempt number, so attempt 2 does not reuse attempt 1 event ids or seat paths. `runtime/scripts/divergent-pivot.cjs` carries the attempt number and the retry signal through its `prepare` and `finalize` subcommands, which is the seam the workflows call.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/divergent-pivot.ts` | Shared | Seat cap default, seat scope and retryable quorum result. |
| `.skilled/skills/system-deep-loop/runtime/scripts/divergent-pivot.cjs` | Script | Carries the attempt number and retry signal through `prepare` and `finalize`. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/divergent-research-pivot.ts` | Script | Scopes the research seat count to the pivot id and attempt. |
| `.skilled/skills/system-deep-loop/deep-review/scripts/divergent-review-pivot.ts` | Script | Scopes the review seat count to the pivot id and attempt. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Command workflow | `step_retry_divergent_pivot_once` reopens the research pivot once as attempt 2 after a retryable quorum failure. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | `step_retry_divergent_pivot_once` reopens the review pivot once as attempt 2 after a retryable quorum failure. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/integration/divergent-pivot.vitest.ts` | Vitest | Seat scope, the attempt-2 retry, and attempt identity cases. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/divergent-pivot-seat-scope.vitest.ts` | Vitest | Seat-count scope per pivot id and attempt. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/divergent-pivot-cli.vitest.ts` | Vitest | The CLI seam: `finalize` prints a retryable quorum failure, and a second `prepare` returns attempt 2 with three missing seats and attempt-2 seat paths. |
| `.skilled/skills/system-deep-loop/runtime/tests/council/multi-seat-dispatch.vitest.ts` | Vitest | Multi-seat dispatch with any seat ids, unchanged by this behavior. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/council/divergent-council-quorum-retry.md` | Manual playbook | DLR-062: three seats per attempt and one retry after a first-attempt quorum miss. |

### Related

- [Multi-seat dispatch](#multi-seat-dispatch)

## Bayesian scorer

Scores executor reliability and decides when enough evidence supports demotion.

This feature belongs to the scoring group and is catalogued as F010 in the `runtime/` inventory.

### How It Works

Smoothed success scoring and demotion threshold checks.

The scorer has no production caller. It is a test-only primitive, and its unit test is the only code that imports it.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/bayesian-scorer.ts` | Runtime | Smoothed success scoring and demotion threshold checks. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/bayesian-scorer.vitest.ts` | Automated test | Primary regression coverage for Bayesian scorer. |

### Related

- Primary sources: `lib/deep-loop/bayesian-scorer.ts`, `tests/unit/bayesian-scorer.vitest.ts`

## Convergence score-delta

Adds a convergence score-delta signal comparing the current graph score with the prior snapshot.

This feature belongs to the scoring group and is catalogued as F038 in the `runtime/` inventory.

### How It Works

`convergence.cjs` reads the prior snapshot before creating the new one, emits `scoreDelta` and `scoreDeltaNote`, and can add an opt-in `improvementEffect` trace when requested.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `scripts/convergence.cjs` | Runtime | convergence score-delta signal. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/integration/convergence-script.vitest.ts` | Automated test | Primary regression coverage for Convergence score-delta. |
| `tests/unit/convergence-score-delta.vitest.ts` | Automated test | Primary regression coverage for Convergence score-delta. |

### Related

- Primary sources: `scripts/convergence.cjs`, `tests/integration/convergence-script.vitest.ts`, `tests/unit/convergence-score-delta.vitest.ts`
- [scoring](#bayesian-scorer) — Scoring category

## Post-dispatch validate

Validates iteration artifacts after dispatch and appends degraded verification events when optional checks fail.

This feature belongs to the validation group and is catalogued as F005 in the `runtime/` inventory.

### How It Works

Iteration markdown, JSONL, delta validation, review-depth v2 enforcement, and verification confidence scoring.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/post-dispatch-validate.ts` | Runtime | Iteration markdown, JSONL, delta validation, review-depth v2 enforcement, and verification confidence scoring. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/post-dispatch-validate.vitest.ts` | Automated test | Primary regression coverage for Post-dispatch validate. |
| `tests/integration/review-depth-validator.vitest.ts` | Integration | Review-depth validator enforcement coverage. |
| `tests/unit/dispatch-failure.vitest.ts` | Unit | Dispatch-failure validation coverage. |

### Related

- Primary sources: `lib/deep-loop/post-dispatch-validate.ts`, `tests/unit/post-dispatch-validate.vitest.ts`

## LLM-judge hardening

Hardens LLM judge validation with retries, dual timeouts, format-strip parsing, neutral fallback cards, and quarantine gating.

This feature belongs to the validation group and is catalogued as F043 in the `runtime/` inventory.

### How It Works

`post-dispatch-validate.ts` retries transient judge failures, strips markdown fences before fallback, emits a neutral `quarantined:true` card after exhausted parsing, and blocks quarantined cards from persistence, convergence, and coverage writes.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/post-dispatch-validate.ts` | Runtime | LLM-judge hardening. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/post-dispatch-validate.vitest.ts` | Automated test | Primary regression coverage for LLM-judge hardening. |

### Related

- Primary sources: `lib/deep-loop/post-dispatch-validate.ts`, `tests/unit/post-dispatch-validate.vitest.ts`
- [validation](#post-dispatch-validate) — Validation category

## system-deep-loop-guard

**system-deep-loop-guard (tool.execute.before plugin)**

Detection-layer OpenCode plugin with two checks: flags/blocks a Task dispatch whose declared Deep Route mode disagrees with `mode-registry.json`'s entry for the resolved target agent, and flags/blocks a session-scoped loop-like repeated `orchestrate`-to-command-owned-loop-executor dispatch.

Detection-layer enforcement for Task-tool dispatches targeting deep-loop sub-agents, with two independent checks. **Check 1 (mode-mismatch)**: on every `task` dispatch, the plugin resolves the real target agent (see Identity resolution below) against `mode-registry.json` and compares it to any `mode=X` value declared in the dispatch prompt's Deep Route header; a mismatch is flagged. **Check 2 (loop-repeat)**: the plugin also tracks, per session, how many times `orchestrate` has hand-dispatched the same command-owned loop executor (`deep-research`, `deep-review`, `prompt-improver`) without a command-driven iteration marker in the prompt; repeated hand-offs are flagged as loop-like.

This feature belongs to the validation group and is catalogued as F050 in the `runtime/` inventory. It complements `post-dispatch-validate.ts` (F005) from the opposite direction: that validator inspects the JSONL record a dispatch already produced; this plugin inspects the dispatch args *before* the call executes.

### How It Works

#### Identity resolution

`orchestrate.md`'s own dispatch convention sets `subagent_type: "general"` on every Task call regardless of target (the specialized agent's identity travels via `Agent: @X` / `Deep Route: ... target_agent=@X` text in the prompt body instead). `resolveTargetIdentity()` parses these prompt-text fields first, falling back to the raw `subagent_type` only when it isn't the generic `"general"` placeholder (covering callers that set it directly, e.g. this repo's own fan-out lineage prompts). Both checks below share this resolution step.

#### Check 1: mode-mismatch detection

For each `task` dispatch, the plugin reads `mode-registry.json` fresh (no caching), maps `agent -> workflowMode`, and extracts a `mode=X` token from the outgoing prompt text via regex. If the resolved target isn't a registry entry, or no `mode=X` token is present, or the mode matches, this check is a no-op.

#### Check 2: loop-repeat detection

For dispatches targeting a command-owned loop executor, the plugin persists a session-scoped dispatch count at `.skilled/skills/.state/loop-guard/{hex(sessionID)}.json` (atomic temp-file-then-rename write, following the `opencode-goal.js` precedent). A dispatch carrying an `Iteration: N of M` or `STATE SUMMARY` marker is recognized as command-driven (owned by the parent `/deep:*` command's own loop) and never increments the count. Non-command-driven dispatches: 1st is silent, 2nd+ warns, 3rd+ additionally blocks when `SYSTEM_DEEP_LOOP_GUARD_REJECT_LOOP=1` is set. Counts are isolated per `sessionID` and reset per target-agent.

#### Warn vs. reject

Default behavior for both checks is mutate-and-warn: on a mismatch or loop-repeat, the plugin appends a `[system-deep-loop-guard] WARN: ...` line to `.skilled/skills/.state/loop-guard/guard-warnings.log` (never to stdout/stderr, which OpenCode's TUI paints onto the prompt input line during `tool.execute.before`) and lets the dispatch proceed. `SYSTEM_DEEP_LOOP_GUARD_REJECT=1` switches Check 1 to fail-closed; `SYSTEM_DEEP_LOOP_GUARD_REJECT_LOOP=1` independently switches Check 2 to fail-closed. Both throw-blocks-dispatch mechanisms are confirmed via live testing against the installed OpenCode host — throwing from `tool.execute.before` genuinely prevents the underlying tool call from executing, not merely logging a warning.

#### Fail-open guard

Any internal error in either check (missing/unreadable registry, unexpected arg shape, unwritable loop-guard state directory) is swallowed and treated as a no-op — a bug in this plugin must never block an unrelated, correctly-routed dispatch.

#### Hard limits (by design)

Cannot create hard runtime identity (that remains host/FIX-5 territory). Does not catch a schema-valid, route-matched artifact that internally does semantically wrong-mode work — it only compares declared identity fields, not actual task content. Loop-repeat detection is session-scoped and per-target-agent; it cannot detect a cross-executor meta-loop (e.g. `deep-research`, then `deep-review`, then `deep-research` again) — only repeated hand-offs to the SAME executor.

#### State-directory cleanup (sweep, archive, prune)

Mirrors the `opencode-goal.js` retention pattern. On every `session.created` event (a new `event` hook), the plugin sweeps `.skilled/skills/.state/loop-guard/` for per-session state files untouched past `SYSTEM_DEEP_LOOP_GUARD_ACTIVE_RETENTION_DAYS` (default 2 days) and archives them into `.state/loop-guard/.archive/`, then prunes (deletes) archived files untouched past `SYSTEM_DEEP_LOOP_GUARD_ARCHIVE_RETENTION_DAYS` (default 90 days). The sweep itself is throttled to once per `SYSTEM_DEEP_LOOP_GUARD_SWEEP_INTERVAL_MS` (default 1 hour) via an in-memory per-plugin-instance timestamp. `guard-warnings.log` gets the same whole-file rotation as `opencode-goal.js`'s JSONL logs: if it has gone untouched past the archive-retention window, it is deleted before the next append rather than growing forever.

Unlike `opencode-goal.js`, this plugin needs no per-session mutation queue to make the sweep safe: every state-touching operation here is synchronous (`readdirSync`/`statSync`/`renameSync`/`writeFileSync`), and neither this hook nor `tool.execute.before` ever `await`s before touching a state file, so Node's single-threaded execution model already guarantees a sweep in progress cannot interleave with a concurrent dispatch's write.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.opencode/plugins/system-deep-loop-guard.js` | Script | OpenCode plugin entrypoint; registers the `tool.execute.before` hook; implements identity resolution and both checks. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.opencode/plugins/tests/system-deep-loop-guard.test.cjs` | Automated test | Hermetic regression coverage for export shape, identity resolution, both warn/reject toggles, command-driven/non-loop-executor exemptions, cross-session isolation, and both fail-open paths, run against a fixture registry (no live OpenCode session required). |

Live-verified against a real `opencode` session during development: hook registration, warn-mode logging, reject-mode blocking for both checks, fail-open on a missing registry, and pass-through for non-deep `subagent_type` values.

### Related

- Primary sources: `.opencode/plugins/system-deep-loop-guard.js`, `.opencode/plugins/tests/system-deep-loop-guard.test.cjs`
- [Post-dispatch validate](#post-dispatch-validate) — the post-dispatch counterpart this plugin complements from the pre-dispatch side.

## Hermetic test isolation

Adds shared hermetic test environments so runtime tests can run in parallel without touching real HOME, temp, or database paths.

This feature belongs to the testing group and is catalogued as F048 in the `runtime/` inventory.

### How It Works

`createHermeticEnv()` returns an isolated HOME, DB path, tmp dir, child process environment, and cleanup function; fanout-run tests inject that environment per test and clean it after execution.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/helpers/spawn-cjs.ts` | Automated test | Primary regression coverage for Hermetic test isolation. |
| `tests/unit/fanout-run.vitest.ts` | Automated test | Primary regression coverage for Hermetic test isolation. |

### Related

- Primary sources: `tests/helpers/spawn-cjs.ts`, `tests/unit/fanout-run.vitest.ts`
- [testing](#hermetic-test-isolation) — Testing category

## Record-replay cassette harness

Adds record/replay helpers for script-level cassette regressions with redaction and hermetic environment integration.

This feature belongs to the testing group and is catalogued as F049 in the `runtime/` inventory.

### How It Works

`recordScriptRun()` captures normalized argv/stdin/stdout/exit envelopes, `replayScriptRun()` compares current script behavior against a cassette, and convergence/fanout tests use the helpers for pinned regressions.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/helpers/spawn-cjs.ts` | Automated test | Primary regression coverage for Record-replay cassette harness. |
| `tests/integration/convergence-script.vitest.ts` | Automated test | Primary regression coverage for Record-replay cassette harness. |
| `tests/unit/fanout-run.vitest.ts` | Automated test | Primary regression coverage for Record-replay cassette harness. |

### Related

- Primary sources: `tests/helpers/spawn-cjs.ts`, `tests/integration/convergence-script.vitest.ts`, `tests/unit/fanout-run.vitest.ts`
- [testing](#hermetic-test-isolation) — Testing category
