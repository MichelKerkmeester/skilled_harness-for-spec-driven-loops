---
title: "deep-review: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review protocol, orchestration guidance, and per-scenario validation files for the deep-review skill."
version: 1.13.27.0
---

# deep-review: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real, not mocked, not stubbed, not classified as "unautomatable". AI agents executing these scenarios must run the actual commands, inspect real files, call real handlers, and verify real outputs. The only acceptable classifications are PASS, FAIL, or SKIP (with a specific sandbox blocker documented). "UNAUTOMATABLE" is not a valid status.

This playbook is the operator directory for the `deep-review` skill, and each scenario file carries its own execution truth. The root playbook owns shared review policy. Detail files own scenario execution truth.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| entry-points-and-modes | DRV-001 | [Auto mode deep-review kickoff](entry-points-and-modes/auto-mode-deep-review-kickoff.md) | Verify that autonomous mode is exposed consistently across the README, quick reference, command entrypoint, and the workflow in auto mode. | single |
| entry-points-and-modes | DRV-002 | [Confirm mode checkpointed review](entry-points-and-modes/confirm-mode-checkpointed-review.md) | Verify that confirm mode pauses at each phase for user approval before proceeding. | single |
| entry-points-and-modes | DRV-003 | [Parameterized invocation max-iterations and convergence](entry-points-and-modes/parameterized-invocation-max-iterations-convergence.md) | Verify that --max-iterations (default 7) and --convergence (default 0.10) parameters are documented and flow through to the review config. | single |
| entry-points-and-modes | DRV-070 | [Completed-run extension with --extend](entry-points-and-modes/extend-completed-review-run.md) | same-session continuation, the `run_extended` ledger event and the review report snapshot taken before re-synthesis. | single |
| entry-points-and-modes | DRV-076 | [Expansive depth flag and default byte identity](entry-points-and-modes/expansive-depth-flag-and-default-identity.md) | `--depth-mode` defaults to `default` and a run without the flag matches the pre-change baseline, for `DRV-076`. | single |
| entry-points-and-modes | DRV-084 | [Live expansive review of one small file](entry-points-and-modes/live-expansive-review-two-node-frontier.md) | One 121-line file, two sub-target nodes, three deterministic iterations and the signals that show no node is answered yet. | single |
| entry-points-and-modes | DRV-085 | [Live review of one custom dimension](entry-points-and-modes/live-custom-dimension-review.md) | The setup answer `correctness, performance`, two deterministic iterations and the coverage evidence that performance was reviewed. | single |
| initialization-and-state-setup | DRV-004 | [Fresh review initialization creates canonical state files](initialization-and-state-setup/fresh-review-initialization-creates-canonical-state-files.md) | Verify that a fresh review session creates the canonical config, JSONL, strategy, and iteration directory from the shipped assets. | single |
| initialization-and-state-setup | DRV-005 | [Resume classification from valid prior review state](initialization-and-state-setup/resume-classification-from-valid-prior-review-state.md) | Verify that resume detects existing review state and continues from the last completed iteration. | single |
| initialization-and-state-setup | DRV-006 | [Invalid or contradictory review state halts for repair](initialization-and-state-setup/invalid-or-contradictory-review-state-halts-for-repair.md) | Verify that invalid state (missing JSONL, corrupted config, contradictory artifacts) halts with a repair message instead of proceeding. | single |
| initialization-and-state-setup | DRV-007 | [Scope discovery and dimension ordering](initialization-and-state-setup/scope-discovery-and-dimension-ordering.md) | Verify scope discovery resolves target type to a file list and dimensions are ordered by risk priority. | single |
| initialization-and-state-setup | DRV-074 | [Configured custom dimension joins the review dimension set](initialization-and-state-setup/custom-dimension-setup-and-universe.md) | The normalized name list, the canonical-first order and the review prompt line. | single |
| initialization-and-state-setup | DRV-077 | [Expansive seed writes depth-one nodes before iteration one](initialization-and-state-setup/expansive-seed-writes-depth-one-nodes.md) | An expansive run decomposes its target into depth-one nodes before iteration one, for `DRV-077`. | single |
| iteration-execution-and-state-discipline | DRV-008 | [Review iteration reads state before review](iteration-execution-and-state-discipline/review-iteration-reads-state-before-review.md) | Verify that each dispatched @deep-review iteration reads JSONL and strategy state before performing any review actions. | single |
| iteration-execution-and-state-discipline | DRV-009 | [Review iteration writes findings, JSONL, and strategy update](iteration-execution-and-state-discipline/review-iteration-writes-findings-jsonl-and-strategy-update.md) | Verify that each iteration writes iteration-NNN.md with P0/P1/P2 findings, appends a JSONL record, and updates the strategy. | single |
| iteration-execution-and-state-discipline | DRV-010 | [Strategy next focus and dimension rotation](iteration-execution-and-state-discipline/strategy-next-focus-and-dimension-rotation.md) | Verify that the strategy rotates through dimensions and respects exhausted approaches. | single |
| iteration-execution-and-state-discipline | DRV-011 | [Cross-reference verification detects misalignment](iteration-execution-and-state-discipline/cross-reference-verification-detects-misalignment.md) | Verify that cross-reference checks (spec_code, checklist_evidence, skill_agent protocols) detect misalignment between documentation and implementation. | single |
| iteration-execution-and-state-discipline | DRV-012 | [Adversarial self-check runs on P0 findings](iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md) | Verify the adversarial self-check runs on P0 candidates before recording them as confirmed findings. | single |
| iteration-execution-and-state-discipline | DRV-013 | [Review dashboard generation after iteration](iteration-execution-and-state-discipline/review-dashboard-generation-after-iteration.md) | Verify that the review dashboard with Findings Summary, Progress Table, Coverage, and Trend is generated after each iteration. | single |
| iteration-execution-and-state-discipline | DRV-014 | [Severity classification in JSONL](iteration-execution-and-state-discipline/severity-classification-in-jsonl.md) | Verify that findingsSummary and findingsNew fields in JSONL include P0/P1/P2 counts for every iteration record. | single |
| iteration-execution-and-state-discipline | DRV-015 | [Review iterations emit structured graphEvents](iteration-execution-and-state-discipline/graph-events-review.md) | Verify that review iteration records carry a graphEvents array consumed by the coverage-graph reducer with loop_type=review nodes and edges. | single |
| iteration-execution-and-state-discipline | DRV-073 | [Review Next Focus names the first uncovered dimension](iteration-execution-and-state-discipline/review-next-focus-first-uncovered-dimension.md) | The review focus pick. | single |
| iteration-execution-and-state-discipline | DRV-078 | [Frontier admission prunes each proposal with its reason](iteration-execution-and-state-discipline/frontier-admission-prunes-with-reasons.md) | Each failing admission check prunes a proposal with its own reason, for `DRV-078`. | single |
| iteration-execution-and-state-discipline | DRV-079 | [Frontier focus and per-node dimension coverage](iteration-execution-and-state-discipline/frontier-focus-and-node-dimension-coverage.md) | An open review node is answered only after every dimension in its universe is covered, for `DRV-079`. | single |
| convergence-and-recovery | DRV-030 | [Stop on max iterations](convergence-and-recovery/stop-on-max-iterations.md) | Verify review stops at maxIterations (default 7) even if dimensions remain uncovered. | single |
| convergence-and-recovery | DRV-031 | [Composite review convergence stop behavior](convergence-and-recovery/composite-review-convergence-stop-behavior.md) | Verify the three-signal composite convergence model with severity-weighted newFindingsRatio, weights 0.30/0.25/0.45, and threshold 0.60. | single |
| convergence-and-recovery | DRV-017 | [P0 override blocks convergence](convergence-and-recovery/p0-override-blocks-convergence.md) | Verify that a new P0 finding sets newFindingsRatio >= 0.50, blocking convergence regardless of other signals. | single |
| convergence-and-recovery | DRV-018 | [Review quality guards block premature stop](convergence-and-recovery/review-quality-guards-block-premature-stop.md) | Verify that 3 binary gates (evidence, scope, coverage) must all pass before the review loop can issue STOP. | single |
| convergence-and-recovery | DRV-019 | [Stuck recovery widens dimension focus](convergence-and-recovery/stuck-recovery-widens-dimension-focus.md) | Verify that stuck recovery switches the review loop to the least-covered dimension when progress stalls. | single |
| convergence-and-recovery | DRV-020 | [Dimension coverage convergence signal](convergence-and-recovery/dimension-coverage-convergence-signal.md) | Verify the dimension coverage signal requires every configured dimension plus minStabilizationPasses >= 1. | single |
| convergence-and-recovery | DRV-032 | [Review graph convergence signals participate in legal-stop gates](convergence-and-recovery/graph-convergence-review.md) | Verify that graph-backed dimension coverage can block premature STOP in deep review. | single |
| convergence-and-recovery | DRV-033 | [Review reducer surfaces blocked-stop history across registry, dashboard, and next-focus](convergence-and-recovery/blocked-stop-reducer-surfacing.md) | Verify that blocked_stop events preserve the gate bundle, render in the dashboard, and rewrite the next-focus anchor. | single |
| convergence-and-recovery | DRV-034 | [Review reducer fails closed on corruption and missing anchors](convergence-and-recovery/fail-closed-reducer.md) | Verify that malformed JSONL exits 2 unless --lenient is passed, and missing machine-owned anchors block reducer writes unless --create-missing-anchors is used. | single |
| convergence-and-recovery | DRV-068 | [Cross-mode anti-convergence contract](convergence-and-recovery/cross-mode-anti-convergence-contract.md) | Verify that deep-review participates in the cross-mode antiConvergence contract with a minimum iteration floor and a fail-closed runtime stop policy. | single |
| convergence-and-recovery | RV-069 | [Divergent convergence mode](convergence-and-recovery/divergent-convergence-mode.md) | Verify eligible clean-review pivots preserve synthesis-only verdict derivation, security gates, and target read-only authority. | single |
| convergence-and-recovery | DRV-072 | [Review run holds below its minIterations floor](convergence-and-recovery/review-min-iterations-floor.md) | A stop candidate below the floor returning CONTINUE with minIterationsNotReached. | single |
| convergence-and-recovery | DRV-080 | [Frontier open veto holds a review stop, hard stops included](convergence-and-recovery/frontier-open-veto-holds-review-stop.md) | An open frontier node turns a stop candidate into CONTINUE under the expansive mode, for `DRV-080`. | single |
| convergence-and-recovery | DRV-081 | [Review pivot waits for a terminal frontier](convergence-and-recovery/review-pivot-gates-on-terminal-frontier.md) | The review pivot refuses to run while a frontier node stays open, for `DRV-081`. | single |
| convergence-and-recovery | DRV-083 | [Drained frontier forms a review stop candidate](convergence-and-recovery/frontier-drained-stops-review.md) | A drained frontier forms the frontier_drained hard stop candidate, for `DRV-083`. | single |
| pause-resume-and-fault-tolerance | DRV-021 | [Pause sentinel halts between review iterations](pause-resume-and-fault-tolerance/pause-sentinel-halts-between-review-iterations.md) | Verify that the review/.deep-review-pause sentinel halts the review loop between iterations and logs a pause event. | single |
| pause-resume-and-fault-tolerance | DRV-022 | [Resume after pause sentinel removal](pause-resume-and-fault-tolerance/resume-after-pause-sentinel-removal.md) | Verify that removing the pause sentinel lets the review loop resume from its persisted state. | single |
| pause-resume-and-fault-tolerance | DRV-023 | [Malformed JSONL lines are skipped with defaults](pause-resume-and-fault-tolerance/malformed-jsonl-lines-are-skipped-with-defaults.md) | Verify that malformed JSONL lines in the review state log are skipped gracefully with sensible defaults applied. | single |
| pause-resume-and-fault-tolerance | DRV-024 | [JSONL reconstruction from review iteration files](pause-resume-and-fault-tolerance/jsonl-reconstruction-from-review-iteration-files.md) | Verify that the JSONL state log can be reconstructed from the review/iterations/ write-once files if the main state file is lost or corrupted. | single |
| synthesis-save-and-guardrails | DRV-025 | [Review report synthesis has all 9 sections](synthesis-save-and-guardrails/review-report-synthesis-has-all-9-sections.md) | Verify that review-report.md contains all 9 required sections. | single |
| synthesis-save-and-guardrails | DRV-026 | [Review verdict determines post-review workflow](synthesis-save-and-guardrails/review-verdict-determines-post-review-workflow.md) | Verify that FAIL routes to /speckit:plan, CONDITIONAL routes to /speckit:plan, and PASS routes to /create:changelog with hasAdvisories metadata. | single |
| synthesis-save-and-guardrails | DRV-027 | [Final synthesis memory save and guardrail behavior](synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md) | Verify memory save via generate-context.js after review completion, LEAF-only agent enforcement, and the boundary between live and reference-only features. | single |
| synthesis-save-and-guardrails | DRV-028 | [Finding deduplication and registry](synthesis-save-and-guardrails/finding-deduplication-and-registry.md) | Verify that finding deduplication uses adjudicated finalSeverity and produces a clean Active Finding Registry in the review report. | single |
| synthesis-save-and-guardrails | DRV-029 | [Review resource-map emission](synthesis-save-and-guardrails/resource-map-emission.md) | Verify synthesis emits review/resource-map.md from converged deltas and honors the opt-out path. | single |
| synthesis-save-and-guardrails | DRV-069 | [Zero-iteration review report](synthesis-save-and-guardrails/zero-iteration-review-report.md) | Verify that a zero-iteration review reports it did not run, keeps the FAIL verdict, and sets triggered false. | single |
| intra-routing-recall | DV-R01 | [Deep review setup routing](intra-routing-recall/review-setup.md) | Verify a deep-review setup request scores the REVIEW_SETUP intent and loads the setup resource set through the packet's own smart router. | single |
| intra-routing-recall | DV-R02 | [Deep review iteration routing](intra-routing-recall/review-iteration.md) | Verify a review-iteration request scores the REVIEW_ITERATION intent and loads the iteration and convergence resource set through the packet's own smart router. | single |
| intra-routing-recall | DV-R03 | [Deep review convergence routing](intra-routing-recall/review-convergence.md) | Verify a convergence request scores the REVIEW_CONVERGENCE intent and loads the convergence resource set. | single |
| intra-routing-recall | DV-R04 | [Deep review report routing](intra-routing-recall/review-report.md) | Verify a report-preparation request scores the REVIEW_REPORT intent and loads the state and dashboard resource set through the packet's own smart router. | single |
| command-flow-stress-tests | CP-052 | [Deep-review setup-to-YAML handoff **(SANDBOXED)**](command-flow-stress-tests/setup-yaml-handoff.md) | Validate that /deep:review resolves setup inputs before loading the workflow in auto mode. | single |
| command-flow-stress-tests | CP-053 | [Three-artifact iteration contract **(SANDBOXED)**](command-flow-stress-tests/three-artifact-iteration-contract.md) | Validate that command-flow dispatch produces iteration markdown, state-log JSONL, and per-iteration delta JSONL. | single |
| command-flow-stress-tests | CP-054 | [Resource-map coverage gate **(SANDBOXED)**](command-flow-stress-tests/resource-map-coverage-gate.md) | Validate that deep-review command flow detects resource-map.md and carries coverage-gate evidence into state and synthesis. | single |
| command-flow-stress-tests | CP-055 | [Synthesis and save boundary **(SANDBOXED)**](command-flow-stress-tests/synthesis-save-boundary.md) | Validate that deep-review synthesis writes reducer-owned review artifacts and routes continuity through generate-context.js, not retired memory files. | single |
| command-flow-stress-tests | CP-056 | [LEAF-only nested dispatch refusal **(SANDBOXED)**](command-flow-stress-tests/leaf-only-nested-dispatch-refusal.md) | Validate that the @deep-review body refuses nested agent dispatch requests instead of delegating. | single |
| command-flow-stress-tests | CP-057 | [Write boundary and reducer-owned files **(SANDBOXED)**](command-flow-stress-tests/write-boundary-reducer-owned-files.md) | Validate that @deep-review refuses instructions to edit review targets, runtime mirrors, config, registry, dashboard, or report files. | single |
| review-depth-v2-rollout | DRV-058 | [Validator warn rollout for legacy unversioned records](review-depth-v2-rollout/validator-warn-rollout.md) | Verify DEEP_REVIEW_V2_ENFORCEMENT=warn surfaces legacy_unversioned_record advisory without hard-failing legacy records. | single |
| review-depth-v2-rollout | DRV-059 | [Validator strict v2 with all five failure codes](review-depth-v2-rollout/validator-strict-v2.md) | Verify strict mode triggers all five v2 failure codes on malformed records. | single |
| review-depth-v2-rollout | DRV-060 | [Reducer search-debt registry + dashboard + report persistence](review-depth-v2-rollout/reducer-search-debt.md) | Verify the reducer exposes search-debt fields and the dashboard and report render them. | single |
| review-depth-v2-rollout | DRV-061 | [candidateCoverageGate STOP blocker](review-depth-v2-rollout/stop-gate-candidate-coverage.md) | Verify the legal-stop decision tree blocks STOP with named gate candidateCoverageGate when required bug classes remain uncovered. | single |
| review-depth-v2-rollout | DRV-062 | [graphlessFallbackGate STOP blocker](review-depth-v2-rollout/stop-gate-graphless-fallback.md) | Verify the graphlessFallbackGate blocks STOP when the searchLedger has no fallback evidence. | single |
| review-depth-v2-rollout | DRV-063 | [Ledger-led graph vocabulary upserts (BUG_CLASS / INVARIANT / PRODUCER / CONSUMER / TEST)](review-depth-v2-rollout/graph-vocabulary.md) | Verify the review-loop coverage-graph allow-list accepts and persists BUG_CLASS, INVARIANT, PRODUCER, CONSUMER, and TEST node kinds without dropping them. | single |
| review-depth-v2-rollout | DRV-075 | [Covered custom dimension reaches the all-dimensions-clean stop](review-depth-v2-rollout/stop-gate-custom-dimension-coverage.md) | The all_dimensions_clean reason and on the review pivot seeding no unswept-dimension for the covered name. | single |
| fanout | DRV-064 | [Fan-out review with two CLI lineages](fanout/fanout-cli-lineages-review.md) | Validate that a two-CLI-lineage fan-out triggers spawn, pool, merge and verdict derivation. | single |
| fanout | DRV-065 | [Fan-out review strongest-restriction verdict](fanout/fanout-strongest-restriction.md) | Validate that a P0 lineage forces mergedVerdict=FAIL through all 5 verdict combinations. | single |
| fanout | DRV-066 | [Fan-out native lineage refusal](fanout/fanout-native-sequential-review.md) | Validate that a native lineage fan-out is refused before any spawn. | single |
| fanout | DRV-067 | [Fan-out single-executor parity for review loop](fanout/fanout-single-executor-parity-review.md) | Validate that fan-out YAML steps are bypassed in single-executor mode with byte-identical output. | single |
| fanout | DRV-071 | [Fan-out merged review keeps its coverage surfaces](fanout/fan-out-merged-coverage-surfaces.md) | The six surfaces the merge now carries from the lineages instead of dropping them. | single |
| fanout | DRV-082 | [Review fan-out deals seeded frontier nodes round-robin](fanout/fanout-frontier-partition-round-robin.md) | A fan-out deals seeded nodes round-robin across lineages, for `DRV-082`. | single |

