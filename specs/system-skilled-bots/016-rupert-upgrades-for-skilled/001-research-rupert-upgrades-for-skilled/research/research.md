# Research: what Skilled Bots can take from Rupert

Fifteen rounds by two workers, then one check by the lead. Muse Ember took 8 rounds and DeepSeek Flash took 7. Rupert was read at commit fc78a8f123f, in a folder that git ignores.

## 1. Summary

Rupert is a set of always-on personal agents on Firebase. Its server shape does not fit our bots. Ten of its ideas do, and none of them needs a database, an open port or a new skill mode.

The three with the most value:

1. **Watches.** A bot that looks at a number or a state and speaks up only when something stays wrong. A quiet check costs no model call.
2. **Forgotten promises.** A ready-made bot that reads mail or chat exports and names what somebody promised and nobody did.
3. **Findings that can be proven wrong.** A research bot writes what would refute its claim and when to look again, and it comes back on that date.

The lead changed one thing in the design of the workers. A watch needs no change to the scheduler, because every bot can already declare a `precheck` command that runs first and skips the run when there is nothing to do [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:507-520].

## 2. Scope, method and evidence rules

- Each worker had its own areas and a last round that attacked its own findings.
- Read means a line was opened. Inferred means it was not, and the text says so.
- The merge tool marks all 85 raw findings as weak, because it can only compare quotes. Of the citations, 54 did not match word for word. Flash opened its mismatches again and reported comment marks, wrapped lines, two shortened quotes and two wrong line numbers.
- The lead opened the Rupert side and our side of ranks 1 to 10 and searched all packets of the track for earlier plans. Where the lead did not open a line, section Non-Claims says so.
- Nothing of Rupert was run.

## 3. Ranked recommendations

| Rank | Idea | Kind of build | Effort | Verdict |
|------|------|---------------|--------|---------|
| 1 | Watches that speak up only when it lasts | one verb used as a precheck, one recipe | M | take |
| 2 | Forgotten promises in mail or chat exports | recipe only | S | take |
| 3 | Findings with a refutation, a date and a return visit | one record file, one recipe | M | take |
| 4 | Quiet hours and no repeat of the same notice | delivery setting | M | adapt |
| 5 | A one-command demo with invented data | one script, two recipes | M | adapt |
| 6 | Tickets proposed from meeting notes | proposal record, one verb | M | adapt |
| 7 | Catch up after a long ClickUp outage | poll option | S to M | adapt |
| 8 | A server update that goes back by itself | host update path | M | adapt |
| 9 | A notice for old secrets | readiness row | S | take |
| 10 | Spend what is left on the most important items | queue field | S | take |

## 4. Rank 1: watches

- **Rupert.** A rule holds a data point, a value to fire on and a value to clear on. It moves through armed, sustaining, firing and cooling. A missing reading keeps the state as it is instead of clearing it [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:40-120]. A reading is compared with the own past of that number, and with fewer than ten past values it says so [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/notability.ts:28-35].
- **Ours.** A precheck can skip a run by a non-zero exit or by printing `[SILENT]` [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:507-520]. Each operator has to write the logic for lasting, cooling and missing values alone. A search for quiet, cooldown and threshold words in the backend finds only the reply limit for strangers.
- **Gain.** The bot tells you that the failure rate stayed high for half an hour, once, and not each fifteen minutes.
- **Smallest build.** A read verb such as `bots watch check <rule file>`, used as a precheck. It takes one JSON reading from a command of the operator, keeps its state file under the state root and prints `[SILENT]` unless the rule fires. One recipe shows it.
- **Risk.** A schedule has a floor of 15 minutes, so a watch is no alarm for seconds. Limits are guesses at first, so the recipe starts by recording only.

## 5. Rank 2: forgotten promises

- **Rupert.** A sweep takes client threads with no linked ticket after a grace time and asks for one verdict: a promise dropped, a request buried or nothing. The exact sentence is the evidence. It never flags thanks, answered questions or plain unread mail [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/prompts.ts:57-83] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/detectors/followthrough.ts:44-60].
- **Ours.** Nothing reads mail or chats for this. The mail channel answers questions only and by design starts no run [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-email.ts:15].
- **Gain.** You see what was promised in writing and not done before the client does.
- **Smallest build.** A recipe that reads exported threads from one folder and writes one item for each hit with its sentence. No login to a mailbox.
- **Risk.** Until a mailbox is connected, somebody has to export. Client text goes to the model of the operator, so the recipe has to say that.

## 6. Rank 3: findings that can be proven wrong

