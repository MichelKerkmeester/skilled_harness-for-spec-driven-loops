# Review Report: wave 3

This wave's root report. The ranked, orchestrator-confirmed findings for all three waves are in `../../review-synthesis.md`. This file records what this wave ran and what it contributed.

## Run

- Lineages: w3-1..w3-3, 20 iterations, all `cli-mistral-vibe` on `mistral-5-flash`, all on the `vibe-a` pool, all settled `succeeded`.
- Merged runtime verdict from `fanout-merge.cjs`: FAIL from the coverage gate (active P1 3, P2 8, no P0), partition guard passed.
- Per-lineage reports: `lineages/*/review-report.md`. Merged registry: `deep-review-findings-registry.json`. Attribution: `fanout-attribution.md`.

## Contribution

- Confirmed P1 first raised in this wave: P1-6 (the playbook still teaches the removed tabs, and the 019/008 review summary reports clean).
- Confirmed P2: P2-4 (lane admission skips the ledger hash chain), P2-13 (stale `channelLists()` comment), P2-18 (024/011 marker target), P2-19 (021/018 spec wording).
- Lineage P1 ratings the orchestrator lowered or dropped: the frame-integrity gap (lowered to P2, threat model), the 010/003 plan citations (dropped, accurate at the closing commit) and the ntfy `'open'` probe exit (dropped, pre-existing).

## Orchestrator verdict

CONDITIONAL, folded into the cross-wave verdict in `../../review-synthesis.md` section 1.
