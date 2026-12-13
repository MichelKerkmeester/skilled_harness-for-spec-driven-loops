---
title: "Tasks: Phase 6: research-synthesis-honesty"
description: "Ordered tasks for the R14 telemetry, the R31 claim sections, the R50 source-read index and confirmed-claim stream and the R51 prompt budget. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "research synthesis honesty tasks"
  - "verifier independence tasks"
  - "source read index tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: research-synthesis-honesty

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

Three names shorten the commands below. `RT` is `.skilled/skills/system-deep-loop/runtime` and every `npx vitest` command runs from it. `CONV` is `RT/scripts/convergence.cjs`. `RED` is `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the four study rows resolve (`specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`). Verify: `rg -c '^\| R(14|31|50|51) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4.
- [ ] T002 Confirm the runtime dependencies the worktree provisioning installed (`ls RT/node_modules/.bin/vitest` prints the path, with `npm ci` in `RT` only as a fallback) and record the baseline count of every suite in `plan.md` §5 (`RT/package.json`). Verify: `npm test` prints a `Tests` line whose passed and failed counts are copied into this task.
- [ ] T003 Confirm the functions this phase changes are where the plan cites them (`CONV`, `RED`). Verify: `rg -n 'function answeredQuestionSourceCounts|function stopDecisionResearchFacts|function stopDecisionReviewFacts' CONV` prints each of the three functions exactly once, and `rg -n 'function buildCoverageBySources|function upsertAnchorSectionBefore' RED` prints each function exactly once. Record the lines found, since 004 edits convergence.cjs and 005 edits the research reducer before this phase starts. Also confirm phase 005's fields the confirmed-claim stream reads: `rg -n 'evidenceIntegrity|contaminatedIterations' RED` prints the block builder, and `rg -n "'bound'|quote_not_found" RT/scripts/record-iteration-evidence.cjs` prints the status values. Record the lines found.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: R14 verifier-identity telemetry (REQ-002)

- [ ] T004 Add `iterationIdentities(stateRows)` that maps each iteration number to `<kind>:<model>` from the executor block on its `iteration_start` or `iteration` row and to `native` otherwise. When the executor block has no string model, the identity is `<kind>` alone (`CONV`). Verify: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts -t 'iteration identities'` passes, including a case whose executor block has no model and reads `<kind>`.
- [ ] T005 Add `answeredQuestionVerifiers(nodes, edges, identities)` and pass its result from `stopDecisionResearchFacts` as `answeredQuestionVerifiers`, `null` when the graph failed or a FINDING node lacks `iteration` (`CONV`). Verify: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts -t 'answered question verifiers'` passes.
- [ ] T006 Add `dimensionVerifiers(evidenceRecords, identities)` to `stopDecisionReviewFacts` (`CONV`). Verify: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts -t 'dimension verifiers'` passes.
- [ ] T007 Emit `telemetry.verifierIndependence` from `buildStopDecision` with `status`, `perKey`, `multiIdentityShare` and `singleIdentityKeys`, read by no guard, as the tenth `stop_decision` field after `inputs`, and update the nine-field header comment to ten fields (`CONV`). Verify: `rg -n 'verifierIndependence' CONV` prints the builder and the emit line only, and `rg -n 'ten fields' CONV` prints the header comment.
- [ ] T008 Prove two executors give 2, one executor gives 1 with a share of 0, a native-only run gives `native` and a failed graph gives `notEvaluated`, each with a decision equal to the same input built without the block, and extend the "returns the stop decision keys in contract order" test to the ten keys (`RT/tests/unit/stop-decision.vitest.ts`). Verify: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts` passes with a count above its T002 baseline.
- [ ] T009 Assert the block in the stop decision the script prints for a research run and a review run, extend `stopDecisionKeys` with `telemetry` and rename the two integration tests named "prints the nine stop_decision fields" to ten fields (`RT/tests/integration/convergence-script.vitest.ts`). Verify: `npx vitest run --no-coverage tests/integration/convergence-script.vitest.ts` passes and `rg -c 'nine stop_decision' RT/tests/integration/convergence-script.vitest.ts` prints nothing.
- [ ] T009A Add `telemetry` to the `stop_decision` field list in both workflow assets (`.skilled/commands/deep/assets/deep-research.yaml`, `.skilled/commands/deep/assets/deep-review.yaml`). Both are compiled contract sources, so T023A regenerates both contracts. Verify: `rg -c 'graphDecision, inputs, telemetry' .skilled/commands/deep/assets/deep-research.yaml .skilled/commands/deep/assets/deep-review.yaml` prints a non-zero count for both.

