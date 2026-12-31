---
title: "deep-research: STATE MANAGEMENT"
description: "Feature catalog for the STATE MANAGEMENT category of the deep-research skill."
version: 1.14.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "jsonl state log"
  - "deep-research-state.jsonl"
  - "append-only ledger"
  - "iteration event records"
  - "packet event trail"
  - "strategy tracking"
  - "deep-research-strategy.md"
  - "track research strategy"
  - "findings registry alignment"
  - "next focus anchor"
  - "config management"
  - "deep-research-config.json"
  - "manage research config"
  - "runtime capability matrix"
  - "immutable loop contract"
  - "injection inbox provenance"
  - "research inbox.jsonl"
  - "question origin provenance"
  - "late question injection"
  - "legacy-import question source"
  - "question conflict ownership"
  - "question_conflict event"
  - "resolveQuestionConflicts"
  - "key-questions generated projection"
  - "inbox registry conflict"
  - "rejected-pattern cache"
  - "idea_rejected suppression"
  - "rejectedPatternIndex"
  - "suppressedCandidates"
  - "rejected idea reset"
  - "ideas backlog lifecycle"
  - "idea_observed"
  - "idea_promoted"
  - "minIdeaObservations"
  - "reducer-promoted ideas"
  - "dashboard sparkline trend"
  - "renderSparkline"
  - "trend_flatline"
  - "dashboard TREND section"
  - "newInfoRatio sparkline"
  - "next focus free text"
  - "next focus hijack"
  - "answered questions next focus"
  - "Recommended Next Focus"
  - "findings gate leaf fields"
  - "findings_not_enumerated"
  - "focusAlignment guard"
  - "projected iteration row"
---

# deep-research: STATE MANAGEMENT

These entries describe the packet files that carry continuity across fresh-context iterations. Strategy tracking also covers the reducer-owned findings registry that stays in sync with the iteration trail.

## JSONL state log

Acts as the append-only ledger for config, iteration, and lifecycle events.

Provides the append-only deep-research ledger for config, iteration, and event records.

`deep-research-state.jsonl` is the authoritative event trail for a packet. It captures what the loop has done so far in a form the reducer, convergence logic, and recovery logic can all re-read later.

### How It Works

The JSONL log begins with a config record, then appends one line per iteration plus typed event records such as `resumed`, `restarted`, `blocked_stop`, `graph_convergence`, `userPaused`, and `synthesis_complete`. Iteration rows can carry `newInfoRatio`, `noveltyJustification`, `convergenceSignals`, `ruledOut`, `focusTrack`, `sourceStrength`, and `graphEvents`, which makes the log the richest machine-readable packet surface.

