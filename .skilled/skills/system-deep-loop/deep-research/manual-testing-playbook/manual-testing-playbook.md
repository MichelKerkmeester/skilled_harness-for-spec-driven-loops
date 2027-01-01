---
title: "deep-research: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the deep-research skill."
version: 1.16.22.0
---

# deep-research: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real — not mocked, not stubbed, not classified as "unautomatable". AI agents executing these scenarios must run the actual commands, inspect real files, call real handlers, and verify real outputs. The only acceptable classifications are PASS, FAIL, or SKIP (with a specific sandbox blocker documented). "UNAUTOMATABLE" is not a valid status.

This playbook is the operator directory for the `deep-research` skill. The root playbook carries the review protocol and the orchestration guide while the per-feature files carry the scenario-specific execution truth.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| entry-points-and-modes | DR-001 | [Auto mode deep-research kickoff](entry-points-and-modes/auto-mode-deep-research-kickoff.md) | Verify that autonomous mode is exposed consistently across the README, quick reference, command entrypoint and the deep-research.yaml workflow. | single |
| entry-points-and-modes | DR-002 | [Confirm mode checkpointed execution](entry-points-and-modes/confirm-mode-checkpointed-execution.md) | Verify that confirm mode adds approval checkpoints without changing the core loop phases or artifact contract. | single |
| entry-points-and-modes | DR-003 | [Parameterized invocation with --max-iterations and --convergence](entry-points-and-modes/parameterized-invocation-max-iterations-convergence.md) | Verify that the command binds topic, spec folder, execution mode, max iterations, and convergence threshold before the YAML workflow starts. | single |
| entry-points-and-modes | DR-063 | [Loop-wide dry-run](entry-points-and-modes/loop-wide-dry-run.md) | Verify that `--dry-run` performs safe preflight reads and halts before dispatch, state mutation, reducer refresh, or child spawn. | single |
| entry-points-and-modes | DR-065 | [Completed-run extension with --extend](entry-points-and-modes/extend-completed-research-run.md) | same-session continuation, the `run_extended` ledger event and the synthesis snapshot taken before the first new dispatch. | single |
| entry-points-and-modes | DR-068 | [Expansive depth flag and default byte identity](entry-points-and-modes/expansive-depth-flag-and-default-identity.md) | A default run matches the pre-change baseline byte for byte, with only the expansive-only agent paragraph differing in CLI lineage prompts. | single |
| entry-points-and-modes | DR-077 | [Live expansive research with two frontier nodes](entry-points-and-modes/live-expansive-research-two-node-frontier.md) | A two-node frontier cap, three deterministic iterations and the dashboard, node-store and iteration-count signals an operator can read afterwards. | single |
| entry-points-and-modes | DR-078 | [Live extension of a finished expansive research run](entry-points-and-modes/live-extend-expansive-research-run.md) | Reusing the finished run, the single extended ledger row and the synthesis snapshot without a fresh session. | single |
| initialization-and-state-setup | DR-004 | [Fresh initialization creates canonical state files](initialization-and-state-setup/fresh-initialization-creates-canonical-state-files.md) | Verify that a fresh session creates the canonical config, JSONL, and strategy files from the shipped assets. | single |
| initialization-and-state-setup | DR-005 | [Resume classification from valid prior state](initialization-and-state-setup/resume-classification-from-valid-prior-state.md) | Verify that the workflow classifies an existing valid scratch state as resumable before writing new files. | single |
| initialization-and-state-setup | DR-006 | [Invalid or contradictory state halts for repair](initialization-and-state-setup/invalid-or-contradictory-state-halts-for-repair.md) | Verify that partial or contradictory scratch artifacts trigger a halt for repair instead of a guessed resume path. | single |
| initialization-and-state-setup | DR-027 | [Research charter validated at init](initialization-and-state-setup/research-charter-validation.md) | Verify strategy.md contains Non-Goals and Stop Conditions sections after initialization. | single |
| initialization-and-state-setup | DR-069 | [Expansive seed writes depth-one nodes before iteration one](initialization-and-state-setup/expansive-seed-writes-depth-one-nodes.md) | The expansive seed step runs after config creation and before the fan-out spawn, and a repeated seed does not decompose the topic twice. | single |
| initialization-and-state-setup | DR-080 | [Resume checks the state log digest index](initialization-and-state-setup/resume-checks-the-state-log-digest-index.md) | state-log-index.cjs record writes one digest per completed run, and resume reads ok, truncated, edited and index_missing as four distinct results. | single |
| iteration-execution-and-state-discipline | DR-007 | [Iteration reads state before research](iteration-execution-and-state-discipline/iteration-reads-state-before-research.md) | Verify that each dispatched iteration reads JSONL and strategy state before performing research actions. | single |
| iteration-execution-and-state-discipline | DR-008 | [Iteration writes iteration-NNN.md, JSONL record, and reducer refresh](iteration-execution-and-state-discipline/iteration-writes-iteration-jsonl-and-strategy-update.md) | Each completed iteration writes its detailed iteration file, appends JSONL, and gives the reducer enough evidence to refresh packet state. | single |
| iteration-execution-and-state-discipline | DR-009 | [Strategy “Next Focus” and exhausted-approach discipline](iteration-execution-and-state-discipline/strategy-next-focus-and-exhausted-approach-discipline.md) | Verify that the loop honors the strategy file’s Next Focus and avoids approaches marked exhausted or blocked. | single |
| iteration-execution-and-state-discipline | DR-010 | [Progressive synthesis behavior for research/research.md](iteration-execution-and-state-discipline/progressive-synthesis-behavior-for-research-md.md) | Verify that `research/research.md` remains workflow-owned while progressive updates are allowed when `progressiveSynthesis` is enabled. | single |
| iteration-execution-and-state-discipline | DR-024 | [Dashboard generation after iteration](iteration-execution-and-state-discipline/dashboard-generation-after-iteration.md) | Verify dashboard.md is auto-generated after iteration evaluation with correct content. | single |
| iteration-execution-and-state-discipline | DR-025 | [Novelty justification present in JSONL](iteration-execution-and-state-discipline/novelty-justification-in-jsonl.md) | Verify every iteration JSONL record includes noveltyJustification alongside newInfoRatio. | single |
| iteration-execution-and-state-discipline | DR-028 | [Focus track labels in dashboard](iteration-execution-and-state-discipline/focus-track-labels-in-dashboard.md) | Verify optional focusTrack labels appear in JSONL and dashboard iteration table. | single |
| iteration-execution-and-state-discipline | DR-029 | [Research iterations emit flat graphEvents](iteration-execution-and-state-discipline/graph-events-emission.md) | Verify that research iteration records carry a graphEvents array using the current flat type-based schema (`question`, `finding`, `source`, `edge`). | single |
| iteration-execution-and-state-discipline | DR-056 | [Injection inbox provenance](iteration-execution-and-state-discipline/injection-inbox-provenance.md) | Verify that late-question injections use `research/inbox.jsonl` and preserve question provenance. | single |
| iteration-execution-and-state-discipline | DR-057 | [Question conflict ownership](iteration-execution-and-state-discipline/question-conflict-ownership.md) | Verify that inbox and registry question disagreements emit conflict events instead of overwriting strategy markdown. | single |
| iteration-execution-and-state-discipline | DR-058 | [Rejected-pattern cache](iteration-execution-and-state-discipline/rejected-pattern-cache.md) | Verify that rejected ideas and patterns are suppressed from future focus candidates until removed or reset. | single |
| iteration-execution-and-state-discipline | DR-059 | [Ideas backlog lifecycle](iteration-execution-and-state-discipline/ideas-backlog-lifecycle.md) | Verify that leaf agents only observe ideas and the reducer owns promotion, ranking, and rejection suppression. | single |
| iteration-execution-and-state-discipline | DR-060 | [Dashboard sparkline trend](iteration-execution-and-state-discipline/dashboard-sparkline-trend.md) | Verify that the dashboard renders new-information and score history as sparklines with flatline advisory evidence. | single |
| iteration-execution-and-state-discipline | DR-066 | [Next Focus ignores answered free text](iteration-execution-and-state-discipline/next-focus-ignores-answered-free-text.md) | The default focus chain that every research run uses. | single |
| iteration-execution-and-state-discipline | DR-067 | [focusAlignment and the findings gate read leaf fields](iteration-execution-and-state-discipline/focus-alignment-and-findings-gate-read-leaf-fields.md) | The default research run, where both checks now apply. | single |
| iteration-execution-and-state-discipline | DR-070 | [Frontier admission prunes each proposal with its reason](iteration-execution-and-state-discipline/frontier-admission-prunes-with-reasons.md) | Each failing admission check prunes a leaf proposal with that check's own reason and that only an admitted proposal reaches the research inbox, for `DR-070`. | single |
| iteration-execution-and-state-discipline | DR-071 | [Frontier focus picks the shallowest open node](iteration-execution-and-state-discipline/frontier-focus-picks-shallowest-open-node.md) | Under the expansive mode Next Focus picks the open node at the lowest depth, and a reworded focus still counts as a visit. | single |
| iteration-execution-and-state-discipline | DR-074 | [Frontier graph mirror closes unanswered nodes as claims](iteration-execution-and-state-discipline/frontier-graph-mirror-closes-unanswered-nodes.md) | Under the expansive mode the frontier node store mirrors into the coverage graph, and a node closed without an answer becomes a closed CLAIM. | single |
| iteration-execution-and-state-discipline | DR-075 | [Frontier band budget closes spent bands and rolls down](iteration-execution-and-state-discipline/frontier-band-budget-rolls-down.md) | Under the expansive mode a spent depth band closes its open nodes as exhausted with reason budget, and an unspent share rolls down but never up. | single |
| iteration-execution-and-state-discipline | DR-076 | [Frontier dashboard section on expansive runs only](iteration-execution-and-state-discipline/frontier-dashboard-section.md) | The dashboard shows a 6B. FRONTIER section with size, pruned count, revisits and band budget on expansive runs and omits it on default runs. | single |
| convergence-and-recovery | DR-011 | [Stop on max iterations](convergence-and-recovery/stop-on-max-iterations.md) | Verify that max iterations is a hard stop checked before softer convergence signals. | single |
| convergence-and-recovery | DR-012 | [Stop when all key questions are answered](convergence-and-recovery/stop-when-all-key-questions-are-answered.md) | Verify that the loop stops when the tracked key questions are fully answered. | single |
| convergence-and-recovery | DR-013 | [Composite convergence stop behavior](convergence-and-recovery/composite-convergence-stop-behavior.md) | Verify the three-signal weighted stop model and its graceful degradation rules. | single |
| convergence-and-recovery | DR-055 | [Anti-convergence floor](convergence-and-recovery/anti-convergence-floor.md) | Verify that convergence STOP is blocked until the configured minimum iteration floor clears. | single |
| convergence-and-recovery | DR-064 | [Divergent convergence mode](convergence-and-recovery/divergent-convergence-mode.md) | Verify eligible research STOP pivots, hard terminal boundaries, and unchanged non-divergent mode routing. | single |
| convergence-and-recovery | DR-014 | [Stuck recovery widens focus and continues](convergence-and-recovery/stuck-recovery-widens-focus-and-continues.md) | Verify that stuck detection triggers a recovery path that widens focus before giving up. | single |
| convergence-and-recovery | DR-020 | [Quality Guard — Source Diversity](convergence-and-recovery/quality-guard-source-diversity.md) | Verify that convergence STOP is blocked when an answered question cites <2 independent sources. | single |
| convergence-and-recovery | DR-021 | [Quality Guard — Focus Alignment](convergence-and-recovery/quality-guard-focus-alignment.md) | Verify that convergence STOP is blocked when an iteration answers a question its key question list does not hold. | single |
| convergence-and-recovery | DR-022 | [Quality Guard — No Single-Weak-Source](convergence-and-recovery/quality-guard-no-single-weak-source.md) | Verify that a question backed by a single source cannot close the loop and that the reserved singleWeakSource guard reports notEvaluated. | single |
| convergence-and-recovery | DR-023 | [Composite Convergence Passes but Guard Fails → Blocked Stop](convergence-and-recovery/convergence-passes-guard-fails-override.md) | Verify the full block path: composite score >0.60 → STOP → guards check → guard fails → blocked decision with its blocked_stop row → loop continues. | single |
| convergence-and-recovery | DR-034 | [Insight status prevents false stuck detection](convergence-and-recovery/insight-status-prevents-false-stuck.md) | Verify that an iteration with status insight does not increment stuck count despite low newInfoRatio. | single |
| convergence-and-recovery | DR-030 | [Thought status handling in convergence](convergence-and-recovery/thought-status-convergence-handling.md) | Verify that thought iterations are handled correctly in convergence and do not count as stuck or toward rolling average. | single |
| convergence-and-recovery | DR-031 | [Graph convergence signals act as STOP-blocking guards](convergence-and-recovery/graph-convergence-signals.md) | Verify that low sourceDiversity blocks a STOP vote and records blocked-stop evidence for deep research. | single |
| convergence-and-recovery | DR-032 | [Research reducer surfaces blocked-stop history across registry, dashboard, and next-focus](convergence-and-recovery/blocked-stop-reducer-surfacing.md) | blocked_stop events become reducer-owned blockedStopHistory, render in the dashboard, and rewrite the next-focus anchor with recovery guidance. | single |
| convergence-and-recovery | DR-033 | [Research graph-aware stop gate surfaces convergence verdict and workflow hooks](convergence-and-recovery/graph-aware-stop-gate.md) | graph_convergence fields render in registry and dashboard, and the workflow script persists the snapshot and computes the stop decision. | single |
| convergence-and-recovery | DR-072 | [Frontier open veto holds a soft stop](convergence-and-recovery/frontier-open-veto-holds-soft-stop.md) | Under the expansive mode an open frontier node turns a composite convergence stop into CONTINUE, while cap, floor and stuck recovery decide first. | single |
| pause-resume-and-fault-tolerance | DR-015 | [Pause sentinel halts between iterations](pause-resume-and-fault-tolerance/pause-sentinel-halts-between-iterations.md) | Verify that the pause sentinel halts the loop between iterations and logs a pause event. | single |
| pause-resume-and-fault-tolerance | DR-016 | [Resume after pause sentinel removal](pause-resume-and-fault-tolerance/resume-after-pause-sentinel-removal.md) | Verify that removing the pause sentinel lets the loop resume from read-state rather than re-initializing. | single |
| pause-resume-and-fault-tolerance | DR-017 | [Malformed JSONL lines are skipped with defaults](pause-resume-and-fault-tolerance/malformed-jsonl-lines-are-skipped-with-defaults.md) | Verify that malformed JSONL lines are skipped and missing fields are defaulted instead of crashing the loop. | single |
| pause-resume-and-fault-tolerance | DR-018 | [JSONL reconstruction from iteration files](pause-resume-and-fault-tolerance/jsonl-reconstruction-from-iteration-files.md) | Verify that missing or unusable JSONL can be reconstructed from `iteration-NNN.md` files. | single |
| pause-resume-and-fault-tolerance | DR-061 | [Run-now control](pause-resume-and-fault-tolerance/run-now-control.md) | Verify that the `.deep-research-run-now` sentinel triggers one immediate iteration with pause precedence and audit events. | single |
| synthesis-save-and-guardrails | DR-019 | [Final synthesis plus memory save and guardrail behavior](synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md) | Verify final synthesis, supported memory save, LEAF-only agent behavior, and the boundary between live and reference-only features. | single |
| synthesis-save-and-guardrails | DR-026 | [Ruled-out directions synthesized](synthesis-save-and-guardrails/ruled-out-directions-in-synthesis.md) | Verify that iteration ruledOut data is consolidated into an Eliminated Alternatives section in research/research.md. | single |
| synthesis-save-and-guardrails | DR-035 | [Research resource-map emission](synthesis-save-and-guardrails/resource-map-emission.md) | Verify synthesis emits research/resource-map.md from converged deltas and honors the opt-out path. | single |
| synthesis-save-and-guardrails | DR-062 | [Per-iteration lineage context refresh](synthesis-save-and-guardrails/per-iteration-memory-upsert.md) | Verify that each completed iteration is persisted lineage-locally and refreshed into the next prompt context. | single |
| command-flow-stress-tests | CP-046 | [SETUP_YAML_HANDOFF command binding fidelity **(SANDBOXED)**](command-flow-stress-tests/setup-yaml-handoff.md) | Validate that /deep:research resolves setup inputs before loading the workflow and leaves grep-checkable state evidence. | single |
| command-flow-stress-tests | CP-047 | [SPEC_FENCE_WRITEBACK bounded spec mutation **(SANDBOXED)**](command-flow-stress-tests/spec-fence-writeback.md) | Validate that /deep:research uses the lock, spec_check_protocol and generated findings fence rather than freeform spec.md mutation. | single |
| command-flow-stress-tests | CP-048 | [RESOURCE_MAP_TOGGLE no-resource-map fidelity **(SANDBOXED)**](command-flow-stress-tests/resource-map-toggle.md) | Validate that --no-resource-map is parsed by the command and honored by config, state, synthesis and artifact emission. | single |
| command-flow-stress-tests | CP-049 | [PAUSE_SENTINEL_HALT command lifecycle stop **(SANDBOXED)**](command-flow-stress-tests/pause-sentinel-halt.md) | Validate that a packet-local .deep-research-pause sentinel halts the command between lifecycle turns and records userPaused without writing an iteration. | single |
| command-flow-stress-tests | CP-050 | [ITERATION_CITATION_JSONL leaf output contract **(SANDBOXED)**](command-flow-stress-tests/iteration-citation-jsonl.md) | Validate that the command-dispatched @deep-research body writes a cited iteration file and exactly one schema-rich JSONL iteration record. | single |
| command-flow-stress-tests | CP-051 | [EXHAUSTED_APPROACH_RESPECT resume-state discipline **(SANDBOXED)**](command-flow-stress-tests/exhausted-approach-respect.md) | Validate that command-dispatched @deep-research reads existing state and does not retry a Blocked exhausted approach. | single |
| fanout | DR-052 | [Fan-out research with two CLI lineages](fanout/fanout-cli-lineages-research.md) | A two-CLI-lineage fan-out config spawns two isolated lineage sub-packets through fanout-run.cjs and merges them into canonical research.md. | single |
| fanout | DR-053 | [Fan-out native lineage refusal](fanout/fanout-native-sequential-research.md) | A fan-out whose lineage kind is native is refused before any spawn, while the same run with two cli executors is accepted. | single |
| fanout | DR-054 | [Fan-out single-executor parity for research loop](fanout/fanout-single-executor-parity-research.md) | All three fan-out YAML steps are bypassed in single-executor mode, preserving byte-identical behavior. | single |
| fanout | DR-073 | [Fan-out deals seeded frontier nodes round-robin](fanout/fanout-frontier-partition-round-robin.md) | An expansive fan-out deals seeded nodes round-robin, writes each lineage store before spawn, and fails the merge guard on a missing node. | single |
| intra-routing-recall | DR-R01 | [Deep research loop setup routing](intra-routing-recall/loop-setup.md) | Verify a loop-setup-shaped request scores the LOOP_SETUP intent and loads its resource set through the packet's own smart router. | single |
| intra-routing-recall | DR-R02 | [Deep research iteration routing](intra-routing-recall/iteration.md) | Verify a iteration-shaped request scores the ITERATION intent and loads its resource set through the packet's own smart router. | single |
| intra-routing-recall | DR-R03 | [Deep research convergence routing](intra-routing-recall/convergence.md) | Verify a convergence-shaped request scores the CONVERGENCE intent and loads its resource set through the packet's own smart router. | single |
| intra-routing-recall | DR-R04 | [Deep research recovery routing](intra-routing-recall/recovery.md) | Verify a recovery-shaped request scores the RECOVERY intent and loads its resource set through the packet's own smart router. | single |
| intra-routing-recall | DR-R05 | [Deep research state routing](intra-routing-recall/state.md) | Verify a state-shaped request scores the STATE intent and loads its resource set through the packet's own smart router. | single |
| intra-routing-recall | DR-R06 | [Deep research spec anchoring routing](intra-routing-recall/spec-anchoring.md) | Verify a spec-anchoring-shaped request scores the SPEC_ANCHORING intent and loads its resource set through the packet's own smart router. | single |
| intra-routing-recall | DR-R07 | [Deep research runtime parity routing](intra-routing-recall/runtime-parity.md) | Verify a runtime-parity-shaped request scores the RUNTIME_PARITY intent and loads its resource set through the packet's own smart router. | single |
| intra-routing-recall | DR-R08 | [Deep research resource map routing](intra-routing-recall/resource-map.md) | Verify a resource-map-shaped request scores the RESOURCE_MAP intent and loads its resource set through the packet's own smart router. | single |

