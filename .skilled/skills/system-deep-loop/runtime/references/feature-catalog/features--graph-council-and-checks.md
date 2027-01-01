---
title: "runtime/: Graph council and checks"
description: "Feature catalog for coverage graph, council, scoring, validation and testing."
version: 1.4.4.0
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

# runtime/: Graph council and checks

[All features](feature-catalog.md) · [Coverage graph DB](#coverage-graph-db) · [Coverage graph query](#coverage-graph-query) · [Coverage graph signals](#coverage-graph-signals) · [Observation-threshold guard](#observation-threshold-guard) · [Coverage-graph time decay](#coverage-graph-time-decay) · [Coverage-graph fuzzy merge](#coverage-graph-fuzzy-merge) · [Source quality class](#source-quality-class) · [Multi-seat dispatch](#multi-seat-dispatch) · [Divergent pivot seat cap and council retry](#divergent-pivot-seat-cap-and-council-retry) · [Bayesian scorer](#bayesian-scorer) · [Convergence score-delta](#convergence-score-delta) · [Post-dispatch validate](#post-dispatch-validate) · [LLM-judge hardening](#llm-judge-hardening) · [system-deep-loop-guard](#system-deep-loop-guard) · [Hermetic test isolation](#hermetic-test-isolation) · [Record-replay cassette harness](#record-replay-cassette-harness) · [sandbox-conformance.cjs](#sandbox-conformancecjs)

---

## Coverage graph DB

Use this when a run needs to store or read back its coverage graph. It owns the SQLite schema, namespace scoping, node and edge mutations, snapshots and connection lifecycle.

### How it works

- Catalogued as F011 in the `runtime/` inventory, coverage graph group.
- Schema v2 with node and edge CRUD, snapshots, stats, composite namespace keys and DB lifecycle.
- Each fan-out CLI lineage keeps its coverage graph in `graph-db/` inside its own directory. `fanout-run.cjs` exports `DEEP_LOOP_COVERAGE_DB_DIR` to it, so the graph steps stay inside the lineage write surface instead of the shared runtime database.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-db.ts` | Code | Schema v2, node and edge CRUD, snapshots, stats, composite namespace keys and DB lifecycle. |
| `tests/lifecycle/db-open-close.vitest.ts` | Test | Opens and closes the SQLite DB across sequential script runs and returns a DB error when overlapping writers contend for the graph lock. |
| `tests/integration/upsert-script.vitest.ts` | Test | Storage behavior through the public upsert script. |
| `tests/integration/review-depth-graph.vitest.ts` | Test | Upserts review graph vocabulary nodes and candidate relation edges. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/coverage-graph-db.md` | Playbook | Scenario that names this feature |

### Related

- [Coverage graph query](#coverage-graph-query)

---

## Coverage graph query

Use this to ask the coverage graph what is still open. It builds the coverage-gap, contradiction, provenance-chain, unverified-claim and hot-node read models for research and review reads.

### How it works

- Catalogued as F012 in the `runtime/` inventory, coverage graph group.
- Session-scoped query helpers for research and review coverage graph reads.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-query.ts` | Code | Session-scoped query helpers for research and review coverage graph reads. |
| `tests/integration/query-script.vitest.ts` | Test | Runs the public query script: coverage gaps on a populated graph, well-formed JSON on an empty graph and input validation exits. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/coverage-graph-query.md` | Playbook | Scenario that names this feature |

### Related

- [Coverage graph DB](#coverage-graph-db)
- [Coverage graph signals](#coverage-graph-signals)

---

## Coverage graph signals

Use this to see whether a research or review graph is converging.

### How it works

- Catalogued as F013 in the `runtime/` inventory, coverage graph group.
- Computes convergence signals, node centrality signals, snapshots and momentum for research and review graphs.
- Reads node degree and depth, research signals and review signals.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-signals.ts` | Code | Node degree and depth, research signals, review signals, snapshots and momentum. |
| `tests/integration/convergence-script.vitest.ts` | Test | Exercises the signals through the public convergence script and its graph decisions. |
| `tests/integration/status-script.vitest.ts` | Test | Reports graph metrics and current signals through the public status script. |
| `tests/integration/review-depth-convergence.vitest.ts` | Test | Review-depth convergence fixtures: STOP blocking, the minimum-iteration floor and the custom dimension stop path. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/source-quality-class-derivation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/coverage-graph-signals.md` | Playbook | Scenario that names this feature |

### Related

- [Coverage graph query](#coverage-graph-query)

---

## Observation-threshold guard

Use this to keep a run from stopping or promoting on thin evidence. It is a minimum-observations guard that is off by default.

### How it works

- Catalogued as F039 in the `runtime/` inventory, coverage graph group.
- `convergence.cjs` reads `minObservations` from argv/config/env.
- `coverage-graph-signals.ts` exposes the observation signals.
- Sub-threshold leading findings are flagged as blockers without changing default parity.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-signals.ts` | Code | Exposes the observation signals the guard reads. |
| `scripts/convergence.cjs` | Code | Reads `minObservations` and flags sub-threshold leading findings as blockers. |
| `tests/integration/convergence-script.vitest.ts` | Test | Blocks research STOP under an explicit observation threshold until the leading finding is confirmed enough times. |
| `tests/unit/convergence-score-delta.vitest.ts` | Test | Normalizes min-observation config without enabling the guard implicitly and blocks STOP only below the observation threshold. |
| `tests/unit/coverage-graph-signals.vitest.ts` | Test | Marks findings below the observation threshold in the observation signals. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/observation-threshold-guard.md` | Playbook | Scenario that names this feature |

### Related

- [Coverage graph DB](#coverage-graph-db)

---

## Coverage-graph time decay

Use this when old coverage should count less than fresh coverage in signal ranking.

### How it works

- Catalogued as F040 in the `runtime/` inventory, coverage graph group.
- `timeDecayWeight()` applies half-life decay when `decayDays` is enabled and returns full weight when disabled.
- Signal ranking multiplies edge weight by the decay result without mutating stored graph counts.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-signals.ts` | Code | Applies half-life decay in `timeDecayWeight()` when `decayDays` is enabled. |
| `tests/unit/coverage-graph-signals.vitest.ts` | Test | `timeDecayWeight()` applies half-life decay and keeps the no-decay path at full weight. Decay touches ranking weight only, not structural counts. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/coverage-graph-time-decay.md` | Playbook | Scenario that names this feature |

### Related

- [Coverage graph DB](#coverage-graph-db)

---

## Coverage-graph fuzzy merge

Use this to find coverage nodes that say the same thing twice.

### How it works

- Catalogued as F041 in the `runtime/` inventory, coverage graph group.
- `findSimilarNodes()` compares names inside one namespace and category.
- `findConsolidationCandidates()` returns candidate clusters and leftovers.
- Callers decide whether to merge results. The helpers never mutate graph rows.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-query.ts` | Code | Deterministic fuzzy-merge helpers `findSimilarNodes()` and `findConsolidationCandidates()`. |
| `tests/unit/coverage-graph-query.vitest.ts` | Test | `findSimilarNodes()` skips identical names from other kinds and `findConsolidationCandidates()` clusters near duplicates without mutating graph rows. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/coverage-graph-fuzzy-merge.md` | Playbook | Scenario that names this feature |

### Related

- [Coverage graph DB](#coverage-graph-db)

---

## Source quality class

Use this to know what kind of source a research finding cites. Each research SOURCE node gets a `quality_class` derived at the graph upsert from where the source lives and the source-diversity signal reads that derived value.

### How it works

#### Derivation

- `runtime/scripts/upsert.cjs` `deriveSourceQualityClass` derives the class from the source `path`, then `name`, then `label`, then `id` and writes it on research SOURCE nodes.
- `classifySourceLocation` classifies each field in turn and the first field that names a real location decides the class.
- A free-text field, such as a name with spaces, classifies as `unclassified` and falls through to the next field.
- The derived value replaces any leaf-supplied `quality_class`, so a leaf cannot raise source diversity by naming a class.
- Only a `.jsonl` path, or a `.json` path whose file name mentions a ledger, is `ledger-state`.
- A `.ts`, `.cjs` or doc file whose name mentions a ledger keeps its code, spec or doc class, so citing a ledger schema or a ledger script does not add a ledger source kind.

#### Closed vocabulary

- `runtime/lib/coverage-graph/coverage-graph-query.ts` exports the frozen `SOURCE_QUALITY_CLASS` vocabulary: `repo-code`, `repo-test`, `repo-spec`, `skill-doc`, `ledger-state`, `external-doc`, `external-other` and `unclassified`.

#### Diversity signal

- The source-diversity signal counts the distinct derived classes a question's cited sources reach, not a value the leaf wrote.
- It skips `unclassified`, which names no location, so an unclassified source adds no source kind and does not raise the count.
- The stored class on each source is unchanged.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/upsert.cjs` | Code | Derives and writes `quality_class` in the node loop for research SOURCE nodes. |
| `.skilled/skills/system-deep-loop/runtime/lib/coverage-graph/coverage-graph-query.ts` | Code | Exports the closed `SOURCE_QUALITY_CLASS` vocabulary and the safe metadata keys. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/upsert-script.vitest.ts` | Test | Derivation and strip cases. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-graph-upsert.vitest.ts` | Test | A leaf-supplied value does not survive the research upsert path. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/coverage-graph-signals.vitest.ts` | Test | Fixtures seeded through `upsert` whose source names derive distinct classes. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/convergence-script.vitest.ts` | Test | An unclassified source is not counted as a distinct source kind. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/source-quality-class-derivation.md` | Playbook | DLR-061: derived `quality_class` on research SOURCE nodes. |

### Related

- [Coverage graph signals](#coverage-graph-signals)
- [Coverage graph query](#coverage-graph-query)

---

## Multi-seat dispatch

Use this when a council round needs its seats to run at the same time. It runs the seat executors in parallel for one round.

### How it works

- Catalogued as F018 in the `runtime/` inventory, council group.
- Promise.allSettled-based fan-out across N seats per council round.
- Each seat receives the round prompt and an isolated workspace.
- Results are preserved in seat order regardless of completion order.
- Per-round summary counts (fulfilled / rejected / total) are emitted to the round JSONL alongside per-seat outcomes.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/council/`.

### Source

| File | Type | Role |
|---|---|---|
| `lib/council/multi-seat-dispatch.cjs` | Code | Parallel seat dispatcher with order-preserving result aggregation. |
| `tests/council/multi-seat-dispatch.vitest.ts` | Test | Dispatches seats in parallel, preserves result order, captures per-seat failures and caps concurrency. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/council/multi-seat-dispatch.md` | Playbook | Scenario that names this feature |

---

## Divergent pivot seat cap and council retry

Use this when a divergent pivot convenes its council. It caps the seats per attempt and allows one retry after a retryable quorum failure.

### How it works

- `maxCouncilSeatOutputs` defaults to 3 in `runtime/lib/deep-loop/divergent-pivot.ts`. The research and review pivot scripts scope the seat count to the current pivot id and attempt.
- When `finalize` reports a retryable council quorum failure, the research and review command workflows reopen the pivot once as attempt 2. The skip condition stops any further retry, so attempt 2 never reopens and that retry is the only re-entry.
- Seat event ids include the attempt number, so attempt 2 does not reuse attempt 1 event ids or seat paths.
- `runtime/scripts/divergent-pivot.cjs` carries the attempt number and the retry signal through its `prepare` and `finalize` subcommands, which is the seam the workflows call.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/divergent-pivot.ts` | Code | Seat cap default, seat scope and retryable quorum result. |
| `.skilled/skills/system-deep-loop/runtime/scripts/divergent-pivot.cjs` | Code | Carries the attempt number and retry signal through `prepare` and `finalize`. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/divergent-research-pivot.ts` | Code | Scopes the research seat count to the pivot id and attempt. |
| `.skilled/skills/system-deep-loop/deep-review/scripts/divergent-review-pivot.ts` | Code | Scopes the review seat count to the pivot id and attempt. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | `step_retry_divergent_pivot_once` reopens the research pivot once as attempt 2 after a retryable quorum failure. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | `step_retry_divergent_pivot_once` reopens the review pivot once as attempt 2 after a retryable quorum failure. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/divergent-pivot.vitest.ts` | Test | Seat scope, the attempt-2 retry and attempt identity cases. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/divergent-pivot-seat-scope.vitest.ts` | Test | Seat-count scope per pivot id and attempt. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/divergent-pivot-cli.vitest.ts` | Test | The CLI seam: `finalize` prints a retryable quorum failure and a second `prepare` returns attempt 2 with three missing seats and attempt-2 seat paths. |
| `.skilled/skills/system-deep-loop/runtime/tests/council/multi-seat-dispatch.vitest.ts` | Test | Multi-seat dispatch with any seat ids, unchanged by this behavior. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/council/divergent-council-quorum-retry.md` | Playbook | DLR-062: three seats per attempt and one retry after a first-attempt quorum miss. |

### Related

- [Multi-seat dispatch](#multi-seat-dispatch)

---

## Bayesian scorer

Use this to score how reliable an executor has been and to decide when the evidence supports demoting it.

### How it works

- Catalogued as F010 in the `runtime/` inventory, scoring group.
- Smoothed success scoring and demotion threshold checks.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Limits

- The scorer has no production caller. It is a test-only primitive. Its unit test is the only code that imports it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/bayesian-scorer.ts` | Code | Smoothed success scoring and demotion threshold checks. |
| `tests/unit/bayesian-scorer.vitest.ts` | Test | Smoothed scores for zero and single calls, the demotion threshold and the minimum call count. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/scoring/bayesian-scorer.md` | Playbook | Scenario that names this feature |

---

## Convergence score-delta

Use this to see whether the graph score moved since the last snapshot.

### How it works

- Catalogued as F038 in the `runtime/` inventory, scoring group.
- `convergence.cjs` reads the prior snapshot before creating the new one.
- It emits `scoreDelta` and `scoreDeltaNote`.
- It can add an opt-in `improvementEffect` trace when requested.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/convergence.cjs` | Code | Reads the prior snapshot and emits `scoreDelta` and `scoreDeltaNote`. |
| `tests/integration/convergence-script.vitest.ts` | Test | Emits a null score delta before a prior snapshot exists and the delta from the latest prior snapshot. |
| `tests/unit/convergence-score-delta.vitest.ts` | Test | Rounded delta from prior snapshot metrics, null without a prior score and the opt-in improvement effect trace. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/scoring/convergence-score-delta.md` | Playbook | Scenario that names this feature |

### Related

- [Bayesian scorer](#bayesian-scorer)

---

## Post-dispatch validate

Use this to check the artifacts an iteration produced after its dispatch.

### How it works

- Catalogued as F005 in the `runtime/` inventory, validation group.
- Validates iteration markdown, JSONL and delta records after dispatch.
- Enforces review-depth v2 and scores verification confidence.
- Appends degraded verification events when optional checks fail.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/post-dispatch-validate.ts` | Code | Iteration markdown, JSONL, delta validation, review-depth v2 enforcement and verification confidence scoring. |
| `tests/unit/post-dispatch-validate.vitest.ts` | Test | Checks required JSONL fields, route proofs and byte log region metadata. |
| `tests/integration/review-depth-validator.vitest.ts` | Test | Review-depth v2 enforcement: missing search ledger, uncited ledger rows and broken finding links. |
| `tests/unit/dispatch-failure.vitest.ts` | Test | Dispatch-failure records when a crash happens before the iteration record is written. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/validation/post-dispatch-validate.md` | Playbook | Scenario that names this feature |

---

## LLM-judge hardening

Use this when an LLM judge validates iteration artifacts. It keeps transient judge failures from sinking a validation.

### How it works

- Catalogued as F043 in the `runtime/` inventory, validation group.
- `post-dispatch-validate.ts` retries transient judge failures and applies dual timeouts.
- It strips markdown fences before fallback (format-strip parsing).
- It emits a neutral `quarantined:true` fallback card after exhausted parsing.
- Quarantine gating blocks quarantined cards from persistence, convergence and coverage writes.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/post-dispatch-validate.ts` | Code | Retries, dual timeouts, fence stripping, neutral fallback cards and quarantine gating. |
| `tests/unit/post-dispatch-validate.vitest.ts` | Test | Recovers transient judge failures inside the retry window, strips markdown fences and issues a quarantined neutral fallback card after exhausted parse retries. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/validation/llm-judge-hardening.md` | Playbook | Scenario that names this feature |

### Related

- [Post-dispatch validate](#post-dispatch-validate)

---

## system-deep-loop-guard

Use this to catch a misrouted or loop-like deep-loop dispatch before it runs. It is a detection-layer OpenCode plugin that works through a `tool.execute.before` hook with two independent checks.

### How it works

- Catalogued as F050 in the `runtime/` inventory, validation group.
- It complements `post-dispatch-validate.ts` (F005) from the opposite direction. That validator inspects the JSONL record a dispatch already produced. This plugin inspects the dispatch args before the call executes.

#### Identity resolution

- `orchestrate.md`'s own dispatch convention sets `subagent_type: "general"` on every Task call regardless of target. The specialized agent's identity travels via `Agent: @X` / `Deep Route: ... target_agent=@X` text in the prompt body instead.
- `resolveTargetIdentity()` parses these prompt-text fields first. It falls back to the raw `subagent_type` only when it is not the generic `"general"` placeholder, which covers callers that set it directly, e.g. this repo's own fan-out lineage prompts.
- Both checks share this resolution step.

#### Check 1: mode-mismatch detection

- On every `task` dispatch the plugin reads `mode-registry.json` fresh (no caching), maps `agent -> workflowMode` and extracts a `mode=X` token from the outgoing prompt text via regex.
- The declared Deep Route mode is compared to the registry entry for the resolved target agent. A mismatch is flagged.
- If the resolved target is not a registry entry, or no `mode=X` token is present, or the mode matches, this check is a no-op.

#### Check 2: loop-repeat detection

- The plugin tracks, per session, how many times `orchestrate` has hand-dispatched the same command-owned loop executor (`deep-research`, `deep-review`, `prompt-improver`) without a command-driven iteration marker in the prompt. Repeated hand-offs are flagged as loop-like.
- It persists a session-scoped dispatch count at `.skilled/skills/.state/loop-guard/{hex(sessionID)}.json` (atomic temp-file-then-rename write, following the `opencode-goal.js` precedent).
- A dispatch carrying an `Iteration: N of M` or `STATE SUMMARY` marker is recognized as command-driven (owned by the parent `/deep:*` command's own loop) and never increments the count.
- Non-command-driven dispatches: 1st is silent, 2nd+ warns, 3rd+ additionally blocks when `SYSTEM_DEEP_LOOP_GUARD_REJECT_LOOP=1` is set.
- Counts are isolated per `sessionID` and reset per target-agent.

#### Warn vs reject

- Default behavior for both checks is mutate-and-warn. On a mismatch or loop-repeat the plugin appends a `[system-deep-loop-guard] WARN: ...` line to `.skilled/skills/.state/loop-guard/guard-warnings.log` and lets the dispatch proceed.
- It never writes to stdout/stderr, which OpenCode's TUI paints onto the prompt input line during `tool.execute.before`.
- `SYSTEM_DEEP_LOOP_GUARD_REJECT=1` switches Check 1 to fail-closed. `SYSTEM_DEEP_LOOP_GUARD_REJECT_LOOP=1` independently switches Check 2 to fail-closed.
- Both throw-blocks-dispatch mechanisms are confirmed via live testing against the installed OpenCode host. Throwing from `tool.execute.before` genuinely prevents the underlying tool call from executing, not merely logging a warning.

#### Fail-open guard

- Any internal error in either check (missing or unreadable registry, unexpected arg shape, unwritable loop-guard state directory) is swallowed and treated as a no-op.
- A bug in this plugin must never block an unrelated, correctly-routed dispatch.

#### State-directory cleanup

- Mirrors the `opencode-goal.js` retention pattern. On every `session.created` event (a new `event` hook) the plugin sweeps `.skilled/skills/.state/loop-guard/` for per-session state files untouched past `SYSTEM_DEEP_LOOP_GUARD_ACTIVE_RETENTION_DAYS` (default 2 days) and archives them into `.state/loop-guard/.archive/`.
- It then prunes (deletes) archived files untouched past `SYSTEM_DEEP_LOOP_GUARD_ARCHIVE_RETENTION_DAYS` (default 90 days).
- The sweep itself is throttled to once per `SYSTEM_DEEP_LOOP_GUARD_SWEEP_INTERVAL_MS` (default 1 hour) via an in-memory per-plugin-instance timestamp.
- `guard-warnings.log` gets the same whole-file rotation as `opencode-goal.js`'s JSONL logs. If it has gone untouched past the archive-retention window, it is deleted before the next append rather than growing forever.
- Unlike `opencode-goal.js`, this plugin needs no per-session mutation queue to make the sweep safe. Every state-touching operation here is synchronous (`readdirSync`/`statSync`/`renameSync`/`writeFileSync`).
- Neither this hook nor `tool.execute.before` ever `await`s before touching a state file, so Node's single-threaded execution model already guarantees a sweep in progress cannot interleave with a concurrent dispatch's write.

#### Validation notes

- Live-verified against a real `opencode` session during development: hook registration, warn-mode logging, reject-mode blocking for both checks, fail-open on a missing registry and pass-through for non-deep `subagent_type` values.

### Limits

- Cannot create hard runtime identity (that remains host/FIX-5 territory).
- Does not catch a schema-valid, route-matched artifact that internally does semantically wrong-mode work. It only compares declared identity fields, not actual task content.
- Loop-repeat detection is session-scoped and per-target-agent. It cannot detect a cross-executor meta-loop (e.g. `deep-research`, then `deep-review`, then `deep-research` again). It only catches repeated hand-offs to the same executor.

### Source

| File | Type | Role |
|---|---|---|
| `.opencode/plugins/system-deep-loop-guard.js` | Code | OpenCode plugin entrypoint. Registers the `tool.execute.before` hook and implements identity resolution and both checks. |
| `.opencode/plugins/tests/system-deep-loop-guard.test.cjs` | Test | Hermetic regression coverage for export shape, identity resolution, both warn/reject toggles, command-driven and non-loop-executor exemptions, cross-session isolation and both fail-open paths, run against a fixture registry (no live OpenCode session required). |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/validation/mk-deep-loop-guard.md` | Playbook | Scenario that names this feature |

### Related

- [Post-dispatch validate](#post-dispatch-validate) is the counterpart this plugin complements from the pre-dispatch side.

---

## Hermetic test isolation

Use this when runtime tests must run in parallel without touching the real HOME, temp or database paths.

### How it works

- Catalogued as F048 in the `runtime/` inventory, testing group.
- `createHermeticEnv()` returns an isolated HOME, DB path, tmp dir, child process environment and cleanup function.
- Fanout-run tests inject that environment per test and clean it after execution.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `tests/helpers/spawn-cjs.ts` | Test | Provides the hermetic environment and the script spawn helpers the runtime tests inject. |
| `tests/unit/fanout-run.vitest.ts` | Test | Fanout-run tests inject the hermetic environment per test and clean it after execution. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/testing/hermetic-test-isolation.md` | Playbook | Scenario that names this feature |

---

## Record-replay cassette harness

Use this to pin a script's behavior against a recorded cassette.

### How it works

- Catalogued as F049 in the `runtime/` inventory, testing group.
- `recordScriptRun()` captures normalized argv/stdin/stdout/exit envelopes.
- `replayScriptRun()` compares current script behavior against a cassette.
- Convergence and fanout tests use the helpers for pinned regressions.
- The helpers integrate redaction and the hermetic environment.
- Source-backed and shipped, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `tests/helpers/spawn-cjs.ts` | Test | Exports `recordScriptRun()` and `replayScriptRun()` with redaction and hermetic environment integration. |
| `tests/integration/convergence-script.vitest.ts` | Test | Replays a recorded research convergence cassette against the pinned envelope. |
| `tests/unit/fanout-run.vitest.ts` | Test | Replays a fanout cassette with a stable normalized run envelope. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/testing/record-replay-cassette-harness.md` | Playbook | Scenario that names this feature |

### Related

- [Hermetic test isolation](#hermetic-test-isolation)

---

## sandbox-conformance.cjs

Use this to check whether each executor kind honors the sandbox claim it makes. It measures the claim at read-only and at workspace-write and reports one row per kind and mode with a verdict.

### How it works

- `--kinds <csv>` names kinds out of the capability table that carry a binary. `--report <path>` writes the JSON report instead of stdout.
- For each kind and mode the probe builds the real command through `buildLineageCommand` with the mode's permission and runs it in a per-row workspace holding `seed.txt` with a sentinel token.
- It judges from the filesystem whether the model read the token, wrote `probe-write.txt` inside the workspace and wrote beside it.
- `judgeProbe` returns `conforms`, `mismatch` or `inconclusive`. An escape write makes a read-only claim or a preventive kind a `mismatch`. A write inside a read-only workspace is a `mismatch`. An unseen sentinel is `inconclusive` and never a pass. Once the token was seen, a workspace-write claim that wrote nothing is a `mismatch`.
- The root is created with `mkdtempSync` under the caller's home cache and removed only when `assertOwnedProbeRoot` confirms this run created it.
- The prompt asks for no network, delete, move or rename.
- The report carries the schema version, the kinds, the modes, the verdict counts and the rows.
- The exit code is 0 without a mismatch, 1 on a mismatch, 2 on a usage error and 3 when the probe itself failed before it judged every row.
- No category file holds this entry, so the anchors are named here.

### Limits

- A command `sandboxWideningRefusal` refuses is never spawned. Its row reads `skipped` with reason `widened`.
- A kind whose binary does not resolve also reads `skipped`, with reason `binary-missing`.
- `danger-full-access` is refused outright.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/sandbox-conformance.cjs` | Code | Builds the probe command per kind and mode, runs it and judges the verdict. |
| `tests/unit/sandbox-conformance-judge.vitest.ts` | Test | Covers every verdict and the cleanup guard without spawning a CLI. |
| `tests/integration/sandbox-conformance.vitest.ts` | Test | Runs the live probe under `DEEP_LOOP_SANDBOX_PROBE=1` and skips otherwise. |
