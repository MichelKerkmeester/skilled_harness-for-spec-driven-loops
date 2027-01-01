---
title: "runtime/: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review protocol, execution expectations, and per-feature validation files for the runtime/ skill."
version: 1.4.24.0
---

# runtime/: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed against real files, scripts, and test fixtures. Acceptable verdicts are PASS, FAIL, or SKIP; use SKIP only when a concrete sandbox blocker prevents execution.

This playbook provides deterministic scenarios validating the current `runtime/` skill surface. The root playbook acts as the directory, review protocol, and orchestration guide while per-feature files carry scenario-specific execution truth.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| executor | DLR-001 | [Executor config](executor/executor-config.md) | Manual validation scenario for Executor config in the runtime/ skill. | single |
| executor | DLR-002 | [Executor audit](executor/executor-audit.md) | Manual validation scenario for Executor audit in the runtime/ skill. | single |
| executor | DLR-003 | [Fallback router](executor/fallback-router.md) | Manual validation scenario for Fallback router in the runtime/ skill. | single |
| executor | DLR-044 | [Fallback-router typed reroute](executor/fallback-router-typed-reroute.md) | Manual validation scenario for Fallback-router typed reroute in the runtime/ skill. | single |
| executor | DLR-063 | [Landed iteration skips the redispatch](executor/landed-iteration-skips-redispatch.md) | A landed research or review iteration is not redispatched when verify fails with executor_missing, findings_not_enumerated or ledger_backing_missing. | single |
| executor | DLR-064 | [Research honors the configured Claude config dir](executor/research-claude-config-dir.md) | A deep-research iteration on cli-claude-code runs Claude under the configured config dir via --claude-config-dir and records that dir in its audit. | single |
| prompt-rendering | DLR-004 | [Prompt pack](prompt-rendering/prompt-pack.md) | Manual validation scenario for Prompt pack in the runtime/ skill. | single |
| prompt-rendering | DLR-060 | [Research prompt pack contract](prompt-rendering/research-prompt-pack-contract.md) | The research prompt pack has a conditional research.md write path and a Recommended Next Focus heading the reducer parses. | single |
| validation | DLR-005 | [Post-dispatch validate](validation/post-dispatch-validate.md) | Manual validation scenario for Post-dispatch validate in the runtime/ skill. | single |
| validation | DLR-045 | [LLM-judge hardening](validation/llm-judge-hardening.md) | Manual validation scenario for LLM-judge hardening in the runtime/ skill. | single |
| validation | DLR-052 | [system-deep-loop-guard](validation/mk-deep-loop-guard.md) | Manual validation scenario for system-deep-loop-guard in the runtime/ skill. | single |
| state-safety | DLR-006 | [Atomic state](state-safety/atomic-state.md) | Manual validation scenario for Atomic state in the runtime/ skill. | single |
| state-safety | DLR-007 | [JSONL repair](state-safety/jsonl-repair.md) | Manual validation scenario for JSONL repair in the runtime/ skill. | single |
| state-safety | DLR-008 | [Loop lock](state-safety/loop-lock.md) | Manual validation scenario for Loop lock in the runtime/ skill. | single |
| state-safety | DLR-009 | [Permissions gate](state-safety/permissions-gate.md) | Manual validation scenario for Permissions gate in the runtime/ skill. | single |
| state-safety | DLR-030 | [Atomic-state serialize-diff](state-safety/atomic-state-serialize-diff.md) | Manual validation scenario for Atomic-state serialize-diff in the runtime/ skill. | single |
| state-safety | DLR-031 | [Atomic-state integrity helpers](state-safety/atomic-state-integrity-helpers.md) | Manual validation scenario for Atomic-state integrity helpers in the runtime/ skill. | single |
| state-safety | DLR-032 | [Atomic-state deferred writer](state-safety/atomic-state-deferred-writer.md) | Manual validation scenario for Atomic-state deferred writer in the runtime/ skill. | single |
| state-safety | DLR-035 | [JSONL lock-held merge](state-safety/jsonl-lock-held-merge.md) | Manual validation scenario for JSONL lock-held merge in the runtime/ skill. | single |
| state-safety | DLR-036 | [Loop-lock heartbeat hardening](state-safety/loop-lock-heartbeat-hardening.md) | Manual validation scenario for Loop-lock heartbeat hardening in the runtime/ skill. | single |
| state-safety | DLR-037 | [Loop-lock single-flight decision](state-safety/loop-lock-single-flight-decision.md) | Manual validation scenario for Loop-lock single-flight decision in the runtime/ skill. | single |
| state-safety | DLR-054 | [Torn-tail recovery marker ordering](state-safety/torn-tail-recovery-marker-ordering.md) | Manual validation scenario for Torn-tail recovery marker ordering in the runtime/ skill. | single |
| scoring | DLR-010 | [Bayesian scorer](scoring/bayesian-scorer.md) | Manual validation scenario for Bayesian scorer in the runtime/ skill. | single |
| scoring | DLR-040 | [Convergence score-delta](scoring/convergence-score-delta.md) | Manual validation scenario for Convergence score-delta in the runtime/ skill. | single |
| coverage-graph | DLR-011 | [Coverage graph DB](coverage-graph/coverage-graph-db.md) | Manual validation scenario for Coverage graph DB in the runtime/ skill. | single |
| coverage-graph | DLR-012 | [Coverage graph query](coverage-graph/coverage-graph-query.md) | Manual validation scenario for Coverage graph query in the runtime/ skill. | single |
| coverage-graph | DLR-013 | [Coverage graph signals](coverage-graph/coverage-graph-signals.md) | Manual validation scenario for Coverage graph signals in the runtime/ skill. | single |
| coverage-graph | DLR-041 | [Observation-threshold guard](coverage-graph/observation-threshold-guard.md) | Manual validation scenario for Observation-threshold guard in the runtime/ skill. | single |
| coverage-graph | DLR-042 | [Coverage-graph time decay](coverage-graph/coverage-graph-time-decay.md) | Manual validation scenario for Coverage-graph time decay in the runtime/ skill. | single |
| coverage-graph | DLR-043 | [Coverage-graph fuzzy merge](coverage-graph/coverage-graph-fuzzy-merge.md) | Manual validation scenario for Coverage-graph fuzzy merge in the runtime/ skill. | single |
| coverage-graph | DLR-061 | [Source quality class derivation](coverage-graph/source-quality-class-derivation.md) | The derived quality_class on research SOURCE nodes is set by path-first classification at upsert and read by the source-diversity signal. | single |
| script-entry-points | DLR-014 | [convergence.cjs](script-entry-points/convergence-script.md) | Manual validation scenario for convergence.cjs in the runtime/ skill. | single |
| script-entry-points | DLR-015 | [upsert.cjs](script-entry-points/upsert-script.md) | Manual validation scenario for upsert.cjs in the runtime/ skill. | single |
| script-entry-points | DLR-016 | [query.cjs](script-entry-points/query-script.md) | Manual validation scenario for query.cjs in the runtime/ skill. | single |
| script-entry-points | DLR-017 | [status.cjs](script-entry-points/status-script.md) | Manual validation scenario for status.cjs in the runtime/ skill. | single |
| script-entry-points | DLR-055 | [append-mode-event.cjs](script-entry-points/append-mode-event-script.md) | Manual validation scenario for append-mode-event.cjs in the runtime/ skill. | single |
| script-entry-points | DLR-065 | [frontier-admit.cjs](script-entry-points/frontier-admit-script.md) | frontier-admit.cjs: seed writes depth-1 nodes and reports budget, admit prunes with reason, close appends status, a pruned node cannot close as live. | single |
| script-entry-points | DLR-068 | [phased-folder.cjs](script-entry-points/phased-folder-script.md) | Manual validation scenario for phased-folder.cjs in the runtime/ skill. | single |
| council | DLR-018 | [Multi-seat dispatch](council/multi-seat-dispatch.md) | Manual validation scenario for Multi-seat dispatch in the runtime/ skill. | single |
| council | DLR-062 | [Divergent council quorum retry](council/divergent-council-quorum-retry.md) | A divergent pivot council gets three seats per attempt and one retry after a first-attempt quorum miss, and a second miss ends the pivot. | single |
| fanout | DLR-023 | [Fan-out config schema](fanout/fanout-config-schema.md) | parseFanoutConfig and expandLineages enforce unique labels, detect collisions, expand counts and keep lineageId byte-identity when absent. | single |
| fanout | DLR-024 | [Fan-out worker pool concurrency cap](fanout/fanout-pool-concurrency-cap.md) | runCappedPool refuses a width that cannot be a concurrency, caps in flight at that width, and reports all_failed only when every item fails. | single |
| fanout | DLR-025 | [Fan-out CLI lineage driver spawn and isolation](fanout/fanout-run-cli-lineage-spawn.md) | fanout-run.cjs creates per-lineage dirs with isolated .executor-state paths, saves stdout to logs/, and returns early for native-only configs. | single |
| fanout | DLR-026 | [Fan-out write-failure salvage](fanout/fanout-salvage-recovery.md) | fanout-salvage.cjs recovers missing files from opencode JSON text parts or raw stdout, and leaves a failed marker when no content recovers. | single |
| fanout | DLR-027 | [Fan-out merge: research dedup and attribution](fanout/fanout-merge-research.md) | mergeResearchRegistries deduplicates by findingId, builds cross-lineage attribution, aggregates iteration counts, and averages convergence scores. | single |
| fanout | DLR-028 | [Fan-out merge: review strongest-restriction](fanout/fanout-merge-review-strongest-restriction.md) | mergeReviewRegistries strongest-restriction: clean A plus P0 B gives FAIL, duplicate findingId escalates to highest severity, non-active excluded. | single |
| fanout | DLR-029 | [Artifact-dir override and single-executor parity](fanout/artifact-dir-override-parity.md) | YAML artifact-dir override is byte-identical to the original resolver, and step_fanout_spawn and step_fanout_merge skip when config.fanout is absent. | single |
| fanout | DLR-039 | [Fixed-rate overrun accounting](fanout/fixed-rate-overrun-accounting.md) | Manual validation scenario for Fixed-rate overrun accounting in the runtime/ skill. | single |
| fanout | DLR-046 | [Fan-out stall watchdog](fanout/fanout-stall-watchdog.md) | Manual validation scenario for Fan-out stall watchdog in the runtime/ skill. | single |
| fanout | DLR-047 | [Persisted-wait crash resume](fanout/persisted-wait-crash-resume.md) | Manual validation scenario for Persisted-wait crash resume in the runtime/ skill. | single |
| fanout | DLR-059 | [Fan-out pair replay: census and label gate](fanout/fanout-pair-replay.md) | Validate the fan-out pair replay in score-fanout-pairs.cjs: the zero-call default census and the label-gate stop under 40 labeled pairs. | single |
| fanout | DLR-066 | [Fan-out sizes each expansive lineage from its seed share](fanout/fanout-expansive-lineage-budget.md) | Expansive depth sizes each fan-out lineage from its own seed share or its loop default, and stderr warns when lineages outnumber open seeds. | single |
| fanout | DLR-067 | [Fan-out preview builds every lineage command without writing](fanout/fanout-run-preview.md) | fanout-run.cjs --preview prints each lineage command with prompt digest, effective config and aggregate budget, and exits before any write. | single |
| lifecycle | DLR-033 | [Abortable chunked sleep](lifecycle/abortable-chunked-sleep.md) | Manual validation scenario for Abortable chunked sleep in the runtime/ skill. | single |
| lifecycle | DLR-034 | [Lifecycle taxonomy guards](lifecycle/lifecycle-taxonomy-guards.md) | Manual validation scenario for Lifecycle taxonomy guards in the runtime/ skill. | single |
| observability | DLR-038 | [Byte-offset log regions](observability/byte-offset-log-regions.md) | Manual validation scenario for Byte-offset log regions in the runtime/ skill. | single |
| observability | DLR-048 | [Single-loop telemetry heartbeat](observability/single-loop-telemetry-heartbeat.md) | Manual validation scenario for Single-loop telemetry heartbeat in the runtime/ skill. | single |
| observability | DLR-049 | [Unified observability event envelope](observability/unified-observability-event-envelope.md) | Manual validation scenario for Unified observability event envelope in the runtime/ skill. | single |
| testing | DLR-050 | [Hermetic test isolation](testing/hermetic-test-isolation.md) | Manual validation scenario for Hermetic test isolation in the runtime/ skill. | single |
| testing | DLR-051 | [Record-replay cassette harness](testing/record-replay-cassette-harness.md) | Manual validation scenario for Record-replay cassette harness in the runtime/ skill. | single |

