# Iteration 4: Q3 (part A) - Memory, skill proposals, chat and channels plumbing

## Focus

Q3 part A: how bots remember and forget facts, how memory and skill proposals are made and reviewed, chat conversations, and the channel adapters (send queue, approvals from chat, sender gating, retention). The terminal screen and the CLI are deferred to part B. Iterations 1 to 3 covered the definition format, the run path, the request queue, approvals and grants, so those are not repeated here.

## Actions Taken

1. Read `runtime/lib/memory.ts`: limits, append, forget and the prompt label.
2. Read the run-time memory proposal path in `runner.ts` and the confirm path in `answer.ts`, to compare what each checks.
3. Read `skill-proposal.ts`: the draft template, the secret and hidden-character checks, and the install.
4. Read the headers and retry or refusal logic of `channel-queue.ts`, `channel-approval.ts`, `channel-link.ts`, `conversation.ts`, and the refusal branch the Slack, Telegram and WhatsApp adapters share.
5. Compared sender gating with the tinychannels pairing guard, a reference repo.

## Findings

1. **P2: Memory proposals are raised without checking whether the bot's memory has room, so the operator reviews facts that cannot be confirmed.** At run time the proposal path checks the type, the length and secrets, then writes a needs-you item [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2020-2066]. It never calls `checkMemoryAppend`, which is called only from the confirm path [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:194]. On confirm, a full file (60 entries or 3600 bytes [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:25]) refuses `memory-full`, and the item stays open [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:186-197]. Memory never evicts or expires an entry, so the only way out is a manual forget [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:233-242]. Recommendation: run `checkMemoryAppend` at proposal time and record `memory-full` as a post-run cause instead of raising the item. Also show the current entry count in the review prompt. Effort S, risk low.

2. **P3 (inferred): A repeated fact raises a new review item on every run.** The idempotency check on confirm compares only the entry's source, which is the proposing run's id [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:191]. No check compares the fact text with entries already stored or with open proposals [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2029-2066]. A bot that ends every run with the same remember line therefore raises one item per run. This is inferred from reading the code, and a test that runs one bot twice with the same marker would confirm it. Recommendation: skip the proposal, and record it as observed, when the collapsed fact already matches a stored entry or an open memory-proposal item for the same bot. Effort S, risk low.

3. **P2: A confirmed skill proposal goes live with placeholder text and a host-local path.** The draft's description is the literal "Proposed from run ... Rewrite this line before the skill goes live." [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:138]. Its body embeds the absolute run folder from the user-level state root [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:126-133]. Install writes those reviewed bytes unchanged into `.skilled/skills/<name>/SKILL.md` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:103-105] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:692-733]. Nothing in the confirm step makes the rewrite happen. As a result a tracked file in the repository can carry an operator's home path and a description the advisor will route on. Recommendation: refuse confirm (`proposal-description-placeholder`) while the placeholder line is still present. Also write the run folder as a state-root-relative reference such as `bots runs show <runId>` instead of an absolute path. Effort S, risk low.

4. **P2: An installed skill lacks the metadata other Skilled skills carry, so the advisor and graph tooling cannot see it.** Other skills ship `description.json` and `graph-metadata.json` next to SKILL.md [SOURCE: .skilled/skills/sk-code/graph-metadata.json:1] [SOURCE: .skilled/skills/sk-code/description.json:1]. `skill-proposal.ts` has no reference to either file, and install writes only SKILL.md and then checks it with the bots skill loader [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:727-733]. Inferred: the new skill loads for bots, but whether the advisor routes to it or the skill-graph validator accepts it is UNKNOWN until both are run against an installed proposal. Recommendation: either keep installed proposals bots-only (install them under a bots-owned skills folder and say so in the review prompt), or generate the minimal metadata files and run the skill validator before confirm. This finding feeds Q4. Effort M, risk med.

5. **P3: Chat refusals are counted for button presses but not for messages, and each refused message gets a reply.** A refused press counts the actor through `countRefusal` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:535-541]. The counter "counts and locks no chat", and only `bots channel list` reads it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:368-394] [SOURCE: .skilled/bin/bots.cjs:1802-1803]. When a non-roster actor sends a message in a linked chat, the adapter replies M24 and records no count. The branch is the same in Slack, Telegram and WhatsApp [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:595-599] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:591] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:496]. Inferred: one stranger in a busy linked group chat gets one bot reply per message, and the operator never sees it in `channel list`. Recommendation: call `countNotApprover` on the message branch too, and reply M24 at most once per actor per cooldown window. tinychannels uses a similar bounded-attempts pattern, `MAX_PAIR_ATTEMPTS = 5` with a 300 s lockout [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/tinychannels-main/crates/tinychannels-runtime/src/security/mod.rs:15-18]. Effort S, risk low.

