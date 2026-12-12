# Iteration 1: Current bots runtime channel surface, end to end

## Focus

Map what the bots runtime does today for messaging channels: the transports, the adapter and record contracts, intake modes, the send queue and delivery records, chat history, the roster, link and answer gate, and which bot actions a chat can trigger. End with a gap list. Interpretation: map-level coverage from the runtime library, the operator reference and the 011 parent spec. A defect-level audit of each transport is deferred to iteration 2 as planned in the strategy.

## Actions Taken

1. Read the operator reference `skilled-bot-execution/references/messaging-channels.md` in full (222 lines).
2. Read the channel contract in `runtime/lib/channel.ts`: types, adapter interface, capability matrix, descriptors, reply table.
3. Read the send queue header, constants and drain transitions in `runtime/lib/channel-queue.ts`.
4. Read the roster and link module header and exports in `runtime/lib/channel-link.ts`, the approval index header in `channel-approval.ts`, the conversation module header in `conversation.ts`, and the Telegram inbound run-start path in `channel-telegram.ts`.
5. Read the 011 parent spec's Out of Scope list and `delivery.ts` target parser.

## Findings

1. **Five transports, one adapter contract.** `ChannelName` is `terminal | telegram | slack | signal | whatsapp`, and every transport implements `ChannelAdapter` with six methods: `descriptor`, `declaredCapabilities`, `start(sink)`, `stop`, `send(intent)`, `status`. Inbound is normalised to one `ChannelInbound` record (messageId, replyToId, conversation with isGroup, sender id, text, actionId `approval-v1:<itemId>:<index>`, raw). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:23] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:40-52] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:125-132]

2. **Capability matrix: a false is a refusal, not a fallback.** Eight capability keys (`sendText, receiveText, buttons, numberedReply, groupKnown, edit, react, file`). Buttons and edit are declared only by Telegram and Slack; Signal, WhatsApp and terminal use numbered replies; `react` and `file` are false on every transport, although the intent kinds `react` and `file` exist in the contract. `checkDeclared` refuses an undeclared intent before any I/O. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:55] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:150-205] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:262-268]

3. **Per-transport descriptors.** Chunk limits are terminal 4096 code points, Telegram 4096 UTF-8 bytes, Slack 3900 code points, Signal 2000 code points, WhatsApp 4096 code points; Signal and terminal have ack policy `none`, the rest `after-seen-record`. Slack button labels are capped at 75. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:207-213] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:221]

4. **Four intake modes, all local-first, no hosted relay.** Telegram long-polls `getUpdates` after clearing any webhook (no public URL); Slack uses Socket Mode, an outbound socket (no public URL); Signal reads a local `signal-cli daemon --http 127.0.0.1:8080`; WhatsApp is the only inbound webhook, bound to `127.0.0.1:8787` and exposed through a cloudflared tunnel (named `skilled-bots` by default, quick tunnel on request). Both addresses are fixed, not configurable. Listeners outlive the terminal as launchd jobs `listen:<channel>`, plus `daemon:signal` and `tunnel:whatsapp`, held disabled until `bots enable`, restarting with at least 60 s between starts. A per-channel lease file prevents two listeners. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:28-30] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:98] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:108] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:135] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:159] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:184] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:215]

5. **Guided setup exists.** `bots channel setup <channel>` walks secrets (echo off), config, provider probe, first roster owner, launchd jobs and link, with a typed yes per brew install or job, resumable, `--check [--json]` and `--remove`. Secrets beyond one per channel are derived by fixed suffix (for example `-bot`, `-app-secret`, `-verify-token`, `-phone-number-id`), bounding a WhatsApp secret name to 48 characters. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:32] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:81-96]