Scenarios: 60 across 12 categories. Next free ID: DLR-069.
<!-- playbook-index:end -->

## How to run

1. Start from a user-visible operator or workflow need.
2. Inspect public skill docs before lower-level runtime files when that order matters.
3. Execute the real script, test, or source-inspection command named in the scenario.
4. Capture enough evidence for another operator to reproduce the verdict.
5. Return PASS or FAIL with rationale; return SKIP only when a named sandbox blocker — an unavailable native module, a missing runtime dependency, or an unavailable external CLI credential — prevents the command from running.

Command notation: Bash commands are shown as `bash: <command>`. Script invocations use `node .skilled/skills/system-deep-loop/runtime/scripts/<name>.cjs ...`. Source inspections use `rg` and `sed` from the repository root. Test invocations use the existing Vitest surface when available. `->` separates sequential steps.

## Rules

### Preconditions

- `runtime/` exists at `.skilled/skills/system-deep-loop/runtime/`.
- Runtime libraries exist under `lib/deep-loop/` and `lib/coverage-graph/`.
- Direct scripts exist under `scripts/` and emit JSON-only stdout.
- Runtime tests exist under `tests/{unit,integration,lifecycle}/`.
- Working directory is the repository root.
- Do not mutate sealed files while running manual validation.

### Evidence

