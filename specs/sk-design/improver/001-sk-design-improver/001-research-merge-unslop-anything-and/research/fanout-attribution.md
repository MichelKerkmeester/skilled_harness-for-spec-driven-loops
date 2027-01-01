# Fan-Out Attribution

Loop type: **research**  |  Lineage count: **2**

| Label | Kind | Model | Iterations | Convergence | Salvaged | Verdict |
|-------|------|-------|-----------|-------------|----------|---------|
| deepseek-flash-free | cli-opencode | opencode/deepseek-v4.1-flash-free | 5 | 0.74 | 0 | n/a |
| mistral-5-flash | cli-mistral-vibe | mistral-5-flash | 5 | 0.88 | 0 | n/a |

## Corroboration

Counts below are lineages, not executor identities: a finding raised by one lineage
counts once however many executors ran inside it.

- Clusters: 74
- Findings: 74 (corroborated: 0)
- Uncorroborated: 74 (not corroborated by this rule)

Top clusters by lineage count:

- fcl-00f8aaaea2f7: 1 lineages (mistral-5-flash)
- fcl-02ef86e4bcbe: 1 lineages (deepseek-flash-free)
- fcl-0459d6f342ad: 1 lineages (mistral-5-flash)
- fcl-0a591508b876: 1 lineages (mistral-5-flash)
- fcl-0ff38c18c867: 1 lineages (deepseek-flash-free)

Near-miss candidates (one signal, not both):

