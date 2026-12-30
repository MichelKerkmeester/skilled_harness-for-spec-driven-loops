# Iteration 7: New modes or bot kinds judged against the five existing modes

## Focus
Muse area 7. Candidates from iters1-6: watch/signal bot, research/hypothesis bot, exchange peer bot, judge/eval scoring bot, always-on personal agent (Life). Judged against mode-registry reality: five modes, four share backendKind bots-cli and differ by command/toolSurface allowlist; creation alone uses template-scaffold. A new mode earns its place only with distinct lifecycle verbs/toolSurface, not a new recipe topic.

## Actions Taken
Read mode-registry description/backendKind/toolSurface lines and first-run-setup recipe loader comment. Mapped each candidate to existing mode verbs.

## Findings

1. No new mode now: watch/signal bot extends scheduling (routines) plus recipe BOT.md declaring watches; scheduling already owns timer lifecycle and bots-cli backend [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:63-75] Candidate from iter2 threshold engine. Mode test: same backendKind bots-cli, verbs are schedule/watch-show under status read verbs. Gain of new mode would be branding only. Smallest build: scheduling extension (watch definitions in BOT.md, threshold state file, fired events to needs-you) + watch recipe in gallery. Effort M (engine) S (recipe slot). Risk: scheduling packet grows; revisit trigger: watch verbs need own allowlist distinct from schedule/status. Verdict: no new mode, extend+recipe. Idea only.
2. No new mode now: research/hypothesis bot extends execution plus recipe; lifecycle is queued runs, needs-you follow-up and hypothesis store, all execution surfaces [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:43-55] Candidate from iter3 miner/investigator. Execution mode already owns run/answer/channel/memory aliases. Gain of research mode today: none in backendKind (still bots-cli) and toolSurface would copy execution. Smallest build: execution extension (hypothesis.ts) + research-watch recipe pairing iter2 leads to iter3 follow-up. Effort M. Risk: research bots asking too often; cooldown from iter3 queue. Verdict: no new mode, extend+recipe. Revisit if research needs its own non-bots-cli backend (e.g. sandbox analysis runner), which iter3 finding 5 rejected for now.
3. No new mode: exchange/peer bot is execution verbs over a file queue (join/list/revoke, ask/answer), not a packet lifecycle [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:9] Candidate from iter1. Registry line 9: run/schedule/status/cloud all use bots-cli verbs. Exchange verbs fit that pattern (status already carries long verb allowlist). Gain of mode: routing confusion with cloud hand-off. Smallest build: execution/status verb group bots exchange ... in bot-exchange.ts. Effort M. Risk: peer posture escalation; iter1 same-grants guard mandatory. Verdict: no new mode. Idea only.
4. No new mode: judge/eval scoring extends status reads and fixture checks; creation only gains rubric authoring help if needed [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:83-95] Candidate from iter6. Status mode owns read verbs (runs/activity/grants/channel list in allowlist). Scoring stored per run is a read surface. Gain of eval mode: none until judge has own lifecycle (queue/worker). Smallest build: status extension showing rubricHash/score/trend; creation recipe slot for rubric BOT.md. Effort M. Risk: judge cost (iter5 cap required). Verdict: no new mode now; later if judge queue/worker becomes separate backend, that is the revisit trigger.
5. No: always-on personal agent (Life) as a bot kind/mode; turns headless BOT.md CLI model into resident service and breaks fixed rules [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/queue.ts:41-46] Rupert tick queue every 15 min with brain calls is resident-service shape. Ours fixed: bots run through operator CLI tools by hand/schedule/queue, no open port, file state. Gain is convenience of immediacy, obtainable via scheduled watch bots + channel needs-you. Smallest build: none as mode; watch recipe covers timely alerts within schedule granularity. Verdict: no. Good idea turned down in resident form; named operator choice if they want always-on.
6. Take as the mode rule: recipe-first for new bot kinds (gallery recipe loader is the only rules a recipe passes, loader/filler in scripts) [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:187-189] Ours recipe gallery exists (assets/recipes folders listed). Gain: watch/research/exchange bot kinds ship as recipes immediately, modes only when backend/toolSurface truly diverge. Smallest build: add watch-* and research-* recipes once engines land; no registry change. Effort S per recipe. Risk: recipe promises engine features not built; gate recipes on engine merge. Verdict: take. This is the smallest good way for iters1-6 capabilities.

## Ruled Out
- New watch/research/exchange/eval modes now: same bots-cli backend and copied toolSurface, branding without lifecycle gain
- Always-on Life mode: resident service conflicts fixed rules

## Dead Ends
- Mode proliferation by topic rejected; revisit triggers recorded per candidate (distinct backend, own allowlist, own worker lifecycle).

## Edge Cases
- Ambiguous input: none; operator allowed new modes, judgement is engineering not permission.
- Contradictory evidence: Operator openness to new modes vs recommendation for none now: not a contradiction, revisit triggers preserve the option with evidence.
- Missing dependencies: none
- Partial success: none

## Sources Consulted
- .skilled/skills/system-skilled-bots/mode-registry.json:5-19
- .skilled/skills/system-skilled-bots/mode-registry.json:63-75
- .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:187-189
- specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-52

## Assessment
- New information ratio: 0.75
- Questions addressed: New skill modes or bot kinds following from Rupert, judged against the five existing modes - which earn a mode vs extend vs recipe?
- Questions answered: New skill modes or bot kinds following from Rupert, judged against the five existing modes - which earn a mode vs extend vs recipe?

## Reflection
- What worked and why: Registry makes mode test mechanical: backendKind plus toolSurface, not topic novelty.
- What did not work and why: Counting Rupert agent kinds (Life/PM/Home/Otto) as modes would mislead; they are recipes/personalities on one runtime there too.
- What I would do differently: Ship engines as execution/scheduling/status extensions, recipes for kinds, modes only on backend divergence.

## Recommended Next Focus
Iteration 8: attack own findings - reopen cited lines both sides, drop already-built/planned, rank rest.
