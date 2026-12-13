---
title: "Implementation Plan: Phase 6: research-synthesis-honesty"
description: "This phase adds verifier-identity telemetry to the stop decision, required claim sections with a closeout invariant to the research synthesis, a source-read index and a confirmed-claim stream to the deep-research reducer and a byte budget to the research iteration prompt."
trigger_phrases:
  - "research synthesis honesty plan"
  - "verifier independence telemetry plan"
  - "claim sections closeout plan"
  - "source read index plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: research-synthesis-honesty

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS scripts, YAML workflow assets and Markdown references |
| **Framework** | Vitest 4 under `.skilled/skills/system-deep-loop/runtime` |
| **Storage** | The research state log, `findings-registry.json` and `deep-research-strategy.md`, all rebuilt by existing scripts |
| **Testing** | `npx vitest run --no-coverage` over named runtime test files, then strict spec validation |

### Overview
Four code changes. `convergence.cjs` derives the executor identities behind each answer and each review dimension and reports them as telemetry beside the decision. `synthesis-closeout.cjs` refuses a research synthesis without `## Supported Claims` and `## Non-Claims`, which the workflow and protocol now require. The deep-research reducer adds a source-read index and a confirmed-claim stream, built on phase 005's bound citations, to the registry and the strategy. `renderPromptPack` gains an optional byte budget that the research render step sets on the `## STATE` section, with must-keep markers and a visible cut report, at about twice the largest measured section.

This phase starts once phases 004 and 005 are built, and phases 007, 009 and 012 build after it. The full build order is the Build Order section of the parent `../spec.md`.

