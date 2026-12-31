---
title: "deep-review: STATE MANAGEMENT"
description: "Feature catalog for the STATE MANAGEMENT category of the deep-review skill."
version: 1.11.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "jsonl state log"
  - "deep-review-state.jsonl"
  - "append-only review history"
  - "iteration event spine"
  - "convergence replay"
  - "strategy tracking"
  - "deep-review-strategy.md"
  - "review working memory"
  - "dimension rotation state"
  - "next focus anchor"
  - "config management"
  - "deep-review-config.json"
  - "review packet contract"
  - "immutable lineage config"
  - "file-protection map"
  - "findings registry"
  - "deep-review-findings-registry.json"
  - "reducer-owned findings"
  - "active resolved findings"
  - "fail-closed reducer"
  - "dimension yield"
  - "dimensionYield"
  - "refutation focus"
  - "missRate"
  - "per-dimension yield"
  - "dashboard"
  - "deep-review-dashboard.md"
  - "review status summary"
  - "provisional verdict display"
  - "operator view"
  - "graph convergence event"
  - "graph_convergence"
  - "STOP_ALLOWED STOP_BLOCKED"
  - "graph-assisted stop decision"
  - "combined-stop rule"
  - "pause sentinel"
  - ".deep-review-pause"
  - "pause review loop"
  - "userPaused event"
  - "graceful loop suspension"
  - "review next focus free text"
  - "review next focus hijack"
  - "uncovered dimension next focus"
  - "review Next Focus"
---

# deep-review: STATE MANAGEMENT

These entries describe the review packet files, how they change over time, and how reducer-owned state feeds the loop, dashboard, and synthesis surfaces.

## JSONL state log

Stores the append-only execution history for the review lineage.

Stores the append-only execution history for the deep-review lineage.

`deep-review-state.jsonl` is the packet's event spine. It captures config, iteration output, stop decisions, pause and recovery events, graph-assisted convergence data, and the final synthesis result in one ordered stream.

### How It Works

The JSONL log starts with a config record, then appends one record per iteration with required fields for focus, dimensions, files reviewed, findings counts, severity-weighted `newFindingsRatio`, session lineage, and timing. Optional fields extend the record with traceability checks, graph events, coverage, ruled-out directions, and convergence signals.