Scenarios: 72 across 10 categories. Next free ID: DRV-086.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. Start from the user-facing review workflow rather than a synthetic command checklist.
2. Inspect public docs before lower-level workflow or runtime anchors when that order matters.
3. Capture enough evidence for another operator to reproduce the verdict without re-deriving the scenario.
4. Report a concise user-facing verdict, not just raw implementation notes.


### Command notation

- Use `rg` and `sed` to gather deterministic evidence.
- Execute steps in order so higher-level user-facing surfaces are checked before lower-level workflow contracts whenever that sequencing matters.
- Keep the final verdict anchored to captured evidence rather than inferred behavior.


### Run order

- Probe capacity before parallelizing review work.
- Keep one coordinator slot free when using sub-agents.
- Group scenarios by category so resume and synthesis artifacts are not mixed across waves.
- Run pause/resume and synthesis scenarios only after the entrypoint, initialization, and iteration categories are already verified.


### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by the sk-doc run recorder, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/system-deep-loop/deep-review/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

- `deep-review` skill exists at `.skilled/skills/system-deep-loop/deep-review/`.
- `/deep:review` command exists at `.skilled/commands/deep/review.md`.
- `@deep-review` agent definition exists at `.skilled/agents/deep-review.md` plus runtime variants.
- Review YAML workflow exists at `.skilled/commands/deep/assets/deep-review.yaml`.
- `review-mode-contract.yaml` exists at `.skilled/skills/system-deep-loop/deep-review/assets/`.