- Clear scenario verdict with reasoning.
- Command transcript or exact file excerpts.
- Exact prompt used when an AI orchestrator is part of the scenario.
- Output snippets proving JSON stdout shape, exit-code handling, or source anchors when relevant.
- Source path and test path evidence for every scenario.
- Triage notes for non-pass outcomes.

### Review

1. Preconditions were satisfied.
2. The exact command or source-inspection sequence was executed as written.
3. Expected signals are present.
4. Evidence is complete and readable.
5. The final outcome references the user-visible runtime behavior.

`PASS`: every acceptance check is true and the evidence is complete. `FAIL`: expected behavior is missing, output contradicts the contract, a critical check failed, or the core behavior worked but the required evidence or metadata is incomplete. An outcome another operator cannot reproduce from the captured evidence is a `FAIL`, not a partial pass. `SKIP`: a concrete sandbox blocker — an unavailable native module, a missing runtime dependency, or an unavailable external CLI credential — prevented execution, and the run record names it.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are persisted into `.skilled/skills/system-deep-loop/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the sk-doc run recorder.

## Release

Release is cleared only when all 60 scenarios are `PASS` or documented `SKIP` with no critical-path script, state-safety, or schema blocker.

## Automated test cross-reference

| Surface | Tests | Purpose |
|---|---|---|
| Executor | `tests/unit/executor-config.vitest.ts`, `tests/unit/executor-audit*.vitest.ts`, `tests/unit/fallback-router.vitest.ts`, `tests/unit/cli-matrix.vitest.ts` | Executor parsing, audit, fallback, and CLI dispatch behavior. |
| Prompt and validation | `tests/unit/prompt-pack.vitest.ts`, `tests/unit/post-dispatch-validate.vitest.ts`, `tests/integration/review-depth-validator.vitest.ts` | Prompt rendering and post-dispatch validation. |
| State safety | `tests/unit/atomic-state.vitest.ts`, `tests/unit/jsonl-repair.vitest.ts`, `tests/unit/loop-lock.vitest.ts`, `tests/unit/permissions-gate.vitest.ts` | Atomic writes, repair, locking, and permissions. |
| Coverage graph scripts | `tests/integration/{convergence,query,status,upsert}-script.vitest.ts`, `tests/lifecycle/db-open-close.vitest.ts` | Direct script behavior and DB lifecycle. |
| Review-depth integration | `tests/integration/review-depth-*.vitest.ts` | Review graph, convergence, and validator fixtures. |
| Council | `tests/council/multi-seat-dispatch.vitest.ts` | Seat dispatch: parallel execution, order-preserving results and per-seat outcome aggregation. |
| Fan-Out | `tests/unit/executor-config.vitest.ts`, `tests/unit/fanout-pool.vitest.ts`, `tests/unit/fanout-run.vitest.ts`, `tests/unit/fanout-salvage.vitest.ts`, `tests/unit/fanout-merge.vitest.ts`, `tests/unit/fanout-status.vitest.ts`, `tests/unit/fanout-stop.vitest.ts`, `tests/unit/fanout-pass-evidence.vitest.ts` | Fan-out config schema, pool concurrency, CLI lineage dispatch, write-failure salvage, research/review merge, stall watchdog, fixed-rate overrun, persisted wait resume, the status table, the stop control and pass evidence. |
| Lifecycle | `tests/unit/sleep.vitest.ts`, `tests/unit/lifecycle-taxonomy-guards.vitest.ts` | Abortable waits and lifecycle taxonomy guards. |
| Observability | `tests/unit/observability-events.vitest.ts`, `tests/unit/post-dispatch-validate.vitest.ts`, `tests/unit/deep-research-reduce-state.vitest.ts`, `tests/integration/status-script.vitest.ts` | Event envelopes, telemetry heartbeat wiring, and seekable log-region metadata. |
| Testing harness | `tests/helpers/spawn-cjs.ts`, `tests/integration/convergence-script.vitest.ts`, `tests/unit/fanout-run.vitest.ts` | Hermetic environments and record/replay cassettes for script regressions. |