The log is append-only by contract. The agent may add one iteration line, the workflow may append event lines, and the reader path is fault-tolerant. Malformed lines are skipped with defaults instead of breaking the loop, and reconstruction from iteration files is an explicit recovery path when the log is damaged.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Reference | Defines the JSONL schema for config, iteration, and event lines. |
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Reference | Defines how convergence readers parse JSONL safely and interpret stuck, insight, and thought statuses. |
| `.skilled/agents/deep-research.md` | Agent | Defines the one-line iteration append contract and required JSONL fields. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Appends workflow-owned events such as `graph_convergence`. Confirm mode adds approval gates. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Script | Computes the stop decision and, under `--record-blocked-stop`, appends the `blocked_stop` row through the append gateway once per run and blocker set. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/novelty-justification-in-jsonl.md` | Manual playbook | Verifies `noveltyJustification` is present and aligned with the iteration record. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/pause-resume-and-fault-tolerance/malformed-jsonl-lines-are-skipped-with-defaults.md` | Manual playbook | Verifies tolerant parsing of malformed JSONL lines. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/pause-resume-and-fault-tolerance/jsonl-reconstruction-from-iteration-files.md` | Manual playbook | Verifies state reconstruction when JSONL is damaged. |

### Related

- [Strategy tracking](#strategy-tracking)

## Strategy tracking

Keeps the persistent research brain and the synchronized reducer surfaces aligned.

Keeps the strategy file, findings registry, and dashboard aligned with the latest deep-research iteration data.

Strategy tracking is the human-readable state layer for the packet. It turns raw iteration lines and event records into a current picture of answered questions, dead ends, next focus, and stop blockers.

### How It Works

`deep-research-strategy.md` has a split ownership model. Initialization fills the stable context sections, while the reducer rewrites the machine-owned anchors after each iteration. Those anchors include remaining questions, answered questions, worked and failed approaches, exhausted approaches, ruled-out directions, and next focus. If the latest event is `blocked_stop`, the reducer can override next focus directly from the recovery hint instead of repeating stale iteration advice.

This same reducer pass also refreshes `findings-registry.json` and `deep-research-dashboard.md`. The findings registry carries open and resolved questions, key findings, blocked-stop history, graph convergence status, lineage metadata, and convergence metrics. The dashboard re-renders those reducer outputs into an operator-facing summary, so the strategy file is not a lone state surface.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md` | Asset | Defines the strategy anchors and machine-owned section boundaries. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Reference | Defines the update protocol for strategy, dashboard, and reducer-owned state. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Rebuilds the findings registry, updates strategy anchors, and regenerates the dashboard. |
| `.skilled/agents/deep-research.md` | Agent | Defines how iteration files feed next-focus guidance and reducer-owned state refresh. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-dashboard.md` | Asset | Defines the dashboard sections the reducer fills from strategy and registry data. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/strategy-next-focus-and-exhausted-approach-discipline.md` | Manual playbook | Verifies next-focus selection and exhausted-approach handling. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Manual playbook | Verifies blocked-stop history and recovery guidance appear in reducer-owned outputs. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-reducer.vitest.ts` | Vitest | Verifies reducer output is idempotent and keeps strategy, registry, and dashboard aligned. |

### Related

- [JSONL state log](#jsonl-state-log)
- [Config management](#config-management)

## Config management

Defines the immutable loop contract, tunable thresholds, and runtime capability pointers.

Defines the immutable deep-research loop contract, file protections, and runtime capability pointers.

Config management keeps the packet honest about what may change during the loop and what must stay fixed. It is also where runtime-specific mirrors are described without changing the core packet shape.

### How It Works

`deep-research-config.json` is created during initialization and then treated as immutable. It stores the topic, iteration and time budgets, the per-iteration dispatch attempt ceiling `maxDispatchAttempts` and the per-focus retry ceiling `maxRetriesPerFocus` (default `2` each), convergence and stuck thresholds, `progressiveSynthesis`, execution mode, lineage state, reducer file paths, pause sentinel path, archive root, migration window, and file-protection rules such as append-only JSONL and auto-generated dashboard or registry outputs.

The config also points at the runtime capability matrix and resolver script. `runtime-capabilities.json` lists the OpenCode, Claude, and OpenCode mirrors with their tool surfaces, hook behavior, and schema-adaptation notes. `runtime-capabilities.cjs` loads and validates that machine-readable matrix so the runtime documentation stays synchronized with the same capability source.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Asset | Defines the default config fields, reducer paths and file protections. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Reference | Defines the config schema, field meanings, and file-protection map. |
| `.skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json` | Asset | Defines the machine-readable runtime capability matrix for supported mirrors. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs` | Script | Loads and validates the capability matrix and resolves runtime records by ID. |
| `.skilled/skills/system-deep-loop/deep-research/SKILL.md` | Skill | Publishes the live lifecycle modes and capability-path references. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/parameterized-invocation-max-iterations-convergence.md` | Manual playbook | Verifies runtime flags reach the live config surface. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-contract-parity.vitest.ts` | Vitest | Verifies canonical artifacts, command assets, and runtime capability matrix references stay aligned. |

### Related

