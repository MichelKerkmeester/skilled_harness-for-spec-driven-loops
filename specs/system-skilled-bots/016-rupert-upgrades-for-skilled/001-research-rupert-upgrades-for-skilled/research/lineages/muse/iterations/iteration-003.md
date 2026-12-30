# Iteration 3: Life brain: research programs, briefs, confidence, hypothesis follow-up and memory

## Focus
Muse area 3. Rupert miner insight contract (claim, evidence method/n/effect/uncertainty/code_turn, robustness, confounders, refutation, prediction horizon/metric, confidence), investigator follow-up (prior finding carried forward, operator answer revises finding, commit not question), queue lanes/cooldown, versus our memory files (operator-confirmed bounded lines, untrusted label) and needs-you/activity.

## Actions Taken
Read miner.ts MinedInsight/record_insight schema, investigate.ts finish/follow-up/prior, queue.ts TickConfig/cooldown. Read our memory.ts limits/label.

## Findings

1. Take: structured insight/hypothesis record with refutation and prediction (statement, horizon, metric) required, not free-text findings [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:17-20] Rupert MinedInsight fields incl robustness/confounders/refutation/prediction/confidence. Ours memory is operator-confirmed fact lines [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/memory.ts:34-38], no hypothesis record with falsifier. Gain: a research/watch bot must say what would prove it wrong and when to check, so stale claims die visibly. Smallest build: backend/lib/hypothesis.ts JSONL under state root per bot (claim, evidence refs, refutation, prediction, confidence, status open/confirmed/refuted/expired); recipe BOT.md declares it. Extends execution, no new mode yet (see iter7). Effort M. Risk: bots inventing predictions; require evidence code/run ref. Verdict: take. Idea only.
2. Take: evidence must carry method, n, effect, uncertainty and code_turn (number from code actually run this session) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:46-48] Rupert record_insight description: Every number must come from code you ran this session. Ours: result/fixture records exist but no per-claim evidence tuple for research bots. Gain: briefs stop asserting numbers a model recalled. Smallest build: hypothesis.ts requires evidence {method,n,effect,uncertainty,sourceRunId}; status read shows it. Extends execution. Effort S once hypothesis exists. Risk: n/effect gaming; keep source run link mandatory. Verdict: take. Idea only.
3. Take: follow-up closes loop - prior finding plus operator answer, revise finding, say what changed and keep open questions alive [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/investigate.ts:97-105] Rupert investigatorSystem follow/prior blocks: check what answer explains, revise, carry open questions forward rather than dropping. Ours: conversation thread exists [inferred from conversation.ts rg] but no hypothesis follow-up revision record. Gain: operator answers actually settle or revise research instead of vanishing into chat. Smallest build: needs-you question linked to hypothesis id; answer appends revision row (explains/still open), never rewrites prior. Extends execution + needs-you. Effort M. Risk: question spam; use iter2 cooldown/ranking. Verdict: take. Idea only.
4. Adapt: queue with expiry, max items/brain calls per tick, delivery cooldown routing re-announcements to brief not push [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/queue.ts:41-46] Rupert TickConfig deliveryCooldownMinutes comment at line 41 and DEFAULT_CONFIG below. Ours: request queue and needs-you exist, fatigue/cooldown analogues in routine-state, but no brief-vs-push routing for research findings. Gain: low findings batch into a daily brief file instead of interrupting. Smallest build: brief-outbox.jsonl per identity, severity/cooldown decides push (needs-you) vs brief; daily digest bot reads it. Extends scheduling. Effort M. Risk: brief becomes junk drawer; expiry required. Verdict: adapt. Idea only, no Firestore queue copy.
5. No: miner running unrestricted python/sandbox analysis as shipped bot capability [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:28-33] Rupert miner run_python tool preloads pandas/scipy sandbox. Ours fixed rules: approvals/sandboxes stay, bots run via operator CLI with own posture; a shipped auto-python miner would widen posture. Gain is real for a research bot but smallest safe form is operator-approved recipe where BOT.md names exact script path and run posture, not dynamic code generation. Verdict: no as shipped miner; later as reviewed recipe only. Good idea turned down in unrestricted form.

## Ruled Out
- Free-text brief as memory: loses refutation/prediction/expiry
- Unrestricted miner python: posture risk, recipe-only instead

## Dead Ends
- Brief-delivery Firestore specifics do not transfer; file outbox analogue in finding 4 is the transferable part.

## Edge Cases
- Ambiguous input: none
- Contradictory evidence: none; memory (confirmed facts) and hypothesis (falsifiable claims) are distinct stores, not competing.
- Missing dependencies: none load-bearing
- Partial success: none

## Sources Consulted
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:17-20
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:44-48
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/investigate.ts:97-105
- specs/system-skilled-bots/context/Rupert/agents/life/src/brain/queue.ts:38-46
- .skilled/skills/system-skilled-bots/backend/lib/memory.ts:24-38

## Assessment
- New information ratio: 0.8
- Questions addressed: Life brain: research programs, briefs, confidence statements, hypothesis follow-up and memory - what transfers?
- Questions answered: Life brain: research programs, briefs, confidence statements, hypothesis follow-up and memory - what transfers?

## Reflection
- What worked and why: Miner schema and investigator follow-up prompts are explicit contracts in code, easily mapped to file records.
- What did not work and why: Summaries/brief-delivery Firestore flow adds little beyond queue cooldown; focused queue.ts instead.
- What I would do differently: Keep hypothesis store separate from memory store; never merge confirmed facts with falsifiable claims.

## Recommended Next Focus
Iteration 4: security - rotating keys, prompt injection, scopes, tool permission, private extensions, egress.
