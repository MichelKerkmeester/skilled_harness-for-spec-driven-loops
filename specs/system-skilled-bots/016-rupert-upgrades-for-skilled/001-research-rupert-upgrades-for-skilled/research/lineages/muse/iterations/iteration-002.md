# Iteration 2: Life signals: anomaly detection, baselines and speak-or-stay-quiet deciding

## Focus
Muse area 2. Rupert Life signals threshold engine (armed/sustaining/firing/cooling, sustain, cooldown, guard, hold-on-missing), per-signal baselines (HRV 7d/30d, day-load median/p90/no-baseline), miner leads ranking, versus our bots: fixture baselines and fatigue streaks but no general numeric signal monitor for bot inputs/outputs.

## Actions Taken
Read threshold.ts states, registry HRV baseline description, day-load types, leads RANK/INVESTIGATE/MIN_HISTORY. Searched our backend for baseline/anomaly/fatigue.

## Findings

1. Take: threshold state machine armed-sustaining-firing-cooling with sustainMinutes, cooldown, guard datapoint, and HOLDING state when datapoint absent (no reset) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-52] Rupert code above. Ours: fixture baseline pairing exists [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts:610-613] and fatigue streaks [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/routine-state.ts:480-488], but no general sustain/cooldown numeric monitor. Gain: a watch bot can alert once on sustained breach, not every poll, and missing data does not reset it. Smallest build: backend/lib/signal-threshold.ts pure engine + state file under state root per bot watch definition in BOT.md; extends scheduling/execution, recipe BOT.md can declare watches. Effort M. Risk: alert fatigue if thresholds guessed. Verdict: take. Idea only; adapt state names, no Firestore timestamps copy.
2. Take: own-baseline comparison (HRV vs own 7-day and 30-day baselines, never intraday spot) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/registry.ts:43] Rupert registry description. Ours: result-ledger notes no comparison baseline for a bot result [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/result-ledger.ts:154] (line checked via rg). Gain: watch bots judge values against their own history (run duration, cost, error count, inbox size) not fixed universal cutoffs. Smallest build: baseline window (7d/30d counts) in signal-threshold.ts, require MIN_HISTORY points before firing else record only. Extends status/scheduling. Effort M. Risk: short history false alarms; mitigated by no-baseline state. Verdict: take. Idea only.
3. Take: explicit no-baseline level (median/p90/days per level, no-baseline when insufficient history) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/day-load.ts:9-10] Rupert day-load Level {median,p90,days} and PmLevel includes no-baseline. Ours: fixture baseline-recorded verdict is closest analogue [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts:613]. Gain: operator sees why a watch stayed quiet early instead of false confidence. Smallest build: status row for watch bots shows n, median, p90, level incl no-baseline. Extends status mode only. Effort S. Risk: none material. Verdict: take. Idea only.
4. Adapt: leads ranked by kind priority, only threshold/record/near/etc investigate=true, bookkeeping rules excluded [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/leads.ts:20-30] Rupert RANK threshold 14 down to data-gap 1, INVESTIGATE map, BOOKKEEPING_RULES excluded. Ours: needs-you items exist [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/status.ts:149-154] but no lead ranking across watch findings. Gain: when many watches fire, operator inbox ordered by severity not arrival. Smallest build: priority field on threshold fired events feeding inbox sort; bookkeeping kinds suppressed from investigate queue. Extends execution/status. Effort S. Risk: ranking hides low kinds; keep full list in activity. Verdict: adapt. Idea only.
5. No: health/environment signal registry content (HRV, solar, sleep adapters) as a shipped Skilled Bots feature [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/registry.ts:39-44] Rupert registry is personal-health specific. Ours bots are operator task bots; fixed rules keep scope to bot operations. Gain would be recipe-level only if operator writes a health BOT.md using threshold engine above. Smallest build: none shipped; recipe example only. Effort S if recipe. Risk: privacy/health data handling. Verdict: no as built-in mode/feature; later as recipe example. Good idea turned down in shipped form.

## Ruled Out
- Fixed universal thresholds for all bots: own-baseline beats it and avoids guessed cutoffs
- Chatty per-poll alerts: sustain+cooldown explicitly prevents this

## Dead Ends
- Gatekeeper interruptThreshold search in life/src returned no .ts hits in this pass; treat speak-quiet decision as threshold+cooldown+fatigue, not a separate gatekeeper module here. Recorded, not inferred further.

## Edge Cases
- Ambiguous input: none
- Contradictory evidence: none; fixture baseline is a different domain (regression samples) from numeric watch baselines, so finding 2 is adapt not duplicate.
- Missing dependencies: Gatekeeper/SNR module not located by rg in life/src *.ts this iteration; not load-bearing for findings 1-4.
- Partial success: none

## Sources Consulted
- specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-52
- specs/system-skilled-bots/context/Rupert/agents/life/src/signals/registry.ts:39-44
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/day-load.ts:9-10
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/leads.ts:20-30
- .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts:610-613
- .skilled/skills/system-skilled-bots/backend/lib/routine-state.ts:480-488
- .skilled/skills/system-skilled-bots/backend/lib/status.ts:149-154

## Assessment
- New information ratio: 0.9
- Questions addressed: Life signals: anomaly detection, baselines and speak-or-stay-quiet deciding - what transfers?
- Questions answered: Life signals: anomaly detection, baselines and speak-or-stay-quiet deciding - what transfers?

## Reflection
- What worked and why: Threshold engine states and sustain/cooldown are explicit in code and map cleanly to watch bots; own-baseline and no-baseline are named types, not README claims.
- What did not work and why: Gatekeeper interrupt search missed; documented as missing dependency rather than describing it from README.
- What I would do differently: Keep speak-quiet as engine state + cooldown + fatigue streak, all file-state based.

## Recommended Next Focus
Iteration 3: Life brain research programs, briefs, confidence, hypothesis follow-up and memory.