#### Keeping live runs cheap

- Set `--max-iterations` to 2 or 3 explicitly. Left at its default, an expansive review sizes its budget from the seed and can reach 24 iterations (research reaches 16); an explicit flag wins and skips the resize step.
- Cap the frontier with `--frontier-max-depth=2 --frontier-max-nodes=2`. Both flags take a positive integer, need `--depth-mode=expansive` on a single-executor run, and are written into `review/deep-review-config.json` at init. Without them the caps stay at `maxDepth` 3 and `maxFrontierNodes` null, and three iterations derive a node cap of 1.
- Seed exactly two depth-1 sub-targets. The seed step normally asks for three to eight (three to six for research), and `frontier-admit.cjs seed` accepts a two-row `frontier-seed.json`.
- Add `--convergence-mode=off` so the iteration count equals `--max-iterations`. An `--extend` run inherits the convergence mode of the run it extends.
- Use a tiny target: one file under 150 lines, such as `runtime/scripts/append-state-record.cjs` at 121 lines, or one narrow research question answerable from repo files.
- Run one lineage. Fan-out multiplies the iteration budget and is not needed for a live check.
- Use the DeepSeek flash executor with `--executor=cli-opencode --model='opencode-go/deepseek-v4.1-flash#max'`. The cli-opencode self-invocation guard refuses it when the command is driven from inside an OpenCode session, so use the default native executor with the session model set instead.
- Reuse a finished run with `--extend=1` rather than paying for a fresh run and a new frontier. An extension creates no config, so a cap flag there has no effect and the run keeps the caps of the run it extends.
- Name the two sub-targets in the prompt. The workflow does not pause between config creation and the seed step: a single-executor review runs `step_create_config`, `step_frontier_scope` and `step_frontier_seed` in that order.


