# Iteration 10: Consolidation, de-duplication and ranking

## Focus
Final iteration under the max-iterations stop policy. No new external evidence: this pass merges duplicate and superseded findings from iterations 1 to 9 into clusters, applies the corrections from iterations 5, 6 and 9, and ranks the result so the synthesis can separate real gaps from parity.

## Actions Taken
1. Re-read the nine iteration narratives' findings sections and the reducer-refreshed strategy.
2. Grouped findings that name the same deep-loop file and the same failure into clusters.
3. Applied the recorded corrections (iteration 4 finding 4 downgraded to parity in iteration 5; iteration 2 findings 1 and 2 restated as wiring gaps in iteration 6; iteration 1 finding 6 raised to P1 in iteration 9).
4. Ranked clusters by priority, then by cost.

## Findings
1. [P0, cluster A: grader integrity in improvement graphs] Merges iteration 3 finding 1, iteration 8 finding 2 and iteration 3 finding 3. Extend `contractDigests` in `deep-loop/scripts/loop.cjs` with a `protected` file list declared in loop.md, so the existing changed-contract refusal and `rebind` repair also cover scorers, baselines and verify scripts; pinned-copy grading stays an opt-in P2. [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:387] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:3]
2. [P1, cluster B: who sets and moves the bar] Merges iteration 8 finding 1, iteration 9 finding 2, iteration 1 finding 6, iteration 2 finding 6 and iteration 3 finding 2. In `/deep:loop :auto`, add an independent verify-review before `rebind` and before any `repaired` verify swap, using the three-question rubric and a vacuity baseline run; `loop.cjs` refuses no-op verify commands. [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:94] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/held-out-answer-verifier.ts:4]
3. [P1, cluster C: bounded retries and resume in loop.cjs] Merges iteration 1 findings 1 and 2, iteration 9 finding 1 and iteration 6 finding 1. Per-unit repair cap, normalized failure signature, and a `started` row with a lease for mutating items. [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:895] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task-claim.ts:5]
4. [P1, cluster D: independent, two-sided review checks] Merges iteration 2 findings 2, 3 and 4, iteration 6 finding 3 and iteration 8 finding 4. Wire the existing blinded-adjudication service into deep-review's self-check, run it on a second executor with clean-context inputs, add an abstained check status, and add one refutation pass on a clean PASS. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md:12] [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2279]
5. [P1, cluster E: evidence integrity wiring] Merges iteration 2 finding 1 and iteration 6 finding 2. Call the existing sealed-artifact helpers from verify-iteration.cjs and fanout-merge.cjs. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-sealed-artifacts/README.md:16] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-integrity.ts:1]
6. [P1, cluster F: outcome benchmarks] Iteration 4 finding 1 as re-checked in iteration 9 finding 3: planted-defect review fixtures, gold-answer research fixtures and a known-reachable improvement graph. This is the measure every other cluster should be judged by. [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:150]
7. [P2, cluster G: smaller gaps] Final verify or per-item staleness with a tree fingerprint (iteration 1 finding 3, iteration 9 finding 4); Wilson-bound compare helper and held-out rebenchmark (iteration 3 findings 4 and 5); grader class and claims/non-claims (iteration 4 findings 2 and 3); observed-read source check (iteration 2 finding 5); fan-out concurrency validation, observed width, corroboration ranking and contested findings (iteration 5 findings 1 to 4); USD cap, question-tool deny-list and generated doc claims (iteration 7 findings 1 to 3); wiring inventory (iteration 6 finding 4); executed repro on P0 claims (iteration 8 finding 3). [INFERENCE: grouped from the cited iteration findings]
8. [Parity, cluster H] Deep-loop matches or exceeds omega on deterministic stop decisions, observed verification, the research diversity guard, executed acceptance checks, operator rebind for contract edits, append-only run records, unquotable environment errors, golden stop replay, aggregate budgets, per-lineage trust vouching, failure circuit breakers, lock leases, idempotent effect receipts, steering channels, stop explanations, scheduled automation, structured check outcomes and typed claim packets. [INFERENCE: grouped from the parity findings of iterations 1 to 9]

## Questions Answered
None new; all five key questions were answered by iteration 7.

## Questions Remaining
None.

## Ruled Out
- Re-opening any parity call: no new evidence contradicted one.

## Dead Ends
None.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: the three corrections recorded in iterations 5, 6 and 9 are applied here; no other conflict.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/lineages/a-opus-medium/iterations/iteration-001.md through iteration-009.md
- specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/lineages/a-opus-medium/deep-research-strategy.md

## Assessment
- New information ratio: 0.1
- Questions addressed: all five key questions (consolidation)
- Questions answered: none new

## Reflection
- What worked and why: clustering by the deep-loop file each change touches made duplicates obvious.
- What did not work and why: nothing failed; this pass adds structure, not evidence.
- What I would do differently: nothing for this lineage; a follow-up should measure cluster F before building clusters B to E.

## Recommended Next Focus
Synthesis. A follow-up run could cost cluster A against the DLM-016 playbook and build the outcome benchmark first.
