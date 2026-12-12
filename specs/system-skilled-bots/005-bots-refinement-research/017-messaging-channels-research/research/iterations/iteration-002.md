# Iteration 2: Defects and limits in the five existing transports

## Focus

A defect and parity pass over the four chat transports and the terminal, scoped to delivery failure handling, retries and dead letters, idempotency, ordering, rate limits, size limits, rich messages, attachments, threading, edits, groups and retention. It starts from the iteration 1 gap list (G1-G11) and does not re-map the surface. The strategy marks "reading every transport module line by line" as BLOCKED, so this pass used targeted greps plus narrow reads of the send-error classifiers, the queue's outcome branch, the inbound branches and the conformance test list.

## Actions Taken

1. Grepped `channel-slack.ts`, `channel-signal.ts`, `channel-telegram.ts`, `channel-whatsapp.ts` and `channel-terminal.ts` for retry, rate-limit, thread, edit, group, media and seen-record handling.
2. Read each transport's send-error classifier (Telegram 809-850, Slack 885-919, WhatsApp 970-1008, Signal 700-770).
3. Read the queue's drain loop and outcome branch (`channel-queue.ts` 700-900), and grepped for prune and retention across `runtime/lib`.
4. Read the non-text inbound paths (WhatsApp 570-600, Telegram 664-690) and the Signal group branch (335-370).
5. Read the conformance suite's case list and the BOT-058 playbook scenario (`queue-unknown-not-retried.md`).

## Findings

1. **D1, P1: going offline turns every pending notice into `unknown` on Telegram, Slack and WhatsApp.** These three transports classify any thrown `fetch` as `transport-error` with `sentBeforeError: true`. That includes a DNS failure or a refused connection, which can never have reached the provider. The queue turns such an entry into `unknown` and never retries it. Only Signal tells a refused connection (`ECONNREFUSED`) apart. It returns `channel-daemon-unreachable` with `sentBeforeError: false`, which is the one entry in `DRAIN_REFUSALS`, so the entry goes back to `queued` and the pass stops. On a laptop that sleeps or loses Wi-Fi, the three cloud transports lose every queued notice to a manual check. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:828-835] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:897-899] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:986-988] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:750-757] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:480] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:874-887]

2. **D2, P1: a long message is delivered in part, and the rest is never sent.** One queue entry covers every chunk of a text. If an earlier chunk landed, any later failure (a 429 included) sets `sentBeforeError` to `landed`, so the entry goes `unknown` and the remaining chunks are never sent. The queue says so outright: "One entry covers every chunk, so a retry would send a landed chunk twice". A per-chunk cursor would fix it. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:874-878] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:840-842] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:905-907] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:992-994] [INFERENCE: a cursor of chunks already landed, stored on the entry, would make a resume after a 429 safe; the entry already stores `platformMessageIds` (channel-queue.ts:862-863)]

3. **D3, P2: only a rate limit is ever retried.** HTTP 5xx, WhatsApp's 408 and an unreadable 200 are all `sentBeforeError: true`, so they go `unknown`. Every other 4xx goes straight to `failed`. A short provider outage therefore produces `unknown` entries rather than a backed-off retry. That is consistent with the at-most-once design, but no idempotent provider path is used to make a retry safe. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:838] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:901-903] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:998-999] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:888-894]

4. **Retry budget and what failure costs.** A retryable error waits `max(BACKOFF_MS[attempts], retryAfterMs)` and gets at most 5 attempts. A failed entry that carries an approval item runs the `afterFailed` hook, which removes the approval index entry. So the prompt can then only be answered on the host, and the chat is never told the prompt is missing. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:32-35] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:888-900] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:446] [INFERENCE: no fallback-target or alternate-channel path was found in the failed branch]

5. **No dead-letter surface and no reconciliation.** `unknown` and `failed` are terminal states (their transition lists are empty), and the `unknown` log line tells the operator to check by hand. BOT-058 proves this behaviour as intended. No transport asks the provider afterwards whether an `unknown` send landed (for example Slack `conversations.history` or Telegram message ids), apart from WhatsApp's `statuses` webhook, which can only move delivered to failed. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:485-488] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:506] [SOURCE: .skilled/skills/system-skilled-bots/manual-testing-playbook/channels/queue-unknown-not-retried.md:8] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:678-679]