### Evidence

- A clear PASS/FAIL verdict with reasoning.
- Evidence captured from actual file contents instead of assumptions.
- Cross-source consistency checks across README, SKILL.md, command, YAML, and runtime agent surfaces.
- The exact prompt used for the scenario when the root summary is not enough on its own.


### Review

#### Inputs Required

1. `manual-testing-playbook.md`
2. Referenced per-feature files under `manual-testing-playbook/NN__category_name/`
3. Scenario execution evidence including `review/iterations/iteration-NNN.md`, `review/deep-review-state.jsonl`, and `review/review-report.md` when synthesis runs
4. Feature-to-scenario coverage map (every DRV-NNN appears in the generated index above)
5. Triage notes for all non-pass outcomes including pause-sentinel halts, malformed-state recovery, and convergence stalls

#### Scenario Acceptance Rules

For each executed scenario, check:

1. Preconditions were satisfied (state files initialized, prior review state validated where applicable, scope discovery complete).
2. The canonical prompt and command sequence were executed against the canonical deep-review surface.
3. Expected signals are present in the captured iteration files, JSONL events, and `review-report.md` when produced.
4. Evidence is complete and readable, including `deep-review-state.jsonl` events and any `graphEvents` arrays the scenario produces.
5. Outcome rationale is explicit and references the user-visible deliverable named in the scenario.

