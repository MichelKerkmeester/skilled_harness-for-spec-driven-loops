---
title: Deep-Loop Behavior Benchmark — Claude Baseline
description: >-
  Per-scenario Claude-leg baseline checkpoints and capture provenance for the
  LPO scenario set. No leg has been captured yet, so every value is awaiting
  capture.
trigger_phrases:
  - deep loop claude baseline
  - LPO baseline checkpoints
  - behavior benchmark baseline
importance_tier: high
contextType: implementation
---

# Deep-Loop Behavior Benchmark — Claude Baseline

## Baseline Table

No Claude leg has been captured for the LPO scenarios yet, so this table carries
no measured values. Every checkpoint is `pending` and every classification is
`not_captured`. Do not quote a latency ratio, a budget or a pass rate from this
file until a real capture replaces the `pending` cells. An uncaptured cell is
never quotable as behavior.

| Scenario | tFirstOutput | tSetup | tFirstDispatch | tTerminal | Classification |
|---|---|---|---|---|---|
| LPO-001 | pending | pending | pending | pending | not_captured |

## Capture Provenance

- **Date**: awaiting capture.
- **Host / environment**: awaiting capture.
- **Executor model**: awaiting capture — the model the `claude-cli` leg actually ran, not assumed from the CLI default.
- **Leg**: `claude-cli`, awaiting capture — running `claude ... -p --output-format stream-json --verbose --dangerously-skip-permissions`, matching the sibling packages' baseline leg.
- **Sampling**: awaiting capture — single-sample per cell unless a contested cell reruns under the 3-sample rule.
- **Host confound (stated per the framework)**: the baseline runs a different host binary than the opencode legs, so host overhead (session bootstrap, hook wiring) folds into every latency ratio derived from these values. Restate this confound inline wherever a D5 ratio is reported.

## Notes

- **The budget stays provisional until capture.** `LPO-001` carries a `budget_ms`
  of 900000, the framework's mode cap, so a live outcome cell cannot exceed the
  spend cap. Recompute it from a captured `tTerminal` when one lands.
- **The loop cell binds a run-writable fixture.** `LPO-001` scores the loop's own
  artifacts in its fixture, so the executing round restores that fixture between
  cells and copies the scored artifacts out before the restore.