The same file also persists first-class lifecycle events such as `blocked_stop`, `graph_convergence`, `userPaused`, `stuckRecovery`, and `synthesis_complete`. Because the loop recomputes decisions from stored state, the JSONL contract is load-bearing for convergence replay, dashboard refreshes, and restart-safe reducer output.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/state/state-format.md` | Schema | Defines the config record, iteration fields, event payloads, graph events, and normalization rules. |
| `references/protocol/loop-protocol.md` | Protocol | Requires JSONL reads before dispatch and appends state after each loop phase. |
| `references/convergence/convergence.md` | Protocol | Defines the shared stop-reason enum and blocked-stop persistence rules that land in JSONL. |
| `assets/review-mode-contract.yaml` | Contract | Declares required iteration and synthesis-event fields and lifecycle metadata. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/iteration-execution-and-state-discipline/review-iteration-writes-findings-jsonl-and-strategy-update.md` | Manual playbook | Verifies per-iteration JSONL append behavior. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/severity-classification-in-jsonl.md` | Manual playbook | Checks severity-weighted JSONL findings fields. |
| `manual-testing-playbook/pause-resume-and-fault-tolerance/malformed-jsonl-lines-are-skipped-with-defaults.md` | Manual playbook | Exercises malformed-line handling and state recovery expectations. |
| `manual-testing-playbook/pause-resume-and-fault-tolerance/jsonl-reconstruction-from-review-iteration-files.md` | Manual playbook | Verifies reconstruction from write-once iteration files. |

### Related

- Primary sources: `references/state/state-format.md`, `references/protocol/loop-protocol.md`, `references/convergence/convergence.md`, `assets/review-mode-contract.yaml`
- [Strategy tracking](#strategy-tracking)

## Strategy tracking

Maintains the mutable review brain across fresh agent dispatches.

Maintains the mutable review brain across fresh-context agent dispatches.

`deep-review-strategy.md` is the review loop's shared working memory. It keeps the loop pointed at uncovered dimensions and unresolved findings while preserving learned context from prior passes.

### How It Works

The strategy file carries required sections for remaining dimensions, completed dimensions, running findings, worked and failed approaches, exhausted paths, ruled-out directions, next focus, known context, cross-reference status, files under review, and review boundaries. Initialization seeds the topic, scope, and boundaries, then each iteration moves completed dimensions, updates counts and protocol status, and rewrites the next-focus anchor.

The reducer also depends on machine-owned anchors in this file. Missing anchors are treated as contract failures unless an explicit bootstrap path is used. That makes the strategy file more than a note-taking aid: it is a structured state surface that drives dispatch, blocked-stop overrides, and restart-safe recovery.

### Implementation

| File | Layer | Role |
|---|---|---|
| `assets/deep-review-strategy.md` | Template | Defines the full strategy scaffold, machine-owned anchors, and section semantics. |
| `references/state/state-format.md` | Schema | Lists the required sections and update protocol for the strategy file. |
| `references/protocol/loop-protocol.md` | Protocol | Requires the strategy file to be read before review and updated after every iteration. |
| `SKILL.md` | Skill contract | Defines one-dimension focus, exhausted-approach discipline, and next-focus updates. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/iteration-execution-and-state-discipline/strategy-next-focus-and-dimension-rotation.md` | Manual playbook | Verifies next-focus selection and dimension rotation. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/review-iteration-writes-findings-jsonl-and-strategy-update.md` | Manual playbook | Checks that strategy updates accompany the iteration output. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Manual playbook | Verifies blocked-stop state can override next focus in reducer-driven summaries. |

### Related

- Primary sources: `assets/deep-review-strategy.md`, `references/state/state-format.md`, `references/protocol/loop-protocol.md`, `SKILL.md`
- [JSONL state log](#jsonl-state-log)
- [Config management](#config-management)

## Config management

Defines the immutable packet contract for the current review lineage.

Defines the immutable review-packet contract for the current lineage.

`deep-review-config.json` fixes the core parameters for one deep-review run. It captures the target, the active lineage, the dimension and protocol scope, thresholds, protection rules, and reducer contract the rest of the packet must honor.

### How It Works

The config file is written during initialization and treated as immutable after that point, apart from three workflow writes: the terminal `status: complete` flip, an `--extend=N` rewrite and the `maxIterations` an expansive run with a defaulted budget derives from its seed. It records `mode: "review"`, the review target and target type, the configured review dimensions, custom names included, session lineage fields, convergence settings, severity threshold, cross-reference sets, release-readiness state, status, and a file-protection map for every packet artifact.

The same document also declares reducer IO names and metric names, which makes it the reference point for lifecycle transitions and replay-safe packet interpretation. Resume and restart flows compare later packet files against this config instead of guessing from partial state.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/state/state-format.md` | Schema | Defines the config shape, default values, field meanings, and file protection levels. |
| `references/protocol/loop-protocol.md` | Protocol | Requires config creation at init and agreement checks on resume. |
| `assets/deep-review-config.json` | Template | Provides the config seed copied into the packet during initialization. |
| `assets/review-mode-contract.yaml` | Contract | Declares target types, dimensions, lifecycle fields, release-readiness states, and reducer IO reflected into config. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/initialization-and-state-setup/fresh-review-initialization-creates-canonical-state-files.md` | Manual playbook | Verifies config creation on a fresh run. |
| `manual-testing-playbook/initialization-and-state-setup/resume-classification-from-valid-prior-review-state.md` | Manual playbook | Checks lineage and resume behavior against an existing config. |
| `manual-testing-playbook/initialization-and-state-setup/invalid-or-contradictory-review-state-halts-for-repair.md` | Manual playbook | Confirms config disagreement blocks resume. |

### Related

- Primary sources: `references/state/state-format.md`, `references/protocol/loop-protocol.md`, `assets/deep-review-config.json`, `assets/review-mode-contract.yaml`
- [Strategy tracking](#strategy-tracking)
- [Findings registry](#findings-registry)

## Findings registry

Holds the reducer-owned view of active, resolved, repeated, and blocked findings.

`deep-review-findings-registry.json` is the reduced state surface for the loop. It condenses raw iteration history into the totals and lists that convergence, dashboards, and synthesis read directly.

The registry also carries the `evidenceIntegrity` block, which reports what the per-iteration evidence sidecars can still prove: the citations whose quote or bytes no longer hold, each finding's oracle kind and trust tier, and the iterations that declared benchmark gold or private data.

### How It Works

The findings registry is machine-owned and regenerated after every iteration and lifecycle transition. It stores open and resolved findings, dimension coverage, severity totals, open and resolved counts, convergence score, blocked-stop history, graph convergence fields, repeated or severity-changed findings, corruption warnings, and the `evidenceIntegrity` block built from every `evidence/iter-NNN.json` sidecar.

The reducer contract is fail-closed by default. Malformed JSONL or missing machine-owned strategy anchors are treated as reducer failures unless an explicit escape hatch is used. That makes the registry both a summary artifact and a guardrail surface that can stop the loop from trusting broken packet state.

#### The Evidence Block

`evidenceIntegrity` is added only when at least one sidecar exists; a run with no sidecar keeps the registry shape it had before evidence capture. It holds the `findings`, `citations` and `contaminatedIterations` lists, plus `malformed` when a sidecar failed to parse.

`findings` lists one `{findingId, iteration, oracleKind, trustTier}` row per finding a sidecar recorded, ordered `strong`, `medium`, `weak`, `unrated`, then by iteration and finding id. A finding row that declares no oracle kind reads `unspecified`, and a tier outside those four values reads `unrated`; neither row is rewritten. Capture caps the tier it derives at `medium`; the reducer raises a finding to `strong` only when the latest `claim_adjudication` row for its `findingId` carries `verifierRelation: cross-executor` and `checkStatus: confirmed`, because that check is written after capture ran. A same-model check leaves the sidecar's tier as written.

`citations` lists `{iteration, findingId, ref, status}` for the citations that no longer hold: `quote_not_found` when the leaf's quote never matched the cited lines, and `drifted` when the excerpt hash no longer matches the bytes on disk. Every sidecar is re-checked, including the last iteration's, because verify only reads the sidecars below the iteration it accepts. A citation that already reads `quote_not_found` lists once, never again as drift.

`contaminatedIterations` lists `{iteration, benchmarkGold, privateData, note?}` for each sidecar whose `evidenceUse` declared either flag. Only an explicit `true` is a declaration, so a missing field and a `false` read the same.

#### The Sidecar And Snapshots

`{artifact_dir}/evidence/iter-NNN.json` is written by the capture step after `post_dispatch_validate` passes, one file per accepted iteration. It holds the citation hashes and statuses, the seal over the narrative and delta, the read coverage, the finding oracle kinds and tiers, and the evidence-use declaration. The registry reads it and never writes it.

A URL citation binds to a page copy the leaf leaves under `{artifact_dir}/source-snapshots/iter-NNN/`. The capture step truncates the copy at 256 KB, redacts it, rewrites the file in place and hashes the rewritten bytes, so the sidecar carries only the relative path and the hash and never the page text. A URL citation with no readable snapshot records `unverifiable` and contributes no registry row.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Reducer | Builds `evidenceIntegrity`, orders the findings by tier and raises a confirmed cross-executor finding to `strong`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs` | Capture step | Writes `evidence/iter-NNN.json`, hashes each citation and rewrites a web snapshot before hashing it. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | Runs the capture step after post-dispatch validation accepts an iteration. |
| `references/state/state-format.md` | Schema | Defines the registry schema, blocked-stop history, graph fields, and fail-closed semantics. |
| `references/protocol/loop-protocol.md` | Protocol | Defines reducer refresh inputs, outputs, and metrics consumed during the loop. |
| `SKILL.md` | Skill contract | Declares canonical reducer inputs, outputs, and metric names. |
| `assets/review-mode-contract.yaml` | Contract | Declares reducer IO and output surfaces that stay aligned with the registry. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | The tier order, the cross-executor `strong` raise, the citation re-check and the contamination list. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts` | Vitest | The sidecar fields, the snapshot redaction and hash, and a tier capped at `medium`. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Manual playbook | Verifies blocked-stop history reaches reducer-owned state. |
| `manual-testing-playbook/convergence-and-recovery/fail-closed-reducer.md` | Manual playbook | Exercises fail-closed reducer behavior. |
| `manual-testing-playbook/synthesis-save-and-guardrails/finding-deduplication-and-registry.md` | Manual playbook | Verifies registry alignment with synthesis-time deduplication. |

### Related

- Primary sources: `references/state/state-format.md`, `references/protocol/loop-protocol.md`, `SKILL.md`, `assets/review-mode-contract.yaml`, `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs`, `.skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs`
- [Config management](#config-management)
- [Dashboard](#dashboard)

## Dimension yield

The registry's advisory per-dimension account of what the review raised and what its checks made of it.

Each dimension is scored by the way its P0 and P1 claims turned out, not by how many files it touched, so a reader can see which dimension the checks kept overturning. The block names where the next refutation pass should hunt; it is evidence about the review, never an input to its verdict.

### How It Works

#### The Block

`dimensionYield` is a field on `deep-review-findings-registry.json`, built by the reducer. It holds one entry per configured dimension, keyed by the dimension name, with `raised`, `confirmed`, `refuted`, `abstained`, `falsePositive`, `refutationRaised`, `missRate` and `sampleSize`; a block-level `refutationFocus` scalar sits beside the entries so a reader walks dimensions by name instead of treating every key as an entry. Only P0 and P1 claims count, because a P2 is advisory polish and never says whether the pass read a dimension. `raised` and `sampleSize` count the dimension's claims, `confirmed`, `refuted` and `abstained` count the `checkStatus` their self-check rows recorded, `falsePositive` counts claims retired with `resolution: false_positive`, and `refutationRaised` counts the claims the refutation pass raised there.

#### Rates And Focus

`missRate` is `refutationRaised / max(1, confirmed + refutationRaised)`, so inside one run it is 0 in every dimension until the refutation pass raises something and the rate only becomes informative as passes accumulate. The refutation focus is the dimension with the highest share of refuted plus abstained checks among its P0 and P1 claims, `(refuted + abstained) / max(1, raised)`; ties and an empty yield fall back to the canonical order, and only the configured dimensions are weighed, so a limited run never sends the pass into a dimension it never reads. A run with no findings yields zeros in every dimension, `missRate` 0 and `sampleSize` 0, with no division error.

#### Advisory Scope

The block is advisory. It picks the refutation dimension and appears as the dashboard `DIMENSION YIELD` section and as the Executive Summary table of the review report, with the sample size printed beside every rate. No convergence weight, gate or verdict reads it, and `missRate` stays a reported field.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Script | Builds `dimensionYield`, picks the refutation focus and renders the dashboard section. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | Binds `registry.dimensionYield.refutationFocus` as the refutation dimension and writes the report table. |
| `references/state/state-format.md` | Schema | Defines the block fields, the two formulas and the advisory scope. |
| `references/protocol/loop-protocol.md` | Protocol | States how the refutation pass reads the focus. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | The two-dimension fixture with its counts and focus, the configured-subset focus and the empty run with zeros. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts` | Vitest | The step reads `dimensionYield.refutationFocus` and falls back to the canonical order. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/review-depth-mode-golden.vitest.ts` | Vitest | The golden registry and dashboard carry the yield block and its section. |

### Related

- [Findings registry](#findings-registry)
- [Dashboard](#dashboard)

## Dashboard

Publishes the current review status as a machine-owned summary surface.

`deep-review-dashboard.md` is the packet's operator view. It turns the raw log and reducer state into a readable status page without becoming a manual editing surface that could drift from the underlying packet.

### How It Works

The dashboard is regenerated after every iteration from the JSONL log, strategy file, and findings registry. It reports the provisional verdict, findings summary, progress table, coverage state, trend signals, and active risks. In confirm mode it is surfaced at approval checkpoints, while in auto mode it is written for later inspection.

The dashboard is explicitly auto-generated and read-only. If generation fails, the loop logs a warning and keeps moving, which means the dashboard is important for visibility but not part of the legal-stop path.

### Implementation

| File | Layer | Role |
|---|---|---|
| `assets/deep-review-dashboard.md` | Template | Provides the dashboard scaffold for generated review summaries. |
| `references/state/state-format.md` | Schema | Defines the dashboard location, inputs, sections, and overwrite rules. |
| `references/protocol/loop-protocol.md` | Protocol | Defines when the dashboard is regenerated and what it must summarize. |
| `assets/deep-review-strategy.md` | Template | Supplies the strategy inputs the dashboard reads for coverage and next-focus state. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/iteration-execution-and-state-discipline/review-dashboard-generation-after-iteration.md` | Manual playbook | Verifies dashboard generation after each iteration. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Manual playbook | Confirms blocked-stop and reducer output make it into status summaries. |