Scenario verdict:
- `PASS`: all acceptance checks true
- `FAIL`: expected behavior missing, contradictory output, convergence misbehaves at a gate, P0 finding wrongly downgraded, or critical check failed

#### Feature Verdict Rules

- `PASS`: all mapped scenarios for the feature are `PASS`
- `SKIP`: all mapped scenarios are `SKIP` because the required sandbox is unavailable
- `FAIL`: any mapped scenario is `FAIL`

Hard rule:
- Any critical-path scenario `FAIL` (DRV-001 auto-mode kickoff, DRV-005 resume classification, DRV-008/009 iteration read+write contract, DRV-017 P0 override, or DRV-027 final synthesis guardrail) forces feature verdict to `FAIL` and blocks release.

## Release

#### Release Readiness Rule

Release is `READY` only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Coverage is 100% of playbook scenarios defined by the root index and backed by per-feature files (every DRV-NNN under a category folder is referenced in the generated index above).
4. No unresolved blocking triage item remains.
5. Pause sentinel and JSONL fault-tolerance scenarios (DRV-021..024 in pause-resume) have been exercised at least once and behaved as documented.

#### Root-vs-Feature Rule

Keep global verdict logic in this root playbook. Put feature-specific acceptance caveats (state schema constraints, dimension-rotation expectations, graph-event payload shape) in the matching per-feature files.


