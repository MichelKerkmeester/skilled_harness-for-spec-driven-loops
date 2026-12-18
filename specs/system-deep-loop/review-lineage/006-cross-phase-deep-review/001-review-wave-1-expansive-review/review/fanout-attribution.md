# Fan-Out Attribution

Loop type: **review**  |  Lineage count: **4**

| Label | Kind | Model | Iterations | Convergence | Salvaged | Verdict |
|-------|------|-------|-----------|-------------|----------|---------|
| m5-1 | cli-mistral-vibe | mistral-5-flash | 11 | 1 | 0 | PASS |
| m5-2 | cli-mistral-vibe | mistral-5-flash | 8 | 0.94 | 0 | CONDITIONAL |
| m5-3 | cli-mistral-vibe | mistral-5-flash | 8 | 1 | 0 | PASS |
| m5-4 | cli-mistral-vibe | mistral-5-flash | 24 | 0.9 | 0 | CONDITIONAL |

## Corroboration

Counts below are lineages, not executor identities: a finding raised by one lineage
counts once however many executors ran inside it.

- Clusters: 26
- Findings: 38 (corroborated: 21)
- Uncorroborated: 17 (not corroborated by this rule)

Top clusters by lineage count:

- fcl-025b6b47cdfb: 3 lineages (m5-2, m5-3, m5-4)
- fcl-95fbd8c00c9e: 3 lineages (m5-2, m5-3, m5-4)
- fcl-146812e2e73c: 2 lineages (m5-2, m5-3)
- fcl-1f5d0b8c9532: 2 lineages (m5-2, m5-3)
- fcl-7e7e37071ec5: 2 lineages (m5-3, m5-4)

Near-miss candidates (one signal, not both):

- R1-P2-001 / R8-P2-001: overlap 0.20 (m5-3, m5-2)
- R1-P2-001 / R7-P2-002: overlap 0.17 (m5-3, m5-2)

## Severity disagreements

- none recorded
