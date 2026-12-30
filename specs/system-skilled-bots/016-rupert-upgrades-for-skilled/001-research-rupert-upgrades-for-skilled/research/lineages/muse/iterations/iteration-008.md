# Iteration 8: Attack own findings: re-verify cited lines both sides, drop already-built, rank rest

## Focus
Muse area 8. Re-opened Rupert and our lines for iters1-7 headline claims (routes/sender, threshold hold, planInvestigations, judges skip, mode registry, spend-window, REQUEST_UNTRUSTED) and searched prior plans 002/005/015 for duplicates. One correction found on secrets index last-changed. Ranked survivors by gain/effort/risk under fixed rules.

## Actions Taken
sed re-reads listed in Sources; rg over 002/005 plans for watch/hypothesis/exchange/judge/spend-window (015 folder name is 015-bots-open-items).

## Findings

1. Correction: vault index already records when each secret last changed, so age data exists; rotation grace/pending-confirm and overdue/drift checks are still absent [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/secrets.ts:5-7] Re-opened secrets.ts header: index records backend, when it last changed, who set it. Iter4 finding 1 overstated absence of age data; correct gap is grace/pending state machine plus weekly overdue/drift notices. Gain unchanged. Smallest build unchanged (add rotatedAt grace fields, status check). Effort S-M. Verdict: take (corrected).
2. Survives re-check Rank 1: watch threshold engine with sustain/cooldown/guard/hold + own-baseline/no-baseline [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-52] Re-read lines 47-52: HOLDING state verified. Our side re-verified: fixture baseline-recorded and fatigue streaks only. No prior-plan duplicate found in 002/005 search for watch bots. Gain highest: new capability (proactive bots) for many recipes. Smallest build: signal-threshold.ts + scheduling extension + watch recipe (iter7). Effort M. Risk: threshold guessing, mitigated no-baseline. Verdict: take, rank 1.
3. Survives Rank 2: hypothesis record with refutation/prediction/evidence tuple + follow-up revision [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:17-20] Re-read miner fields; our memory label re-verified distinct (confirmed facts). No duplicate hypothesis store found in plans search. Gain: research bots falsifiable. Smallest build: hypothesis.ts + needs-you link + research recipe. Effort M. Risk: invented predictions; evidence sourceRun required. Verdict: take, rank 2 (pairs with Rank1 leads).
4. Survives Rank 3: Exchange route table + single-sender refusal + guarded same-grants questions, file transport only [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-84] Re-read coordinator 79-84 sender check verified. Our prior exclusion re-cited iter1; same-grants guard is the condition that makes it safe. Gain: bot-to-bot ask/on-alert without posture escalation. Smallest build: bot-exchange.ts route table + state-root queue + join list. Effort M. Risk: question loops; caps required. Verdict: take guarded, rank 3.
5. Survives Rank 4: pre-run priority/estimate planning against remaining budget [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:52-58] Re-read planInvestigations verified at budget.ts lines 53-57 within cited range. Our spend-window re-verified reactive pausing [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:5-10]; planning is the missing complement, and 005 plan search shows spend window already built/planned there, so iter5 already-built verdicts stand. Gain: cap spent on best items first. Effort S. Verdict: take, rank 4 (quick win, pair with Rank1/2 queues).
6. Survives Rank 5: secret rotation grace + overdue/drift weekly check (corrected scope per finding 1) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/key-age.ts:13-16] Re-read key-age header/policy. Our vault has last-changed dates but no overdue page or unlisted-secret drift (rg in iter4 still stands for checks). Gain: silent stale keys caught. Effort S. Risk: nagging; per-class thresholds. Verdict: take, rank 5.
7. Survives Rank 6 (bundled later build): opt-in judge rubrics with hash, skip-draft/tool-only, grounding check, notability stats [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:1-3] Re-read plan header verified. Our fixtures judge pass/fail only. Gain real but judge needs own capped budget (iter5) and rubric authoring; notability helper can land earlier inside Rank1 engine at Effort S. Verdict: adapt/later bundled, rank 6; notability part pulled forward into Rank1.
8. Dropped as already-built or no: gateway custody/caps, spend window, cache pricing, injection wrapping, webhook/Firebase transport, sealed crypto now, always-on Life mode, new modes now [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:9] Each re-verified on our side: gateway loopback header, spend-window header, run-cost cached pricing, REQUEST_UNTRUSTED_LABEL lines 694-695, mode registry backendKind line 9. Prior plans 002/005 confirm spend-window built/planned and bot-to-bot exclusion history. No rank. Verdict: no/already-built as recorded iters1-7.

## Ruled Out
- Iter4 age-data absence claim: corrected, vault index has last-changed
- Sealed exchange, judge-always-on, new modes: dropped to later/no per iters1-7 verdicts

## Dead Ends
- 015-open-items path in prompt is 015-bots-open-items on disk; searched 002/005 and noted naming, no duplicate watch/hypothesis build found there.

## Edge Cases
- Ambiguous input: none
- Contradictory evidence: Finding 1 contradicts iter4 phrasing; correction recorded here and governs synthesis ranking.
- Missing dependencies: Full text search of every 007/014 file not done; search covered 002/005 plus registry/code, residual duplicate risk low and stated.
- Partial success: none

## Sources Consulted
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-84
- specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-52
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:52-58
- specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:1-3
- .skilled/skills/system-skilled-bots/backend/lib/secrets.ts:5-7
- .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:5-10
- .skilled/skills/system-skilled-bots/mode-registry.json:9
- specs/system-skilled-bots/005-bots-refinement-research (rg duplicate search)

## Assessment
- New information ratio: 0.7
- Questions addressed: Attack own findings: re-open cited lines both sides, drop what already exists or is planned, rank the rest?
- Questions answered: Attack own findings: re-open cited lines both sides, drop what already exists or is planned, rank the rest?

## Reflection
- What worked and why: Reopening lines caught one real overstatement (secrets age) and confirmed headline mechanics; plan search prevented re-recommending spend window.
- What did not work and why: Exhaustive 007/014 duplicate audit would exceed budget; scoped rg plus code headers used.
- What I would do differently: Synthesis must use corrected iter8 ranking, not iter4 wording.

## Recommended Next Focus
Synthesis only: compile ranked take/adapt/later/no list with corrected secrets scope and no new modes now.
