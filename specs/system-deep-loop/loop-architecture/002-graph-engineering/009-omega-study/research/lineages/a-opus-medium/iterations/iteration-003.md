# Iteration 3: Recursive self-improvement (omega rsi/) vs deep-loop improvement graphs

## Focus
Key question 3: what deep-loop can take from omega's rsi/ design for its improvement graphs (skill, prompt and feature self-improvement loops run by `deep-loop/scripts/loop.cjs`). Read rsi/README.md in full and the headers of source-path-firewall, promotion-ladder, honest-scoreboard, candidate-patch-nonvacuity and evolution-drives, then compared with loop.cjs, loop-contract.md and the DLM-016 skill self-improvement playbook.

## Actions Taken
1. Read rsi/README.md (the genome model, safety rules, firewall, pinned grading).
2. Listed rsi/components and rsi/runtime; read headers of five governance components.
3. Read promotion-ladder.mjs Wilson-bound tiers.
4. Read loop-contract.md record and rebind rules, DLM-016's scenario contract, and grepped loop.cjs for any baseline or negative-control check.

## Findings
1. [P0 for improvement graphs] No runtime guard keeps an improvement loop from editing its own grader. Omega's firewall rule is "no organ may edit its own success criterion": files that define reward, selection or verification are refused at proposal, selection and promotion [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:3] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:46]. In deep-loop, a mutating item's verify runs on the live tree [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:859], and DLM-016's scorer `score.cjs` and `baseline/SKILL.md` sit in that same tree; the scenario only catches tampering with a post-hoc `.pristine` check run by the test, not by the runtime [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md:26]. Change: let loop.md declare `protected` paths (scorer, baseline, verify scripts); `loop.cjs check` and `rebind` record their sha256, and every `record --run` re-hashes them first and refuses with a `blocked` reason naming the changed file. Benefit: closes the reward-hacking path in self-improvement graphs, which run unattended. Cost and risk: small; one contract field and a hash pass per record. Priority P0 because these loops are offered for overnight runs and nothing else stops a scorer edit.
2. [P1] Verify commands are not checked for vacuity. Omega refuses a behavioural no-op at the first promotion tier [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:45] and rejects comment-only or whitespace-only patches as progress [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/candidate-patch-nonvacuity.mjs:2]. Deep-loop states "every verify must exit nonzero until its item has been done" only in the prompt of DLM-016 [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md:26]; a grep of loop.cjs, loop-contract.md and SKILL.md finds no baseline or negative-control check. Change: `loop.cjs` runs each mutating item's verify once before the first record and appends a `baseline` row; a verify that already passes is reported as vacuous and the item cannot be marked verified until it is repaired. Benefit: every verified row then proves a change. Cost and risk: one extra verify run per mutating item; a verify with side effects needs an opt-out flag.
3. [P2] Grading runs from the tree under change. Omega's gate grades from the pinned base commit with frozen intrinsics and records the sha256 of every data file before the lane, holding the candidate on any difference [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:117] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:140]. Change: an optional `verify_from: pinned` mode in which loop.cjs copies the protected scorer into the packet at check time and runs that copy. Benefit: stronger than finding 1 for scorers that import other files. Cost and risk: medium; copying dependency trees is fragile, so keep finding 1 as the default and this as opt-in.
4. [P2] Single-sample comparisons for noisy scorers. Omega's promotion ladder compares candidate and champion with Wilson bounds and a minimum of eight trials before a candidate may challenge [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:35] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:64]. Deep-loop's compare items use one strictly-greater check [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md:26], which is sound for a deterministic scorer and unsound for an LLM judge. Change: a small `compare-scores` helper in deep-loop/scripts that runs a scorer N times and passes only when the candidate's Wilson lower bound clears the baseline's upper bound, documented for stochastic scorers. Benefit: fewer noise-driven "improvements". Cost and risk: N times the scorer cost; deterministic scorers keep the current path.
5. [P2] Rebenchmark on the cases the diagnosis used. Omega's honest scoreboard counts only fresh, distinct tasks at the official attempt budget, after finding that re-verifications inflated a score from 99 to 1,285 [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/honest-scoreboard.mjs:6]. Deep-loop improvement graphs diagnose and rebenchmark against the same scorer input [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md:26]. Change: the self-improvement graph guidance in deep-loop SKILL.md recommends a held-out rebenchmark set the diagnose item does not read. Benefit: avoids overfitting the improvement to its own diagnosis. Cost and risk: documentation plus one more fixture per loop.
6. [Parity] Rule changes need an operator. Omega accepts a change to its rules only as an amendment an operator authorizes [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:57]; deep-loop refuses `next`, `record` and `status` on a changed goal.md or loop.md until an operator-approved `rebind` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:159]. Omega's Ed25519-signed clearing is stronger but heavy for a local tool; not recommended.
7. [Partly new] "The gate never weakens" [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:46] restates iteration 1 finding 6: a `repaired` row may swap a verify for a weaker one. This raises that finding's weight for improvement graphs, where the verify is the score.

## Questions Answered
- What can deep-loop take from omega's rsi/ recursive self-improvement design for its improvement graphs?

## Questions Remaining
Key questions 1, 4 and 5.

## Ruled Out
- omega's genome population and recombination model (evolution-drives, promotion tiers beyond admission): deep-loop runs one bounded loop per packet, so a population of competing branches is out of scope.
- Ed25519 operator-signed ledger clears: too heavy for a local loop runner; rebind already requires an operator.

## Dead Ends
None.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/honest-scoreboard.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/candidate-patch-nonvacuity.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/evolution-drives.mjs:1
- .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:127
- .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md:26

## Assessment
- New information ratio: 0.79
- Questions addressed: key question 3
- Questions answered: key question 3

## Reflection
- What worked and why: the rsi README states each safety rule with its motivating incident, which mapped directly onto loop.cjs's trust boundaries.
- What did not work and why: the population-genetics components are large and do not map to a single bounded loop.
- What I would do differently: check deep-loop's own benchmark folder before proposing benchmark changes.

## Recommended Next Focus
Benchmarking and experiments: omega bench/README.md, bench/suites.json, experiments/POLICY.md and TEMPLATE.md against .skilled/skills/system-deep-loop/benchmark and each mode's behavior-benchmark folder.
