# Iteration 10: Synthesis hardening and final gap/parity ledger

## Focus
Final verification pass before synthesis. Re-checked the highest-priority findings against the current deep-loop files, corrected their scope where a later discovery narrowed them, removed duplicates, resolved the priority ordering, and built a dependency-ordered gap-versus-parity ledger. This iteration adds no new external mechanism; it hardens what the lineage will hand to synthesis.

## Actions Taken
1. Re-ran targeted searches for the claimed gaps: citation binding, experiment policy, `verified-by`, scheduling fairness, checkpoint index and single-executor budget caps.
2. Re-read the anchors behind the top findings: loop.cjs stop model, executor capability table, fan-out pool queue and cost caps, deep-review claim-adjudication step.
3. Compared the findings across iterations 1-9 and merged overlapping recommendations.
4. Corrected the scope of the budget and retry findings after confirming that fan-out already enforces cost/token caps and retry accounting.
5. Built the final ledger with a final priority and an implementation dependency order.

## Findings

1. **P0 — Refusing a silent sandbox widening is the highest-priority change; upgrade it from P1 to P0 in the final synthesis.** The executor capability table states that an accepted `sandboxMode` does not imply confinement, and the dispatch protocol records a `workspace-write` request running as `danger-full-access` with `sandboxWidenedFrom` and `sandboxEnforcement: none` for some executor kinds `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:280]` `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:288]`. The run is recorded, but the requested boundary is not honored, and the target content is untrusted by design. A permission boundary that is silently widened is a P0 trust failure even when the widening is logged. The final recommendation is a fail-closed refusal unless an explicit `--allow-sandbox-widening` is passed, plus the conformance probe from iteration 8.