Code comments added by this phase state the durable reason for a rule and carry no task id, finding id, recommendation id or spec path.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The four study rows resolve: `rg -c '^\| R(14|31|50|51) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4.
- [ ] The runtime dependencies are installed in the worktree: `ls .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest` prints the path.
- [ ] The baseline counts of every suite named in §5 are recorded by T002.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] Every suite named in §5 prints `failed` as 0 with a test count at or above its T002 baseline.
- [ ] After `node .skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs --command deep/research --write` and `node .skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs --command deep/review --write`, `npx vitest run --no-coverage tests/unit/check-contract-drift.vitest.ts` passes.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Derived telemetry and reducer projections beside existing gates.

### Key Components
- **`runtime/scripts/convergence.cjs`**: Owns `buildStopDecisionInput`, `stopDecisionResearchFacts`, `stopDecisionReviewFacts` and `buildStopDecision`. It gains `iterationIdentities(stateRows)`, `answeredQuestionVerifiers(nodes, edges, identities)` and `dimensionVerifiers(evidenceRecords, identities)`, and `buildStopDecision` adds `telemetry.verifierIndependence`. Nothing reads the block inside the script, so `evaluateResearchQualityGuards` and `evaluateReviewLegalStopGates` stay untouched. The stop decision is a frozen nine-field contract (decision, stopReason, reasonDetail, weightedStopScore, signals, gates, blockedBy, graphDecision and inputs) named in the header comment of `convergence.cjs` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:7]. `telemetry` becomes its tenth field after `inputs`, so the header comment, the contract-order key test in `stop-decision.vitest.ts` [SOURCE: .skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts:1006], `stopDecisionKeys` and the two "nine stop_decision fields" tests in `convergence-script.vitest.ts` [SOURCE: .skilled/skills/system-deep-loop/runtime/tests/integration/convergence-script.vitest.ts:881] and the `stop_decision` lines of `deep-research.yaml` [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1112] and `deep-review.yaml` [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1286] all move to ten fields in the same change. The assertions are extended, never deleted.
- **`runtime/scripts/synthesis-closeout.cjs`**: `closeOut` reads `args.output` in research mode only when `hasFile(args.output)` is true and pushes `missing_claim_sections` onto `invariantFailures` when either heading is absent. The code fits the existing code-array field, so the ledger schema is untouched.
- **`commands/deep/assets/deep-research.yaml` and `loop-protocol.md`**: `step_compile_research` and synthesis step 3 name the two sections, their content and their place.
- **`deep-research/scripts/reduce-state.cjs`**: `buildSourceReadIndex(iterationFiles, iterationRecords)` and `buildConfirmedClaims(sidecars, evidenceIntegrity)` feed `buildRegistry` and `updateStrategyContent`, which inserts both sections with `upsertAnchorSectionBefore`. `buildConfirmedClaims` takes the parsed sidecars phase 005's `evidenceIntegrity` builder already loads and the block it built.
- **`deep-research/assets/prompt-pack-iteration.md.tmpl`**: one CONSTRAINTS line that names both sections.
- **`runtime/lib/deep-loop/prompt-pack.ts`**: `renderPromptPack(templatePath, variables, options?)` and a pure exported `applyPromptBudget(template, variables, budget)` that renders, measures the named section and trims cut-order variables. Without `options.budget` the function behaves as today, so the review render and every test caller are untouched.

### Data Flow
R14: the state log holds `iteration_start` rows with an `executor` block for non-native dispatches [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1368]. `buildStopDecisionInput` already loads those rows [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:1898]. `iterationIdentities` maps each iteration number to `<kind>:<model>` from the executor block on its `iteration_start` or `iteration` row, else `native`. `answeredQuestionVerifiers` follows ANSWERS edges from each answered QUESTION to FINDING nodes, reads each node's `iteration` and collects identities, the same walk `answeredQuestionSourceCounts` does for sources [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:1611]. `dimensionVerifiers` reads `record.dimensions` the way `reviewCoverageAge` does [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:1694]. `buildStopDecision` turns the facts into `{ status, perKey, multiIdentityShare, singleIdentityKeys }` under `telemetry.verifierIndependence`. The script already appends the whole payload to `observability-events.jsonl` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:2578], so the block is recorded with no new writer.

R31: the synthesis agent writes `research.md` per `step_compile_research` [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:2035]. `step_convergence_report` runs the closeout [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:2076]. `closeOut` checks the headings and stages `synthesis_incomplete` with the new code, and the research branch already exits 2 on any invariant [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs:556].

R50: `parseIterationFile` reads each `Sources Consulted` list [SOURCE: .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs:1979]. `buildSourceReadIndex` normalizes each source by stripping a `[SOURCE: ]` wrapper, backticks and a trailing `:<line>` or `:<line>-<line>` on a non-URL source only, leaving any source that matches ^https?:// untouched, merges `sourcesQueried` from the iteration records and returns `[{ source, iterations }]` sorted by source. `buildRegistry` stores it as `sourceReadIndex`. `updateStrategyContent` writes `10B. SOURCES ALREADY READ` before `carried-forward-open-questions`, the same insertion the divergence section uses [SOURCE: .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs:3090].

R50 confirmed claims: phase 005's capture step writes `evidence/iter-NNN.json` with `citations: [{findingId, ref, excerptSha256, status}]`, and its reducer builds the registry `evidenceIntegrity` block with `findings`, the drifted and `quote_not_found` `citations` list and `contaminatedIterations`. `buildConfirmedClaims` groups the sidecar citations by findingId and keeps a finding when it has at least one citation, every citation is `bound`, no `{findingId, ref}` pair appears in `evidenceIntegrity.citations` and its iteration is not in `contaminatedIterations`. Each kept entry is `{findingId, iteration, refs, trustTier}`, the tier read from `evidenceIntegrity.findings` and `unrated` when absent, ordered strong, medium, weak, unrated and then by findingId. `buildRegistry` stores it as `confirmedClaims`, and `updateStrategyContent` writes `10C. CONFIRMED CLAIMS` with anchor `confirmed-claims` after `sources-already-read` and before `carried-forward-open-questions`, one line per entry as `- <findingId> (iteration <n>, <trustTier>): <ref>, <ref>`, and `[None yet]` when empty.

R51: the research `render_prompt_pack` step names `renderPromptPack` as its renderer and now carries a `budget` block [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1559]. `applyPromptBudget` renders once and measures the bytes between `## STATE` and the next `## ` heading. At or under 65536 bytes it returns the render unchanged. Over it, it drops the last line of `last_3_summaries`, re-renders and re-measures, moving to `carried_forward_open_questions` and then `state_summary` when a variable runs out of cuttable lines. A line that starts with a must-keep marker is skipped, never dropped. It stops when the section with its report line fits or no cuttable line is left, then appends `[prompt budget] ## STATE <before> -> <after> bytes, budget 65536, cut <n> lines from <variables>` as the last line of the section, with `, over whole-prompt budget 131072` when the whole render still exceeds it. The rendered file under `prompts/` keeps the report line, so the cut is visible in the run directory. The fan-out runner renders no per-iteration prompt, so the YAML render step is the only caller that sets a budget.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `runtime/scripts/convergence.cjs` | Builds every research and review stop decision | Update | `stop-decision.vitest.ts` and `convergence-script.vitest.ts` cover the block |
| `runtime/lib/coverage-graph/coverage-graph-signals.ts` | Computes the `sourceDiversity` graph signal | Unchanged | No edit, the signal stays a quality-class count |
| `runtime/scripts/synthesis-closeout.cjs` | Stages the synthesis close event | Update | Closeout tests cover both headings and the missing case |
| `runtime/lib/deep-research-ledger-schema` | Declares `invariantFailures` as a code array | Unchanged | The ledger stem tests pass with the new code |
| `commands/deep/assets/deep-research.yaml` | Tells the synthesis agent what to write, lists the `stop_decision` fields and renders the iteration prompt | Update | The compiled research contract regenerates and the drift test passes |
| `runtime/lib/deep-loop/prompt-pack.ts` | Renders every research and review iteration prompt | Update | `prompt-pack.vitest.ts` covers the budget and the unchanged no-budget path |
| `commands/deep/assets/deep-review.yaml` render step | Renders the review prompt with no budget | Unchanged | The existing prompt-pack tests pass with no budget argument |
| `commands/deep/assets/deep-review.yaml` | Lists the review `stop_decision` fields | Update | The compiled review contract regenerates and the drift test passes |
| `deep-research/scripts/reduce-state.cjs` | Owns the registry, the strategy anchors and, after phase 005, the `evidenceIntegrity` block | Update | Reducer unit tests and the golden test cover both streams and both sections |
| `deep-research/assets/prompt-pack-iteration.md.tmpl` | Renders every research iteration prompt | Update | Golden prompt fixtures and the marker scan pass |
| `runtime/scripts/fanout-merge.cjs` | Merges lineage registries | Not a consumer | It copies named registry fields, so `sourceReadIndex` stays per lineage |