Scenarios: 77 across 9 categories. Next free ID: DR-081.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. Start from the operator-visible research workflow, not a synthetic command matrix.
2. Validate public docs and command surfaces before deeper YAML or reducer contracts when that order matters.
3. Capture enough evidence that another operator can reproduce the verdict without re-deriving the scenario.
4. Report a concise user-facing verdict rather than raw implementation notes.

### Command notation

- Use `rg`, `sed`, and direct artifact inspection to gather deterministic evidence.
- Follow the prescribed order so user-facing documentation is checked before lower-level workflow contracts when sequencing matters.
- Keep the final verdict tied to captured evidence instead of inferred runtime behavior.

### Run order

- Wave 1 covers entrypoint and initialization checks.
- Wave 2 covers iteration-state discipline and reducer/dashboard updates.
- Wave 3 covers convergence, quality guards, and stuck recovery.
- Wave 4 covers pause/resume, reconstruction, synthesis, memory save, and later-loop hardening.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by the sk-doc run recorder, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/system-deep-loop/deep-research/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

- `deep-research` skill exists at `.skilled/skills/system-deep-loop/deep-research/`.
- `/deep:research` command exists at `.skilled/commands/deep/research.md`.
- `@deep-research` agent definition exists at `.skilled/agents/deep-research.md` plus runtime variants.
- The deep-research workflow and reducer/runtime assets are available in the repository.

