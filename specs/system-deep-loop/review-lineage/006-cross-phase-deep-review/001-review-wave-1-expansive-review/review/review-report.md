# Review Report: wave 1

This wave's root report. The ranked, orchestrator-confirmed findings for all three waves are in `../../review-synthesis.md`; this file records what this wave ran and what it contributed.

## Run

- Lineages: m5-1..m5-4, 51 iterations, all `cli-mistral-vibe` on `mistral-5-flash`, all on the `vibe-a` pool, all settled `succeeded`.
- Merged runtime verdict from `fanout-merge.cjs`: CONDITIONAL (active P1 2, P2 36; partition guard missing F-1-001, F-1-005).
- Per-lineage reports: `lineages/*/review-report.md`. Merged registry: `deep-review-findings-registry.json`. Attribution: `fanout-attribution.md`.

## Contribution

- Confirmed P1 findings first raised in this wave: P1-4 (runner.ts tree side file) and P1-5 (red env drift guard).
- Worker findings the orchestrator could not confirm, or found intended, are in the synthesis Dropped table.

## Orchestrator verdict

CONDITIONAL, folded into the cross-wave verdict in `../../review-synthesis.md` section 1.
