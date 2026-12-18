# Fan-Out Attribution

Loop type: **review**  |  Lineage count: **3**

| Label | Kind | Model | Iterations | Convergence | Salvaged | Verdict |
|-------|------|-------|-----------|-------------|----------|---------|
| w3-1 | cli-mistral-vibe | mistral-5-flash | 8 | 1 | 0 | FAIL |
| w3-2 | cli-mistral-vibe | mistral-5-flash | 8 | 1 | 0 | FAIL |
| w3-3 | cli-mistral-vibe | mistral-5-flash | 4 | 1 | 0 | FAIL |

## Corroboration

Counts below are lineages, not executor identities: a finding raised by one lineage
counts once however many executors ran inside it.

- Clusters: 10
- Findings: 11 (corroborated: 0)
- Uncorroborated: 11 (not corroborated by this rule)

Top clusters by lineage count:

- fcl-1ddf42958b80: 1 lineages (w3-1)
- fcl-34d0d3fe9485: 1 lineages (w3-2)
- fcl-4e623f154ecf: 1 lineages (w3-1)
- fcl-953a01fd7505: 1 lineages (w3-3)
- fcl-9d436b398575: 1 lineages (w3-3)

Near-miss candidates (one signal, not both):

- none recorded

## Severity disagreements

- none recorded
