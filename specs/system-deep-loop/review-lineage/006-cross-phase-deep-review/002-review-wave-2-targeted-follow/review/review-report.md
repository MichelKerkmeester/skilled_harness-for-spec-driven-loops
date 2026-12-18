# Review Report: wave 2

This wave's root report. The ranked, orchestrator-confirmed findings for all three waves are in `../../review-synthesis.md`; this file records what this wave ran and what it contributed.

## Run

- Lineages: w2-1..w2-4, 26 iterations, all `cli-mistral-vibe` on `mistral-5-flash`, all on the `vibe-a` pool, all settled `succeeded`.
- Merged runtime verdict from `fanout-merge.cjs`: FAIL from required gates coverage and scope (active P1 3, P2 11, no P0; partition guard missing F-1-001).
- Per-lineage reports: `lineages/*/review-report.md`. Merged registry: `deep-review-findings-registry.json`. Attribution: `fanout-attribution.md`.

## Contribution

- Confirmed P1 findings first raised in this wave: P1-1 (pooled vibe-home token), P1-2 (exit-0 failover success) and P1-3 (per-host spend cap).
- Worker findings the orchestrator could not confirm, or found intended, are in the synthesis Dropped table.

## Orchestrator verdict

CONDITIONAL, folded into the cross-wave verdict in `../../review-synthesis.md` section 1.