Required inventories:
- Same-class producers of a stop decision: `rg -n 'function buildStopDecision|buildStopDecision\(' .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs`. Every call site gets the block from the one builder.
- Pins of the nine-field `stop_decision` contract: `rg -n 'nine fields|nine stop_decision|stopDecisionKeys|contract order|stop_decision: "Tool stop_decision object' .skilled/skills/system-deep-loop/runtime .skilled/commands/deep/assets`. Each pin moves to ten fields with `telemetry` last, and the edits to `deep-research.yaml` and `deep-review.yaml` are contract sources, so both compiled contracts are regenerated in T023A.
- Consumers of the research facts: `rg -n 'answeredQuestionSourceCounts' .skilled/skills/system-deep-loop/runtime`. Each test that asserts the facts with `toEqual` on the whole object is updated, and the targeted assertions stay as they are.
- Consumers of the research output: `rg -n "research.md'" .skilled/skills/system-deep-loop/runtime/tests`. Every fixture that expects `synthesis_complete` gains both headings.
- Consumers of the strategy anchors: `rg -n 'carried-forward-open-questions' .skilled/skills/system-deep-loop`. The new anchor is inserted before it and changes no existing anchor.
- Matrix axes for R14: executor source (non-native row, native with no row, mixed), node iteration (present, missing), graph state (loaded, failed), mode (research, review).
- Matrix axes for the confirmed-claim stream: citation status (all `bound`, one `quote_not_found`, one `unbound`, one `unresolved`), drift (none, one ref drifted), contamination (clean, contaminated iteration), sidecar (present, absent), tier (strong, medium, weak, missing).
- Matrix axes for the prompt budget: size (under, over, still over after every cut), must-keep line inside a cuttable variable, budget option (absent, present), whole prompt (under, over 131072).
- Callers of `renderPromptPack`: `rg -n 'renderPromptPack' .skilled/skills/system-deep-loop .skilled/commands/deep`. Only the research render step passes a budget.
- Algorithm invariant: for any input, decision, stopReason, reasonDetail, weightedStopScore, signals, gates, blockedBy and graphDecision equal the values built before this phase. Only telemetry and the new fact keys under inputs.research and inputs.review differ.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup installs or locates the runtime test dependencies, records the baseline counts of the suites in §5 and confirms the cited lines.

Implementation follows `tasks.md` in five work packages. WP1 is R14 in `convergence.cjs` and the `stop_decision` field lists. WP2 is R31 across the closeout, the workflow and the protocol. WP3 is R50 in the reducer and the template, the source-read index first and then the confirmed-claim stream on phase 005's fields. WP4 is R51, which records the measurement and adds the prompt budget to `prompt-pack.ts` and the research render step. WP5 is the docs. WP1, WP2 and WP4 each edit `deep-research.yaml` in a different step, so those edits land one after the other. WP3 hand-edits the golden fixtures last so they carry the final template and both registry fields. Both compiled contracts are regenerated once, in T023A after WP5, because WP1, WP2, WP3, WP4 and WP5 each edit files the compiled contracts record by digest.