- **Rupert.** An insight must carry its confounders, what would refute it and a prediction with a date and a measure [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:17-20]. Each number must come from code that ran in that session [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:46-48]. A follow-up revises the finding and keeps open questions [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/investigate.ts:97-105]. The shopping planner grades itself on past weeks, using only what was known before each date, and says that the weeks overlap [SOURCE: specs/system-skilled-bots/context/Rupert/agents/home/analysis/weekly_needs.py:173-197].
- **Ours.** Memory holds facts that an operator confirmed [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/memory.ts:33-38]. Fixtures check that a bot behaves as before, not that its claims came true [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts:5].
- **Gain.** You learn how often a planning or research bot is right before you trust it.
- **Smallest build.** One claims file per bot under the state root with claim, evidence, refutation, due date and outcome. A precheck finds claims that are due and the recipe judges them. The replay over old data is a second step.
- **Risk.** A model can invent a weak prediction. A claim without a run behind its numbers is refused.

## 7. Ranks 4 to 7

**Rank 4, quiet hours and no repeats.** Rupert holds back a second push on the same subject for a time and lets urgent ones pass [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/comms/delivery-gate.ts:33-70]. Its quiet hours are a setting that no code acts on [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/self/features/otto.md:84], so only the idea counts. Our delivery stops the same entry from going twice, not the same news from two runs [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/delivery.ts:7-10]. Build one quiet window and one repeat window. Questions, approvals and failed runs always pass. A held notice waits and is never dropped.

**Rank 5, the demo.** `npm run demo` names each missing program at once with where to get it and starts on invented data [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/demo.cjs:14-46]. What an agent sends is recorded and goes nowhere [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/world.cjs:1-3]. Our setup leads to a first bot and does not run it [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:1563]. Build one script with its own temporary state root, invented files and an outbox file, shown in `bots ui`. The public repository gains most from it.

**Rank 6, tickets from meeting notes.** Rupert compares titles in one normal form with the open tickets and holds a claim on a title, so a double push makes one ticket [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/transcript/duplicate-guard.ts:6-60]. We read ClickUp and never write tickets from notes. Our reviewed proposals already have the right shape [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/skill-proposal.ts:5]. Each ticket needs a yes, and the call to ClickUp runs outside the bot.

**Rank 7, catching up.** Rupert limits a catch-up by age and count, gives a reason for each skipped task and can show the result without acting [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:33-105]. With 5,000 or more changed tasks our poll queues nothing, and each later pass stops the same way until the operator deletes a file by hand [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:3216] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts:483-484]. The missed entries are then lost. It is a real gap and a rare one.

## 8. Ranks 8 to 10

**Rank 8, an update that goes back by itself.** Rupert starts a 180-second timer that restores the old files. The timer is stopped only when the new file is in place, the heartbeat moves and no warnings were logged [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/ops/make-stdin-installer.py:15-24] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/ops/make-stdin-installer.py:133-155]. We have a tested way back that a person starts. The timer has to stay off while a backup or a planned stop runs.

**Rank 9, old secrets.** Rupert pages when a key is older than its limit or not on the list [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/key-age.ts:13-16] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/credential-age.ts:28-33]. Our vault index already holds the date of the last change and never a value [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/secrets.ts:108-114]. Only the check is missing.

**Rank 10, the most important first.** Rupert sorts by priority and runs what the rest of the budget covers [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:52-57]. Our spend window pauses a bot after the money is gone [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:5-16] and the queue knows no priority. It is worth building only for a bot with a budget and a long queue.

## 9. New skill modes

None is needed now. The operator allowed new modes, so both workers and the lead looked for one. Watches, demo, claims and tickets all run through the same command line program as the modes of today, and a mode adds a route and no ability. A mode is worth it when something has its own backend and its own life cycle, as cloud jobs had [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:9]. A real exchange between bots on several machines would reach that point.

## 10. Choices for the operator

1. **Bots that ask each other.** Rupert names one allowed sender for each message type [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-87]. We left a hand-off between bots out on purpose [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:111]. It could work with files, a fixed list of who may ask whom and the rights of the weaker bot. The lead advises to wait until two real bots need it.
2. **A pretend model for the demo.** It makes the demo free and usable without a login. It bends the rule that bots run through the own AI tools of the operator. The lead advises yes, for the demo only, with each answer marked as scripted.
3. **Chats that are not kept.** Good for client data, at the price of the record.

## 11. Smaller finds