6. **Durable send queue with at-most-once on uncertainty.** Every outbound message is a file in `channels/queue/` created exclusively under its idempotency key before it is sent. States move forward only: queued, sending, then delivered, failed or unknown; an uncertain send is `unknown` and never retried. Back-off is 0, 5, 25, 120, 600 seconds over 5 attempts, and a provider `retryAfterMs` is honoured when larger. A platform's later failure report (WhatsApp `statuses`) can move delivered to failed. Listeners drain their channel after every inbound turn and on a 60 s tick; `bots channel drain` drains by hand. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:4-11] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:32-48] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:889-894] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:222]

7. **Delivery targets.** A bot definition's `delivery.targets` names `desktop` or `<channel>:<address>` for the four chat channels; any other channel is recorded `not-attempted` with `channel-unsupported`. Chat channels queue their notice instead of sending inline. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:49-55] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:144-146] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:192-195]

8. **Identity: roster plus pairing code.** `operators.json` names one owner and any members; a missing or empty roster refuses every chat answer, while the terminal is the host's own authority. Linking is host-initiated: `bots channel link <channel> [--as <actor>]` prints a 6-digit code valid 5 minutes, sent from the chat; five wrong codes lock the chat for 300 seconds. `isApprover` gates answers and `mayStartFromChat` gates run starts (replies M14, M17, M24). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:4-10] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:97] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:121] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:863-876] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:66-73]

9. **Answer gate and approval index.** Every prompt sent to a chat has a file-backed index entry under a lock, so a button press or numbered reply resolves after a restart. Cross-surface races are answered (M18 already answered elsewhere, M19 being answered now). On Slack and Telegram an answered prompt is edited in place to end with `Answered <x> by <actor> from <surface>.` and its buttons removed; Signal and WhatsApp prompts stay as sent. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:4-10] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:871-872] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:893-903] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:48]

10. **What a chat can trigger today: four things.** (a) complete a link by sending the code; (b) answer a parked prompt by press or numbered reply; (c) start a run of a named bot with `@<bot id or alias> <text>`, stored first in the chat's conversation and queued as a `run` request with `source: chat`, delivery back to the same chat or thread, and answered `Received, run started.`; (d) a reset command that removes only that chat's conversation file. An unaddressed or unknown address gets `BOT_UNKNOWN_REPLY`. There is no chat verb for status, cancel, list bots, list pending items or schedule changes. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:577-647] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:82] [INFERENCE: the P5 branch in channel-telegram.ts handles only reset, unknown address and addressed run start after the answer path; Signal and WhatsApp import the same `mayStartFromChat` and `RUN_RECEIPT_REPLY` (channel-signal.ts:458-518), so the same four actions are assumed for every transport; confirm Slack and WhatsApp branches in iteration 2]

11. **Chat history.** One conversation is an append-only JSONL file; the run prompt renders the chat's newest 40 messages (`TRANSCRIPT_MAX_MESSAGES`); a Telegram forum topic or Slack thread is its own conversation and replies land in that thread. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:4-13] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:39] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:24-27] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:48]

12. **Group chats are second class.** Approvals in a group are refused (M16); group messages are dropped before pairing, so the wired group-link warning never fires today. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:46] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:109] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:870]

13. **Platform-specific constraints recorded.** WhatsApp's 24-hour customer-service window is tracked per chat from the last inbound, and a send outside it fails `whatsapp-window-closed` before any request; no template messages are sent. Signal messages arriving while the listener is stopped may be lost, and whether signal-cli buffers them is UNKNOWN in the doc. Slack has no bot typing method and WhatsApp typing would mark read, so only Telegram and Signal send typing. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:186] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:775] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:160] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:44]

14. **Explicitly deferred by the build packet.** Discord and the other tinychannels providers, a hosted relay or web UI, the WhatsApp Web linked-device client, streaming output into a chat, attachments, a per-channel approval policy beyond the roster, a shared-host roster (0770 mode), and pruning the unbounded `seen/` folder. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/011-messaging-channels/spec.md:101-106]

### Gap list