6. **P3: Chat transcripts are kept forever unless someone runs prune.** A conversation is an append-only file that is never rewritten [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:5-13]. `pruneConversations` exists [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1069], but its only caller is the CLI verb, documented as "a call an operator or a routine makes" [SOURCE: .skilled/bin/bots.cjs:1254-1257]. A grep found no retention setting and no automatic caller in the runtime. This is the same retention gap as iteration 3's seen markers and needs-you items. Here the files hold user chat text, so the gap is also a privacy one. Recommendation: add a `channels.conversationDays` setting (default 90) and apply it from the existing housekeeping pass, and have doctor report conversation folder size. Effort S, risk low.

7. **Confirmed strengths (no recommendation):** The send queue is durable, at most once, and moves forward only. An uncertain send becomes `unknown` and is never retried, and retries use a five-step back-off that honours the provider's retry-after [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:4-12] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:29-35] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:888-892]. A multi-chunk send that partly landed is not retried [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:875]. The approval index holds a lock for every read-modify-write [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:5-10]. Pairing codes have a per-chat lockout like tinychannels' [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:236-240]. Memory, conversations and skill proposals are all checked for secret literals [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2030-2032] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:641-642]. The memory block is labelled as untrusted data, and reserved tags are escaped in it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:37-38] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:189].

8. **P3 (accepted by design, noted only): Memory writes have two documented one-line race windows.** Two appends that race can both pass the bound and leave the file one line over it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:310-312]. An append that lands between a forget's last stat and its rename is lost [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:376-377]. Both are deliberate tradeoffs, and the bound tolerates the first. A low-priority follow-up is to re-read after the rename and re-append any line that was lost. Effort S, risk low.

## Ruled Out

- Pairing-code brute force: already bounded by per-chat lockouts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:236-240].
- At-least-once chat delivery: the queue is at most once by design, the same conclusion iteration 3 reached for request delivery.
- Memory search: with 60 entries and `remember --list` [SOURCE: .skilled/bin/bots.cjs:115], a search verb would add little.

## Dead Ends

- `rg pairing|allowlist|dmPolicy` across tinychannels and OpenBot found only pairing lockouts, which bots already has. Do not repeat it for sender gating.

## Edge Cases

- Ambiguous input: "chat sessions" was read as the per-chat conversation files (`conversation.ts`). The `bots chat` terminal verb is deferred to Q3 part B.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: none. Finding 4's advisor visibility is UNKNOWN until it is tested live.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/memory.ts
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2015-2075
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:186-225
- .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts
- .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts, channel-approval.ts, channel-link.ts, conversation.ts, channel-slack.ts, channel-telegram.ts, channel-whatsapp.ts
- .skilled/bin/bots.cjs:115, 1254-1257, 1802-1843
- tinychannels-main/crates/tinychannels-runtime/src/security/mod.rs:1-35 (reference, untrusted)

## Assessment

- New information ratio: 0.88
- Questions addressed: Q3 (part A), Q4 (one finding feeds it)
- Questions answered: none. Q3 still needs the terminal screen and the CLI.

## Reflection

- What worked and why: comparing the checks made when a proposal is raised with the checks made when it is confirmed (`runner.ts` against `answer.ts`) exposed the missing room check. Each file looks complete when read alone.
- What did not work and why: the reference repos' channel code is Rust and centres on pairing, which bots already covers, so it gave only confirmation of existing behaviour.
- What I would do differently: test finding 4 directly by checking whether the advisor's index build reads skills that have no `graph-metadata.json`.

## Questions Answered

None fully. Q3 part A is covered, and part B (the terminal screen and the CLI) remains.

## Questions Remaining

Q1 to Q5 stay open. Q3 needs part B.

## Recommended Next Focus

Q3 (part B): the terminal screen (`bots-tui`, `channel-terminal.ts`, `ui-window.ts`) and the `bots` CLI surface. Cover verb consistency, `--json` coverage, exit codes, help text, and whether the screen prunes needs-you items, which iteration 3 left open. Then Q4, starting with whether the advisor sees a skill installed from a proposal.