### WP2: R31 claim sections and the closeout invariant (REQ-003)

- [ ] T010 Require `## Supported Claims` and `## Non-Claims` after `## Divergence Map` in both branches of `step_compile_research`, naming SOURCE tags and iterations for claims and the stop reason for non-claims (`.skilled/commands/deep/assets/deep-research.yaml`). Move the contamination line phase 005 added to `step_compile_research` under the `## Non-Claims` instruction in both branches. Keep phase 005's ranking line as the order rule for `## Supported Claims`. Verify: `rg -o 'Supported Claims|Non-Claims' .skilled/commands/deep/assets/deep-research.yaml | wc -l` prints 4 or more and `rg -n 'contaminatedIterations' .skilled/commands/deep/assets/deep-research.yaml` prints a line inside the Non-Claims instruction of each branch.
- [ ] T011 Name the same two sections in synthesis step 3 and state that `## Non-Claims` carries the contamination warning when the registry lists contaminated iterations (`.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md`). Verify: `rg -n 'Supported Claims|Non-Claims' .skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` prints two or more lines.
- [ ] T012 In the research branch of `closeOut`, when `hasFile(args.output)` is true, read it and push `missing_claim_sections` when either heading is absent (`RT/scripts/synthesis-closeout.cjs`). Verify: `rg -n 'missing_claim_sections' RT/scripts/synthesis-closeout.cjs` prints one line.
- [ ] T013 Add both headings to every research fixture that expects `synthesis_complete` and add one refused case per missing heading (RT/tests/unit/synthesis-closeout-run-identity.vitest.ts, RT/tests/unit/synthesis-closeout-latest-record.vitest.ts, RT/tests/unit/fanout-merge-structured-missing.vitest.ts, RT/tests/unit/deep-research-reduce-state.vitest.ts). Verify: `npx vitest run --no-coverage tests/unit/synthesis-closeout-run-identity.vitest.ts tests/unit/synthesis-closeout-latest-record.vitest.ts tests/unit/deep-research-reduce-state.vitest.ts tests/unit/fanout-merge-structured-missing.vitest.ts` passes.
- [ ] T014 Confirm the edited workflow still compiles and leave the write to T023A, because WP1, WP3 and WP5 edit more files the compiled contracts record by digest (`.skilled/commands/deep/assets/deep-research.yaml`). Verify: `node scripts/compile-command-contracts.cjs --command deep/research > /dev/null` run from `RT` exits 0.

### WP3: R50 source-read index (REQ-004)

