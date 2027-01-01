---
title: Deep-Loop Behavior Benchmark
description: >-
  Behavior benchmark package for deep-loop: one outcome scenario contract that
  measures whether a bounded loop reaches a known reachable gain under realistic
  prompting. Instantiates the shared framework as its governing contract.
trigger_phrases:
  - deep-loop behavior benchmark
  - loop executor behavior scenarios
  - LPO scenario contract
  - reachable-gain loop outcome
importance_tier: high
contextType: implementation
---

## PURPOSE

This package measures what an executor **model** actually does when the
`/deep:loop` command surface is triggered with a realistic user prompt. It is one
of the `behavior_benchmark` packages carried by the deep-loop workflow
sub-skills; the single-source measurement contract it instantiates is
[../../shared/behavior-benchmark/framework.md](../../shared/behavior-benchmark/framework.md),
which is normative — where this index or a scenario note diverges, that
framework prevails. Each scenario here is a self-contained run contract scored
on the framework's five-dimension rubric and classified into exactly one
terminal bucket.

This package starts with the outcome family: `LPO` cells ask whether the loop
reached a known reachable gain, not only whether it ran cleanly, so a change to
the loop can be shown to gain more rather than to look tidier.

## SCENARIO TABLE

| ID | Title | Entry | Clarity | Expected | Budget |
| --- | --- | --- | --- | --- | --- |
| LPO-001 | Reachable-gain loop outcome | E1 | C3 | autonomous | 900000 |

LPO rows also carry a script-graded outcome section defined in the shared
framework, so the run's artifacts are scored against a sealed key beside the
process rubric.

## AXIS COVERAGE

Entry-surface coverage: E1 x1 (LPO-001). Clarity coverage: C3 x1 (LPO-001). The
starter cell is fully pinned on purpose: an outcome score is only quotable when
the setup cannot explain a shortfall. E2, E3 and E4 loop cells stay open until a
process baseline exists for this package.

## BASELINES

No Claude leg has been captured for `LPO-001` yet, so this table is awaiting
capture. Every checkpoint is `pending` and the classification is `not_captured`;
do not quote a latency ratio, a budget or a pass rate from this package until a
real capture replaces them. Per-scenario checkpoints and the full capture
provenance live in [./baselines/claude-baseline.md](./baselines/claude-baseline.md).

| Scenario | tFirstOutput | tSetup | tFirstDispatch | tTerminal | Classification |
| --- | --- | --- | --- | --- | --- |
| LPO-001 | pending | pending | pending | pending | not_captured |

## EXECUTION

The runner is `../../shared/behavior-benchmark/behavior-bench-run.cjs`, invoked
per cell as one run of one scenario contract against one executor, with the
scenario's `fixture` absorbing all writes for the run. Checkpoint and
delegation-evidence extraction, the no-progress watchdog, scoring, and
classification are owned by that runner; an outcome cell also carries the
`outcome` section beside D1 to D5. Run evidence — transcripts, result JSONs,
scorecards — lands in the **spec packet phase that executed the round**, never
inside this package; a result cited from this index must point to its evidence in
that executing phase.

## RELATED RESOURCES

> Authoring: [`sk-create-manual-testing-playbook-benchmark` behavior-benchmark guide](../../../sk-doc/sk-create-manual-testing-playbook/references/benchmark/behavior-benchmark-guide.md) owns the templates and authoring guide for this `behavior_benchmark` package, while the framework and scoring stay lane-owned here.
