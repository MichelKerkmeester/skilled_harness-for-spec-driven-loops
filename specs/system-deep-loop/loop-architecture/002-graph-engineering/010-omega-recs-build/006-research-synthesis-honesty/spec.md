---
title: "Feature Specification: Phase 6: research-synthesis-honesty"
description: "Deep-research counts how many sources back an answer but never who confirmed it. Its synthesis has no section that says what the evidence does not show. Its strategy keeps one list of exhausted approaches and no record of what was already read. This phase plans confirmation telemetry, claim sections with a closeout check, a source-read index with a confirmed-claim stream and a byte budget for the research iteration prompt."
trigger_phrases:
  - "research synthesis honesty"
  - "phase 6 research synthesis honesty"
  - "verifier independence telemetry"
  - "supported claims and non-claims"
  - "sources already read index"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: research-synthesis-honesty

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 12 |
| **Predecessor** | 005-citation-and-evidence-integrity |
| **Successor** | 007-run-budgets-and-recovery |
| **Handoff Criteria** | Every acceptance criterion is `Met`, the runtime vitest suites named in `plan.md` pass with no fewer tests than their baseline and strict validation prints `RESULT: PASSED` |

**Open at closeout:** `tasks.md` T024's whole-suite run reports one failing test, a two-second performance assertion in `tests/unit/run-cost-budget.vitest.ts` (measured 2020 ms and 2228 ms). That file arrived with phase 007 and did not exist at this phase's baseline, so this packet records it as an open item and leaves the status `In Progress`. Every suite `plan.md` §5 names for this phase is green at or above its baseline, every acceptance criterion is `Met`, and strict validation prints `RESULT: PASSED`.
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is phase 6 of the parent `010-omega-recs-build`, which builds the omega study recommendations for the system-deep-loop hub. This phase starts once phases 004 and 005 are built. Phase 007 waits on it together with 003 and 005, phase 009 waits on 007, and phase 012 builds after every other phase. The full build order is the Build Order section of the parent `../spec.md`.

**Scope Boundary**: Research mode only, plus one review telemetry field that reuses the same helper. The four recommendations are R14 (count independent confirmations), R31 (supported claims and non-claims in the synthesis), R50 (split the research memory) and R51 (prompt pruning). No stop rule changes. No quorum is enforced. The only prompt cut is the R51 budget, which fires only past about twice the largest measured prompt and reports every line it cut.

**Dependencies**:
- The omega study at `../../009-omega-study/research/research.md` §11, rows R14, R31, R50 and R51.
- Phase 004 (R6) writes producer, verifier and verifierRelation on per-finding claim_adjudication rows only in the end-of-run self-check, after the last stop decision, so R14 reads none of them.
- Phase 005 (R8 and R25), which builds before this phase. Its capture step writes `evidence/iter-NNN.json` with `citations: [{findingId, ref, excerptSha256, status}]`, where status is `bound`, `quote_not_found`, `unresolved`, `unbound` or `unverifiable`. Its reducer adds the registry `evidenceIntegrity` block with `findings` (`{findingId, iteration, oracleKind, trustTier}`), `citations` (the drifted and `quote_not_found` citations) and `contaminatedIterations`. The R50 confirmed-claim stream reads only those fields, and R14 reports identities only, never tiers.
- Phase 005 (R25) adds a line to `step_compile_research` that orders claims by `trustTier` from the registry `evidenceIntegrity.findings` list, strong first. The `## Supported Claims` instruction this phase adds keeps that order and adds no tier logic.

**Deliverables**:
- A `telemetry.verifierIndependence` block on every stop decision that names the distinct executor identities behind each answered research question and each reviewed dimension.
- `## Supported Claims` and `## Non-Claims` in every research synthesis, with a closeout invariant that refuses a synthesis missing either heading.
- A `sourceReadIndex` registry field and a `10B. SOURCES ALREADY READ` strategy section built by the deep-research reducer.
- A `confirmedClaims` registry field and a `10C. CONFIRMED CLAIMS` strategy section built from phase 005's bound citations.
- A byte budget on the `## STATE` section of the research iteration prompt, with must-keep markers and a visible line that reports every cut.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The research quality guard counts distinct SOURCE nodes per answered question and never asks who confirmed the answer [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:1611] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:917]. The executor identity that would answer it is already written on each `iteration_start` row [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1369] but no stop decision reads it, and the reserved single-weak-source guard always reports `notEvaluated` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:948].

