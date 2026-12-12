# Iteration 8: Review-mode specifics and producer-independent acceptance

## Focus
Widening pass after the five key questions were answered: omega's producer-independent verifiers (held-out-answer-verifier.ts, contract-verifier.ts) against deep-review's claim adjudication and deep-loop's :auto drafting path, plus a re-check of iteration 3's P0 finding against current loop.cjs code.

## Actions Taken
1. Read omega held-out-answer-verifier.ts and contract-verifier.ts headers; listed omega skills/.
2. Re-read loop.cjs contractDigests and the rebind refusal to re-check the P0 finding.
3. Read deep-review's claim-adjudication feature entry and grepped deep-review SKILL.md and loop-protocol.md for reproduction requirements.
4. Read the /deep:loop command's execution targets and the deep-loop YAML approval and rebind steps.

## Findings
1. [P1] In :auto, the agent that does the work also writes the bar it is judged by. Omega's "one law": the thing that accepts an output must be independent of the thing that produced it, because a producer-authored check can pass its own wrong answer [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/held-out-answer-verifier.ts:4] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/held-out-answer-verifier.ts:7]. In /deep:loop :auto the AI drafts loop.md, including every verify command, continues "to the first round after loop.cjs check passes" [SOURCE: .skilled/commands/deep/loop.md:71], and the rebind step pins whatever was checked [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:52]; only :confirm shows the draft to a person [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:39]. Change: in :auto, add a verify-review step before rebind in which a different executor, or the existing blinded-adjudication service, scores each mutating item's verify with the three-question rubric (iteration 2 finding 6) and the vacuity baseline (iteration 3 finding 2); a failing verify is redrafted inside the existing three-attempt cap. Benefit: :auto keeps an independent acceptance step without a human. Cost and risk: one extra dispatch per draft.
2. [P0 confirmed] Re-check of iteration 3 finding 1 against current code. `contractDigests` hashes only goal.md and loop.md [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:387], and the refusal fires only when one of those two digests changes [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:994]. A scorer or baseline file named in a verify command is not covered. The fix can reuse this exact path: extend `contractDigests` with the files a new `protected` line in loop.md lists, so the existing refusal and `rebind` repair cover them. This lowers the finding's cost estimate.
3. [P2] P0 claims carry no executed reproduction. Omega's contract verifier runs specification-derived adversarial probes in a clean context and blocks access to grader paths [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/contract-verifier.ts:2] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/contract-verifier.ts:13]. Deep-review's claim packet records evidence refs, a counterevidence search and an alternative explanation, but has no field for an executed repro [SOURCE: .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/claim-adjudication.md:16]; a grep of SKILL.md and loop-protocol.md for reproduction requirements finds none. Change: an optional `reproduction` field (command plus observed exit) for correctness and security P0s, recorded by a runner that executes it the way loop.cjs runs a verify, and weighted as the strongest evidence at adjudication. Benefit: fewer argued-but-false blockers. Cost and risk: medium; review targets are read-only, so repros must run in a scratch copy.
4. [P2, partly new] Clean context for the re-check. Omega's contract verifier sees only the verbatim specification, the solver's summary and the modified-file list, with none of the solver's reasoning [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/contract-verifier.ts:13]. Deep-review's Hunter step re-reads the code inside the orchestrator that holds the review's reasoning [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2284]. Change: when the self-check is routed to another executor (iteration 6 finding 3), pass only the claim packet and the cited files, not the iteration narrative.
5. [Parity, deep-loop ahead] Structured severe claims. Deep-review requires a typed packet for every new P0 and P1 and vetoes STOP when one is missing [SOURCE: .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/claim-adjudication.md:16], which is more structured than omega's single VERDICT and FLAW line from its skeptic [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/adversarial-verify.ts:452]. No change.

## Questions Answered
None new; this iteration widens key questions 2 and 3.

## Questions Remaining
None of the initial five.

## Ruled Out
- omega skills/ folder: it holds migration and integration-authoring skills for omega users, with nothing on loop control.

## Dead Ends
None.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none; the P0 finding held under re-check.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/held-out-answer-verifier.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/contract-verifier.ts:1
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:387
- .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/claim-adjudication.md:16
- .skilled/commands/deep/loop.md:71
- .skilled/commands/deep/assets/deep-loop.yaml:39

## Assessment
- New information ratio: 0.5
- Questions addressed: key question 2, key question 3
- Questions answered: none

## Reflection
- What worked and why: re-checking the P0 against the exact refusal code turned a design proposal into a small, mechanical fix.
- What did not work and why: omega's skills folder was a dead end for loop control.
- What I would do differently: spend iteration 9 re-checking the remaining P1s the same way.

## Recommended Next Focus
Adversarially re-check the P1 findings from iterations 1, 2, 3, 4 and 6 against current deep-loop code (loop.cjs repair path, verify-iteration.cjs, deep-review self-check, behavior benchmark), and look for any omega mechanism in packages/core (proof-gate.ts, protected-subgoal-sanitizer.ts, pre-write-verify.ts) not yet covered.
