# Iteration 5: Cost: per-feature model choice, model gateway (lens), budgets and caching

## Focus
Muse area 5. Rupert lens binding (surfaceId to LifeModel, request carries model/pinModel/intent/correlationId/runMode), miner budget (daily cap, est cost per investigation, plan by priority), budget alert thresholds, cache-aware costUsd. Versus ours: loopback credential gateway with priced caps and holds, cross-run spend window pausing bot, run-cost price table with cachedInput. Fixed rule: shared docs recommend no model/provider; BOT.md pinning by operator is allowed.

## Actions Taken
Read lens-call.ts LensRequest/bindLifeModel, miner/budget.ts Budget/planInvestigations/costUsd, budget-alert thresholds. Read our gateway.ts header, spend-window.ts header, run-cost cached pricing.

## Findings

1. Already have: loopback credential gateway pricing usage, refusing next call at cap, holds before forward so parallel calls cannot all pass [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/gateway.ts:5-20] Ours gateway header lines 5-20 (paraphrased in finding text; quote in delta). Rupert lens is a model-call binding [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/platform/lens-call.ts:37-41], different layer. Gain of copying lens transport would be negative churn. Smallest build: none. Verdict: no (already built, stronger on key custody).
2. Already have: cross-run spend window pausing bot at cap with inbox notice, fail-closed on damaged state/ledger [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:5-16] Rupert daily investigator cap [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:6-9] is single-purpose. Ours window is per-bot rolling with resume floor. Gain of Rupert form none. Verdict: no (already built).
3. Take: pre-run plan by priority and estimated cost - sort leads by priority, run only floor(remaining/est) this tick, rest overCap explicitly [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:52-58] Rupert planInvestigations. Ours spend window reacts after run records written; gateway holds react per call. Gain: a queue-draining bot with a daily cap spends on highest-priority items first instead of arrival order until cap hits mid-batch. Smallest build: spend-window/drain planning helper using declared est per bot/step, returns run/overCap lists recorded in run record. Extends execution/scheduling. Effort S. Risk: bad estimates starve work; operator sets est, overCap visible. Verdict: take. Idea only.
4. Adapt: per-surface/per-step model pin (LensRequest model+pinModel, surfaceId carried to response) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/platform/lens-call.ts:5-16] Rupert request carries model, pinModel, intent, correlationId, runMode. Ours: bot pins model (gateway model field) [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/gateway.ts:212] at run level. Gain: cheap model for classify step, stronger for decide step inside one BOT.md workflow, without shared docs recommending a provider. Smallest build: BOT.md step-level model pin validated against price table (unpriced refused when cap set), recorded per step. Extends creation/execution. Effort M. Risk: pin proliferation; limit to workflow steps. Verdict: adapt. Idea only; no provider recommendation in shared docs.
5. Already have: cache-aware pricing (cachedInput billed at cached rate, cache write as fresh input) [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/run-cost.ts:348-350] Rupert costUsd separates cacheRead/cacheWrite prices [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:12-15]. Ours priceUsage does equivalent. Gain of copying none. Verdict: no (already built).
6. Later: judge/lens evaluation calls with substrate columns and coverage divergence ignored options [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/platform/providers.ts:193-200] Rupert openJudgeClient binds lens verdicts with substrate/correlation. Ours observability iter6 covers scoring; cost angle is judge calls themselves cost money per verdict. Gain: only worth it bundled with iter6 scoring design and its own cap. Smallest build: none now; if judge shipped, give it separate budget line in spend window. Effort M. Risk: judge cost exceeds task cost. Verdict: later. Idea only.

## Ruled Out
- Replacing loopback gateway with lens client: ours stronger on key custody and caps
- Hardcoded model price tables from Rupert: ours run-cost table is the local truth

## Dead Ends
- Budget-alert GChat webhook form does not transfer (channel choice is operator config here); threshold-percentage idea already covered by spend window notice.

## Edge Cases
- Ambiguous input: none
- Contradictory evidence: none; Rupert lens and our gateway coexist conceptually (binding vs custody), findings say keep ours.
- Missing dependencies: none load-bearing
- Partial success: none

## Sources Consulted
- specs/system-skilled-bots/context/Rupert/agents/life/src/platform/lens-call.ts:5-41
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:6-15
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:52-58
- .skilled/skills/system-skilled-bots/backend/lib/gateway.ts:5-20
- .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:5-16
- .skilled/skills/system-skilled-bots/backend/lib/run-cost.ts:348-350

## Assessment
- New information ratio: 0.65
- Questions addressed: Cost: model choice per feature, model gateway (lens), budgets and caching - what transfers without recommending a provider in shared docs?
- Questions answered: Cost: model choice per feature, model gateway (lens), budgets and caching - what transfers without recommending a provider in shared docs?

## Reflection
- What worked and why: Comparing headers showed ours already exceeds Rupert on gateway/spend/cache, narrowing real gaps to planning and step pinning.
- What did not work and why: Model-policy.ts forced-tool compat is provider-specific plumbing; not a cost feature for CLI bots.
- What I would do differently: Mark already-built loudly so synthesis does not re-recommend shipped work.

## Recommended Next Focus
Iteration 6: observability - action log, engineering log, evaluation, scoring, self-checks.