The synthesis step requires `## Eliminated Alternatives` and `## Divergence Map` and nothing that states what the evidence does not show [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:2046]. The closeout checks only that `research.md` exists [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs:481].

The reducer builds the exhausted-approaches section and the ruled-out directions from the same dead-end and ruled-out entries [SOURCE: .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs:2967] [SOURCE: .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs:2826]. It reads every iteration's sources but keeps only a count per host [SOURCE: .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs:2032], so no state file says which source an earlier iteration already read.

### Purpose
A research run shows who confirmed each answer, its synthesis says what it does not prove and its strategy says what was already read, with no new stop rule.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ cd /Users/michelkerkmeester/worktrees/public/726-omega-recs-build
$ rg -c "sourceReadIndex|SOURCES ALREADY READ|sources-already-read" .skilled/skills/system-deep-loop .skilled/commands/deep; echo "exit=$?"
exit=1
$ rg -n "singleWeakSource = guardOutcome" .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs
948:  const singleWeakSource = guardOutcome('notEvaluated', []);
$ cd /Users/michelkerkmeester/MEGA/Development/Skilled
$ find specs -path '*/research/prompts/iteration-*.md' -not -path '*/review*' -exec awk '/^## STATE$/{on=1;n=0;next} on&&/^## /{print n; on=0; exit} on{n+=length($0)+1}' {} \; | sort -n | awk 'NF{a[++c]=$1} END{print "prompts="c, "p50="a[int(c/2)], "p90="a[int(c*0.9)], "max="a[c]}'
prompts=1087 p50=4754 p90=16072 max=33639
$ find specs -path '*/research/prompts/iteration-*.md' -not -path '*/review*' -exec wc -c {} + | grep -v ' total$' | sort -n | tail -1
   60161 specs/sk-code/hub-architecture/003-sk-code-poinytail-based-refinement/020-open-ends-research/004-routing-evaluation/research/prompts/iteration-10.md
```

The source-read index does not exist yet. The first prompt figures are bytes in the `## STATE` section of 1087 rendered research prompts from the main checkout, the section the R51 budget measures. The largest is 33639 bytes, so the 65536-byte section budget is about twice the largest prompt seen. The second command measures whole rendered prompts, and the largest is 60161 bytes, so the 131072-byte whole-prompt line is also about twice the largest seen. The runtime suite baseline is captured by T002.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Derive the distinct executor identities behind each answered research question and each reviewed dimension, and report them as stop-decision telemetry that never changes the decision (R14).
- Require `## Supported Claims` and `## Non-Claims` in the research synthesis and refuse a closeout that lacks either heading (R31).
- Build a source-read index keyed by source that lists the iterations that read each source in the deep-research reducer, show it as a strategy section and point the leaf at it (R50).
- Build the confirmed-claim stream from phase 005's bound citations, show it as a strategy section and name it in the same template line (R50).
- Give the `## STATE` section of the research iteration prompt a byte budget with must-keep markers, a fixed cut order and a visible cut report, with thresholds set from the measurement so it seldom fires, and re-run the measurement as the check (R51).
- Update the convergence, protocol, state and feature catalog docs that describe each change, and regenerate both compiled contracts.