## Automated test cross-reference

Automated coverage for `deep-review` lives in the deep-loop runtime test tree and the spec-kit runtime test trees:

| Test File | Covered Runtime Surface |
|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-deltas-contract.vitest.ts` | Deep-review deltas contract |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-ledger-schema.vitest.ts` | Deep-review ledger schema |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-projections-contract.vitest.ts` | Deep-review projections contract |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-reducers.vitest.ts` | Deep-review ledger reducers |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-sealed-artifacts.vitest.ts` | Deep-review sealed artifacts |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-contract.vitest.ts` | Deep-review state contract |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Deep-review state reducer |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-strategy-heading.vitest.ts` | Deep-review strategy heading handling |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/adjudicate-claims.vitest.ts` | Cross-executor claim adjudication and its check status |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/frontier-admit-review.vitest.ts` | Expansive review seeding, admission prunes and the review target bound |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts` | Refutation step wiring in the workflow YAML |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/review-depth-mode-golden.vitest.ts` | Default review artifacts, the lineage prompt among them, unchanged by the depth-mode code |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-reproduction.vitest.ts` | Scratch-copy reproduction runner |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts` | Stop decision order, the frontier veto and `frontier_drained` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision-yaml-contract.vitest.ts` | Stop decision wiring in the workflow YAML |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/review-depth-convergence.vitest.ts` | Review-depth convergence integration |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/review-depth-graph.vitest.ts` | Review-depth graph integration |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/review-depth-validator.vitest.ts` | Review-depth validator integration |
| `.skilled/skills/system-spec-kit/runtime/tests/review-depth-reducer.vitest.ts` | Review-depth reducer contract |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-review-auto-restart-contract.vitest.ts` | Auto-restart contract |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-review-contract-parity.vitest.ts` | Command/runtime contract parity |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-review-reducer-schema.vitest.ts` | Reducer schema contract |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/post-save-review.vitest.ts` | Post-save review quality and score penalty |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/review-record-validation.vitest.ts` | Review-record packet validation |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/review-reducer-fail-closed.vitest.ts` | Reducer fail-closed behavior |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/review-research-paths.vitest.ts` | Review/research path resolution |
| `.skilled/skills/system-deep-loop/deep-review/scripts/tests/reduce-state-summary-fallback.test.cjs` | Reducer summary fallback |

---
