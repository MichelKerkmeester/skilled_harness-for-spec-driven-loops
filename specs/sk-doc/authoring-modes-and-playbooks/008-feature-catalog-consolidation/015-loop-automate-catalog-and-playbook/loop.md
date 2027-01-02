---
title: "Loop: automate the catalog and playbook"
description: "Items, dependencies and verify commands for this packet's loop."
trigger_phrases:
  - "automate catalog and playbook loop"
importance_tier: "normal"
contextType: "general"
---
# Automate the catalog and playbook

One pinned graph loop holds the order and the proof of each step of phases 10 to 14.

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| read-skilled |  | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | the second-reader repairs are on origin/main, 30 packages pass, no title in capitals, playbook rows are links | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py read-skilled |
| land-transcriber |  | lead | yes | the Transcriber remote holds the layout with its own checks green | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py land-transcriber |
| benchmark-merge |  | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | phase 011 is built: old folder gone, every old phrase and option reaches the new owner, no template or rule lost | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py benchmark-merge |
| land-benchmark | read-skilled, benchmark-merge | lead | yes | phase 011 is on origin/main and its CI is green | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py land-benchmark |
| catalog-tool | land-benchmark | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | the six commands work on a broken copy made by the check: each planted fault is found and sync repairs what it may | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py catalog-tool |
| catalog-gate | catalog-tool | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | a commit with a planted fault is refused and a clean one passes in under 5 seconds, CI calls the same command | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py catalog-gate |
| catalog-command | catalog-gate | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | the command calls the tool and stays below 30 KB | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py catalog-command |
| playbook-tool | catalog-tool | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | the same proof for playbook.cjs | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py playbook-tool |
| playbook-links | playbook-tool | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | every scenario that names a catalog feature is named back by it, and the reverse, in all 30 packages | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py playbook-links |
| playbook-gate | playbook-tool | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | the same proof for the playbook gate | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py playbook-gate |
| playbook-command | playbook-gate | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | the commands call the tool and stay below 60 KB | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py playbook-command |
| playbook-pilot | playbook-links | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | one root playbook has the generated index, no fact lost | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py playbook-pilot |
| pilot-approval | playbook-pilot | lead, answer by Michel | yes | the session record holds Michel's yes to the pilot | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py pilot-approval |
| playbook-rollout | pilot-approval, playbook-gate | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | every tracked root playbook under .skilled/skills, 57 today, carries a current generated index, no fact lost | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py playbook-rollout |
| docs | catalog-command, playbook-command | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | options in the command texts equal --help, READMEs and catalog entries name the tools, changelogs exist | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py docs |
| land-tools | docs, playbook-links | lead | yes | all of it is on origin/main and its CI is green | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py land-tools |
| vendor | land-tools | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | Product Owner and Document Writer stand level with Skilled, their own gates pass | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py vendor |
| barter | vendor, land-transcriber | cli-mistral-vibe mistral-5-flash#high, lead lands | yes | each Barter copy equals its public repository, the Sync Loop catalog is landed | python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py barter |

failure cap: 3

baseline: skip pilot-approval because Michel's recorded answer is the evidence

baseline: skip read-skilled because the repairs landed as fd2d98ec0dd before the pin, and the same check reports 20 faults on commit 1e41dbed822

baseline: skip land-transcriber because it landed as 8867b4c7c before the pin, and the same check failed on the two versions until then

baseline: skip barter because the loop measured it only after the copies were pushed, and the same check failed on 2027-01-01 at 22:37 and named the Media Editor and Meeting Transcriber copies, a run that stands outside this loop

protected: specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py