6. **D4, P2: messages to one chat can arrive out of order.** The drain sends every due entry in enqueue order, but an entry deferred by a back-off is simply not due. A later entry for the same chat is sent ahead of it, with no blocking at the head of a conversation's queue. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:705] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:768] [INFERENCE: from the `isDue` filter applied per entry with no per-conversation gate; not exercised by a test found in the conformance list]

7. **D5, P2 (inferred): cloud sends have no request timeout.** No send path in Telegram, Slack or WhatsApp passes an `AbortSignal`. The only `controller.signal` found is Signal's inbound event stream. A hung request holds the drain claim, and the 60 s drain tick cannot recover it while the owning process is alive. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:618] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:114] [INFERENCE: based on a negative grep for `signal:`/`AbortSignal.timeout` in the three send paths; UNKNOWN whether undici's default header timeout of about 300 s applies, so confirm with a hung-server test]

8. **Rich formatting exists only on Slack.** Slack escapes text and sends `mrkdwn` section blocks, with an actions block per row of buttons. Telegram, WhatsApp and Signal send plain text with no `parse_mode` or formatting entities, so a bot's Markdown shows up as raw symbols there. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:203] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:862-871] [INFERENCE: negative grep for `parse_mode|entities|markdown` in channel-telegram.ts, channel-whatsapp.ts and channel-signal.ts]

9. **Inbound non-text and edits are dropped without a word.** WhatsApp marks a non-text message (an image, a document or a voice note) as seen and drops it, although it still opens the 24-hour window. Telegram drops edited messages, stickers and presses with no action id. Slack drops edited messages and bot frames. The sender is never told the bot cannot read attachments, and a corrected (edited) prompt answer is ignored. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:581-591] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:668-672] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:678]

10. **Group handling differs across transports.** Signal sends a group message from a sender who has a linked direct chat to the answer path, which replies with the group refusal. A group never starts a run, and strangers are dropped in silence. Telegram and Slack drop unlinked group events, including a pairing code sent from a group. The WhatsApp transport hard-codes `isGroup: false`, so it has no group concept at all. This refines iteration 1 finding 12: Signal groups are not fully silent. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:335-370] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:489-490] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:488] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:600]

11. **Threading is uneven.** On Slack, a reply goes into the chat's thread when there is one, and otherwise under the run's first message, so one thread holds the run. Telegram threads only forum-topic messages (a plain reply in a group is not a thread). Signal and WhatsApp record `threadId: null`. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:991-993] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:683] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:912] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:486] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:520]

12. **G10 confirmed and widened: channel state is never pruned.** The only seen-marker prune is for the request queue (`pruneSeenMarkers` in event-intake). Neither channel `seen/` records nor terminal queue entries (`delivered`, `failed`, `unknown`) have a prune path, so `channels/queue/` also grows without a bound. Conversations do have `pruneConversations(olderThanDays)`. Whether a CLI verb or schedule calls it for channel conversations is UNKNOWN. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:322] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1069-1071] [INFERENCE: negative grep for queue/seen prune across runtime/lib and runtime/cli]

13. **The conformance suite tests the capability contract, not failures.** Its 41 cases cover undeclared-operation refusals (R1, R2) and one-key receipts (R3-R5) per transport and operation, plus a hardening block. No case was found for an offline send, a partial multi-chunk failure, ordering under back-off or a send timeout, so D1, D2, D4 and D5 have no test. [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/channel-conformance.vitest.ts:119-147] [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/channel-conformance.vitest.ts:187] [INFERENCE: from case names; the hardening block body was not read]

14. **Iteration 1 finding 10 confirmed for Slack and Signal.** Both have the same branches: reset removes only the chat's conversation file, an unknown address gets `BOT_UNKNOWN_REPLY`, and an addressed run start dedupes on the request key. WhatsApp reaches the same queue path (`threadId: null` at the run enqueue). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:603-651] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:466-514] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:520]

### Defect table (for the iteration 8 contract work)

