# Iteration 6: Deep-review hardening — executable refutation and reviewer independence

## Focus
Broadened the verification angle into deep-review's specific review pipeline. Read deep-review's claim-adjudication packets, legal-stop gates, dimension ordering and adversarial self-check, then compared them with omega's executable adversarial-refutation and triangulation organs. This iteration does not re-answer the earlier evidence-trust question; it deepens it for the review mode and records one documentation-versus-code contradiction.

## Actions Taken
1. Read deep-review's claim-adjudication packet fields and gate wiring (`deep-review.yaml` steps and `SKILL.md` severity/verdict rules).
2. Read deep-review's dimension ordering and completion criteria, including the adversarial P0 replay and the security-sensitive fix-replay contract.
3. Read omega's `adversarial-refutation.mjs` deterministic core, prose-only cap and infra-skip rule.
4. Read omega's `triangulate.mjs` independence score, quorum and conflict-mass acceptance rule.
5. Checked `convergence.cjs` for the fix-replay and claim-adjudication gates and compared them with the reference doc's status note.

## Findings

1. **P1 — Require an executable refutation artifact for every P0/P1 finding, not a prose counterevidence note.** Deep-review's claim packet requires `claim, evidenceRefs, counterevidenceSought, alternativeExplanation, finalSeverity, confidence, downgradeTrigger` `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2024]`, and its completion criteria require that every P0 survived an "adversarial self-check" `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/protocol/completion-criteria.md:63]`. That self-check is a model pass; the packet has no executable check. Omega's refutation organ admits a refutation only when its `checkScript` or counterexample is executed and reproduces the flaw in the candidate, caps a prose-only refutation at `minor`, and refuses to count an infrastructure failure (timeout, 127, syntax error) as a refutation `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:56]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:120]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:184]`. Change `step_post_iteration_claim_adjudication` to require a `refutationCheck` object (command or reproducer, expected-before, expected-after) and have the runner execute it; a P0 without an executed failing reproducer is recorded at reduced severity with the downgrade trigger named. Benefit: a review's highest-severity claim is falsifiable and the fixer gets a concrete check. Cost and risk: not every review finding has a cheap executable check (documentation drift, design contradictions), so the rule needs an explicit evidence class and a non-executable path that cannot silently become P0.

2. **P1 — Add an independence guard across review dimensions before a P0 is treated as confirmed.** Deep-review runs the canonical four dimensions in one executor with one model family, ordered by risk `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:859]`; its claim packet records confidence but not the reviewer identity or evidence family. Omega's triangulation gate accepts only when the independence score clears the minimum, the quorum is satisfied and the conflict mass is below the maximum; identical roles produce an independence score of zero and the gate demands an orthogonal role `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:91]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:173]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:261]`. Change the review packet to record `reviewerFamily`, `method` and `evidenceSource` per dimension, compute a per-finding independence score, and mark a P0 confirmed only when at least two decorrelated lenses agree or an operator accepts a single-lens risk. Benefit: correlated blind spots across correctness and security no longer look like independent confirmation. Cost and risk: a second model or executor costs time and tokens; the score is heuristic and must not become a false sense of rigor.

3. **P2 — Resolve the spec-versus-code contradiction in the security-sensitive fix-replay contract.** The convergence reference states, in a status banner, that the security-sensitive override matrix is SPEC ONLY, that the runtime does not auto-detect security sensitivity, and that `requiredClosedFindingReplay` and `requiredFixCompletenessGate` exist in no config, YAML or reducer surface `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76]`. The workflow now carries a `step_post_iteration_claim_adjudication` step, a `fixCompletenessReplayGate` in the legal-stop gate list and `--fix-replay-required-rows` flags to `convergence.cjs` `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1217]` `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1323]`, and the convergence script contains the matching gate `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:956]`. Either the reference doc is stale or the code path is not actually wired; a reader cannot tell which. Change one side and add a drift check that fails when the doc's status banner disagrees with the gate list in the workflow. Benefit: completion criteria stop depending on which file a reviewer happens to read. Cost and risk: small doc/code reconciliation; the drift check must live with the workflow tests, not as a new runtime dependency.