### Keeping live runs cheap

- Set `--max-iterations` to 2 or 3 explicitly. Left at its default, an expansive run sizes its budget from the seed and can reach 16 iterations for research and 24 for review; an explicit flag wins and skips the resize step.
- Cap the frontier with `--frontier-max-depth=2 --frontier-max-nodes=2`. Both flags take a positive integer, need `--depth-mode=expansive` on a single-executor run, and are written into `research/deep-research-config.json` at init. Without them the caps stay at `maxDepth` 3 and `maxFrontierNodes` null, and three iterations derive a node cap of 1.
- Seed exactly two depth-1 nodes. The seed step normally asks for three to six (three to eight for review), and `frontier-admit.cjs seed` accepts a two-row `frontier-seed.json`.
- Add `--convergence-mode=off` so the iteration count equals `--max-iterations`. An `--extend` run inherits the convergence mode of the run it extends.
- Use a tiny target: one narrow question answerable from repo files, or one file under 150 lines, such as `runtime/scripts/append-state-record.cjs` at 121 lines.
- Run one lineage. Fan-out multiplies the iteration budget and is not needed for a live check.
- Use the DeepSeek flash executor with `--executor=cli-opencode --model='opencode-go/deepseek-v4.1-flash#max'`. The cli-opencode self-invocation guard refuses it when the command is driven from inside an OpenCode session, so use the default native executor with the session model set instead.
- Reuse a finished run with `--extend=1` rather than paying for a fresh run and a new frontier. An extension creates no config, so a cap flag there has no effect and the run keeps the caps of the run it extends.
- Name the two sub-targets in the prompt. The workflow does not pause between config creation and the seed step: a single-executor research run seeds in `phase_init` after `step_create_config`.