### Related

- Primary sources: `assets/deep-review-dashboard.md`, `references/state/state-format.md`, `references/protocol/loop-protocol.md`, `assets/deep-review-strategy.md`
- [Findings registry](#findings-registry)
- [Graph convergence event](#graph-convergence-event)

## Graph convergence event

A first-class `deep-review-state.jsonl` event recording the graph-assisted STOP decision before the inline vote can finalize STOP.

Records the graph-assisted convergence verdict for a review lineage as a persisted event, so the final STOP decision combines the inline 3-signal vote with an independent graph-derived decision.

The graph convergence event is the gate between "convergence math says STOP" and "the loop actually stops". It carries a typed decision enum and the signal snapshot that produced it, which makes the combined-stop rule auditable and replayable from state alone.

### How It Works

Before the inline 3-signal review vote is allowed to finalize STOP, the workflow appends a `graph_convergence` event for the current review lineage. The event carries a `decision` enum (`STOP_ALLOWED`, `STOP_BLOCKED`, or `CONTINUE`), a `signals` object (dimensionCoverage, findingStability, p0ResolutionRate, evidenceDensity, hotspotSaturation), a `blockers` array, and the standard run/timestamp/session/generation lineage fields.

The combined-stop rule is strict: final STOP is legal only when the inline review convergence decision says STOP and the latest `graph_convergence.decision == "STOP_ALLOWED"`. A latest decision of `STOP_BLOCKED` sets `stop_blocked=true`, emits a `blocked_stop` event, and continues recovery. A latest decision of `CONTINUE` downgrades the inline STOP candidate to CONTINUE. The reducer rolls these events up into the findings-registry graph-convergence history.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/state/state-format.md` | Schema | Graph Convergence Event schema, decision enum, and combined-stop rule. |
| `references/convergence/convergence.md` | Protocol | How the graph decision interacts with the inline vote and the legal-stop bundle. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Reducer | `buildGraphConvergenceRollup` and `computeGraphConvergenceScore` roll events into registry history. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/convergence-and-recovery/graph-convergence-review.md` | Manual playbook | Verifies the graph convergence event gates the STOP decision. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/graph-events-review.md` | Manual playbook | Verifies graph events are emitted and consumed for review-aware coverage. |

### Related

- Primary sources: `references/state/state-format.md`, `references/convergence/convergence.md`, `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs`
- [Dashboard](#dashboard)
- [Pause sentinel](#pause-sentinel)

## Pause sentinel

File-based graceful suspension that halts the autonomous loop between iterations and emits a normalized `userPaused` event.

Lets an operator pause an autonomous review loop between iterations by creating a sentinel file, without killing the process or losing prior state.

In autonomous mode the sentinel is the only graceful intervention short of terminating the run. It gives operators a safe, reversible way to hold the loop, inspect state, and resume from exactly where the review left off.

### How It Works

Before each dispatch, Step 2a checks for `review/.deep-review-pause` (the file name uses the shared `-pause` suffix). When the sentinel exists, the loop logs a JSONL event `{"type":"event","event":"userPaused","mode":"review","stopReason":"userPaused","reason":"sentinel file detected"}` and halts with a message instructing the operator to delete the sentinel to resume. Resuming reads persisted state and continues from the last completed iteration rather than restarting from iteration 1.

A normalization rule governs the event name: if the runtime first observes a raw `paused` condition (or a raw `stuck_recovery` condition), it must rewrite the emitted JSONL event names to `userPaused` (and `stuckRecovery`) before appending. Persisted review JSONL should never contain raw `paused` or raw `stuck_recovery` rows after emission. The operator creates a pause with `touch {artifact_dir}/.deep-review-pause` at any time between iterations.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Protocol | Step 2a Check Pause Sentinel, the userPaused event, the normalization rule, and the create/resume flow. |
| `references/state/state-format.md` | Schema | `userPaused` stop reason and the persisted event shape. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/pause-resume-and-fault-tolerance/pause-sentinel-halts-between-review-iterations.md` | Manual playbook | Verifies the sentinel halts the loop between iterations. |
| `manual-testing-playbook/pause-resume-and-fault-tolerance/resume-after-pause-sentinel-removal.md` | Manual playbook | Verifies removing the sentinel resumes from persisted state, not iteration 1. |

### Related

- Primary sources: `references/protocol/loop-protocol.md`, `references/state/state-format.md`
- [Graph convergence event](#graph-convergence-event)

## Next Focus free-text guard

Deep-review Next Focus keeps a leaf's free-text focus only when it names an uncovered dimension or every dimension is covered, so free text cannot hijack the review focus.

Review Next Focus is the next dimension the review audits. The first uncovered dimension wins unless the latest leaf's `nextFocus` names an uncovered dimension or every dimension is covered, so free text does not hijack the review focus. The strategy file and the dashboard apply the same rule.

### How It Works

#### Strategy And Dashboard

`runtime/scripts/reduce-state.cjs` sets the review base pick in the strategy focus block and in its dashboard twin. The first uncovered dimension wins unless the leaf `nextFocus` names an uncovered dimension or every dimension is covered.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Script | The strategy focus block and the dashboard Next Focus, which pick the first uncovered dimension. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | Review twin case asserting the strategy and dashboard Next Focus. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/review-next-focus-first-uncovered-dimension.md` | Manual playbook | DRV-073: Review Next Focus names the first uncovered dimension. |

### Related

- [Strategy tracking](#strategy-tracking)
- [Dashboard](#dashboard)