### Out of Scope
- A blocking verifier quorum for P0 findings or key answers. It waits on phase 004 and on telemetry from real runs, per ADR-001.
- Counting confirmations across fan-out lineages. Phase 008 (R23) owns lineage corroboration in `fanout-merge.cjs`.
- Weighting confirmations by evidence tier. Phase 005 (R25) owns `oracleKind` and `trustTier`.
- Rewriting `keyFindings` or changing how phase 005 binds or tiers a citation. The confirmed-claim stream only reads 005's fields.
- A salience-scored pruner or a budget on any prompt other than the research iteration prompt. ADR-006 records why.
- The deep-review synthesis, its closeout branch and its report sections.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs | Modify | Identity facts for research and review, the `telemetry.verifierIndependence` block as the tenth `stop_decision` field and the field-order header comment |
| .skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts | Modify | Cover the telemetry block, prove the decision does not change and extend the contract-order key test to ten keys |
| .skilled/skills/system-deep-loop/runtime/tests/integration/convergence-script.vitest.ts | Modify | Assert the block in the stop decision the script prints, extend `stopDecisionKeys` to ten keys and rename the two "nine stop_decision fields" tests |
| .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs | Modify | Add the `missing_claim_sections` invariant to the research branch |
| .skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-run-identity.vitest.ts | Modify | Give the research fixture both headings and add the missing-heading case |
| .skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-latest-record.vitest.ts | Modify | Give the research fixture both headings |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge-structured-missing.vitest.ts | Modify | Give the research fixture both headings |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts | Modify | Give the closeout fixture both headings and cover the source-read index and strategy section |
| .skilled/commands/deep/assets/deep-research.yaml | Modify | Require both claim sections in both branches of `step_compile_research`, add `telemetry` to the `stop_decision` field list and pass the `budget` block in `render_prompt_pack` |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts | Modify | Optional `budget` option on `renderPromptPack` with must-keep markers, a cut order and the visible cut report line |
| .skilled/skills/system-deep-loop/runtime/tests/unit/prompt-pack.vitest.ts | Modify | Cover the under-budget, over-budget, must-keep and over-whole-prompt cases |
| .skilled/commands/deep/assets/deep-review.yaml | Modify | Add `telemetry` to the `stop_decision` field list |
| .skilled/commands/deep/assets/compiled/deep-research.contract.markdown | Modify | Regenerated by `compile-command-contracts.cjs --command deep/research --write` in T023A |
| .skilled/commands/deep/assets/compiled/deep-review.contract.markdown | Modify | Regenerated by `compile-command-contracts.cjs --command deep/review --write` in T023A |
| .skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md | Modify | Synthesis step 3 names both sections and their content, and the render step names the prompt budget and its report line |
| .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs | Modify | `buildSourceReadIndex`, `buildConfirmedClaims`, the two registry fields and the two strategy sections |
| .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl | Modify | One constraint line that points the leaf at both strategy sections |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-research-default/ | Modify | Hand-edit `prompt-pack.md` for the new CONSTRAINTS line and `registry.json` for `sourceReadIndex` and `confirmedClaims`, diff reviewed |
| .skilled/skills/system-deep-loop/deep-research/references/convergence/convergence-signals.md | Modify | Report the telemetry block in §9 |
| .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md | Modify | Report the dimension telemetry in §8 |
| .skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md | Modify | Document `sourceReadIndex` and `confirmedClaims` in §3 |
| .skilled/skills/system-deep-loop/deep-research/references/state/state-outputs.md | Modify | List the two new strategy sections |
| .skilled/skills/system-deep-loop/deep-research/feature-catalog/loop-lifecycle/synthesis.md | Modify | Describe the claim sections and the closeout invariant |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Every runtime vitest file this phase touches passes after each work package, with a test count at or above the baseline T002 records, and no existing assertion is deleted to make a change fit. A golden fixture changes only by hand with the diff limited to the new registry field and the new template line. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | R14. The research stop-decision facts gain `answeredQuestionVerifiers`, mapping each answered question id to the sorted distinct identities of the iterations whose FINDING nodes answer it. The review facts gain `dimensionVerifiers` in the same shape keyed by dimension. `buildStopDecision` emits `telemetry.verifierIndependence` with the per-key counts, the share of keys with two or more identities and the single-identity keys. The decision, `blockedBy` and every guard stay byte-identical to the same input without the block. `telemetry` joins the frozen nine-field `stop_decision` contract as a tenth field after `inputs`, and every surface that pins that list changes with it: the header comment of `convergence.cjs`, the contract-order key test in `stop-decision.vitest.ts`, `stopDecisionKeys` and its two tests in `convergence-script.vitest.ts`, and the `stop_decision` lines of `deep-research.yaml` and `deep-review.yaml`. |
| REQ-003 | R31. Both branches of `step_compile_research` and synthesis step 3 of `loop-protocol.md` require `## Supported Claims` (each claim with its SOURCE tags and iterations) and `## Non-Claims` (what the evidence does not show, including what the stop reason does not prove, and the contamination warning for every iteration phase 005 lists in `evidenceIntegrity.contaminatedIterations`), after `## Divergence Map` and before Open Questions. The research branch of `closeOut` adds the invariant code `missing_claim_sections` when either heading is absent, so the close stages `synthesis_incomplete` and exits 2. Both compiled contracts are regenerated. |
| REQ-004 | R50. The reducer builds `sourceReadIndex`, one entry per normalized source with the sorted iterations that read it, from each iteration's `Sources Consulted` list and `sourcesQueried`. It writes the index to the registry and to a strategy section `10B. SOURCES ALREADY READ` inserted before carried-forward open questions, and the iteration prompt tells the leaf to consult that section before re-reading a source. The exhausted-approaches and ruled-out sections stay as they are. The reducer also builds the confirmed-claim stream on top of phase 005's R8 fields. `confirmedClaims` lists each finding whose sidecar `citations` holds at least one entry for its findingId, every one with status `bound`, none of them listed in the registry `evidenceIntegrity.citations` drift list, from an iteration not listed in `evidenceIntegrity.contaminatedIterations`. Each entry is `{findingId, iteration, refs, trustTier}`, with `refs` the sorted bound refs and `trustTier` read from `evidenceIntegrity.findings` (`unrated` when absent), ordered strong, medium, weak, unrated and then by findingId. A finding from an iteration with no sidecar is never confirmed. The reducer reads the sidecars phase 005's `evidenceIntegrity` builder already reads, with no second pass, and writes the list to the registry and to a strategy section `10C. CONFIRMED CLAIMS` inserted after `10B` and before carried-forward open questions. The same template line names both sections. `keyFindings` stays as it is. The search-recipe stream already exists as What Worked keyed by iteration, and both new streams are rebuilt on each reduce instead of appended (ADR-004). |
| REQ-005 | R51. `renderPromptPack` in `runtime/lib/deep-loop/prompt-pack.ts` takes an optional third argument `{ budget: { section, maxSectionBytes, maxPromptBytes, mustKeep, cutOrder } }`, and the research `render_prompt_pack` step passes `section: "## STATE"`, `maxSectionBytes: 65536`, `maxPromptBytes: 131072`, the must-keep markers `Research Topic:`, `Iteration:`, `Focus Area:`, `Remaining Key Questions:`, `Pivot Lineage:`, `Saturated Directions:` and `Next focus:`, and the cut order `last_3_summaries`, `carried_forward_open_questions`, `state_summary`. When the rendered section is over its budget, the renderer drops whole lines from the end of each variable in cut order, never a line that starts with a must-keep marker and never a variable outside the cut order, until the section with its report line fits or nothing cuttable is left. It then ends the section with one visible line, `[prompt budget] ## STATE <before> -> <after> bytes, budget 65536, cut <n> lines from <variables>`, adding `, over whole-prompt budget 131072` when the whole prompt is still over it. Under the budget, and for every caller that passes no budget, the output is byte-identical to today. The thresholds are about twice the measured maxima of 33639 and 60161 bytes, so the budget seldom fires, and ADR-006 records the re-run measurement beside them. |
| REQ-006 | `convergence-signals.md`, the deep-review `convergence.md`, `state-reducer-registry.md`, `state-outputs.md`, the synthesis feature catalog entry and the pre-dispatch rendering step of `loop-protocol.md` describe each change, and `check-contract-drift.vitest.ts` passes after both compiled contracts are regenerated. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The six choices the plan makes are fixed here and repeated with their options in `decision-record.md`.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | What R14 does with the count | Telemetry only. A quorum needs a second verifier that phase 004 adds, and today a single-executor run would read one identity on every answer, so any blocking rule would block every run. |
| ADR-002 | What counts as one verifier | The executor kind and model of the iteration, written `<kind>:<model>` in lower case, and `native` when no executor row exists. Phase 004 writes its identities only after the last stop decision, so no identity here is compared with them. |
| ADR-003 | How R31 is enforced | A closeout invariant code. `invariantFailures` is already a code array in the ledger schema, so no schema change is needed, and a missing section fails loudly. |
| ADR-004 | Where the R50 stream lives | A registry field plus one strategy anchor that the reducer rebuilds, so no new state file joins the ledger or the projection manifest. |
| ADR-005 | How the leaf learns of the R50 stream | One constraint line in the iteration template, the single file every executor renders. |
| ADR-006 | What R51 does now | A byte budget on the research `## STATE` section with must-keep markers, a fixed cut order and a visible cut report, set at about twice the measured maximum so it seldom fires. It supersedes the earlier choice to defer. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A stop decision over a run whose answering iterations used two different executors reports two identities for that question, and the same run with one executor reports one, with the same decision in both.
- **SC-002**: A research closeout over a `research.md` without `## Non-Claims` exits 2 and names `missing_claim_sections`, and the same close with both headings stages `synthesis_complete`.
- **SC-003**: After three iterations that each cite the same file at different lines, the strategy lists that file once with all three iteration numbers.
- **SC-004**: A research prompt whose `## STATE` section renders over 65536 bytes comes out at or under the budget with every must-keep line intact and one `[prompt budget]` line naming the cut, and a prompt under the budget renders byte-identical to today. The re-run measurement is recorded in ADR-006.
- **SC-005**: A finding whose citations are all `bound` appears once under `10C. CONFIRMED CLAIMS` with its refs and tier, and a finding with one `quote_not_found`, drifted or unbound citation, or from a contaminated iteration or one with no sidecar, does not.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 005 R8 content-bound citations and the registry `evidenceIntegrity` block | A confirmed-claim stream built on fields that differ from what 005 shipped would promote unbound claims | 005 builds before this phase. T003 confirms the sidecar `citations` status values and the `evidenceIntegrity` keys in the built reducer before WP3, and a finding with no sidecar is never confirmed |
| Risk | The prompt budget cuts a line the leaf needed | An iteration runs on less history | Must-keep markers protect the focus, questions, pivots and saturated directions, only three history variables are cuttable, every cut is named in the visible report line, and the budget sits at about twice the largest measured section |
| Dependency | Phases 004, 005, 007, 009 and 012 also edit compiled contract sources, among them 007's edits to `synthesis-closeout.cjs` (R36) and `deep-research.yaml` (R37 and R38) | Two phases regenerating the compiled contract collide | This phase starts after 004 and 005. Phase 007 starts after 003, 005 and this phase, 009 after 004, 005, 007 and 008, and 012 after every other phase, per the Build Order section of `../spec.md`. Each phase that edits a contract source (004, 005, 006, 007, 009 and 012) regenerates the affected contracts in its own build. On a rebase conflict in a compiled contract, take either side and rerun the compiler. |
| Dependency | Phase 005 R48 warns about benchmark gold or private data in synthesis | Two places could carry the warning | Phase 005 owns the warning data and a workflow line in `step_compile_research` that names no heading. This phase owns `## Non-Claims` and moves that line under it in T010 and T011. |
| Risk | Native iterations write no executor row | A native run reads `native` for every answer | State it in the docs and count `native` as one identity |
| Risk | FINDING nodes written without an `iteration` | Identities cannot be mapped | Report the block as `notEvaluated`, the same rule `iterationsWithoutGraphFindings` uses |
| Risk | A synthesis agent that skips the new headings | The run ends in `synthesis_incomplete` | Both compile branches and the protocol name the headings, and the fix is to add them and re-run the close |
| Risk | A long source-read list in the strategy | The leaf spends reads on the list | The list sits in the strategy file the leaf already reads, never in the rendered prompt |
| Risk | Golden fixture churn hides an unintended change | A regression passes as a fixture update | Review the golden diff and accept only the new registry field and the new template line |
| Risk | The worktree has no `node_modules` for the runtime | No suite runs | The worktree provisioning installs node_modules. T002 checks for it and runs npm ci in RT only as a fallback. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The telemetry reads rows and graph nodes the stop decision already loads, so it adds no file read and no subprocess.
- **NFR-P02**: The source-read index is built in the same reducer pass that already reads every iteration file.

