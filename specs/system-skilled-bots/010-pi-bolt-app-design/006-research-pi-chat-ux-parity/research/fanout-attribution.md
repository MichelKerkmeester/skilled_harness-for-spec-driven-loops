# Fan-Out Attribution

Loop type: **research**  |  Lineage count: **5**

| Label | Kind | Model | Iterations | Convergence | Salvaged | Verdict |
|-------|------|-------|-----------|-------------|----------|---------|
| vibe-1 | cli-mistral-vibe | mistral-5-flash | 2 | 0.92 | 0 | n/a |
| vibe-2 | cli-mistral-vibe | mistral-5-flash | 2 | 1 | 0 | n/a |
| vibe-3 | cli-mistral-vibe | mistral-5-flash | 2 | 0.92 | 0 | n/a |
| vibe-4 | cli-mistral-vibe | mistral-5-flash | 2 | 0.9 | 0 | n/a |
| vibe-5 | cli-mistral-vibe | mistral-5-flash | 2 | 0.81 | 0 | n/a |

## Corroboration

Counts below are lineages, not executor identities: a finding raised by one lineage
counts once however many executors ran inside it.

- Clusters: 98
- Findings: 100 (corroborated: 0)
- Uncorroborated: 100 (not corroborated by this rule)

Top clusters by lineage count:

- fcl-0185025a10d7: 1 lineages (vibe-3)
- fcl-01e2af7e5173: 1 lineages (vibe-1)
- fcl-0203575cfe87: 1 lineages (vibe-2)
- fcl-02ec14396127: 1 lineages (vibe-5)
- fcl-03c422db1152: 1 lineages (vibe-4)

Near-miss candidates (one signal, not both):

- finding-2-3-sending-an-answer-in-our-app-already-takes-two-deliberate-steps-the-first-enter- / finding-2-7-the-two-step-send-rule-is-already-implemented-as-a-confirm-line-and-the-question: overlap 0.23 (vibe-2, vibe-5)
- finding-1-11-preview-layout-the-side-by-side-options-plus-preview-layout-engages-only-when-bo / finding-2-1-split-versus-unified-layout-is-decided-by-shouldusesplit-with-exact-thresholds-f: overlap 0.18 (vibe-2, vibe-3)
- finding-1-8-the-dispatch-fixes-two-rules-for-our-app-stored-secrets-never-appear-on-screen-a / finding-2-3-sending-an-answer-in-our-app-already-takes-two-deliberate-steps-the-first-enter-: overlap 0.17 (vibe-5, vibe-2)
- finding-1-8-the-dispatch-fixes-two-rules-for-our-app-stored-secrets-never-appear-on-screen-a / finding-2-5-the-hold-back-rule-is-already-modeled-end-to-end-in-our-card-ask-masked-records-: overlap 0.16 (vibe-5, vibe-2)
- finding-2-5-the-hold-back-rule-is-already-modeled-end-to-end-in-our-card-ask-masked-records- / finding-2-7-the-two-step-send-rule-is-already-implemented-as-a-confirm-line-and-the-question: overlap 0.15 (vibe-2, vibe-5)
- finding-2-4-our-send-words-name-the-consequence-per-answer-send-yes-send-yes-for-h-send-no-s / finding-2-7-the-two-step-send-rule-is-already-implemented-as-a-confirm-line-and-the-question: overlap 0.15 (vibe-2, vibe-5)