- [ ] T015 Add `buildSourceReadIndex(iterationFiles, iterationRecords)` that strips a `[SOURCE: ]` wrapper, backticks and a trailing `:<line>` or `:<line>-<line>` on a non-URL source only, leaving any source that matches ^https?:// untouched, merges `sourcesQueried` and returns entries sorted by source with sorted iterations (`RED`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'source read index'` passes.
- [ ] T016 Store the result as `sourceReadIndex` in `buildRegistry` and write `10B. SOURCES ALREADY READ` with `upsertAnchorSectionBefore` before `carried-forward-open-questions` (`RED`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'sources already read'` passes.
- [ ] T017 Prove one file read at three lines in three iterations is one entry with three iterations, and an empty run writes `[None yet]` (`RT/tests/unit/deep-research-reduce-state.vitest.ts`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` passes with a count above its T002 baseline.
- [ ] T017A Add `buildConfirmedClaims(sidecars, evidenceIntegrity)` that groups sidecar `citations` by findingId and keeps a finding when it has at least one citation, every citation is `bound`, no `{findingId, ref}` pair is in `evidenceIntegrity.citations` and its iteration is not in `evidenceIntegrity.contaminatedIterations`, returning `{findingId, iteration, refs, trustTier}` ordered strong, medium, weak, unrated and then by findingId, with `trustTier` from `evidenceIntegrity.findings` and `unrated` when absent. Store it as `confirmedClaims` in `buildRegistry` from the sidecars phase 005's builder already loaded, and write `10C. CONFIRMED CLAIMS` with anchor `confirmed-claims` after `sources-already-read` and before `carried-forward-open-questions` (`RED`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'confirmed claims'` passes.
- [ ] T017B Prove an all-bound finding is one entry with its sorted refs and tier, and that a finding with a `quote_not_found`, `unbound` or `unresolved` citation, a drifted ref, a contaminated iteration or no sidecar is not listed, that an empty run writes `[None yet]` and that two reduces leave the registry and strategy byte-identical (`RT/tests/unit/deep-research-reduce-state.vitest.ts`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` passes with a count above its T002 baseline plus the T017 cases.
- [ ] T018 Add one CONSTRAINTS line telling the leaf to check `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` in the strategy before re-reading a source or re-proving a claim (`.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl`). Verify: `rg -c 'SOURCES ALREADY READ' .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` prints 1 and `rg -c 'CONFIRMED CLAIMS' .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` prints 1.
- [ ] T019 Update the golden fixtures by hand and review the diff (`RT/tests/fixtures/golden-research-default/`). The golden test says to regenerate baselines only on a tree that predates the depth-mode code, so no `GOLDEN_UPDATE` run is used. Verify: hand-edit fixtures/golden-research-default/prompt-pack.md to add the new CONSTRAINTS line and registry.json to add sourceReadIndex and confirmedClaims, then run npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts, which passes, and the fixture diff holds only `sourceReadIndex`, `confirmedClaims` and the new line. Edit on top of the fixture phase 005 left, which already holds 005's template lines, and accept only this phase's CONSTRAINTS line and the two registry fields.

### WP4: R51 prompt budget (REQ-005)

- [ ] T020 Re-run both prompt measurements from `spec.md` and record their lines in `decision-record.md` ADR-006 beside the thresholds they set (`decision-record.md`). Verify: the first command prints a `prompts=` line, ADR-006 holds it, and the recorded `max=` and largest whole prompt are each at or below half of 65536 and 131072, or ADR-006 records the new maxima and raises the thresholds to about twice them before T020C.
- [ ] T020A Add an optional third argument `options` to `renderPromptPack` and a pure exported `applyPromptBudget(template, variables, budget)` with `budget = { section, maxSectionBytes, maxPromptBytes, mustKeep, cutOrder }`. Over the section budget it drops whole lines from the end of each cut-order variable in turn, never a line that starts with a must-keep marker and never a variable outside the cut order, until the section with its report line fits or nothing cuttable is left, then ends the section with `[prompt budget] <section> <before> -> <after> bytes, budget <maxSectionBytes>, cut <n> lines from <variables>` and adds `, over whole-prompt budget <maxPromptBytes>` when the whole render is still over. Without `options.budget`, or under the budget, the output is byte-identical to today (`RT/lib/deep-loop/prompt-pack.ts`). Verify: `rg -n 'export function applyPromptBudget' RT/lib/deep-loop/prompt-pack.ts` prints one line.
- [ ] T020B Prove a render under the budget equals the no-budget render, an over-budget render fits with every must-keep line kept and one report line naming the cut variables and line count, a render still over after every cut keeps its must-keep lines and reports it, a whole prompt over `maxPromptBytes` adds the whole-prompt note and a call without options matches today (`RT/tests/unit/prompt-pack.vitest.ts`). Verify: `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` passes with a count above its T002 baseline.
- [ ] T020C Add a `budget` block to `render_prompt_pack` in the research workflow with `section: "## STATE"`, `max_section_bytes: 65536`, `max_prompt_bytes: 131072`, `must_keep` set to `Research Topic:`, `Iteration:`, `Focus Area:`, `Remaining Key Questions:`, `Pivot Lineage:`, `Saturated Directions:` and `Next focus:`, and `cut_order` set to `last_3_summaries`, `carried_forward_open_questions`, `state_summary`, passed to the renderer as `options.budget` (`.skilled/commands/deep/assets/deep-research.yaml`). The review workflow passes no budget. Verify: `rg -n 'max_section_bytes: 65536' .skilled/commands/deep/assets/deep-research.yaml` prints one line and `rg -c 'max_section_bytes' .skilled/commands/deep/assets/deep-review.yaml` prints nothing.

### WP5: Docs (REQ-006)

- [ ] T021 [P] Report the telemetry block in §9 (`.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence-signals.md`) and the dimension telemetry in §8 (`.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md`). Verify: `rg -c 'verifierIndependence' .skilled/skills/system-deep-loop/deep-research/references/convergence/convergence-signals.md .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md` prints a non-zero count for both.
- [ ] T022 [P] Document `sourceReadIndex` and `confirmedClaims`, with the four conditions a confirmed claim meets, in §3 (`.skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md`) and list both sections (`.skilled/skills/system-deep-loop/deep-research/references/state/state-outputs.md`). Verify: `rg -c 'sourceReadIndex|Sources Already Read' .skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md .skilled/skills/system-deep-loop/deep-research/references/state/state-outputs.md` prints a non-zero count for both, and `rg -c 'confirmedClaims|Confirmed Claims' .skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md .skilled/skills/system-deep-loop/deep-research/references/state/state-outputs.md` prints a non-zero count for both.
- [ ] T023 [P] Describe the claim sections and the closeout invariant (`.skilled/skills/system-deep-loop/deep-research/feature-catalog/loop-lifecycle/synthesis.md`). Verify: `rg -c 'Non-Claims|missing_claim_sections' .skilled/skills/system-deep-loop/deep-research/feature-catalog/loop-lifecycle/synthesis.md` prints 2 or more.
- [ ] T023B [P] Describe the prompt budget, its must-keep markers, its cut order and the `[prompt budget]` report line in the pre-dispatch rendering step (`.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md`). Verify: `rg -c 'prompt budget' .skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` prints 1 or more.
- [ ] T023A Regenerate both compiled contracts after every contract source edit in WP1, WP2, WP3, WP4 and WP5 has landed (`.skilled/commands/deep/assets/compiled/deep-research.contract.markdown`, `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown`). Verify: `node scripts/compile-command-contracts.cjs --command deep/research --write && node scripts/compile-command-contracts.cjs --command deep/review --write` run from `RT` prints both contract paths, and `npx vitest run --no-coverage tests/unit/check-contract-drift.vitest.ts tests/unit/compile-command-contracts.vitest.ts` passes.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T024 Run the whole runtime suite (`RT`). Verify: `npm test` prints no failed test and a passed count at or above the T002 baseline.
- [ ] T025 Confirm no comment added by this phase carries a task id, finding id, recommendation id or spec path (`CONV`, `RED`, `RT/scripts/synthesis-closeout.cjs`, `RT/lib/deep-loop/prompt-pack.ts`). Verify: `git diff <T002 commit> -- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs .skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts | rg '^\+(.*(//|/\*)|\s*\*).*(T0[0-9]{2}|REQ-|\bR(14|31|50|51)\b|specs/)'` prints nothing.
- [ ] T026 Close the packet with a strict validation run (`006-research-synthesis-honesty`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/006-research-synthesis-honesty --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] R14, R31, R50 (both streams) and R51 each hold a happy path and a failure case in the runtime suite
- [ ] `npm test` passes at or above the T002 baseline and strict validation prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decision record**: See `decision-record.md`
- **Research**: See `../../009-omega-study/research/research.md` rows R14, R31, R50 and R51
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task keeps its `[B]` marker and the command that refused it. The packet does not close while one remains.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The four study rows resolve: `rg -c '^\| R(14|31|50|51) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4.
- [ ] CHK-002 [P0] The approach is decided: `rg -c 'ADR-00[1-6]' spec.md` prints 6 or more.
- [ ] CHK-003 [P1] The runtime suite baseline is recorded in T002 before the first code edit.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The changed scripts parse: `node --check RT/scripts/convergence.cjs RT/scripts/synthesis-closeout.cjs .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` exits 0.
- [ ] CHK-011 [P0] The telemetry feeds no guard: `rg -n 'verifierIndependence' CONV` prints only the builder and the emit line.
- [ ] CHK-012 [P1] The reducer stays idempotent: running it twice over the same fixture leaves `findings-registry.json` and the strategy byte-identical in `deep-research-reduce-state.vitest.ts`.
- [ ] CHK-013 [P1] New comments carry no ephemeral id: the T025 `git diff <T002 commit> ... | rg '^\+(.*(//|/\*)|\s*\*).*(T0[0-9]{2}|REQ-|\bR(14|31|50|51)\b|specs/)'` command prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] AC-002 holds: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts tests/integration/convergence-script.vitest.ts` passes.
- [ ] CHK-021 [P0] AC-003 holds: `npx vitest run --no-coverage tests/unit/synthesis-closeout-run-identity.vitest.ts tests/unit/deep-research-reduce-state.vitest.ts` passes with both refused cases.
- [ ] CHK-022 [P0] AC-004 holds: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts tests/unit/research-depth-mode-golden.vitest.ts` passes.
- [ ] CHK-023 [P1] The decision is unchanged by the block: `rg -n 'telemetry' RT/tests/unit/stop-decision.vitest.ts` prints the equality case.
- [ ] CHK-024 [P0] AC-004 confirmed-claim clause holds: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'confirmed claims'` passes with the all-bound entry and every refused case from T017B.
- [ ] CHK-025 [P0] AC-005 holds: `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` passes with the under-budget, over-budget, still-over and no-budget cases from T020B.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each requirement names its recommendation: `rg -n 'REQ-00[2-5]' spec.md` prints each row with its R id.
- [ ] CHK-FIX-002 [P0] Every stop decision gets the block from one builder: `rg -n 'buildStopDecision\(' CONV` prints the call sites that the plan inventory names.
- [ ] CHK-FIX-003 [P0] Every closeout fixture is updated: `rg -n "research.md'" RT/tests` prints only fixtures that hold both headings or expect `synthesis_incomplete`.
- [ ] CHK-FIX-004 [P0] The normalizer is tabled against adversarial input: the reducer test covers a `[SOURCE: ]` wrapper, a line range, a URL with a colon port and a bare path, and the colon-port URL stays a distinct entry.
- [ ] CHK-FIX-005 [P1] The R14 matrix axes are listed in `plan.md`: `rg -n 'Matrix axes for R14' plan.md` prints one line.
- [ ] CHK-FIX-006 [P1] No test reads process-wide state the change sets: the new cases build their rows and graphs in memory.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to the closing commit named in the hand-off.
- [ ] CHK-FIX-008 [P0] The confirmed-claim gate is tabled against every refusal: the reducer test covers `quote_not_found`, `unbound`, `unresolved`, a drifted ref, a contaminated iteration and a missing sidecar, and none of them appears in `confirmedClaims`.
- [ ] CHK-FIX-009 [P1] The budget changes nothing it does not cut: the prompt-pack test proves an under-budget render and a call without options are byte-identical to the no-budget render.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] The telemetry carries only kind and model: `rg -n 'configDir|sessionId' CONV` shows no new use inside the identity helper.
- [ ] CHK-031 [P0] The heading check reads args.output only behind hasFile: `rg -n 'readFileSync\(args.output' RT/scripts/synthesis-closeout.cjs` prints one line, inside a `hasFile(args.output)` branch.
- [ ] CHK-032 [P1] The source-read index copies text the iterations already wrote and fetches nothing.
- [ ] CHK-033 [P1] The budget never drops a must-keep line: the over-budget and still-over cases in `prompt-pack.vitest.ts` assert every line that starts with a must-keep marker is present after the cut.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same functions and fields: `rg -c 'sourceReadIndex|verifierIndependence|missing_claim_sections|confirmedClaims|applyPromptBudget' spec.md plan.md tasks.md` prints a non-zero count for each file.
- [ ] CHK-041 [P1] The docs in T021 to T023 name their change.
- [ ] CHK-042 [P2] ADR-006 holds the re-run measurement line from T020.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Working files stay in `scratch/`: no file outside the listed paths is added.
- [ ] CHK-051 [P1] `scratch/` is empty before completion.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 16 | [ ]/16 |
| P1 Items | 14 | [ ]/14 |
| P2 Items | 1 | [ ]/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