2. **P1 — Scope the budget finding to single-executor research; fan-out already has cost and token caps.** Iteration 1 correctly found that the research config exposes only `maxDurationMinutes` and `maxToolCallsPerIteration` `[SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json:18]`, but iteration 5 and this pass confirmed that `fanout-run.cjs` already carries `maxCostUnitsPerLineage`, `maxAggregateCostUnits`, `maxTokenBudget` and `maxTokenBudgetPerLineage` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:35]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:428]`. The final finding is therefore: add the same budget vocabulary and a stop record to single-executor research runs, and unify the field names across single and fan-out execution. Do not describe fan-out as budget-less.

3. **P1 — Scope the retry-lineage finding to single-executor redispatch and per-focus ceilings; fan-out already counts retries and requeues orphans.** Iteration 1 proposed retry-from-checkpoint lineage after reading the one-shot redispatch in the research workflow `[SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1731]`. The fan-out pool already counts `retry_scheduled` and `orphan_requeued` rows so a resumed orphan cannot receive a fresh retry budget, and it requeues orphaned lineages `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:267]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:409]`. The final finding is: give single-executor research the same attempt lineage and a per-focus retry ceiling, and leave the fan-out accounting as the reference implementation.

4. **P1 — Merge the two budget findings into one two-layer recommendation.** The stop-record layer (completed/uncertain writes and a continuation line) and the enforcement layer (USD, tokens, model calls, helper reserve, session accumulation) are two halves of the same capability. The merged finding: a budget ledger that reserves and commits usage, refuses helper calls when the run would lose its last request, records completed and uncertain writes at the stop, and prints a one-line continuation. Evidence: omega `budget.ts:12`, `budget.ts:109`, `budget.ts:132`; deep-loop's single-executor gap above. This removes a duplicate from the synthesis and gives implementers one target.

5. **P1 — Keep the citation-binding finding separate and place it before trust-tier assignment in the dependency order.** Citation binding (captured source hash plus excerpt hash) is a prerequisite for assigning a meaningful trust tier: a tier without a content-addressed source is only a label. The final order is: capture and bind sources, then assign `oracleKind`/`trustTier`/`verifierId`, then apply producer/verifier independence and quorum. Evidence: omega `citation-binding.ts:1` and `harness-os/contracts/ground-truth.ts:1`; deep-loop's citation rule `[SOURCE: .skilled/skills/system-deep-loop/deep-research/SKILL.md:205]`.

6. **P2 — The documentation-trust finding stays P1 only for `verified-by`; the rest is P2.** A `verified-by` gate for executable commands is high-value because a broken command misleads an operator immediately; the citation lock, include fences and status consistency are maintenance improvements that can follow. The iteration-6 spec-versus-code contradiction is the motivating case and remains unresolved until the status check exists.

7. **Parity — the following are confirmed parity-or-ahead and should not be framed as gaps in synthesis:** deep-loop's declared loop contract, single-writer narrowing and runner-executed verify; gateway-backed ledger verification and convergence quality guards; fan-out retry accounting, orphan requeue, cost/token caps and conflict-safe merge; deep-research's fresh-context-per-iteration and pointer snapshot; deep-review's nine legal-stop gates and typed claim packets; and the hub's structural skill checks. Evidence: loop.cjs:833/960, verify-iteration.cjs:28, convergence.cjs:477, fanout-pool.cjs:267/409, fanout-merge.cjs:480, deep-review.yaml:1323, deep-research/SKILL.md:169.

## Final Gap and Parity Ledger

| # | Final priority | Recommendation | Target file(s) | Depends on |
|---|---|---|---|---|
| 1 | P0 | Refuse a silent sandbox widening; add an explicit widening flag and a capability failure | runtime/lib/deep-loop/executor-config.ts, runtime/scripts/dispatch-iteration.cjs | — |
| 2 | P1 | Executed sandbox conformance per executor kind | runtime tests, runtime/lib/deep-loop/* | 1 |
| 3 | P1 | OS confinement or Bash allowlist for write modes without a preventive boundary | runtime/scripts/dispatch-iteration.cjs, runtime/lib/deep-loop/* | 1, 2 |
| 4 | P1 | Content-addressed citation binding with captured source and excerpt hashes | deep-research schema + synthesis, new capture helper | — |
| 5 | P1 | Oracle kind, trust tier and verifier identity on verification claims | verify-iteration.cjs, iteration schema, convergence.cjs | 4 |
| 6 | P1 | Producer/verifier independence and effective verifier quorum | deep-review claim packets, convergence.cjs | 5 |
| 7 | P1 | Unified budget ledger plus structured stop record and write-effect ledger | research config, convergence.cjs, loop.cjs stop rows | — |
| 8 | P1 | Retry-from-checkpoint attempt lineage for single-executor runs | deep-research.yaml dispatch step, iteration schema | 7 |
| 9 | P2 | Advisory checkpoint index with state-prefix digests | append gateway or sibling checkpoint writer | 8 |
| 10 | P2 | Experiment policy, manifest, decision record and benchmark receipts | benchmark/ folder, new policy + schema | — |
| 11 | P2 | Priority/fairness/age-up scheduling for fan-out | runtime/scripts/fanout-pool.cjs | — |
| 12 | P2 | Scheduled/event-triggered runs with idempotency keys | command layer, new scheduler integration | — |
| 13 | P2 | Cross-run index and status command | runtime/scripts/fanout-pool.cjs, new command | — |
| 14 | P2 | Executable refutation and independence guard in deep-review | deep-review.yaml claim adjudication, convergence.cjs | 5, 6 |
| 15 | P2 | RSI promotion ladder, protected-path firewall, fitness attribution, worktree isolation | deep-loop runner + contract reference | 10 |
| 16 | P2 | Verified-by docs gate and status consistency | skill docs, new docs check | — |
| 17 | P2 | Secret redaction boundary and scoped secret grants | dispatch receipts, runtime env handling | 3 |

## Ruled Out
- Re-opening settled parity claims. The loop contract, ledger verification, fan-out accounting and fresh-context design are confirmed as parity-or-ahead; the synthesis should say so plainly rather than force a gap.
- Presenting every P2 as equally urgent. The ledger orders by dependency so a P0/P1 fix is not blocked by a P2 docs task.

## Dead Ends
- A search for an existing single-executor budget cap or citation-capture helper found none; the findings are not duplicating a hidden implementation.

## Edge Cases
- Ambiguous input: "priority" can mean user impact or implementation order. This iteration records both: the P0/P1/P2 label is impact, the ledger row order is dependency.
- Contradictory evidence: the deep-review reference still calls the fix-replay gate spec-only while the workflow implements it; the ledger keeps this as a P2 documentation finding and recommends status consistency rather than picking a winner without operator input.
- Missing dependencies: none.
- Partial success: none.

## Questions Answered
- None newly; this iteration consolidates the five answered questions.

## Questions Remaining
- None for this lineage; synthesis is the remaining phase.

## Sources Consulted
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:280
- .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:288
- .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json:18
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:35
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:428
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:267
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:409
- .skilled/commands/deep/assets/deep-research.yaml:1731
- .skilled/skills/system-deep-loop/deep-research/SKILL.md:205
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:833
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:960
- .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:28
- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:477
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:480
- .skilled/commands/deep/assets/deep-review.yaml:1323
- .skilled/skills/system-deep-loop/deep-research/SKILL.md:169
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/budget.ts:12
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/budget.ts:109
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/budget.ts:132
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/contracts/ground-truth.ts:1

## Assessment
- New information ratio: 0.35 (mostly consolidation and scope correction; one priority upgrade)
- Questions addressed: synthesis hardening
- Questions answered: none newly; all five key questions were answered in iterations 1-5

## Reflection
- What worked and why: re-running the gap searches before writing the ledger caught two over-broad claims (fan-out budgets and retry accounting) and prevented the synthesis from recommending something that already exists.
- What did not work and why: treating every finding as independent produced two duplicate budget recommendations; merging them required comparing the stop-record and enforcement layers directly.
- What I would do differently: run this scope-correction pass after iteration 5, when all key questions were first answered, and use iterations 6-9 for targeted deepening only.

## Recommended Next Focus
Synthesis: compile the final gap-versus-parity report from this ledger, preserving the final priorities and the explicit parity statements.
