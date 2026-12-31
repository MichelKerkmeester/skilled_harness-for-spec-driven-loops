---
title: "Loop: finish the feature catalog consolidation"
description: "Items, dependencies and verify commands that connect phases 1 to 6."
trigger_phrases:
  - "feature catalog consolidation loop"
importance_tier: "normal"
contextType: "general"
---
# Finish the feature catalog consolidation

A worker builds in the shared worktree, the lead reads the diff, runs the checks and lands the work.

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| tooling |  | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | validator and readers accept the references layout, guides and create command teach it, and the work is committed with a changelog entry | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py tooling |
| converter | tooling | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | a sample catalog converts without loss, every link leads to its heading and an unlinked file stops the run | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py converter |
| pilot | converter | lead | yes | ClickUp stands in references with no lost line or phrase and no broken link | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py pilot |
| approval | pilot | lead, answer by Michel | yes | the session record holds an answer of Michel that approves the ClickUp pilot | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py approval |
| batch-tools | approval | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | 14 catalogs of browser, tooling, design, sk-code and sk-doc converted without loss | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py batch-tools |
| batch-advisor | approval | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | advisor, sk-git and CLI orchestration catalogs converted without loss | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py batch-advisor |
| batch-deep-loop | approval | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | five deep-loop catalogs converted without loss | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py batch-deep-loop |
| batch-spec-kit | approval | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | the spec-kit catalog converted without loss | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py batch-spec-kit |
| batch-bots | approval | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | six bots catalogs converted without loss | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py batch-bots |
| index | batch-tools, batch-advisor, batch-deep-loop, batch-spec-kit, batch-bots | lead | yes | no old catalog folder is left, the index is fresh, routing holds and the export leaks nothing | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py index |
| land-catalog | index | lead | yes | the catalogs are on the Skilled remote | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py land-catalog |
| barter | land-catalog | lead | yes | Product Owner and Document Writer carry the new catalogs and those packages stand level with Skilled | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py barter |
| benchmark-tools | land-catalog | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | new runs save into z_benchmark and six readers give the same answer with a report in it | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py benchmark-tools |
| benchmark-move | benchmark-tools | lead | yes | every report moved with its content, apart from repaired paths, and the export test passes | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py benchmark-move |
| merge-mode | benchmark-move | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | sk-create-skill owns the catalog work and the create command still runs | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py merge-mode |
| land-rest | merge-mode | lead | yes | the benchmark move and the merge are on the Skilled remote | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py land-rest |

failure cap: 3

protected: specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog/check.py