### Security
- **NFR-S01**: The telemetry stores executor kind and model only, never a config directory, an environment key or a session id.
- **NFR-S02**: A source string in the index is the text the iteration already wrote, so no new content leaves the run directory.

### Reliability
- **NFR-R01**: The same state rows and graph give the same telemetry block and the same source-read index on every run.
- **NFR-R02**: A stop decision with the telemetry block and one without it carry the same `decision`, `stopReason` and `blockedBy`.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a run with no answered question reports an empty per-question map and a share of 0, a run with no iteration source writes `[None yet]` in the source section and a run with no sidecar writes `[None yet]` in the confirmed-claim section.
- Maximum input: every answered question, every source and every confirmed claim is listed, sorted, with no cap, because no list enters the rendered prompt. A `## STATE` section that is still over budget after every cuttable line is gone keeps its must-keep lines and says so in the report line.
- Failure path: a graph that failed to load keeps the identity facts `null` and the block `notEvaluated`, and a closeout with a missing heading exits 2 with `missing_claim_sections`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Three scripts, one renderer module, one template, two workflow assets and six docs |
| Risk | 7/25 | No stop rule changes, and the one new refusal is a closeout invariant |
| Research | 6/20 | The study, the convergence script, the reducer and 1087 rendered prompts were read |
| **Total** | **23/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocks the plan.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, rows R14, R31, R50 and R51
- Plain-language findings: ../../009-omega-study/research/findings-plain-language.md
- Decisions: decision-record.md
