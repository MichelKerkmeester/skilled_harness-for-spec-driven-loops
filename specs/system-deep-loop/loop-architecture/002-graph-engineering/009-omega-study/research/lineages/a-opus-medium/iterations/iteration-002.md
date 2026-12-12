# Iteration 2: Verification and evidence trust

## Focus
Key question 2: how omega establishes verification and evidence trust, and which mechanisms deep-research and deep-review should adopt. Followed iteration 1's recommended focus: omega evidence-integrity.ts, run-verification-verdict.ts, adversarial-verify.ts, evidence-ledger.ts and acceptance-verifier.ts against verify-iteration.cjs, review-verdict.cjs, the deep-review adversarial self-check and the research source-diversity guard.

## Actions Taken
1. Read omega evidence-integrity.ts and run-verification-verdict.ts in full headers.
2. Read the adversarial-verify.ts header, receipt statuses and skeptic prompt rubric.
3. Read evidence-ledger.ts and acceptance-verifier.ts headers.
4. Read deep-loop verify-iteration.cjs header, review-verdict.cjs header, deep-review.yaml step_adversarial_selfcheck and its feature-catalog entry, and grepped convergence.cjs for the diversity guard.

## Findings
1. [P1] No content digest on iteration evidence. Omega records a sha256 of an evidence file's canonical JSON at production time and classifies every read-back as verified, unverified or mismatch [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-integrity.ts:1] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-integrity.ts:24]. Deep-loop's ledger hashes its own events, but iteration narratives and deltas are protected only by the config's `write-once` label, and verify-iteration.cjs checks shape, route proof and the gateway watermark, not content [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:9]. A grep for digest or sha256 in verify-iteration.cjs, synthesis-closeout.cjs and review-verdict.cjs finds nothing. Change: the iteration record carries `artifactDigests` for the narrative and the delta; verify-iteration.cjs and fanout-merge.cjs recompute them and report verified, unverified or mismatch in the dashboard and merge report. Benefit: a post-hoc edit to evidence becomes visible at merge and synthesis. Cost and risk: small; research.md stays excluded because it is mutable by design.
2. [P1] Deep-review's self-check is run by the same model that raised the finding. Omega's premise is that "a self-check the same model runs shares the model's blind spots", so it adds an independent skeptic before a terminal done is accepted [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/adversarial-verify.ts:3]. Deep-review's Hunter, Skeptic and Referee all run inside the orchestrator [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2279]. Change: when the run has a second executor (fan-out or a configured cross-model executor), dispatch the self-check for each P0 and P1 to an executor other than the one that raised it. Benefit: fewer correlated false positives and false confirmations. Cost and risk: one extra dispatch per P0/P1; executor availability must degrade to the current same-model path with a recorded `abstained` status.
3. [P1] Nothing tries to refute a clean verdict. Omega aims its verifier at "the agent declared DONE while wrong" [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/adversarial-verify.ts:4]. Deep-review's self-check runs only on active P0 and P1 findings, so it can downgrade a blocker but never challenge a PASS [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2280]. Change: on a PASS or CONDITIONAL verdict, run one bounded refutation pass that tries to find a P0/P1 in the highest-risk dimension and records the outcome. Benefit: targets the costlier error (a false PASS ships). Cost and risk: one iteration per clean run; bounded to one pass.
4. [P2] Verification outcomes lack an abstained state. Omega maps every receipt status (verified, refuted, abstained, declined, deferred) to a verdict through a total map, and a missing receipt is `unverified` [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/run-verification-verdict.ts:11] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/run-verification-verdict.ts:25]. Deep-review's claim_adjudication rows carry a final severity, so a self-check that could not run reads the same as a confirmation [SOURCE: .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/adversarial-self-check.md:21]. Change: add `checkStatus` to claim_adjudication, and have review-verdict.cjs report P0s whose check abstained. Benefit: honest verdict provenance. Cost and risk: schema addition plus reducer read.
5. [P2] Source diversity counts claimed sources, not observed reads. Omega counts distinct origins only from successful retrieval tool calls, and search results count as discovery, not sourcing [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-ledger.ts:3] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-ledger.ts:14]. Deep-research's diversity signal is built from agent-declared SOURCE nodes [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/coverage-graph/coverage-graph-signals.ts:684]. Change: where an executor exposes its tool log, cross-check cited paths and URLs against what was read, and flag cited-never-read sources in verify-iteration.cjs. Benefit: closes the fabricated-citation path. Cost and risk: medium to high; tool logs differ per CLI, so start with the native and claude-code executors.
6. [P2] No rubric for agent-written verify commands. Omega's skeptic is told to treat the agent's self-written verifier as untrusted and ask whether it is independent of the implementation, covers the full contract and would fail for a plausible wrong implementation [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/adversarial-verify.ts:443]. Deep-loop's loop.md checker only requires a verify cell to exist [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:12]. Change: add the three-question rubric to deep-loop SKILL.md authoring guidance and apply it to repaired `new_cmd` values (pairs with iteration 1 finding 6). Benefit: stronger evidence bars. Cost and risk: documentation only.
7. [Parity, deep-loop ahead] Diversity as a hard stop guard. Deep-research blocks STOP while source diversity is below threshold [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:480]. Omega's evidence ledger is advisory-then-label and never blocks [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-ledger.ts:29]. No change recommended.
8. [Parity] Executed acceptance checks. Omega's AcceptanceVerifier runs checks and rejects a failing deliverable [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/acceptance-verifier.ts:1]; loop.cjs runs each item's verify and records the observed exit [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:859]. Omega's typed `range` constraint is a small idea worth noting but no gap. No change recommended.

## Questions Answered
- How does omega establish verification and evidence trust, and which mechanisms should deep-research and deep-review adopt?

## Questions Remaining
Key questions 1, 3, 4 and 5.

## Ruled Out
- Treating omega's evidence ledger as a stronger gate than deep-research's guard: it is advisory only.

## Dead Ends
None.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-integrity.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/run-verification-verdict.ts:11
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/adversarial-verify.ts:3
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-ledger.ts:3
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/acceptance-verifier.ts:1
- .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:9
- .skilled/commands/deep/assets/deep-review.yaml:2279
- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:480

## Assessment
- New information ratio: 0.81
- Questions addressed: key question 2
- Questions answered: key question 2

## Reflection
- What worked and why: going to modules whose headers state a trust premise gave direct comparisons, because omega documents the failure each module prevents.
- What did not work and why: nothing failed; evidence-ledger.ts is long, so only its header was read.
- What I would do differently: check deep-research's synthesis step for any refutation pass before proposing one there too.

## Recommended Next Focus
Recursive self-improvement: omega rsi/README.md, rsi/components and rsi/runtime, plus core rsi-goal-runtime.ts and adaptation-promotion-gate.ts, against deep-loop's improvement graphs (feature-recursive-improvement, skill and prompt self-improvement playbooks).