| Id | Defect | Severity (inferred) | Smallest fix direction |
|----|--------|---------------------|------------------------|
| D1 | Offline or DNS failure becomes `unknown` on Telegram, Slack and WhatsApp | P1 | Classify pre-connect errors (`ENOTFOUND`, `ECONNREFUSED`, `EAI_AGAIN`) as a drain refusal, as Signal does |
| D2 | Partial multi-chunk delivery with no resume | P1 | Store a per-chunk cursor and resume after the last landed chunk |
| D3 | Only 429 retried; 5xx goes `unknown` | P2 | Keep at-most-once, but add a provider-side reconciliation for `unknown` |
| D4 | Back-off reorders messages in one chat | P2 | Block the head of each conversation's queue |
| D5 | No send timeout on cloud transports | P2 (inferred) | `AbortSignal.timeout` on every send call |
| D6 | Silent drop of attachments and edits, with no reply to the sender | P2 | Answer "attachments are not supported yet" once per chat |
| D7 | Channel queue and `seen/` never pruned | P3 | Age-based prune of terminal entries and seen records |

## Ruled Out

- Re-mapping the transport list, intake modes, roster and capability matrix: iteration 1 already covered them.
- Reading each transport file in full: the strategy marks this BLOCKED, so targeted greps were used instead.
- The terminal transport as a defect source: it has no network I/O, and only its inbound conversation shape (`isGroup: false`) was relevant [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts:421].

## Dead Ends

- The 011 `decision-record.md` holds operator process decisions (review fix order and phase order) and no channel-level delivery rationale, so it is not a source for transport limits.

## Edge Cases

- Ambiguous input: the focus asks to "read decision records". The parent decision record holds no transport rationale, so the code comments that state each rule were used instead.
- Contradictory evidence: iteration 1 said group messages are dropped before pairing. That holds for Telegram, Slack and WhatsApp, but Signal routes linked-sender group messages to the answer path (finding 10). The narrower per-transport claim stands.
- Missing dependencies: none.
- Partial success: D5 and the conversation-prune wiring rest on negative greps, marked inferred or UNKNOWN.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:664-690, 809-850
- .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:885-919, 991-993 (grep hits elsewhere)
- .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:570-600, 970-1008
- .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:330-372, 700-770
- .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:700-770, 860-900 (grep hits elsewhere)
- .skilled/skills/system-skilled-bots/runtime/tests/channel-conformance.vitest.ts:101-187
- .skilled/skills/system-skilled-bots/manual-testing-playbook/channels/queue-unknown-not-retried.md:1-60
- specs/system-skilled-bots/003-openbot-parity-build/011-messaging-channels/decision-record.md (headings)

## Questions Answered

- None fully. This pass supplies the defect evidence for "What delivery guarantees, rate-limit handling, rich messages, attachments and threading should the channel contract provide?", and the contract answer itself is planned for iteration 8.

## Questions Remaining

- Which channels should be added next (Discord, Matrix, Microsoft Teams, email, SMS, iMessage, web push, mobile push), in what order, given API shape, platform terms, cost and effort?
- How should two-way flows (answering approvals and questions, chatting with a bot, starting runs), identity and account linking, and permissions work safely across channels?
- What delivery guarantees, rate-limit handling, rich messages, attachments and threading should the channel contract provide?
- Local-first versus hosted relay: what do the reference projects (OpenBot, openhuman, tinychannels, Orca mobile and others) do, and which architecture fits Skilled bots?

## Assessment

- New information ratio: 0.89 (11 fully new, 3 partially new: findings 4, 12 and 14 extend iteration 1)
- Questions addressed: the delivery, rate-limit, rich-message, attachment and threading question (evidence only)
- Questions answered: none

## Reflection

- What worked and why: grepping for `sentBeforeError` and `retryable` led straight to each transport's error classifier. Comparing the four classifiers side by side exposed D1, because only Signal tells a refused connection apart.
- What did not work and why: the decision record held no channel-level delivery rationale, so the code comments became the only design source.
- What I would do differently: read the conformance `hardening` block body to confirm that D1, D2, D4 and D5 really have no test.

## Recommended Next Focus

Iteration 3: the reference projects' channel architectures, starting from REFERENCE-REPOS.md. Cover OpenBot, openhuman, tinychannels and Orca mobile: their transports, relay model (local versus hosted), delivery and retry semantics, and how each handles chunking, offline sends and attachments. Compare them against defects D1-D7.