- finding-1-2-the-design-agent-already-routes-wants-a-value-a-critique-or-a-change-to-an-inter / finding-1-3-f3-design-agent-four-path-split-skilled-agents-design-md-24-defines-four-paths-d: overlap 0.29 (mistral-5-flash, deepseek-flash-free)
- finding-3-1-f1-what-shared-is-for-skilled-skills-sk-design-shared-today-holds-only-scripts-r / finding-3-1-shared-already-exists-with-a-defined-role-packet-wide-jobs-skilled-skills-sk-des: overlap 0.25 (deepseek-flash-free, mistral-5-flash)
- finding-3-2-f2-md-generator-connection-sk-design-md-generator-references-design-knowledge-al / finding-3-3-the-anti-slop-overlap-is-a-three-way-split-by-side-not-a-duplication-md-generato: overlap 0.24 (deepseek-flash-free, mistral-5-flash)
- finding-4-7-registration-is-multi-surface-and-registered-is-not-routed-a-new-mode-must-land- / finding-5-10-f2-registration-surfaces-mode-registry-json-adds-an-entry-shaped-like-the-others: overlap 0.24 (mistral-5-flash, deepseek-flash-free)
- finding-3-2-the-mode-registry-and-hub-router-have-a-fixed-shape-a-fifth-mode-must-match-mode / finding-5-10-f2-registration-surfaces-mode-registry-json-adds-an-entry-shaped-like-the-others: overlap 0.23 (mistral-5-flash, deepseek-flash-free)
- finding-3-4-f4-conflict-resolution-the-unslop-tracked-caps-label-rule-flags-css-rules-that-p / finding-3-4-the-tracked-capitals-conflict-is-verified-at-both-ends-detect-js-rule-tracked-ca: overlap 0.23 (deepseek-flash-free, mistral-5-flash)
- finding-4-8-routing-runs-in-two-stages-and-the-checks-replay-both-stage-1-the-advisor-scores / finding-5-12-f4-checks-mode-local-checks-node-test-skilled-skills-sk-design-sk-design-improve: overlap 0.20 (mistral-5-flash, deepseek-flash-free)
- finding-1-2-f2-021-settled-duplication-precedent-q001-deleted-sk-design-fundamentals-once-us / finding-1-5-the-completed-021-deprecate-fundamentals-decision-removed-sk-design-fundamentals: overlap 0.19 (deepseek-flash-free, mistral-5-flash)
- finding-4-6-the-mode-file-shape-is-fixed-by-the-existing-modes-sk-design-loop-artifact-the-s / finding-5-2-skill-md-frontmatter-name-description-allowed-tools-read-write-edit-bash-grep-gl: overlap 0.19 (mistral-5-flash, deepseek-flash-free)
- finding-4-9-concrete-proposal-for-e-sk-design-improver-as-a-fifth-mode-command-design-improv / finding-5-10-f2-registration-surfaces-mode-registry-json-adds-an-entry-shaped-like-the-others: overlap 0.18 (mistral-5-flash, deepseek-flash-free)
- finding-2-2-apple-design-skill-mit-license-notice-md-line-8-says-the-fork-s-code-and-written / finding-2-6-apple-design-skill-splits-cleanly-into-fork-added-mit-clean-assets-and-upstream-: overlap 0.18 (deepseek-flash-free, mistral-5-flash)
- finding-2-2-apple-design-skill-mit-license-notice-md-line-8-says-the-fork-s-code-and-written / finding-2-9-the-compliant-pattern-already-exists-inside-apple-design-skill-its-plugin-direct: overlap 0.18 (deepseek-flash-free, mistral-5-flash)
- finding-2-1-licence-asymmetry-is-the-decisive-fact-unslop-anything-is-mit-copyright-c-2026-e / finding-2-2-apple-design-skill-mit-license-notice-md-line-8-says-the-fork-s-code-and-written: overlap 0.17 (mistral-5-flash, deepseek-flash-free)
- finding-3-4-f4-conflict-resolution-the-unslop-tracked-caps-label-rule-flags-css-rules-that-p / finding-4-4-the-false-positive-cost-is-concrete-not-hypothetical-the-tracked-caps-label-rule: overlap 0.17 (deepseek-flash-free, mistral-5-flash)
- finding-4-7-registration-is-multi-surface-and-registered-is-not-routed-a-new-mode-must-land- / finding-5-11-f3-command-and-mirrors-add-skilled-commands-design-improve-md-same-five-part-sha: overlap 0.17 (mistral-5-flash, deepseek-flash-free)
- finding-2-8-apple-evals-is-a-ready-made-falsification-harness-cases-json-holds-16-prompts-in / finding-5-13-f5-current-evidence-is-weak-apple-design-skill-s-own-eval-runner-has-16-portugue: overlap 0.16 (mistral-5-flash, deepseek-flash-free)
- finding-1-1-the-sk-design-hub-today-owns-only-design-artifacts-a-measured-style-reference-a- / finding-3-3-f3-chart-diagram-loop-artifact-connections-chart-and-diagram-already-accept-a-lo: overlap 0.16 (mistral-5-flash, deepseek-flash-free)
- finding-3-1-f1-what-shared-is-for-skilled-skills-sk-design-shared-today-holds-only-scripts-r / finding-4-1-size-against-repository-norms-decides-most-of-question-d-detect-js-is-975-628-by: overlap 0.16 (deepseek-flash-free, mistral-5-flash)
- finding-4-4-f4-smallest-build-that-works-proposed-v1-checker-set-1-audit-cjs-declaring-its-o / finding-5-5-proposed-small-test-that-could-fail-a-fixture-based-before-after-run-on-real-pac: overlap 0.16 (deepseek-flash-free, mistral-5-flash)
- finding-1-1-f1-owner-of-criteria-is-sk-code-frontend-web-visual-hierarchy-md-already-owns-sc / finding-1-4-the-section-6-review-pass-is-an-audit-over-ui-code-not-over-a-rendered-picture-a: overlap 0.15 (deepseek-flash-free, mistral-5-flash)
- finding-1-4-f4-settlement-proposal-make-sk-design-improver-an-orchestration-mode-with-two-en / finding-1-6-inference-based-on-findings-1-5-proposal-to-settle-the-conflict-by-deliverable-a: overlap 0.15 (deepseek-flash-free, mistral-5-flash)
- finding-1-1-f1-owner-of-criteria-is-sk-code-frontend-web-visual-hierarchy-md-already-owns-sc / finding-1-3-sk-code-frontend-s-web-visual-hierarchy-md-already-carries-the-design-decision-r: overlap 0.15 (deepseek-flash-free, mistral-5-flash)
