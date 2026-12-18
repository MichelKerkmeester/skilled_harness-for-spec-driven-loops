# Fan-Out Attribution

Loop type: **review**  |  Lineage count: **4**

| Label | Kind | Model | Iterations | Convergence | Salvaged | Verdict |
|-------|------|-------|-----------|-------------|----------|---------|
| w2-1 | cli-mistral-vibe | mistral-5-flash | 7 | 1 | 0 | FAIL |
| w2-2 | cli-mistral-vibe | mistral-5-flash | 8 | 1 | 0 | FAIL |
| w2-3 | cli-mistral-vibe | mistral-5-flash | 6 | 1 | 0 | FAIL |
| w2-4 | cli-mistral-vibe | mistral-5-flash | 5 | 1 | 0 | FAIL |

## Corroboration

Counts below are lineages, not executor identities: a finding raised by one lineage
counts once however many executors ran inside it.

- Clusters: 10
- Findings: 14 (corroborated: 7)
- Uncorroborated: 7 (not corroborated by this rule)

Top clusters by lineage count:

- fcl-e0dbf1e0509f: 3 lineages (w2-1, w2-2, w2-3)
- fcl-ad784b476377: 2 lineages (w2-2, w2-3)
- fcl-c3f50c33ea60: 2 lineages (w2-2, w2-3)
- fcl-4ba635ad5cae: 1 lineages (w2-4)
- fcl-53c2ab02be64: 1 lineages (w2-3)

Near-miss candidates (one signal, not both):

- none recorded

## Severity disagreements

- none recorded