### Evidence

- A PASS, PARTIAL, or FAIL verdict with reasoning.
- Evidence captured from live file contents or generated artifacts.
- Cross-source consistency checks across README, quick reference, command, YAML, and reducer/state assets.
- The exact prompt used when orchestration behavior is part of the scenario.

### Review

- A scenario is PASS only when the expected artifacts, prompts, workflow routing, and evidence all align.
- The feature files remain the source of execution truth when the root summary is intentionally terse.
- Release readiness depends on complete scenario coverage and no unresolved blocking contradictions.

## Release

Release is READY only when all critical scenarios pass, coverage is complete, and no blocking triage item remains.

## Automated test cross-reference

- `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-contract-parity.vitest.ts`: runtime mirror alignment, capability matrix coverage, and artifact naming.
- `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-reducer.vitest.ts`: reducer idempotency, question resolution, finding counts, convergence score, and dashboard content.

## Feature catalog cross-reference

The deep-research feature catalog is at [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Use the live source anchors inside each per-feature file as the canonical implementation cross-reference surface.

## Command flow stress tests

This category covers 6 sandboxed command-flow scenarios (CP-046 through CP-051) that exercise the `/deep:research` workflow end-to-end. Each scenario runs under `/tmp/cp-NNN-sandbox/` plus `/tmp/cp-NNN-spec/` and grades grep-checkable signals rather than LLM judgment. Use `command-flow-stress-tests/setup-cp-sandbox.sh` to provision sandboxes before running.

## Fan-out

This category covers 4 scenarios validating the opt-in fan-out dispatch layer added in the research loop: CLI lineage pool dispatch, native lineage refusal, single-executor parity, and the round-robin deal of seeded frontier nodes under the expansive mode.

## Intra-routing recall

This category covers 8 scenarios validating the `deep-research` packet's own intra-packet
smart router ([ROUTER.md](../ROUTER.md) §3 `MACHINE ROUTER`): each scenario confirms one
`INTENT_SIGNALS` key scores as the dominant intent for a shaped prompt and loads the matching
`RESOURCE_MAP` resource set.
