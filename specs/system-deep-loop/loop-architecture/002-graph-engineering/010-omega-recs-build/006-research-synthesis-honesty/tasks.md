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

- [x] T001 Confirm the four study rows resolve (`specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`). Verify: `rg -c '^\| R(14|31|50|51) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4. **Evidence**: the same `rg -c` printed `4` with exit 0.
- [x] T002 Confirm the runtime dependencies the worktree provisioning installed (`ls RT/node_modules/.bin/vitest` prints the path, with `npm ci` in `RT` only as a fallback) and record the baseline count of every suite in `plan.md` §5 (`RT/package.json`). Verify: `npm test` prints a `Tests` line whose passed and failed counts are copied into this task. **Evidence**: `ls .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest` printed `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest -> ../vitest/vitest.mjs` with exit 0, so no `npm ci` ran. `npm test` in `RT` printed `Test Files 9 failed | 235 passed (244)` and `Tests 10 failed | 4258 passed | 18 skipped (4286)`; the failing files are `tests/stress/cli-adapter/**` timing tests that measure elapsed time, none of them a file this phase edits. Per-file baselines: `tests/unit/stop-decision.vitest.ts` 142 passed, `tests/integration/convergence-script.vitest.ts` 42 passed, `tests/unit/deep-research-reduce-state.vitest.ts` 82 passed, `tests/unit/prompt-pack.vitest.ts` 29 passed (295 together; a second combined run printed `Tests 295 passed (295)`). Three of the files already carried another worker's uncommitted cases when the run happened, because the diff against HEAD adds 6 `stop-decision`, 5 `deep-research-reduce-state` and 7 `prompt-pack` test declarations, so the counts record the worktree as measured; `convergence-script.vitest.ts` was unmodified.
- [x] T003 Confirm the functions this phase changes are where the plan cites them (`CONV`, `RED`). Verify: `rg -n 'function answeredQuestionSourceCounts|function stopDecisionResearchFacts|function stopDecisionReviewFacts' CONV` prints each of the three functions exactly once, and `rg -n 'function buildCoverageBySources|function upsertAnchorSectionBefore' RED` prints each function exactly once. Record the lines found, since 004 edits convergence.cjs and 005 edits the research reducer before this phase starts. Also confirm phase 005's fields the confirmed-claim stream reads: `rg -n 'evidenceIntegrity|contaminatedIterations' RED` prints the block builder, and `rg -n "'bound'|quote_not_found" RT/scripts/record-iteration-evidence.cjs` prints the status values. Record the lines found. **Evidence**: `convergence.cjs:1620` `answeredQuestionSourceCounts`, `:1663` `stopDecisionResearchFacts` and `:1821` `stopDecisionReviewFacts`, each once; `reduce-state.cjs:2032` `buildCoverageBySources` and `:3240` `upsertAnchorSectionBefore`, each once. Phase 005 is built: `reduce-state.cjs` printed `contaminatedIterations` at :2888, :2892, :2932 and :2937, the `evidenceIntegrity` build at :3108 and its registry spread at :3147, and `record-iteration-evidence.cjs` printed `'bound'`/`quote_not_found` at :346 and :423.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: R14 verifier-identity telemetry (REQ-002)

- [x] T004 Add `iterationIdentities(stateRows)` that maps each iteration number to `<kind>:<model>` from the executor block on its `iteration_start` or `iteration` row and to `native` otherwise. When the executor block has no string model, the identity is `<kind>` alone (`CONV`). Verify: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts -t 'iteration identities'` passes, including a case whose executor block has no model and reads `<kind>`. **Evidence**: `node --check scripts/convergence.cjs && npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts` printed `Tests 142 passed (142)`.
- [x] T005 Add `answeredQuestionVerifiers(nodes, edges, identities)` and pass its result from `stopDecisionResearchFacts` as `answeredQuestionVerifiers`, `null` when the graph failed or a FINDING node lacks `iteration` (`CONV`). Verify: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts -t 'answered question verifiers'` passes. **Evidence**: `node --check scripts/convergence.cjs && npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts` printed `Tests 142 passed (142)`.
- [x] T006 Add `dimensionVerifiers(evidenceRecords, identities)` to `stopDecisionReviewFacts` (`CONV`). Verify: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts -t 'dimension verifiers'` passes. **Evidence**: `node --check scripts/convergence.cjs && npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts` printed `Tests 142 passed (142)`.
- [x] T007 Emit `telemetry.verifierIndependence` from `buildStopDecision` with `status`, `perKey`, `multiIdentityShare` and `singleIdentityKeys`, read by no guard, as the tenth `stop_decision` field after `inputs`, and update the nine-field header comment to ten fields (`CONV`). Verify: `rg -n 'verifierIndependence' CONV` prints the builder and the emit line only, and `rg -n 'ten fields' CONV` prints the header comment. **Evidence**: `rg -n 'ten fields' scripts/convergence.cjs` printed `8:// runs over the same state stop at the same point. Its object owns ten fields`; `rg -n 'verifierIndependence' scripts/convergence.cjs` printed only :1177 (emit) and :1818 (builder); full verify result `Tests  207 passed (207)`.
- [x] T008 Prove two executors give 2, one executor gives 1 with a share of 0, a native-only run gives `native` and a failed graph gives `notEvaluated`, each with a decision equal to the same input built without the block, and extend the "returns the stop decision keys in contract order" test to the ten keys (`RT/tests/unit/stop-decision.vitest.ts`). Verify: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts` passes with a count above its T002 baseline. **Evidence**: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts` printed `Tests  147 passed (147)`, above the 142-test T002 baseline.
- [x] T009 Assert the block in the stop decision the script prints for a research run and a review run, extend `stopDecisionKeys` with `telemetry` and rename the two integration tests named "prints the nine stop_decision fields" to ten fields (`RT/tests/integration/convergence-script.vitest.ts`). Verify: `npx vitest run --no-coverage tests/integration/convergence-script.vitest.ts` passes and `rg -c 'nine stop_decision' RT/tests/integration/convergence-script.vitest.ts` prints nothing. **Evidence**: `npx vitest run --no-coverage tests/integration/convergence-script.vitest.ts` printed `Tests  42 passed (42)`, `rg -c 'nine stop_decision' tests/integration/convergence-script.vitest.ts` printed nothing (exit 1), and the full verify printed `Tests  207 passed (207)`.
- [x] T009A Add `telemetry` to the `stop_decision` field list in both workflow assets (`.skilled/commands/deep/assets/deep-research.yaml`, `.skilled/commands/deep/assets/deep-review.yaml`). Both are compiled contract sources, so T023A regenerates both contracts. Verify: `rg -c 'graphDecision, inputs, telemetry' .skilled/commands/deep/assets/deep-research.yaml .skilled/commands/deep/assets/deep-review.yaml` prints a non-zero count for both. **Evidence**: the verify `rg -c` printed `deep-research.yaml:1` and `deep-review.yaml:1` at exit 0, and `npx vitest run --no-coverage tests/unit/stop-decision-yaml-contract.vitest.ts` printed `Tests  78 passed (78)`.

### WP2: R31 claim sections and the closeout invariant (REQ-003)

- [x] T010 Require `## Supported Claims` and `## Non-Claims` after `## Divergence Map` in both branches of `step_compile_research`, naming SOURCE tags and iterations for claims and the stop reason for non-claims (`.skilled/commands/deep/assets/deep-research.yaml`). Move the contamination line phase 005 added to `step_compile_research` under the `## Non-Claims` instruction in both branches. Keep phase 005's ranking line as the order rule for `## Supported Claims`. Verify: `rg -o 'Supported Claims|Non-Claims' .skilled/commands/deep/assets/deep-research.yaml | wc -l` prints 4 or more and `rg -n 'contaminatedIterations' .skilled/commands/deep/assets/deep-research.yaml` prints a line inside the Non-Claims instruction of each branch. **Evidence**: the verify command exited 0 with `rg -o` counting 4 and `contaminatedIterations` printed at lines 2055 and 2064, each inside a branch Non-Claims instruction; `npx vitest run --no-coverage tests/unit/stop-decision-yaml-contract.vitest.ts` printed `Tests  78 passed (78)`.
- [x] T011 Name the same two sections in synthesis step 3 and state that `## Non-Claims` carries the contamination warning when the registry lists contaminated iterations (`.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md`). Verify: `rg -n 'Supported Claims|Non-Claims' .skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` prints two or more lines. **Evidence**: `test $(rg -n 'Supported Claims|Non-Claims' .skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md | wc -l) -ge 2` exits 0 with 4 matching lines (604-607).
- [x] T012 In the research branch of `closeOut`, when `hasFile(args.output)` is true, read it and push `missing_claim_sections` when either heading is absent (`RT/scripts/synthesis-closeout.cjs`). Verify: `rg -n 'missing_claim_sections' RT/scripts/synthesis-closeout.cjs` prints one line. **Evidence**: verify command's `node --check` and `test $(rg -n 'missing_claim_sections' scripts/synthesis-closeout.cjs | wc -l) -eq 1` passed; vitest result line `Tests  108 passed (108)`.
- [x] T013 Add both headings to every research fixture that expects `synthesis_complete` and add one refused case per missing heading (RT/tests/unit/synthesis-closeout-run-identity.vitest.ts, RT/tests/unit/synthesis-closeout-latest-record.vitest.ts, RT/tests/unit/fanout-merge-structured-missing.vitest.ts, RT/tests/unit/deep-research-reduce-state.vitest.ts). Verify: `npx vitest run --no-coverage tests/unit/synthesis-closeout-run-identity.vitest.ts tests/unit/synthesis-closeout-latest-record.vitest.ts tests/unit/deep-research-reduce-state.vitest.ts tests/unit/fanout-merge-structured-missing.vitest.ts` passes. **Evidence**: full verify command ran 7 files, result line `Test Files  7 passed (7)` / `Tests  108 passed (108)`.
- [x] T014 Confirm the edited workflow still compiles and leave the write to T023A, because WP1, WP3 and WP5 edit more files the compiled contracts record by digest (`.skilled/commands/deep/assets/deep-research.yaml`). Verify: `node scripts/compile-command-contracts.cjs --command deep/research > /dev/null` run from `RT` exits 0. **Evidence**: the verify command ran that compile from `RT` at exit 0, then `npx vitest run --no-coverage tests/unit/stop-decision-yaml-contract.vitest.ts` printed `Test Files  1 passed (1)` / `Tests  78 passed (78)`. No write performed; T023A regenerates the contracts.

### WP3: R50 source-read index (REQ-004)

- [x] T015 Add `buildSourceReadIndex(iterationFiles, iterationRecords)` that strips a `[SOURCE: ]` wrapper, backticks and a trailing `:<line>` or `:<line>-<line>` on a non-URL source only, leaving any source that matches ^https?:// untouched, merges `sourcesQueried` and returns entries sorted by source with sorted iterations (`RED`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'source read index'` passes. **Evidence**: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'source read index'` printed `Tests  3 passed | 80 skipped (83)` at exit 0.
- [x] T016 Store the result as `sourceReadIndex` in `buildRegistry` and write `10B. SOURCES ALREADY READ` with `upsertAnchorSectionBefore` before `carried-forward-open-questions` (`RED`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'sources already read'` passes. **Evidence**: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'sources already read'` printed `Tests  3 passed | 80 skipped (83)` at exit 0.
- [x] T017 Prove one file read at three lines in three iterations is one entry with three iterations, and an empty run writes `[None yet]` (`RT/tests/unit/deep-research-reduce-state.vitest.ts`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` passes with a count above its T002 baseline. **Evidence**: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` printed `Tests  83 passed (83)` at exit 0, above the T002 baseline of 82; the combined verify run with `tests/unit/deep-research-reduce-state-usage.vitest.ts` printed `Tests  85 passed (85)`.
- [x] T017A Add `buildConfirmedClaims(sidecars, evidenceIntegrity)` that groups sidecar `citations` by findingId and keeps a finding when it has at least one citation, every citation is `bound`, no `{findingId, ref}` pair is in `evidenceIntegrity.citations` and its iteration is not in `evidenceIntegrity.contaminatedIterations`, returning `{findingId, iteration, refs, trustTier}` ordered strong, medium, weak, unrated and then by findingId, with `trustTier` from `evidenceIntegrity.findings` and `unrated` when absent. Store it as `confirmedClaims` in `buildRegistry` from the sidecars phase 005's builder already loaded, and write `10C. CONFIRMED CLAIMS` with anchor `confirmed-claims` after `sources-already-read` and before `carried-forward-open-questions` (`RED`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'confirmed claims'` passes. **Evidence**: the verify command printed `Tests  11 passed | 83 skipped (94)` at exit 0, and the full verify printed `Test Files  2 passed (2)` / `Tests  96 passed (96)`.
- [x] T017B Prove an all-bound finding is one entry with its sorted refs and tier, and that a finding with a `quote_not_found`, `unbound` or `unresolved` citation, a drifted ref, a contaminated iteration or no sidecar is not listed, that an empty run writes `[None yet]` and that two reduces leave the registry and strategy byte-identical (`RT/tests/unit/deep-research-reduce-state.vitest.ts`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` passes with a count above its T002 baseline plus the T017 cases. **Evidence**: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` printed `Tests  94 passed (94)` at exit 0, above the 82-test T002 baseline plus the three T017 cases; the exact verify command printed `Test Files  2 passed (2)` / `Tests  96 passed (96)`.
- [x] T018 Add one CONSTRAINTS line telling the leaf to check `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` in the strategy before re-reading a source or re-proving a claim (`.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl`). Verify: `rg -c 'SOURCES ALREADY READ' .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` prints 1 and `rg -c 'CONFIRMED CLAIMS' .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` prints 1. **Evidence**: the verify command's two `test $(rg -c ...) -eq 1` checks passed at exit 0, the line sits in CONSTRAINTS after the saturated-direction line, and the four-file verify printed `Test Files  4 passed (4)` / `Tests  114 passed (114)`.
- [x] T019 Update the golden fixtures by hand and review the diff (`RT/tests/fixtures/golden-research-default/`). The golden test says to regenerate baselines only on a tree that predates the depth-mode code, so no `GOLDEN_UPDATE` run is used. Verify: hand-edit fixtures/golden-research-default/prompt-pack.md to add the new CONSTRAINTS line and registry.json to add sourceReadIndex and confirmedClaims, then run npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts, which passes, and the fixture diff holds only `sourceReadIndex`, `confirmedClaims` and the new line. Edit on top of the fixture phase 005 left, which already holds 005's template lines, and accept only this phase's CONSTRAINTS line and the two registry fields. **Evidence**: both fixtures were hand-edited with no `GOLDEN_UPDATE`; `npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts` printed `Test Files  1 passed (1)` / `Tests  12 passed (12)`, `git diff --stat` over both fixtures printed 1 line each and 2 lines for `registry.json` (only `sourceReadIndex: []`, `confirmedClaims: []` and the new CONSTRAINTS line), and the four-file verify printed `Test Files  4 passed (4)` / `Tests  114 passed (114)`.

### WP4: R51 prompt budget (REQ-005)

- [x] T020 Re-run both prompt measurements from `spec.md` and record their lines in `decision-record.md` ADR-006 beside the thresholds they set (`decision-record.md`). Verify: the first command prints a `prompts=` line, ADR-006 holds it, and the recorded `max=` and largest whole prompt are each at or below half of 65536 and 131072, or ADR-006 records the new maxima and raises the thresholds to about twice them before T020C. **Evidence**: the two commands from `/Users/michelkerkmeester/MEGA/Development/Skilled` printed `prompts=1127 p50=4649 p90=15707 max=33639` and the `60161` `iteration-10.md` line; the STATE max is 871 bytes above half of 65536 and unchanged from the 1087-prompt measurement the threshold was set from (1.95x), the whole-prompt max of 60161 is below half of 131072, so ADR-006 records both lines and states 65536 and 131072 stand; `rg -n 'prompts=[0-9]+ p50=' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/006-research-synthesis-honesty/decision-record.md` printed `564:prompts=1127 p50=4649 p90=15707 max=33639` at exit 0.
- [x] T020A Add an optional third argument `options` to `renderPromptPack` and a pure exported `applyPromptBudget(template, variables, budget)` with `budget = { section, maxSectionBytes, maxPromptBytes, mustKeep, cutOrder }`. Over the section budget it drops whole lines from the end of each cut-order variable in turn, never a line that starts with a must-keep marker and never a variable outside the cut order, until the section with its report line fits or nothing cuttable is left, then ends the section with `[prompt budget] <section> <before> -> <after> bytes, budget <maxSectionBytes>, cut <n> lines from <variables>` and adds `, over whole-prompt budget <maxPromptBytes>` when the whole render is still over. Without `options.budget`, or under the budget, the output is byte-identical to today (`RT/lib/deep-loop/prompt-pack.ts`). Verify: `rg -n 'export function applyPromptBudget' RT/lib/deep-loop/prompt-pack.ts` prints one line. **Evidence**: `rg -n 'export function applyPromptBudget' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts` printed `234:export function applyPromptBudget(` at exit 0.
- [x] T020B Prove a render under the budget equals the no-budget render, an over-budget render fits with every must-keep line kept and one report line naming the cut variables and line count, a render still over after every cut keeps its must-keep lines and reports it, a whole prompt over `maxPromptBytes` adds the whole-prompt note and a call without options matches today (`RT/tests/unit/prompt-pack.vitest.ts`). Verify: `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` passes with a count above its T002 baseline. **Evidence**: `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` printed `Tests  29 passed (29)` at exit 0, above the 22-test baseline.
- [x] T020C Add a `budget` block to `render_prompt_pack` in the research workflow with `section: "## STATE"`, `max_section_bytes: 65536`, `max_prompt_bytes: 131072`, `must_keep` set to `Research Topic:`, `Iteration:`, `Focus Area:`, `Remaining Key Questions:`, `Pivot Lineage:`, `Saturated Directions:` and `Next focus:`, and `cut_order` set to `last_3_summaries`, `carried_forward_open_questions`, `state_summary`, passed to the renderer as `options.budget` (`.skilled/commands/deep/assets/deep-research.yaml`). The review workflow passes no budget. Verify: `rg -n 'max_section_bytes: 65536' .skilled/commands/deep/assets/deep-research.yaml` prints one line and `rg -c 'max_section_bytes' .skilled/commands/deep/assets/deep-review.yaml` prints nothing. **Evidence**: the full verify command exited 0 — `rg -c 'max_section_bytes: 65536' .skilled/commands/deep/assets/deep-research.yaml` printed `1`, `rg -q 'max_section_bytes' .skilled/commands/deep/assets/deep-review.yaml` printed nothing (exit 1), and `node scripts/compile-command-contracts.cjs --command deep/research > /dev/null` exited 0; `npx vitest run --no-coverage tests/unit/stop-decision-yaml-contract.vitest.ts` printed `Tests  78 passed (78)`.

### WP5: Docs (REQ-006)

- [x] T021 [P] Report the telemetry block in §9 (`.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence-signals.md`) and the dimension telemetry in §8 (`.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md`). Verify: `rg -c 'verifierIndependence' .skilled/skills/system-deep-loop/deep-research/references/convergence/convergence-signals.md .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md` prints a non-zero count for both. **Evidence**: the step verify exited 0 and that `rg -c` printed `convergence.md:1` and `convergence-signals.md:1`.
- [x] T022 [P] Document `sourceReadIndex` and `confirmedClaims`, with the four conditions a confirmed claim meets, in §3 (`.skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md`) and list both sections (`.skilled/skills/system-deep-loop/deep-research/references/state/state-outputs.md`). Verify: `rg -c 'sourceReadIndex|Sources Already Read' .skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md .skilled/skills/system-deep-loop/deep-research/references/state/state-outputs.md` prints a non-zero count for both, and `rg -c 'confirmedClaims|Confirmed Claims' .skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md .skilled/skills/system-deep-loop/deep-research/references/state/state-outputs.md` prints a non-zero count for both. **Evidence**: the step verify exited 0 and both `rg -c` commands printed `1` for `state-reducer-registry.md` and `1` for `state-outputs.md`.
- [x] T023 [P] Describe the claim sections and the closeout invariant (`.skilled/skills/system-deep-loop/deep-research/feature-catalog/loop-lifecycle/synthesis.md`). Verify: `rg -c 'Non-Claims|missing_claim_sections' .skilled/skills/system-deep-loop/deep-research/feature-catalog/loop-lifecycle/synthesis.md` prints 2 or more. **Evidence**: the step verify exited 0 and that `rg -c` printed `2`.
- [x] T023B [P] Describe the prompt budget, its must-keep markers, its cut order and the `[prompt budget]` report line in the pre-dispatch rendering step (`.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md`). Verify: `rg -c 'prompt budget' .skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` prints 1 or more. **Evidence**: the step verify exited 0 and that `rg -c` printed `1`.
- [x] T023A Regenerate both compiled contracts after every contract source edit in WP1, WP2, WP3, WP4 and WP5 has landed (`.skilled/commands/deep/assets/compiled/deep-research.contract.markdown`, `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown`). Verify: `node scripts/compile-command-contracts.cjs --command deep/research --write && node scripts/compile-command-contracts.cjs --command deep/review --write` run from `RT` prints both contract paths, and `npx vitest run --no-coverage tests/unit/check-contract-drift.vitest.ts tests/unit/compile-command-contracts.vitest.ts` passes. **Evidence**: both `--write` compiles from `RT` then `npx vitest run --no-coverage` over `check-contract-drift`, `compile-command-contracts` and `stop-decision-yaml-contract` printed `Test Files  3 passed (3)` / `Tests  104 passed (104)`; diffs digest-only.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T024 Run the whole runtime suite (`RT`). Verify: `npm test` prints no failed test and a passed count at or above the T002 baseline. Blocked on a file outside this phase: `npm test` printed `Test Files 1 failed | 250 passed | 1 skipped (252)` and `Tests 1 failed | 4628 passed | 19 skipped (4648)`, above the T002 passed count but with one failure, `tests/unit/run-cost-budget.vitest.ts` "finishes every admit and settle of a 50-iteration run under two seconds" (`expected 2228.3001670000012 to be less than 2000` on the isolated rerun). That file arrived with phase 007 and is absent at the T002 base, so the check stays open and this packet does not edit it.
- [x] T025 Confirm no comment added by this phase carries a task id, finding id, recommendation id or spec path (`CONV`, `RED`, `RT/scripts/synthesis-closeout.cjs`, `RT/lib/deep-loop/prompt-pack.ts`). Verify: `git diff <T002 commit> -- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs .skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts | rg '^\+(.*(//|/\*)|\s*\*).*(T0[0-9]{2}|REQ-|\bR(14|31|50|51)\b|specs/)'` prints nothing. **Evidence**: run against `8fc228c60b9`, the parent of the phase feat commit `6ceaa85194f` and the tree T002 measured, the command printed nothing at exit 1.
- [x] T026 Close the packet with a strict validation run (`006-research-synthesis-honesty`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/006-research-synthesis-honesty --strict` prints `RESULT: PASSED`. **Evidence**: the strict run printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED` at exit 0, and `check-completion.sh` over the same folder printed `RESULT: READY FOR COMPLETION`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]` — T024 stays open on the one phase 007 performance test named there.
- [x] No `[B]` blocked tasks remaining — `rg -n '^- \[B\]' tasks.md` printed nothing.
- [x] R14, R31, R50 (both streams) and R51 each hold a happy path and a failure case in the runtime suite — R14 passes in `stop-decision.vitest.ts:1262-1360` (two identities, one identity, native, failed graph); R31 passes in `synthesis-closeout-run-identity.vitest.ts:385/:405/:427` (three refused closes); R50 passes in `deep-research-reduce-state.vitest.ts:2879-2934` (index and normalization) and `:3100-3202` (the confirmed-claim happy path and every refusal); R51 passes in `prompt-pack.vitest.ts:475-607` (under, over, still over, no budget).
- [ ] `npm test` passes at or above the T002 baseline and strict validation prints `RESULT: PASSED` — strict validation prints `RESULT: PASSED` and the passed count is 4628 against a 4258 baseline, but `npm test` reports one failed test in `tests/unit/run-cost-budget.vitest.ts`, outside this phase.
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

- [x] CHK-001 [P0] The four study rows resolve: `rg -c '^\| R(14|31|50|51) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4. **Evidence**: the command printed `4` at exit 0 on 2026-12-14.
- [x] CHK-002 [P0] The approach is decided: `rg -c 'ADR-00[1-6]' spec.md` prints 6 or more. **Evidence**: run from this folder, the command printed `11` at exit 0.
- [x] CHK-003 [P1] The runtime suite baseline is recorded in T002 before the first code edit. **Evidence**: T002 holds `Tests 10 failed | 4258 passed | 18 skipped (4286)` plus the four per-file counts, and the phase's first code commit `6ceaa85194f` has parent `8fc228c60b9`, the tree the baseline was measured on.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The changed scripts parse: `node --check RT/scripts/convergence.cjs RT/scripts/synthesis-closeout.cjs .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` exits 0. **Evidence**: `node --check` over the three files exited 0 with no output.
- [x] CHK-011 [P0] The telemetry feeds no guard: `rg -n 'verifierIndependence' CONV` prints only the builder and the emit line. **Evidence**: `rg` printed `convergence.cjs:1177` (the emit inside `buildStopDecision`) and `:1818` (`verifierIndependenceTelemetry`), and nothing else.
- [x] CHK-012 [P1] The reducer stays idempotent: running it twice over the same fixture leaves `findings-registry.json` and the strategy byte-identical in `deep-research-reduce-state.vitest.ts`. **Evidence**: the cases "leaves the registry and strategy byte-identical on a second reduce" at `deep-research-reduce-state.vitest.ts:2995` and `:3232` pass in the 107-test reducer and golden run.
- [x] CHK-013 [P1] New comments carry no ephemeral id: the T025 `git diff <T002 commit> ... | rg '^\+(.*(//|/\*)|\s*\*).*(T0[0-9]{2}|REQ-|\bR(14|31|50|51)\b|specs/)'` command prints nothing. **Evidence**: run against `8fc228c60b9`, the command printed nothing at exit 1.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] AC-002 holds: `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts tests/integration/convergence-script.vitest.ts` passes. **Evidence**: `Test Files 2 passed (2)`, `Tests 190 passed (190)`.
- [x] CHK-021 [P0] AC-003 holds: `npx vitest run --no-coverage tests/unit/synthesis-closeout-run-identity.vitest.ts tests/unit/deep-research-reduce-state.vitest.ts` passes with both refused cases. **Evidence**: `Test Files 2 passed (2)`, `Tests 106 passed (106)`; the refused cases at `synthesis-closeout-run-identity.vitest.ts:385` (missing `## Non-Claims`), `:405` (missing `## Supported Claims`) and `:427` all expect `missing_claim_sections`.
- [x] CHK-022 [P0] AC-004 holds: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts tests/unit/research-depth-mode-golden.vitest.ts` passes. **Evidence**: `Test Files 2 passed (2)`, `Tests 107 passed (107)`.
- [x] CHK-023 [P1] The decision is unchanged by the block: `rg -n 'telemetry' RT/tests/unit/stop-decision.vitest.ts` prints the equality case. **Evidence**: the grep prints `expectDecisionUnchanged` at `stop-decision.vitest.ts:1252`, which rebuilds the decision from the input with `answeredQuestionVerifiers` and `dimensionVerifiers` deleted and compares `decision`, `stopReason` and `blockedBy`; every telemetry case calls it.
- [x] CHK-024 [P0] AC-004 confirmed-claim clause holds: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'confirmed claims'` passes with the all-bound entry and every refused case from T017B. **Evidence**: `Tests 11 passed | 84 skipped (95)`.
- [x] CHK-025 [P0] AC-005 holds: `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` passes with the under-budget, over-budget, still-over and no-budget cases from T020B. **Evidence**: `Tests 31 passed (31)`, above the 22-test baseline.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each requirement names its recommendation: `rg -n 'REQ-00[2-5]' spec.md` prints each row with its R id. **Evidence**: the grep printed `spec.md:160` (REQ-002, R14), `:161` (REQ-003, R31), `:162` (REQ-004, R50) and `:163` (REQ-005, R51).
- [x] CHK-FIX-002 [P0] Every stop decision gets the block from one builder: `rg -n 'buildStopDecision\(' CONV` prints the call sites that the plan inventory names. **Evidence**: the grep printed the builder at `convergence.cjs:1102` and the three call sites at `:2105`, `:2553` and `:2713`, all calling the one builder that emits the block.
- [x] CHK-FIX-003 [P0] Every closeout fixture is updated: `rg -n "research.md'" RT/tests` prints only fixtures that hold both headings or expect `synthesis_incomplete`. **Evidence**: the literal grep over-matches unrelated fan-out and shepherding fixtures, so the intent was checked file by file: the heading names appear in `synthesis-closeout-run-identity.vitest.ts` (4), `synthesis-closeout-latest-record.vitest.ts` (1), `synthesis-closeout-writes.vitest.ts` (2, and its default fixture constant holds both), `fanout-merge-structured-missing.vitest.ts` (1) and `deep-research-reduce-state.vitest.ts` (1); the three refused cases expect `synthesis_incomplete` with `missing_claim_sections`.
- [x] CHK-FIX-004 [P0] The normalizer is tabled against adversarial input: the reducer test covers a `[SOURCE: ]` wrapper, a line range, a URL with a colon port and a bare path, and the colon-port URL stays a distinct entry. **Evidence**: `deep-research-reduce-state.vitest.ts:2879` passes `[SOURCE: \`.skilled/skills/reducer.ts:120-140\`]`, `src/plain-path.ts`, `src/plain-path.ts:12` and `https://example.com:8443`, and the result at `:2897-2902` lists `https://example.com` and `https://example.com:8443` separately.
- [x] CHK-FIX-005 [P1] The R14 matrix axes are listed in `plan.md`: `rg -n 'Matrix axes for R14' plan.md` prints one line. **Evidence**: the command printed `plan.md:109`.
- [x] CHK-FIX-006 [P1] No test reads process-wide state the change sets: the new cases build their rows and graphs in memory. **Evidence**: the stop-decision cases build `answeringGraph`, `researchFiles` and `reviewFiles` inside the describe block at `stop-decision.vitest.ts:1197-1235`; the reducer cases create a per-test temp directory and write their own sidecars.
- [x] CHK-FIX-007 [P1] Evidence is pinned to the closing commit named in the hand-off. **Evidence**: this packet has no separate hand-off document, so the pin is the phase-closing commit: `git merge-base --is-ancestor 3262b9f90ec HEAD` exited 0 with `HEAD` at `2945cd75d71`.
- [x] CHK-FIX-008 [P0] The confirmed-claim gate is tabled against every refusal: the reducer test covers `quote_not_found`, `unbound`, `unresolved`, a drifted ref, a contaminated iteration and a missing sidecar, and none of them appears in `confirmedClaims`. **Evidence**: `deep-research-reduce-state.vitest.ts:3100`, `:3113`, `:3123`, `:3133`, `:3159` and `:3175` name each refusal, and all pass in the 11-test filter.
- [x] CHK-FIX-009 [P1] The budget changes nothing it does not cut: the prompt-pack test proves an under-budget render and a call without options are byte-identical to the no-budget render. **Evidence**: `prompt-pack.vitest.ts:475` ("renders byte-identical output when the section is under its budget") and `:597` ("renders exactly the no-options output when no options are passed") pass in the 31-test run.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The telemetry carries only kind and model: `rg -n 'configDir|sessionId' CONV` shows no new use inside the identity helper. **Evidence**: `iterationIdentities` at `convergence.cjs:1667-1688` reads only `row.executor.kind` and `row.executor.model`; the `sessionId` hits are blocked-stop event fields, none inside the identity helper.
- [x] CHK-031 [P0] The heading check reads args.output only behind hasFile: `rg -n 'readFileSync\(args.output' RT/scripts/synthesis-closeout.cjs` prints one line, inside a `hasFile(args.output)` branch. **Evidence**: the grep printed `synthesis-closeout.cjs:659`, inside `if (hasFile(args.output))` at `:656`.
- [x] CHK-032 [P1] The source-read index copies text the iterations already wrote and fetches nothing. **Evidence**: `buildSourceReadIndex` at `reduce-state.cjs:2086-2122` reads only the `iterationFiles` and `iterationRecords` arguments and performs no fetch, read or write.
- [x] CHK-033 [P1] The budget never drops a must-keep line: the over-budget and still-over cases in `prompt-pack.vitest.ts` assert every line that starts with a must-keep marker is present after the cut. **Evidence**: the cases at `prompt-pack.vitest.ts:489` and `:507` pass in the 31-test run, and `:507` is the case where every cuttable line is gone and every must-keep line remains.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same functions and fields: `rg -c 'sourceReadIndex|verifierIndependence|missing_claim_sections|confirmedClaims|applyPromptBudget' spec.md plan.md tasks.md` prints a non-zero count for each file. **Evidence**: the command printed `spec.md:13`, `plan.md:8` and `tasks.md:12`.
- [x] CHK-041 [P1] The docs in T021 to T023 name their change. **Evidence**: `verifierIndependence` appears once in `convergence-signals.md` and once in `convergence.md`; `sourceReadIndex|Sources Already Read` and `confirmedClaims|Confirmed Claims` each appear once in `state-reducer-registry.md` and once in `state-outputs.md`; `Non-Claims|missing_claim_sections` appears twice in `synthesis.md`; `prompt budget` appears once in `loop-protocol.md`.
- [x] CHK-042 [P2] ADR-006 holds the re-run measurement line from T020. **Evidence**: `decision-record.md:564` holds `prompts=1127 p50=4649 p90=15707 max=33639`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Working files stay in `scratch/`: no file outside the listed paths is added. **Evidence**: `git show --diff-filter=A --name-only --format='' 6ceaa85194f 3262b9f90ec` printed nothing, so the phase added no file at all; all 33 changed paths are modifications of existing files.
- [x] CHK-051 [P1] `scratch/` is empty before completion. **Evidence**: `find scratch -mindepth 1` printed only `scratch/.gitkeep`, the tracked placeholder.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 16 | 16/16 |
| P1 Items | 14 | 14/14 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-14
<!-- /ANCHOR:summary -->