Verification reruns every suite with its baseline, the contract compiler check and strict validation.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Commands run from `.skilled/skills/system-deep-loop/runtime` in the worktree.

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Telemetry block for two executors, one executor, native only, missing node iteration and failed graph, with an unchanged decision | `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts` |
| Integration | Block present in the printed stop decision for research and review | `npx vitest run --no-coverage tests/integration/convergence-script.vitest.ts tests/integration/convergence-blocked-stop.vitest.ts tests/integration/convergence-review-blocked-stop.vitest.ts` |
| Unit | Closeout with both headings, without `## Supported Claims` and without `## Non-Claims` | `npx vitest run --no-coverage tests/unit/synthesis-closeout-counts.vitest.ts tests/unit/synthesis-closeout-latest-record.vitest.ts tests/unit/synthesis-closeout-refinements.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts tests/unit/fanout-merge-structured-missing.vitest.ts tests/unit/check-ledger-stem-producers.vitest.ts` |
| Unit | Source-read index normalization, iteration merge, the confirmed-claim gate and both strategy sections | `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts tests/unit/deep-research-reduce-state-usage.vitest.ts` |
| Unit | Prompt budget under and over the section budget, must-keep lines, the report line, the whole-prompt note and the no-budget path | `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` |
| Golden | Registry and prompt fixtures after the change | Hand-edit `fixtures/golden-research-default/prompt-pack.md` and `registry.json`, then `npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts`, plus `tests/unit/deep-research-marker-scan.vitest.ts` and `tests/fanout-loop-prompt-in-process.test.ts` |
| Contract | Both compiled contracts match their sources | `node scripts/compile-command-contracts.cjs --command deep/research --write && node scripts/compile-command-contracts.cjs --command deep/review --write`, then `npx vitest run --no-coverage tests/unit/compile-command-contracts.vitest.ts tests/unit/check-contract-drift.vitest.ts tests/unit/stop-decision-yaml-contract.vitest.ts` |
| Regression | The whole runtime suite against the T002 baseline | `npm test` |
| Manual | R51 prompt re-measurement that sets the thresholds | The `find` and `awk` command and the whole-prompt `find` and `wc` command in `spec.md` Measured Behavior |

Each change lands with one happy path and one failure case. R14 proves two identities and one identity with an equal decision. R31 proves a passing close and a refused close. R50 proves a merged entry for one file read at three lines and an empty run that writes `[None yet]`, and a confirmed claim for an all-bound finding beside refused findings for each failing status, drift, contamination and a missing sidecar. R51 proves a byte-identical render under the budget and a cut render over it with every must-keep line kept.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Runtime `node_modules` in the worktree | Internal | Green, installed by the worktree provisioning | T002 checks it and runs npm ci only when it is missing |
| Phases 004 and 005 | Sibling phases | Built before this phase starts | This phase starts only once both are built. The confirmed-claim stream reads 005's sidecar `citations` and registry `evidenceIntegrity` block, so a missing 005 build blocks WP3 |
| Phase 007 edits to `synthesis-closeout.cjs` and `deep-research.yaml` | Sibling phase | Planned | 007 starts after 003, 005 and this phase and regenerates the contracts in its own build. This phase regenerates on top of 004 and 005 in T023A. The full order is the Build Order section of `../spec.md`. |
| Phase 008 R23 lineage corroboration | Sibling phase | Planned | Cross-lineage counts stay with 008 |

No new package dependency is planned.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A stop decision changes its `decision` or `blockedBy` for an unchanged input, a valid synthesis is refused or the reducer fails on a strategy file it handled before.
- **Procedure**: Revert the commit of the work package that caused it. WP1 reverts `convergence.cjs` and its tests alone. WP2 reverts the closeout, the workflow and the protocol together, then reruns both compiles with `--command deep/research --write` and `--command deep/review --write`. WP3 reverts the reducer and the template and restores the golden fixtures from the same commit. WP4 reverts `prompt-pack.ts`, its test and the `budget` block in `deep-research.yaml`, then reruns the research compile with `--write`. Rerun the §5 suites after the revert.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 (R14) ─┐
Setup ──► WP2 (R31) ─┼──► WP5 docs ──► Verification
Setup ──► WP3 (R50) ─┤
Setup ──► WP4 (R51) ─┘
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Runtime dependencies installed | WP1 to WP4 |
| WP1 R14 telemetry | Setup | WP5 |
| WP2 R31 claim sections | Setup | WP5 |
| WP3 R50 source-read index | Setup | WP5 |
| WP4 R51 measurement and prompt budget | Setup | WP5 |
| WP5 docs | WP1 to WP4 | Verification |
| Verification | WP5 | Phase handoff |
<!-- /ANCHOR:phase-deps -->