| # | Gap | Evidence | Weight (inferred) |
|---|-----|----------|-------------------|
| G1 | No channel beyond the four: no Discord, Matrix, Teams, email, SMS, iMessage, web or mobile push. `ChannelName` and `DELIVERY_CHANNELS` are closed unions, so adding one touches the contract, delivery, queue and CLI | channel.ts:23, delivery.ts:49, spec.md:102 | High |
| G2 | No attachments and no reactions on any transport despite intent kinds existing | channel.ts:55, channel.ts:153-205 | Medium |
| G3 | No streaming or progress updates; a chat sees the receipt line then the final reply only | spec.md:104, messaging-channels.md:44 | Medium |
| G4 | Chat command surface is narrow: no status, cancel, list bots, pending items, or schedule control from a chat | channel-telegram.ts:577-647 | High for two-way use |
| G5 | Group chats cannot answer approvals and group messages are dropped, so team channels are notification-only | messaging-channels.md:46,109 | Medium |
| G6 | Single-operator roster; members need host access to link; shared-host roster deferred; no per-channel or per-bot permission policy | messaging-channels.md:73, spec.md:104-105 | High for teams |
| G7 | Delivery is at-most-once on uncertainty: `unknown` is never retried and needs a manual check | channel-queue.ts:4-11, messaging-channels.md:216 | Low-Medium (deliberate) |
| G8 | Signal inbound loss while the listener is down is UNKNOWN; WhatsApp sends outside 24 h fail with no template fallback | messaging-channels.md:160,186 | Medium |
| G9 | Fixed loopback addresses (8080, 8787) and a launchd-only job model (macOS) for listeners | messaging-channels.md:98, :28 | Medium (portability) |
| G10 | `seen/` dedupe folder grows without bound | spec.md:106 | Low |
| G11 | No hosted relay: WhatsApp requires a tunnel, and nothing reaches the operator when the host sleeps | spec.md:103, messaging-channels.md:184 | Medium |

## Ruled Out

- Reading every transport module line by line this iteration: deferred to the planned iteration 2 defect pass to stay in budget.

## Dead Ends

None.

## Edge Cases

- Ambiguous input: the focus mentions a `references/` folder at the skill root; it does not exist. The reference lives at `skilled-bot-execution/references/messaging-channels.md`, which was used.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: none. Finding 10's per-transport parity is inferred from shared imports, not read for Slack and WhatsApp.

## Sources Consulted

- .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:1-222
- .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:20-213, 855-903
- .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:1-60, 889-894
- .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:1-40, 97, 121
- .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:1-30
- .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1-39
- .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:1-32, 575-660
- .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:48-58, 144-195
- specs/system-skilled-bots/003-openbot-parity-build/011-messaging-channels/spec.md:101-106

## Questions Answered

- What does the bots runtime do today for channels, intake, delivery and history, and where are its gaps? (map-level answer plus gap list G1-G11; iteration 2 will confirm defects per transport)

## Questions Remaining

- Which channels should be added next, in what order?
- How should two-way flows, identity, account linking and permissions work safely across channels?
- What delivery guarantees, rate-limit handling, rich messages, attachments and threading should the contract provide?
- Local-first versus hosted relay, and what the reference projects do.

## Assessment

- New information ratio: 0.86 (12 fully new, 2 partially new because the strategy's Known Context already named the four transports and the 011 children)
- Questions addressed: Q1
- Questions answered: Q1

## Reflection

- What worked and why: starting from the operator reference gave the full surface in one read, and the contract file confirmed it in code with exact lines.
- What did not work and why: the focus named a skill-root `references/` folder that does not exist; the file is under `skilled-bot-execution/references/`.
- What I would do differently: read the Slack and WhatsApp inbound branches directly to confirm the shared action set rather than infer it.

## Recommended Next Focus

Iteration 2: per-transport defect and parity pass over channel-slack.ts, channel-whatsapp.ts, channel-signal.ts and channel-terminal.ts inbound branches, the conformance tests (channel-conformance.vitest.ts) and the 004 channel-history-system research, testing gaps G4, G5, G7, G8 and G10 and confirming finding 10 per transport.