4. **P2 — Record calibrated dimension miss-rates and use them in convergence weighting.** Omega's triangulation derives each role's miss-rate `e` from a ledger rather than a prompt and uses it for the posterior and false-accept bound `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:74]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:229]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:254]`. Deep-review's reducer keeps severity counts and coverage by dimension but no historical miss-rate per dimension, so a dimension that repeatedly misses real defects still counts equally. Change the review registry to track confirmed-versus-rejected findings by dimension and use the observed miss-rate to weight dimension coverage and confidence. Benefit: the loop spends more effort on the dimensions that actually find defects. Cost and risk: small samples make rates noisy; the weighting must be advisory until enough trials exist.

5. **P2 — Pass the executable refutation to the fixer as a handoff directive.** Omega's `refutationHandoff` turns an admitted refutation into a fixer directive carrying the counterexample, so the repair starts from a reproducing input `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:347]`. Deep-review's remediation packet carries the finding text and closure evidence but no standard handoff field for the reproducer. Change the finding packet to include `reproducer` and have the fix-replay gate reuse it as the before/after check. Benefit: the fixer verifies the same failure the reviewer found, instead of a paraphrase. Cost and risk: only meaningful once Finding 1 provides a reproducer.

6. **Parity — deep-review's legal-stop gate set and claim-adjudication discipline are already strong; keep them.** The workflow has nine legal-stop gates including `claimAdjudicationGate` and `fixCompletenessReplayGate` `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1323]`, typed claim packets, a typed claim-adjudication event through the gateway, and a verdict lock that prevents relabeling an active P0 `[SOURCE: .skilled/skills/system-deep-loop/deep-review/SKILL.md:194]`. Omega contributes the execution discipline for a counterexample, not a better review lifecycle. Layer Findings 1, 2 and 5 into the existing packets and gates; do not replace the review pipeline.

## Ruled Out
- Replacing deep-review's severity model with omega's organ verdicts. Deep-review's P0/P1/P2 and PASS/CONDITIONAL/FAIL mapping is a product contract; the transferable mechanism is the executed refutation and independence evidence, not the organ's pass/fail vocabulary.
- Requiring an executable reproducer for every finding class. Documentation drift and design contradictions have no command; the rule must be evidence-class aware or it will manufacture fake precision.

## Dead Ends
- Searching for a deep-review reference that already requires an executable counterexample found only the prose "adversarial self-check" and the `counterevidenceSought` field; the executable form is a genuine gap.

## Edge Cases
- Ambiguous input: "verification" in review can mean the reviewer's self-check or the fix verification. This iteration covers the reviewer's claim adjudication and leaves the fix replay to the existing gate.
- Contradictory evidence: the convergence reference calls the security-sensitive fix replay spec-only while the workflow and convergence script implement a gate. Both claims are cited; the contradiction is recorded as Finding 3 and not resolved in this iteration.
- Missing dependencies: none.
- Partial success: none; the contradiction is an intentional open edge.

## Questions Answered
- None newly answered; this iteration deepens the already-answered verification/evidence-trust question for deep-review.

## Questions Remaining
- All five key questions are answered; remaining work is synthesis and cross-checking.

## Sources Consulted
- .skilled/commands/deep/assets/deep-review.yaml:859
- .skilled/commands/deep/assets/deep-review.yaml:1217
- .skilled/commands/deep/assets/deep-review.yaml:1323
- .skilled/commands/deep/assets/deep-review.yaml:2024
- .skilled/skills/system-deep-loop/deep-review/SKILL.md:194
- .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76
- .skilled/skills/system-deep-loop/deep-review/references/protocol/completion-criteria.md:63
- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:956
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:56
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:120
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:184
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:347
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:74
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:91
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:173
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:229
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:254
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:261

## Assessment
- New information ratio: 0.78 (three fully new review-hardening gaps, one partially new calibration gap, one handoff gap, one parity finding; one contradiction)
- Questions addressed: deep-review verification and evidence trust (deepening)
- Questions answered: none newly; the underlying key question was answered in iteration 2

## Reflection
- What worked and why: reading the claim-packet fields next to omega's deterministic refutation validator exposed the exact missing property — execution of the counterevidence — rather than a vague "more verification" recommendation.
- What did not work and why: the reference doc's stale status banner initially made the fix-replay gate look absent; checking the workflow and convergence script resolved the code side but exposed the documentation contradiction, which is now a finding.
- What I would do differently: read the completion criteria and the convergence reference together before the YAML, so a doc-versus-code conflict is detected at the first pass instead of after tracing the gate through three files.

## Recommended Next Focus
Research-mode context and memory: omega's context pruning, layered memory and citation binding versus deep-research's bounded context snapshot and citation rules, looking for research-quality improvements that are distinct from the review findings.