- A list of tests that may be skipped, so a new skip fails the check. Effort S.
- A weekly run of the whole suite on a clean machine. Effort S.
- One written contract for the status document that the backend and the app both read. Effort M. A schema for BOT.md was dropped earlier because nothing used it, and here two programs read the same document.
- A mark on each setup step that says whether it stops every bot or one feature. Effort S.
- A draft that waited longer than a day asks again. Effort S.

## Eliminated Alternatives

| Idea | Why not |
|------|---------|
| Rupert's server parts: Firebase, webhooks between agents, the tablet gateway | they need a database service or an open port |
| Sending mail without a yes | approvals stay |
| Buttons on the push notice itself | decided against in 005, the notice holds a title and a link only |
| A native Android app, the tablet simulator, tablet setup | no counterpart here |
| Notice text on the lock screen | ours is stricter on purpose |
| Backup, upgrade drill, daily tool updates | done in 014 |
| Spend caps, cache prices, retry, quarantine, no double requests, marks on untrusted text | we have them |
| Rotating keys with a grace time | there is no key exchange between bots, so nothing uses it |
| Sealed secrets between agents | only with an exchange over machines |
| Blocking redirects in recipes | the outbound allowlist covers most of it |

## Divergence Map

Both workers used all their rounds and neither pivoted. No Council ran. Saturated: server design, push, backup and retry. Remaining frontier: a mailbox connection, speech, calendar slots and scoring answers with a second model.

## Supported Claims

All are rated weak by the merge tool. The lead opened the lines named here.

- Rupert's watch logic holds its state on a missing value (Muse 2 and 8) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-54].
- A precheck can keep a quiet bot from calling a model (lead) [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:507-520].
- The promise audit asks for the exact sentence (Flash 1) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/prompts.ts:76-83].
- Our ClickUp poll stays stopped after a very large backlog (Flash 6, checked by the lead) [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:3216].
- The restore timer is stopped only on proof (Flash 3) [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/ops/make-stdin-installer.py:133-155].
- Our vault index holds the date of the last change (Muse 8, checked by the lead) [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/secrets.ts:108-114].
- The priority rule cuts by the remaining budget (Muse 5) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:52-57].

## Non-Claims

- Nothing was built or run, so no effort and no gain is measured.
- The runs stopped at their round limit. That does not show that Rupert holds nothing more.
- Rupert's own results are unknown. Its quiet hours prove that a named feature can be empty.
- The search for earlier plans went by words. A plan in other words can be missed.
- The lead did not open the lines behind section 11, except the earlier decision on the BOT.md schema.
- 54 citations did not match word for word in the merge check.

## 12. Open Questions

- Which mail or chat tool should the promise bot read first?
- Which number should the first watch look at?
- The three choices in section 10.

## 13. Build order

1. Watches and calm notices: ranks 1, 4 and 9.
2. Ready-made bots for promises, checkable findings and tickets: ranks 2, 3 and 6.
3. The demo: rank 5.
4. Upkeep of the host and the queue: ranks 7, 8 and 10.

The first two pay off for daily use. The third fits before the first public release.

## 14. Copying code

Every build above takes an idea and no code. If code is copied, the Apache-2.0 notice of Rupert goes with it [SOURCE: specs/system-skilled-bots/context/Rupert/NOTICE:1-4].

## 15. Risks

- Several of these add notices. Quiet hours should land with watches, not after them.
- Recipes that read client text need a clear line on what the model sees.
- Each new verb adds to a large command surface. Ranks 7 to 10 should extend verbs that exist.

## 16. Corrections

- Muse said our secrets have no dates. They do, and Muse corrected it in its last round.
- Muse wanted a change to the scheduler for watches. A precheck is enough.
- Flash proposed buttons on push notices and dropped them in its last round.
- Muse searched 007 and 014 only in part. The lead searched them by words and found no plan for ranks 1, 2, 3, 9 and 10.

## 17. References

- Worker reports: `lineages/muse/research.md` and `lineages/flash/research.md`
- Files read: `resource-map.md`
- Origin of each finding: `fanout-attribution.md`

## Convergence Report

- Stop reason: maxIterationsReached in both lineages (`stopPolicy: max-iterations`).
- Total iterations: 15 (Muse 8, Flash 7).
- Questions answered: 15 of 15, where each round had one assigned area. An answered area was worked through once and is not exhausted.
- Remaining questions: none of the assigned areas. Section 12 holds the ones for the operator.
- Last 3 iteration summaries: Muse 8 opened its own findings again and ranked them. Flash 6 compared tests, retries, queues and schedules. Flash 7 opened its own findings again and ranked them.
- Convergence threshold: 0.05, telemetry only under the stop policy.
- Divergence summary: no divergent pivots recorded.
