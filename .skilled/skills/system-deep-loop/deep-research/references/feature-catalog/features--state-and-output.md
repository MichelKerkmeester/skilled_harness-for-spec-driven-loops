---
title: "deep-research: State and output"
description: "Feature catalog for state management and research output."
version: 1.14.7.0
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
  - "progressive synthesis"
  - "research.md live update"
  - "progressiveSynthesis flag"
  - "incremental research document"
  - "iteration-time synthesis writes"
  - "negative knowledge"
  - "ruled-out approaches"
  - "dead ends tracking"
  - "eliminated alternatives table"
  - "ruledOut array"
---

# deep-research: State and output

[All features](feature-catalog.md) · [JSONL state log](#jsonl-state-log) · [Strategy tracking](#strategy-tracking) · [Config management](#config-management) · [Injection inbox provenance](#injection-inbox-provenance) · [Question conflict ownership](#question-conflict-ownership) · [Rejected-pattern cache](#rejected-pattern-cache) · [Ideas backlog lifecycle](#ideas-backlog-lifecycle) · [Dashboard sparkline trend](#dashboard-sparkline-trend) · [Next Focus free-text guard](#next-focus-free-text-guard) · [Findings gate and focusAlignment read leaf fields](#findings-gate-and-focusalignment-read-leaf-fields) · [Progressive synthesis](#progressive-synthesis) · [Negative knowledge](#negative-knowledge)

---

## JSONL state log

Read this log to see everything the loop has done for a packet so far. The reducer, the convergence logic and the recovery logic all re-read it later.

### How it works

- `deep-research-state.jsonl` is the authoritative event trail for a packet. It captures what the loop has done so far.
- The log begins with a config record, then appends one line per iteration plus typed event records.
- Typed events include `resumed`, `restarted`, `blocked_stop`, `graph_convergence`, `userPaused` and `synthesis_complete`.
- Iteration rows can carry `newInfoRatio`, `noveltyJustification`, `convergenceSignals`, `ruledOut`, `focusTrack`, `sourceStrength` and `graphEvents`. This makes the log the richest machine-readable packet surface.
- The log is append-only by contract. The agent may add one iteration line and the workflow may append event lines.

### Limits

- The reader path is fault-tolerant. Malformed lines are skipped with defaults instead of breaking the loop.
- When the log is damaged, reconstruction from iteration files is an explicit recovery path.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Document | Defines the JSONL schema for config, iteration and event lines. |
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Document | Defines how convergence readers parse JSONL safely and interpret stuck, insight and thought statuses. |
| `.skilled/agents/deep-research.md` | Document | Defines the one-line iteration append contract and required JSONL fields. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Appends workflow-owned events such as `graph_convergence`. Confirm mode adds approval gates. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | Computes the stop decision. Under `--record-blocked-stop` it appends the `blocked_stop` row through the append gateway once per run and blocker set. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/novelty-justification-in-jsonl.md` | Playbook | Verifies `noveltyJustification` is present and aligned with the iteration record. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/pause-resume-and-fault-tolerance/malformed-jsonl-lines-are-skipped-with-defaults.md` | Playbook | Verifies tolerant parsing of malformed JSONL lines. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/pause-resume-and-fault-tolerance/jsonl-reconstruction-from-iteration-files.md` | Playbook | Verifies state reconstruction when JSONL is damaged. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/resume-checks-the-state-log-digest-index.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/graph-events-emission.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/focus-track-labels-in-dashboard.md` | Playbook | Scenario that names this feature |

### Related

- [Strategy tracking](#strategy-tracking)

---

## Strategy tracking

Use this to read the current state of a research packet in plain language. It turns raw iteration lines and event records into a picture of answered questions, dead ends, next focus and stop blockers.

### How it works

- `deep-research-strategy.md` is the human-readable state layer for the packet. It has a split ownership model.
- Initialization fills the stable context sections, and the reducer rewrites the machine-owned anchors after each iteration.
- Those anchors include remaining questions, answered questions, worked and failed approaches, exhausted approaches, ruled-out directions and next focus.
- If the latest event is `blocked_stop`, the reducer can override next focus directly from the recovery hint instead of repeating stale iteration advice.
- The same reducer pass also refreshes `findings-registry.json` and `deep-research-dashboard.md`.
- The findings registry carries open and resolved questions, key findings, blocked-stop history, graph convergence status, lineage metadata and convergence metrics.
- The dashboard re-renders those reducer outputs into an operator-facing summary, so the strategy file is not a lone state surface.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md` | Document | Defines the strategy anchors and machine-owned section boundaries. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Document | Defines the update protocol for strategy, dashboard and reducer-owned state. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Rebuilds the findings registry, updates strategy anchors and regenerates the dashboard. |
| `.skilled/agents/deep-research.md` | Document | Defines how iteration files feed next-focus guidance and reducer-owned state refresh. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-dashboard.md` | Document | Defines the dashboard sections the reducer fills from strategy and registry data. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/strategy-next-focus-and-exhausted-approach-discipline.md` | Playbook | Verifies next-focus selection and exhausted-approach handling. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Playbook | Verifies blocked-stop history and recovery guidance appear in reducer-owned outputs. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-reducer.vitest.ts` | Test | Verifies reducer output is idempotent and keeps strategy, registry and dashboard aligned. |

### Related

- [JSONL state log](#jsonl-state-log)
- [Config management](#config-management)

---

## Config management

Use this to see what may change during the loop and what must stay fixed. It also describes the runtime-specific mirrors without changing the core packet shape.

### How it works

- `deep-research-config.json` is created during initialization.
- It stores the topic, iteration and time budgets plus the ceilings `maxDispatchAttempts` for per-iteration dispatch attempts and `maxRetriesPerFocus` for per-focus retries. Both default to `2`.
- It also stores convergence and stuck thresholds, `progressiveSynthesis`, execution mode, lineage state, reducer file paths, pause sentinel path, archive root and migration window.
- File-protection rules cover append-only JSONL and auto-generated dashboard or registry outputs.
- The config points at the runtime capability matrix and the resolver script. `runtime-capabilities.json` lists the OpenCode, Claude and OpenCode mirrors with their tool surfaces, hook behavior and schema-adaptation notes.
- `runtime-capabilities.cjs` loads and validates that machine-readable matrix so the runtime documentation stays synchronized with the same capability source.

### Limits

- The config is treated as immutable after initialization.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Config | Defines the default config fields, reducer paths and file protections. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Document | Defines the config schema, field meanings and file-protection map. |
| `.skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json` | Config | Defines the machine-readable runtime capability matrix for supported mirrors. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs` | Code | Loads and validates the capability matrix and resolves runtime records by ID. |
| `.skilled/skills/system-deep-loop/deep-research/SKILL.md` | Document | Publishes the live lifecycle modes and capability-path references. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/parameterized-invocation-max-iterations-convergence.md` | Playbook | Verifies runtime flags reach the live config surface. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-contract-parity.vitest.ts` | Test | Verifies canonical artifacts, command assets and runtime capability matrix references stay aligned. |

### Related

- [Strategy tracking](#strategy-tracking)

---

## Injection inbox provenance

Operators and analyst flows use the inbox to add a question during an active run without editing reducer-owned markdown anchors. Each accepted question keeps its origin so the registry, strategy and dashboard can explain where it came from.

### How it works

- `research/inbox.jsonl` is the canonical late-question injection surface. It is append-only input under the research packet.
- Records carry `id`, `text`, `source`, `origin`, `injectedAtIteration` and optional `promotedQuestionId`.
- On each reduce step, `reduce-state.cjs` reads the inbox, normalizes valid rows and projects the questions into open and resolved question state with provenance fields intact.
- Direct edits to the strategy key-question block still work as compatibility input, but they are attributed as `legacy-import`.
- The strategy template documents the inbox as the preferred injection path.
- The reducer warns about legacy-import questions only on the pass that imports them, not on every reduce.

### Limits

- Reducer-owned projections may replace direct markdown edits to the key-question block on the next reduce pass.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Reads `inbox.jsonl`, normalizes provenance and carries origins into registry-derived question state. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md` | Document | Documents the inbox schema and legacy-import compatibility behavior. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Test | Verifies inbox questions appear with provenance in registry, strategy and dashboard output. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/injection-inbox-provenance.md` | Playbook | Verifies late-question provenance and legacy-import behavior. |

### Related

- [Strategy tracking](#strategy-tracking)
- [Question conflict ownership](#question-conflict-ownership)

---

## Question conflict ownership

Use this to see what happens when an injected question disagrees with a question the registry already owns. It removes the overwrite race between injected questions and reducer-rendered strategy anchors.

### How it works

- Inbox rows remain immutable input, the registry owns question state and the reducer is the only writer for the generated key-question projection.
- `resolveQuestionConflicts()` compares incoming inbox records with existing registry-owned questions by promoted question id, inbox id or normalized text identity.
- When a row targets an existing question but carries different text, the reducer keeps the registry value and stores a conflict record with `operatorDecision`, `inboxValue` and `registryValue`.
- The workflow surfaces those disagreements through `question_conflict` JSONL events.
- Supported operator decisions are `accepted`, `rejected`, `superseded` and `needs_decision`.

### Limits

- Unresolved conflicts default to `needs_decision`, so the loop does not silently choose a winner.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Resolves inbox and registry conflicts and emits conflict records. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md` | Document | Marks key questions as a generated reducer projection and documents conflict handling. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md` | Document | Documents inbox, registry and reducer ownership boundaries. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Records reducer-discovered `question_conflict` events in the loop state. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Test | Verifies conflict records, operator decisions and event payload fields. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/question-conflict-ownership.md` | Playbook | Verifies conflict ownership and generated key-question behavior. |

### Related

- [Injection inbox provenance](#injection-inbox-provenance)
- [Strategy tracking](#strategy-tracking)

---

## Rejected-pattern cache

Use this to keep rejected ideas and rejected question patterns out of later selection. They become durable state, so the loop avoids repeating work the operator already ruled out.

### How it works

- The JSONL protocol accepts `idea_rejected`, `idea_rejected_removed` and `idea_rejected_reset` events, with legacy camelCase aliases still replayable.
- The reducer derives `rejectedPatternIndex` from those events.
- The active cache is capped at 100 entries. The reducer evicts the oldest active entry with a warning when the cap is exceeded.
- Candidate filtering checks exact normalized text first, then applies category-compatible fuzzy matching using `rejectedPatternFuzzyThreshold` when present.
- The workflow consults reducer-derived `rejectedPatterns`, `rejectedPatternIndex` and `suppressedCandidates` before next-focus, recovery or ideas-backed candidates are dispatched.

### Limits

- A rejected candidate stays suppressed until an explicit removal or reset event re-admits it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Derives the bounded rejected-pattern index and filters rejected candidates. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-jsonl.md` | Document | Defines rejected-pattern lifecycle event records. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Documents suppression ordering, fuzzy matching and overflow policy. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Runs the rejected-pattern check before candidate selection. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Test | Verifies exact suppression, removal, reset, bounded derivation and fuzzy category matching. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/rejected-pattern-cache.md` | Playbook | Verifies rejected candidates stay out until removed or reset. |

### Related

- [Ideas backlog lifecycle](#ideas-backlog-lifecycle)
- [Strategy tracking](#strategy-tracking)

---

## Ideas backlog lifecycle

Use the ideas backlog to let the loop remember useful tangents without letting a single leaf-agent observation become an authoritative next focus. Promotion is threshold-gated and reducer-owned.

### How it works

- Leaf agents may append `idea_observed` rows only when the dispatch explicitly allows packet-local idea capture.
- `reduce-state.cjs` groups observations by idea id and applies the configured `minIdeaObservations` threshold.
- It emits one idempotent `idea_promoted` event when the threshold is reached.
- Promoted ideas are ranked by observation count, latest observation and first observation.
- `idea_rejected` integrates with the rejected-pattern cache, so rejected ideas disappear from promoted lists and future focus candidates until a removal or reset event clears the active rejection.

### Limits

- Leaf agents must not append `idea_promoted` or `idea_rejected`. The reducer owns promotion, ranking and suppression.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Accumulates observations, emits idempotent promotions, ranks ideas and suppresses rejected ideas. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Documents observed, promoted and rejected lifecycle semantics. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-jsonl.md` | Document | Defines idea lifecycle event payloads. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Reads idea thresholds and checks promoted or suppressed idea counts before dispatch. |
| `.skilled/agents/deep-research.md` | Document | Allows leaf agents to emit `idea_observed` only under explicit dispatch permission. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Test | Verifies threshold promotion, idempotence, ranking and rejection suppression. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/ideas-backlog-lifecycle.md` | Playbook | Verifies observed-only leaf behavior and reducer-owned promotion. |

### Related

- [Rejected-pattern cache](#rejected-pattern-cache)
- [Strategy tracking](#strategy-tracking)

---

## Dashboard sparkline trend

Use the dashboard trend to see novelty decay, recovery spikes and flatlining without comparing iteration rows by hand.

### How it works

- `renderSparkline(history, opts)` converts numeric history arrays into fixed-width sparkline strings.
- The reducer uses it when enough history exists, rendering a `## 5. TREND` dashboard section with separate lines for `newInfoRatio` and score history.
- When the recent trend is flat for the configured window, the reducer can emit a `trend_flatline` advisory event.

### Limits

- The `trend_flatline` event is diagnostic, not a stop decision. Operators can see a flatline without confusing it with convergence or quality-guard state.
- The trend is additive to the reducer output and does not change convergence decisions by itself.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Defines `renderSparkline()`, renders the dashboard trend section and emits flatline advisory events. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-dashboard.md` | Document | Documents the dashboard trend section shape. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state-sparkline.test.cjs` | Test | Verifies growth, decay and flat sparkline rendering. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/dashboard-sparkline-trend.md` | Playbook | Verifies dashboard trend rendering and advisory flatline evidence. |

### Related

- [Strategy tracking](#strategy-tracking)
- [JSONL state log](#jsonl-state-log)

---

## Next Focus free-text guard

Use this guard to keep free text from hijacking the next focus of a research run. The next focus comes from the carried-forward open questions and the latest leaf.

### How it works

- `buildCarriedForwardOpenQuestions` in `runtime/lib/deep-loop/continuity-thread.cjs` drops answered keys and applies a question-shape rule, so a status sentence is not carried forward as an open question.
- `deriveNextFocusFromContinuity` in the same file derives the focus from the continuity thread.
- `resolveNextFocus` in `deep-research/scripts/reduce-state.cjs` derives it from the latest leaf's `Recommended Next Focus`.
- The registry build passes the answered and resolved question set into the carried-forward list.

### Limits

- Free text in a status line does not replace the focus.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/continuity-thread.cjs` | Code | Carried-forward question filter and continuity-thread focus derivation. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Next Focus resolution from the latest leaf and the answered-question input to the registry. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/continuity-thread.vitest.ts` | Test | Order, question-shape and answered-filter cases. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Test | Answered-filter, stale-status-sentence and leaf-reader cases. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/next-focus-ignores-answered-free-text.md` | Playbook | DR-066: Next Focus skips answered free text and status sentences. |

### Related

- [Question conflict ownership](#question-conflict-ownership)
- [Strategy tracking](#strategy-tracking)

---

## Findings gate and focusAlignment read leaf fields

Two checks judge what each research leaf wrote. The findings gate holds an iteration that claims findings without enumerating them, and the `focusAlignment` guard holds a run that answers questions outside its key questions.

### How it works

- Both checks read the fields the projected state-log row keeps, so they apply on every default research run without a flag.
- `runtime/scripts/verify-iteration.cjs` reads the projected row's `findingsCount`. A row that claims findings with nothing enumerated fails with `findings_not_enumerated`.
- The `focusAlignment` guard in `runtime/scripts/convergence.cjs` judges only the latest record that carries both question lists. One off-focus iteration holds the run until a later aligned iteration clears it.
- A `Q1: ` prefixed key question matches its bare answered text.
- `runtime/lib/legacy-projections/deep-research-contract.ts` copies the leaf keys into the projected iteration row. The prompt pack's record shape names `findingsCount` and `keyQuestions`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs` | Code | Findings gate on the projected row. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | The `focusAlignment` guard and the question-prefix normalizer. |
| `.skilled/skills/system-deep-loop/runtime/lib/legacy-projections/deep-research-contract.ts` | Code | Conditional copies of the leaf keys into the projected iteration row. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts` | Code | Admits the leaf fields on `iteration_completed`, so the persisted event carries them. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/legacy-compatibility.ts` | Code | Keeps the leaf fields through the legacy upcast in `optionalLeafFields`. |
| `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` | Code | Record shape the leaf writes, with `findingsCount` and `keyQuestions`. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/verify-iteration.vitest.ts` | Test | Findings gate and route proof on the projected row. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/convergence-script.vitest.ts` | Test | `focusAlignment` failure, recovery and prefix match. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-projections-contract.vitest.ts` | Test | The leaf keys on a projected research iteration row. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-ledger-schema.vitest.ts` | Test | Accepts an `iteration_completed` event carrying the leaf fields. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/append-mode-event-legacy-seam.vitest.ts` | Test | Carries the leaf dispatch, gate and telemetry fields of a legacy iteration row through the gateway. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/focus-alignment-and-findings-gate-read-leaf-fields.md` | Playbook | DR-067: both checks read the leaf fields. |

### Related

- [Next Focus free-text guard](#next-focus-free-text-guard)

---

## Progressive synthesis

Use progressive synthesis to keep `research/research.md` readable while the loop runs. It is the live writing path for the research document, and it does not move ownership of the final result away from the workflow.

### How it works

- `progressiveSynthesis` defaults to `true` in the shipped config template.
- When the flag is enabled, the iteration agent may create or extend `research/research.md` after each pass by adding new findings to the relevant sections.
- The agent may read and edit that file only under the progressive-synthesis rule set and only after reading config first.
- The final workflow still owns synthesis. After convergence, the synth phase reads all iteration files and the final strategy state, deduplicates overlap and cleans the document into the canonical 17-section structure.
- `research/research.md` remains the workflow-owned final research surface in both modes.

### Limits

- If `progressiveSynthesis` is disabled, the loop skips iteration-time writes and creates `research/research.md` from scratch during synthesis.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Config | Sets `progressiveSynthesis` to `true` by default in the live config template. |
| `.skilled/agents/deep-research.md` | Document | Defines when the iteration agent may create or update `research/research.md`. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Document | Defines progressive update rules for `research/research.md`. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Defines the final synthesis cleanup pass that consolidates the document. |
| `.skilled/commands/deep/research.md` | Document | Publishes `research/research.md` as a canonical loop output. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/progressive-synthesis-behavior-for-research-md.md` | Playbook | Verifies iteration-time updates respect the progressive-synthesis contract. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md` | Playbook | Verifies final synthesis still owns the terminal research document. |

### Related

- [Negative knowledge](#negative-knowledge)

---

## Negative knowledge

Use negative knowledge to keep failed paths visible instead of letting them disappear between iterations. It is a first-class part of the packet, not an optional appendix.

### How it works

- The live iteration contract requires `Ruled Out` and `Dead Ends` sections whenever an iteration eliminates a path.
- JSONL iteration records may also carry a structured `ruledOut` array with approach, reason and evidence.
- Dead paths are captured in both prose and machine-readable form during the loop, not reconstructed only at the end.
- `reduce-state.cjs` promotes ruled-out directions into the strategy and findings registry so future iterations can avoid retrying blocked paths.
- Final synthesis consolidates those eliminated paths into the required `Eliminated Alternatives` table inside `research/research.md`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/agents/deep-research.md` | Document | Requires `Ruled Out` and `Dead Ends` sections in iteration files and records ruled-out paths in JSONL. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Document | Defines the `ruledOut` JSONL payload and iteration-file requirements. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Defines the `Eliminated Alternatives` synthesis contract. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Promotes ruled-out directions into synchronized strategy and registry state. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/ruled-out-directions-in-synthesis.md` | Playbook | Verifies ruled-out directions survive into final synthesis. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-reducer.vitest.ts` | Test | Verifies reducer output retains ruled-out directions in the synchronized packet surfaces. |

### Related

- [Progressive synthesis](#progressive-synthesis)