- [Strategy tracking](#strategy-tracking)

## Injection inbox provenance

Adds `research/inbox.jsonl` as the canonical late-question injection surface.

Adds `research/inbox.jsonl` as the canonical late-question injection surface with reducer-carried provenance.

The inbox lets operators and analyst flows add questions during an active run without editing reducer-owned markdown anchors directly. Each accepted question keeps its origin so the registry, strategy, and dashboard can explain where it came from.

### How It Works

`inbox.jsonl` is append-only input under the research packet. Records carry `id`, `text`, `source`, `origin`, `injectedAtIteration`, and optional `promotedQuestionId`. On each reduce step, `reduce-state.cjs` reads the inbox, normalizes valid rows, and projects the questions into open and resolved question state with provenance fields intact.

Direct edits to the strategy key-question block still work as compatibility input, but they are attributed as `legacy-import`. The strategy template documents the inbox as the preferred injection path and warns that reducer-owned projections may replace direct markdown edits on the next reduce pass. The reducer warns about legacy-import questions only on the pass that imports them, not on every reduce.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Reads `inbox.jsonl`, normalizes provenance, and carries origins into registry-derived question state. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md` | Asset | Documents the inbox schema and legacy-import compatibility behavior. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Vitest | Verifies inbox questions appear with provenance in registry, strategy, and dashboard output. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/injection-inbox-provenance.md` | Manual playbook | Verifies late-question provenance and legacy-import behavior. |

### Related

- [Strategy tracking](#strategy-tracking)
- [Question conflict ownership](#question-conflict-ownership)

## Question conflict ownership

Records inbox and registry question disagreements as explicit conflict events.

Makes the registry the canonical question owner and records inbox disagreements as explicit conflict events.

This feature removes the overwrite race between injected questions and reducer-rendered strategy anchors. Inbox rows remain immutable input, the registry owns question state, and the reducer is the only writer for the generated key-question projection.

### How It Works

`resolveQuestionConflicts()` compares incoming inbox records with existing registry-owned questions by promoted question id, inbox id, or normalized text identity. When a row targets an existing question but carries different text, the reducer keeps the registry value and stores a conflict record with `operatorDecision`, `inboxValue`, and `registryValue`.

The workflow surfaces those disagreements through `question_conflict` JSONL events. Supported operator decisions are `accepted`, `rejected`, `superseded`, and `needs_decision`; unresolved conflicts default to `needs_decision` so the loop does not silently choose a winner.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Resolves inbox and registry conflicts and emits conflict records. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md` | Asset | Marks key questions as a generated reducer projection and documents conflict handling. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md` | Reference | Documents inbox, registry, and reducer ownership boundaries. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Records reducer-discovered `question_conflict` events in the loop state. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Vitest | Verifies conflict records, operator decisions, and event payload fields. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/question-conflict-ownership.md` | Manual playbook | Verifies conflict ownership and generated key-question behavior. |

### Related

- [Injection inbox provenance](#injection-inbox-provenance)
- [Strategy tracking](#strategy-tracking)

## Rejected-pattern cache

Suppresses rejected candidates before they re-enter next-focus or recovery selection.

Builds a bounded reducer-owned cache that suppresses rejected candidates before they re-enter focus selection.

Rejected ideas and rejected question patterns become durable state instead of disappearing into prose. The loop can avoid repeating work the operator already ruled out while still allowing explicit removal or reset events.

### How It Works

The JSONL protocol accepts `idea_rejected`, `idea_rejected_removed`, and `idea_rejected_reset` events, with legacy camelCase aliases still replayable. The reducer derives `rejectedPatternIndex` from those events, caps the active cache at 100 entries, and evicts the oldest active entry with a warning when the cap is exceeded.

Candidate filtering checks exact normalized text first, then applies category-compatible fuzzy matching using `rejectedPatternFuzzyThreshold` when present. The workflow consults reducer-derived `rejectedPatterns`, `rejectedPatternIndex`, and `suppressedCandidates` before next-focus, recovery, or ideas-backed candidates are dispatched.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Derives the bounded rejected-pattern index and filters rejected candidates. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-jsonl.md` | Reference | Defines rejected-pattern lifecycle event records. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Reference | Documents suppression ordering, fuzzy matching, and overflow policy. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Runs the rejected-pattern check before candidate selection. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Vitest | Verifies exact suppression, removal, reset, bounded derivation, and fuzzy category matching. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/rejected-pattern-cache.md` | Manual playbook | Verifies rejected candidates stay out until removed or reset. |

### Related

- [Ideas backlog lifecycle](#ideas-backlog-lifecycle)
- [Strategy tracking](#strategy-tracking)

## Ideas backlog lifecycle

Promotes recurring ideas through reducer-owned threshold and ranking rules.

Separates one-off idea observations from reducer-promoted backlog candidates and durable rejection state.

The ideas backlog lets the loop remember useful tangents without letting a single leaf-agent observation become an authoritative next focus. Promotion is threshold-gated and reducer-owned.

### How It Works

Leaf agents may append `idea_observed` rows only when the dispatch explicitly allows packet-local idea capture. They must not append `idea_promoted` or `idea_rejected`; the reducer owns promotion, ranking, and suppression.

`reduce-state.cjs` groups observations by idea id, applies the configured `minIdeaObservations` threshold, and emits one idempotent `idea_promoted` event when the threshold is reached. Promoted ideas are ranked by observation count, latest observation, and first observation. `idea_rejected` integrates with the rejected-pattern cache so rejected ideas disappear from promoted lists and future focus candidates until a removal or reset event clears the active rejection.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Accumulates observations, emits idempotent promotions, ranks ideas, and suppresses rejected ideas. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Reference | Documents observed, promoted, and rejected lifecycle semantics. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-jsonl.md` | Reference | Defines idea lifecycle event payloads. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Reads idea thresholds and checks promoted or suppressed idea counts before dispatch. |
| `.skilled/agents/deep-research.md` | Agent | Allows leaf agents to emit `idea_observed` only under explicit dispatch permission. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Vitest | Verifies threshold promotion, idempotence, ranking, and rejection suppression. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/ideas-backlog-lifecycle.md` | Manual playbook | Verifies observed-only leaf behavior and reducer-owned promotion. |

### Related

- [Rejected-pattern cache](#rejected-pattern-cache)
- [Strategy tracking](#strategy-tracking)

## Dashboard sparkline trend

Renders dashboard sparklines for novelty and score history.

Renders new-information and score history as dashboard sparklines with a flatline advisory signal.

The dashboard trend makes novelty decay, recovery spikes, and flatlining visible without manually comparing iteration rows. It is additive to the reducer output and does not change convergence decisions by itself.

### How It Works

`renderSparkline(history, opts)` converts numeric history arrays into fixed-width sparkline strings. The reducer uses it when enough history exists, rendering a `## 5. TREND` dashboard section with separate lines for `newInfoRatio` and score history.

When the recent trend is flat for the configured window, the reducer can emit a `trend_flatline` advisory event. The event is diagnostic, not a stop decision, so operators can see a flatline without confusing it with convergence or quality-guard state.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Defines `renderSparkline()`, renders the dashboard trend section, and emits flatline advisory events. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-dashboard.md` | Asset | Documents the dashboard trend section shape. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state-sparkline.test.cjs` | Node test | Verifies growth, decay, and flat sparkline rendering. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/dashboard-sparkline-trend.md` | Manual playbook | Verifies dashboard trend rendering and advisory flatline evidence. |

### Related

- [Strategy tracking](#strategy-tracking)
- [JSONL state log](#jsonl-state-log)

## Next Focus free-text guard

Deep-research Next Focus skips answered questions and status sentences and reads the latest leaf's Recommended Next Focus, so free text cannot hijack the next focus.

The research next focus comes from the carried-forward open questions and the latest leaf. Answered questions and status sentences are dropped from the carried-forward list, and the focus reads the leaf's `Recommended Next Focus`. Free text in a status line does not replace the focus.

### How It Works

#### Carried-Forward Questions

`buildCarriedForwardOpenQuestions` in `runtime/lib/deep-loop/continuity-thread.cjs` drops answered keys and applies a question-shape rule, so a status sentence is not carried forward as an open question.

#### Focus Derivation

`deriveNextFocusFromContinuity` in the same file derives the focus from the continuity thread. `resolveNextFocus` in `deep-research/scripts/reduce-state.cjs` derives it from the latest leaf's `Recommended Next Focus`, and the registry build passes the answered and resolved question set into the carried-forward list.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/continuity-thread.cjs` | Shared | Carried-forward question filter and continuity-thread focus derivation. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Script | Next Focus resolution from the latest leaf and the answered-question input to the registry. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/continuity-thread.vitest.ts` | Vitest | Order, question-shape and answered-filter cases. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Vitest | Answered-filter, stale-status-sentence and leaf-reader cases. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/next-focus-ignores-answered-free-text.md` | Manual playbook | DR-066: Next Focus skips answered free text and status sentences. |

### Related

- [Question conflict ownership](#question-conflict-ownership)
- [Strategy tracking](#strategy-tracking)

## Findings gate and focusAlignment read leaf fields

The deep-research findings gate and the focusAlignment guard judge the leaf fields the projected state-log row keeps, so both checks fire on every default research run.

Two research checks judge what each leaf wrote. The findings gate holds an iteration that claims findings without enumerating them, and the `focusAlignment` guard holds a run that answers questions outside its key questions. Both read the fields the projected state-log row keeps, so they apply on every default research run without a flag.

### How It Works

#### Findings Gate

`runtime/scripts/verify-iteration.cjs` reads the projected row's `findingsCount`. A row that claims findings with nothing enumerated fails with `findings_not_enumerated`.

#### Focus Alignment

The `focusAlignment` guard in `runtime/scripts/convergence.cjs` judges only the latest record that carries both question lists, so one off-focus iteration holds the run until a later aligned iteration clears it. A `Q1: ` prefixed key question matches its bare answered text.

#### Projected Row

`runtime/lib/legacy-projections/deep-research-contract.ts` copies the leaf keys into the projected iteration row, and the prompt pack's record shape names `findingsCount` and `keyQuestions`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs` | Script | Findings gate on the projected row. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Script | The `focusAlignment` guard and the question-prefix normalizer. |
| `.skilled/skills/system-deep-loop/runtime/lib/legacy-projections/deep-research-contract.ts` | Shared | Conditional copies of the leaf keys into the projected iteration row. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts` | Shared | Admits the leaf fields on `iteration_completed`, so the persisted event carries them. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/legacy-compatibility.ts` | Shared | Keeps the leaf fields through the legacy upcast in `optionalLeafFields`. |
| `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` | Asset | Record shape the leaf writes, with `findingsCount` and `keyQuestions`. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/verify-iteration.vitest.ts` | Vitest | Findings gate and route proof on the projected row. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/convergence-script.vitest.ts` | Vitest | `focusAlignment` failure, recovery and prefix match. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-projections-contract.vitest.ts` | Vitest | The leaf keys on a projected research iteration row. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-ledger-schema.vitest.ts` | Vitest | Accepts an `iteration_completed` event carrying the leaf fields. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/append-mode-event-legacy-seam.vitest.ts` | Vitest | Carries the leaf dispatch, gate and telemetry fields of a legacy iteration row through the gateway. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/focus-alignment-and-findings-gate-read-leaf-fields.md` | Manual playbook | DR-067: both checks read the leaf fields. |

### Related

- [Next Focus free-text guard](#next-focus-free-text-guard)
