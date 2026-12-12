# Research: Messaging channels for system-skilled-bots

Re-synthesis of the ten-iteration `/deep:research` run, written 2026-12-12 from the same evidence by an independent synthesizer (Opus, xhigh effort). The loop's own synthesis is kept unchanged in `research.v1.md`. Iteration narratives are under `iterations/`; this file is the canonical record.

## 1. Executive Summary

The bots runtime already has a sound local-first channel layer. The best next work is still not a new channel: it is making the queue behave when the laptop sleeps, loses Wi-Fi or sends a long message.

1. Today a laptop waking up turns every queued Telegram, Slack and WhatsApp notice into `unknown`, which nobody retries. The Signal transport already contains the fix, so the repair is a small port.
2. Next, space out sends per chat and keep each chat's messages in order. Then let a long message resume from the part that failed.
3. Before adding any channel that proves its sender weakly (email, ntfy answers, SMS, iMessage), let each channel declare what it may do: answer a prompt, start a run, or chat.
4. Then fix the case where a prompt sent to two chats shows working buttons in the second chat that do nothing.
5. New reach in this order: Discord (same trust level as Telegram and Slack, so no new policy work), then ntfy for the phone, then email. Matrix, iMessage and web push come later, and Teams and SMS last.
6. Stay local-first. Keep the named cloudflared tunnel, and build a self-hosted relay only when a second webhook-only channel arrives.

Seven points in the loop's synthesis did not hold when re-checked. They are corrected in "Changed from v1".

## 2. Research Question and Scope

Topic: what exists today in the bots runtime for channels, intake, delivery and history; which channels to add next and how; two-way flows; identity and account linking; security and permissions; rate limits and delivery guarantees; rich messages, attachments and threading; local-first versus hosted relays; and what the reference projects do. Output: ranked, evidence-backed recommendations with architecture sketches, effort and risk.

Out of scope: changing bots code, and building or running anything from a reference repository.

## 3. Answer Overview

| Key question | Answer in short | Section |
|---|---|---|
| What exists today and where are the gaps? | Five transports, local-first intake, an at-most-once queue, a roster with sender-bound pairing, four chat actions. Gaps G1-G11, defects D1-D8 | 5, 6 |
| Which channels next, in what order? | Discord, then ntfy, then email; Matrix, iMessage and web push later; Teams and SMS last | 8, 11 |
| How should two-way flows, identity and permissions work? | A per-channel verb policy (answer, start, chat) by trust tier first, then prompts held by several chats with opt-in escalation under the existing roster check and per-item lock | 9, 11 |
| What should the channel contract guarantee? | Keep at-most-once. Earn retries per adapter: a pre-connect allowlist, pacing, a per-part cursor, a code-based retry classifier, idempotent send where the provider supports it | 10, 11 |
| Local-first or hosted relay? | Local-first. Named tunnel now; a self-hosted outbound relay when a second webhook-only channel lands; no vendor relay | 7, 10a |

## 4. Method and Evidence Limits

The loop ran ten iterations, one focus each: runtime map; transport defects; OpenBot and tinychannels; openhuman and Orca; Discord, Matrix and Teams; email, SMS, iMessage and push; two-way flows and identity; the delivery contract; relay architecture; ranking and challenge.

This re-synthesis read all ten iterations, the state log, the strategy, the findings registry, the deltas and the resource map before opening `research.v1.md`. It then re-checked every claim behind its top ten:

- Runtime code: opened at the cited lines in this worktree.
- Reference repositories: opened read-only.
- Web pages: re-fetched with curl on 2026-12-12 and searched for the quoted text.
- Node `fetch` error shapes: re-run as a local probe on Node v26.13.0 against a closed port, an unresolvable `.invalid` host, a server that never answers and a server that drops the socket after reading the body.

Evidence status used below:

- **CONFIRMED**: the file line or web text was seen on 2026-12-12, or the probe output was read.
- **INFERRED**: reasoning from confirmed facts.
- **UNKNOWN**: not settled by any source read.

Limits: nothing was sent through a real channel. Web facts (limits, prices, terms) drift. Reference-repo paths are written as plain text `repositories/<repo>/<path>:<line>` under the operator's reference folder, and they do not resolve from this worktree.

## 5. Current Runtime Surface

- **Transports and contract.** There are five transports: terminal, Telegram, Slack, Signal and WhatsApp. They sit behind one closed `ChannelName` union, and the capability matrix treats a false as a refusal, not a fallback. Buttons and in-place edit exist only on Telegram and Slack. Reactions and files exist on no transport. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:23] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:152-205]
- **Intake is local-first.** Telegram long-polls, Slack uses Socket Mode and Signal talks to a loopback signal-cli daemon. WhatsApp is the only webhook, on loopback 8787 behind a cloudflared tunnel. Listener jobs relaunch at most once a minute. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:184] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:208] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:267-271]
- **Delivery.** The queue holds one file per entry, created under its idempotency key. States only move forward, and an uncertain send becomes `unknown` and is never retried. Retries back off 0, 5, 25, 120 and 600 seconds over 5 attempts. A Telegram chunk loop sends every chunk back to back as plain text, with no parse mode. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:4-11] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:32-35] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:908-920]
- **Identity.** A host roster names one owner plus members. A host-started 6-digit code links one chat plus sender. Owner and member have the same powers, and starting a run uses the same check as answering a prompt. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:97-104] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:121-123]
- **Approvals.** The roster is checked before a per-item lock, so the first answer wins. A chat answer never carries a standing scope. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:364-371]
- **Two-way today.** A chat can link, answer a prompt, start a run with `@bot` and reset its conversation. It cannot check status, cancel, list bots or control schedules (iteration 1, finding 10; iteration 2, finding 14).

### Gaps (G1-G11)

| Gap | What is missing |
|---|---|
| G1 | No channels beyond the four, and the channel name lists are closed |
| G2 | No attachments and no reactions |
| G3 | No streaming or progress updates |
| G4 | A narrow command surface in chat |
| G5 | Group chats get notifications only |
| G6 | One roster role and no per-channel or per-bot policy |
| G7 | `unknown` is never retried |
| G8 | Signal may lose messages while its listener is down; WhatsApp has no template fallback outside its 24-hour window |
| G9 | Fixed loopback ports and launchd-only jobs |
| G10 | `seen/` and the queue grow without a bound |
| G11 | Nothing reaches the operator while the host sleeps |

Each gap is cited in `iterations/iteration-001.md`.

## 6. Transport Defects and Limits

Defect ids follow iteration 2. Iteration 8 reused D7 for a different defect, and that one is renumbered D8 here (see "Changed from v1").

| Id | Defect | Evidence status | Citation |
|---|---|---|---|
| D1 (P1) | Telegram, Slack and WhatsApp keep only `error.message` from a thrown fetch and mark every transport error `sentBeforeError: true`, so a DNS failure or a refused connection becomes `unknown`. Signal already reads the cause code and keeps the entry queued. | CONFIRMED | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:362] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:828-836] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:897-899] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:986-988] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:750-757] |
| D2 (P1) | One entry covers every chunk, and part receipts are written only once the whole entry is delivered, so a failure after a landed chunk leaves the rest unsent | CONFIRMED | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:74-75] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:875-878] |
| D3 (P2) | Only a rate limit is retried; a 5xx becomes `unknown` | CONFIRMED | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:901-903] |
| D4 (P2) | The drain sends every due entry with no per-chat gate, so a backed-off entry is overtaken. The thread parent is the run's first *delivered* entry, so an overtaken first message can end up as a reply under its own follow-up | Mechanism CONFIRMED; thread inversion INFERRED | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:768] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:690-701] |
| D5 (P2) | No cloud send passes an abort signal. Telegram's `sendMessage` and `editMessageText`, Slack's `call` and WhatsApp's send have none; only the Telegram long poll does | CONFIRMED absence; hang length UNKNOWN | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:919-928] |
| D6 (P2) | Non-text inbound is marked seen and dropped with no reply to the sender | CONFIRMED for WhatsApp; Telegram and Slack from iteration 2 | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:588-591] |
| D7 (P3) | Queue terminal entries and `seen/` records are never pruned; conversations are pruned only by hand | CONFIRMED | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/011-messaging-channels/spec.md:105-106] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1064-1069] |
| D8 (P2) | WhatsApp reads the body's `error.code` only into a display string and classifies by HTTP status, so throughput codes are never treated as rate limits | CONFIRMED | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:959] |

Rich formatting exists only on Slack. Threads exist only on Slack and in Telegram forum topics. The conformance suite has no case for an offline send, a partial multi-chunk send, reordering or a timeout (iteration 2, finding 13).

## 7. Reference Projects

- **tinychannels** is a Rust module with 15 providers and no Matrix, Teams, SMS or push.
  - It splits channel I/O from host policy.
  - It sends typed ordered parts, and an unsupported part gets an explicit result.
  - It keeps per-part receipts (repositories/tinychannels-main/docs/channel-contracts.md:69-78).
  - It hands an `UnknownAfterSend` entry to a reconcile handler that answers sent, not sent or unresolved (repositories/tinychannels-main/docs/channel-delivery.md:79-94). CONFIRMED.
  - Its chat approvals are plain yes/no, which is thinner than Skilled's.
- **OpenBot** is a hosted server with public webhooks. Slack and Teams go through a separate front, OpenTag. A one-time `link <code>` posted in a shared Slack channel is cancelled, "because whoever sends it first is linked" (repositories/OpenBot-main/docs/configuration.md:731-745, CONFIRMED). Its delivery record has a kind and an `accepted` versus `delivered` state.
- **openhuman** hosts tinychannels behind a typed bus. It gates tools per channel: a test denies `shell` when the channel is `telegram` and allows it on `web` (repositories/openhuman-main/crates/openhuman-core/src/tools/rules/ops_tests.rs:122-134, CONFIRMED). Its phone client pairs by QR code over a vendor-run, end-to-end encrypted tunnel.
- **Orca** routes phone and desktop through vendor-run relay cells, and a separate push gateway holds the APNs key. Its one access rule, `canAskBot`, covers "who may ask a bot, and so who may start its owner's automations" (repositories/orca-main/cloud/packages/connector-contract/src/bot-askers.ts:1-3, CONFIRMED). Orca merges asking and starting, as Skilled does today.
- **Relay answer.** Every reference that reaches a phone uses a relay its vendor operates. Skilled should keep using the chat platforms as its relay (long poll, Socket Mode, the signal-cli daemon). (INFERRED, iterations 3-4.)

## 8. Candidate Channels

| Rank | Channel | Inbound without a public URL | Sender trust tier | Answer UI | Effort | Main risk | Evidence |
|---|---|---|---|---|---|---|---|
| 1 | Discord | Yes, the Gateway socket | (a) platform-authenticated | Buttons, ACK within 3 s, edit in place | M | Identify cap and token reset under a crash loop; invalid-request ban | CONFIRMED docs |
| 2 | ntfy | Send yes; answers come back over a reply topic the bot reads | (d) shared secret | Up to 3 action buttons | S notify, M answers | Topic leak; iOS timeliness relies on the ntfy.sh upstream | CONFIRMED docs; design INFERRED |
| 3 | Email | Yes, IMAP IDLE re-issued every 29 minutes | (c) mail authentication | Numbered reply with a per-prompt token | M | From spoofing | CONFIRMED RFCs; design INFERRED |
| 4 | Matrix | Yes, sync loop (SDK-confirmed) | (a) | Numbered reply; reactions unconfirmed | M, L with E2EE | Crypto store; the only `txnId` idempotent send | Partly CONFIRMED (iteration 5-6) |
| 5 | iMessage on the host Mac | Yes, by watching `chat.db` | (e) handle | Numbered reply | M | No public API, Full Disk Access, the bot sends as the operator, terms UNKNOWN | INFERRED |
| 6 | Web push PWA | Send yes; the page needs an HTTPS address | (d) | Action buttons UNKNOWN on iOS | M | Home Screen install, tunnel or tailnet | Partly CONFIRMED (iteration 6) |
| 7 | Microsoft Teams | No, a hosted endpoint | (b) | Adaptive Cards | L | Azure tenant, single-tenant registration | CONFIRMED (iteration 5) |
| 8 | SMS (Twilio) | No, a public webhook | (e) | Numbered reply | M plus fees | A2P 10DLC, STOP keyword clash | Partly CONFIRMED (iteration 6) |

Discord facts were re-fetched on 2026-12-12:

- An interaction needs an initial response "within 3 seconds", and tokens are "valid for 15 minutes".
- Type 6 `DEFERRED_UPDATE_MESSAGE` acknowledges a press without a loading state.
- Apps without the message content intent still see content "in DMs with the app" and where the app "is mentioned".
- Clients are limited to "1000 IDENTIFY calls ... in a 24-hour period", and on hitting it "the bot token will be reset".
- Resume does not count against that limit.
- 10,000 invalid (401, 403 or 429) requests in 10 minutes gets the IP restricted.

Sources: [SOURCE: https://docs.discord.com/developers/interactions/receiving-and-responding] [SOURCE: https://docs.discord.com/developers/events/gateway] [SOURCE: https://docs.discord.com/developers/topics/rate-limits]

**Combined finding (new).** A listener job relaunches at most once a minute [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:208]. That allows up to 1,440 starts a day. A Discord listener that identifies fresh on every start and crash-loops would pass the 1,000-identify cap in under 17 hours and get its token reset. The adapter must persist `session_id` and the last sequence number so it can resume across restarts, and it must count identifies and stop before the cap. (INFERRED from two CONFIRMED facts.)

Ordering rule: local-first and free first, then sender trust (a tier that needs no new policy goes first), then answer UI, then effort. This keeps iteration 6's channel order. It corrects v1's top-ten table, which put ntfy ahead of Discord against v1's own section 8.

## 9. Two-Way Flows, Identity and Permissions

- **What the index binding really guards.**
  - The approval index holds one chat per item. While that chat's entry exists, a button press from a second chat answers nothing and gets no reply [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:705-708].
  - A failed send removes only its own chat's entry [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:359] [SOURCE: .skilled/bin/bots.cjs:1959].
  - With no entry, a press from any chat is passed to `answer()` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:715-730]. That path still checks the roster before the per-item lock [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:364-371].
  - So the binding decides which buttons look live and where the "answered" edit goes. The roster and the lock decide who may approve. CONFIRMED.
  - Consequence: in a two-target bot, the second chat's buttons are dead until the first chat's entry goes, and then they work. That fallback is real but undocumented.
- **Roles.** `mayStartFromChat` returns `isApprover` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:121-123]. Every linked approver on every channel may both answer and start any bot. The reference precedent covers per-channel gating (openhuman's `when: { channel }` rules), not a per-actor split; Orca merges asking and starting.
  - Recommended order: a per-channel verb policy first, because the weak-tier channels need it.
  - A per-actor or per-bot split later, and only if teams (G6) become a goal.
- **Trust tiers** (iteration 7, finding 9):
  - (a) Platform-authenticated socket or poll: Telegram, Slack, Discord, Matrix and Signal.
  - (b) Signed webhook. WhatsApp uses an HMAC with no timestamp [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:252-260].
  - (c) Mail. Trust only the topmost Authentication-Results from the operator's own authserv-id, and require an aligned `dkim=pass` plus a per-prompt token. The header "contains no integrity or validation mechanism of its own", and conforming MTAs "MUST delete" forged instances [SOURCE: https://www.rfc-editor.org/rfc/rfc8601.txt].
  - (d) A shared secret in a phone-originated request: ntfy, web push.
  - (e) A spoofable or recyclable handle: SMS, iMessage.
- **Default verbs per tier (INFERRED).**
  - (a) and (b): answer, start, chat.
  - (c) and (d): answer only.
  - (e): answer only after a link, and never start a run.
- **ntfy answer design (refined, CONFIRMED facts and INFERRED design).** ntfy's default is that "everyone can read and write to any topic". Access tokens "grant users full access to the user account". Per-topic anonymous write is supported (`ntfy access everyone "<topic>" write`). [SOURCE: https://docs.ntfy.sh/config/]
  - Set the server to `deny-all`.
  - The phone app subscribes to the notify topic with the operator's credentials, which are stored in the app.
  - Give one random reply topic anonymous write-only access.
  - Each `http` action posts to that reply topic with a per-prompt, single-use HMAC token bound to `itemId:choice` in the body.
  - The notification itself then carries no credential at all.
  - The bot reads the reply topic over an outbound stream and burns each token on first use.
  - This closes a gap in iteration 7: with `deny-all`, an action that publishes needs write access, and the only way to grant it without a long-lived token in the notification is an anonymous write-only topic.
- **Corrections.**
  - The not-approver counter does have a reader: `bots channel list` prints it [SOURCE: .skilled/bin/bots.cjs:1802-1843]. Iteration 7's "no consumer" claim and v1's "no reader" do not hold.
  - The pending link code is still one per channel [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:446]. That is a small sharp edge, not a defect.
- **Groups.** Keep "no approvals in groups". Refuse pairing from a group, as OpenBot does, and allow start or chat in a group only with a mention-only flag (iteration 7, finding 6).

## 10. Delivery Guarantees and the Channel Contract

- **Semantics.** Keep at-most-once. A duplicate approval prompt is worse than a visible `unknown` for a personal bot (iteration 8). Exactly-once is possible only on Matrix, through `txnId`.
- **Pre-connect classification needs an allowlist, not a denylist.** The probe on Node v26.13.0 showed (CONFIRMED, command output, exit 0):
  - A refused port and an unresolvable host both read `fetch failed`. Only `cause.code` (`ECONNREFUSED`, `ENOTFOUND`) separates them.
  - `AbortSignal.timeout` raises `TimeoutError` with no cause code, not `AbortError` as v1 stated.
  - A server that drops the socket after reading the body yields `UND_ERR_SOCKET`, not `ECONNRESET`.
  - So retry only the known pre-connect codes (`ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`, `ENETUNREACH`, `EHOSTUNREACH`), and only when no earlier chunk landed. Everything else stays `unknown`.
  - Signal's `errorCodeOf` already reads the code from the error or its cause, and its send already applies the "nothing landed" rule [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:181-186] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:752].
  - The existing fixtures that expect a thrown `socket hang up` to set `sentBeforeError: true` stay green under an allowlist [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:1917] [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:1962].
- **The drain refusal path already does what offline needs.** A refusal kind puts the entry back to `queued` without spending an attempt and stops the pass [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:879-887]. A listener drains only its own channel, so stopping the pass stalls nothing else.
- **Pacing.** Telegram: "In a single chat, avoid sending more than one message per second. We may allow short bursts ... but eventually you'll begin receiving 429 errors", and 20 messages a minute in a group [SOURCE: https://core.telegram.org/bots/faq]. Slack "will generally allow an app to post 1 message per second to a specific channel" [SOURCE: https://docs.slack.dev/reference/methods/chat.postMessage]. The runtime spaces neither chunks nor entries. That late chunks of a burst draw the 429s that D2 turns into `unknown` is INFERRED; no recorded response shows it.
- **WhatsApp codes.** Meta's error page says to "Build your app's error handling around error codes instead of subcodes or HTTP response status codes". It lists `130429` (throughput), `131056` (pair rate limit) and `80007` (account rate limit) [SOURCE: https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes]. So which HTTP status Meta returns no longer matters for the design. The transport already parses the code [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:959].
- **Degradation ladder** (iteration 8). Every rich part carries a mandatory fallback text, and the receipt records which form was used:
  - buttons, then a numbered reply, then a text code
  - Markdown in the adapter's dialect, or stripped
  - a file as a native upload, or a link or host path
- **Threads.** Declare one model per adapter: native thread, forum topic, reply quote or none. Slack wants the parent `thread_ts`; the runtime already uses the run's first message.
- **Retention.** Keep `seen/` longer than the platforms' redelivery windows:
  - Telegram keeps updates "not ... longer than 24 hours" [SOURCE: https://core.telegram.org/bots/api].
  - Meta retries "over the next 36 hours" [SOURCE: https://developers.facebook.com/docs/graph-api/webhooks/getting-started].
- **Contract growth.**
  - The descriptor holds four facts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:104-109].
  - The channel names are hard-coded in six lists: [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:23] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:276] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:49] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:55] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:111] [SOURCE: .skilled/bin/bots.cjs:238].
  - Derive them from one list now. Add descriptor fields as each feature that reads them lands (rate with the pacer, retry class with the classifier, retention TTL with the prune), rather than defining the whole `ChannelDeclarationV2` from iteration 8 up front.

### 10a. Relay Architecture Decision

- **Today.** The tunnel job runs a named tunnel by default, or a quick tunnel `--url http://127.0.0.1:8787` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:267-271]. Cloudflare: "The hostname changes each time you create a Quick Tunnel", there is "no uptime guarantee", and the limit is "up to 200 in-flight requests" [SOURCE: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/]. A quick tunnel therefore cannot back Meta's fixed callback URL, so keep it for diagnostics only.
- **Sleep.** The platforms already buffer, for 24 hours on Telegram and 36 hours on Meta (CONFIRMED above). Slack Socket Mode and Signal buffering are UNKNOWN. The bots also run on the host, so a relay helps only with absences over a day, or to send a "host offline" reply.
- **Decision (INFERRED).**
  - (A) Keep the named tunnel. The HMAC check covers its exposure.
  - (B) Build a self-hosted outbound relay (a Worker with a Durable Object queue, raw-byte forwarding so the host still verifies, TTL, delete on ack) when a second webhook-only channel lands, or when buffering past a day is needed.
  - (C) Reject a vendor relay and push gateway in the Orca style; ntfy covers phone reach.
- **Slack closed.** Button sends carry a fallback `text`, and sections are re-split at 3000 code points [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:62-69].

## 11. Recommendations

Ranked by value per effort for one maintainer and one operator. Correctness of the existing channels comes first, then the policy preconditions for new reach, then reach.

| # | Recommendation | Why | Evidence status | Effort | Risk | Depends on |
|---|---|---|---|---|---|---|
| 1 | Offline-safe send classification plus a send timeout (D1, D5) | Every sleep, wake or Wi-Fi drop turns every queued notice on three transports into a manual check; the fix already exists in the Signal transport | CONFIRMED (code and probe) | S | Low | none |
| 2 | Per-chat pacing, spaced chunks and a head-of-line block (D4) | Nothing spaces sends that providers cap at about 1 a second a chat; a reorder can invert a run's thread | Mechanism CONFIRMED; 429 frequency INFERRED | S-M | Low | none |
| 3 | Per-part cursor and receipts (D2) | A long message stops for good after a partial send, and full D1 retry on later chunks needs it | CONFIRMED | M | Medium: a durable-store schema change | #1; best after #2 |
| 4 | Per-channel verb policy: answer, start, chat by trust tier | Start and answer share one check, so an email or SMS link would also start runs | CONFIRMED | S | Low | none |
| 5 | Prompts across chats: reply on a dead press now, then holders with opt-in escalation | A second chat shows buttons that answer nothing and say nothing; the security gate is the roster and lock, not the binding | CONFIRMED | S, then M | Low, then Medium (UX invariant, edit fan-out) | #4 before weak tiers hold prompts; #3 helps |
| 6 | WhatsApp code-based retry classifier (D8) | Throughput codes go `failed` instead of backing off; Meta says classify by code | CONFIRMED | S | Low | none; #2 for per-chat back-off on `131056` |
| 7 | Retention: prune terminal queue entries and `seen/` on the listener tick | Both grow without a bound | CONFIRMED | S | Low if `seen/` outlives 36 h | none |
| 8 | One source of truth for channel names | Six lists must change per new channel; a full registry and declaration v2 up front is premature | CONFIRMED | S | Low | none |
| 9 | Discord adapter (Gateway, tier a) | The most-requested reach with buttons and edit, local-first, and no new policy needed | CONFIRMED (docs and throttle) | M | Medium: identify cap and token reset, invalid-request ban | #8, #1 pattern built in, #2 pacing declared |
| 10 | ntfy phone channel: notify-only first, answer buttons second | Phone reach with no chat-platform account, self-hostable | Facts CONFIRMED; design INFERRED | S, then M | Medium: a topic leak exposes prompt text | #8; answers need #4 and, beside a chat holder, #5 |

**Sketches.**

1. **#1.**
   - Port `errorCodeOf` into the Telegram, Slack and WhatsApp fetch wrappers, and keep the code on the `transport` result.
   - When the code is on the pre-connect allowlist and no chunk has landed, return a new drain refusal kind, so the entry stays `queued` with its attempt count unchanged.
   - Add `AbortSignal.timeout(sendTimeoutMs)` to every send. A timeout stays `unknown`.
   - Tests: an offline send stays queued; a hung server ends `unknown`; the existing `socket hang up` cases stay green.
2. **#2.**
   - The adapter declares a minimum interval per chat (Telegram 1 s, 20 a minute in groups; Slack 1 s).
   - The transport spaces chunks inside one entry.
   - The drain keeps one in-flight or backed-off entry per chat and skips later entries of that chat until the head moves.
3. **#3.**
   - Entry schema v2 holds `parts[]`, each with a state and a receipt written as each chunk lands.
   - A read-time migration wraps v1 entries as one part.
   - Resume after the last landed part, and drop #1's "nothing landed" guard for parts not yet sent.
4. **#4.**
   - Each channel gets a declared tier, with default verbs per tier (section 9).
   - `mayStartFromChat` gains the channel and checks the verb.
   - The roster stays one role until teams are in scope.
5. **#5.**
   - Step one (S): answer a dead press with "this prompt is open in <channel>", replacing the silent `item-unknown`.
   - Step two (M): `prompts[itemId].holders[]`. The preferred chat goes first, and a second chat gets the prompt only after a timeout (escalation, not broadcast).
   - First answer wins under the existing lock, and the other holders get an "answered via X" edit or follow-up.
   - `afterFailed` drops only the failing holder.
6. **#6.** Keep the numeric `error.code` on the refused result. Map `130429`, `80007` and `4` to rate-limited with back-off, and `131056` to a back-off for that recipient.
7. **#7.**
   - Delete terminal queue entries after about 14 days.
   - Delete `seen/` records after the declared redelivery window plus a margin (at least 36 hours for WhatsApp).
   - Offer an opt-in default for conversation pruning.
8. **#8.** One exported list of channel names, from which the type, the delivery list, the chat lists and the CLI list are derived.
9. **#9.**
   - Use the Gateway with the DM and mention intents only.
   - Send the type 6 acknowledgement before taking the item lock, then resolve, then edit the message (by interaction token within 15 minutes, by a bot-message edit after that).
   - Persist the session and sequence to resume across launchd relaunches, and count identifies.
   - Treat a 401 as fatal and stop the listener.
10. **#10.**
    - Notify-only: POST a minimal title and a deep link to a private topic on a `deny-all` server.
    - Answers: use the reply-topic design in section 9.
    - Remember that iOS delivery from a self-hosted server goes through the ntfy.sh upstream carrying only "New message" [SOURCE: https://docs.ntfy.sh/config/].

**After the top ten.**

| # | Item | Effort | Notes |
|---|---|---|---|
| 11 | Email (IMAP IDLE plus SMTP, tier c, answer-only) | M | Depends on #4 and #5 |
| 12 | Degradation ladder plus Markdown dialect plus file send | M-L | Telegram sends plain text today |
| 13 | "Attachments are not supported yet" reply, once per chat (D6) | S | Quick win, Wave 1 |
| 14 | Make a quick tunnel refuse or warn as the kept-alive WhatsApp intake | S | Quick win, Wave 1 |
| 15 | Reconcile hook for `unknown` plus a dead-letter view with resend or dismiss | M | |
| 16 | Matrix | M, L with E2EE | |
| 17 | iMessage on the host Mac | M | Terms UNKNOWN |
| 18 | Web push PWA | M | |
| 19 | Teams and SMS | L, M plus fees | Each arrives with the self-hosted relay as its trigger |

**Challenge of the top three.**

- **#1.** Could a pre-connect code mean the request was sent? A proxy that refuses locally still means nothing left the host. A TLS failure is not on the allowlist, so it stays `unknown` by default: conservative, at the cost of one manual check. The reset-after-body case showed `UND_ERR_SOCKET`, which is also outside the allowlist. The real residual risk was duplicate chunks, and the "nothing landed" guard Signal already uses closes it. The rank holds.
- **#2 ahead of #3.** v1 ranked the cursor first on correctness. The pacer is cheaper, independent and attacks the likely main trigger of D2. The cursor still has to follow, because offline and timeout failures mid-message are not prevented by pacing, and #1 needs the cursor to retry later chunks. The order is pacer, then cursor, inside the same wave.
- **#4 ahead of new channels.** Without it, the first weak-tier channel (email, ntfy answers) can start runs on a forged or leaked credential. Discord does not need it, which is why Discord can go before #4 if reach is urgent.

### 11a. Build Order in Waves

| Wave | Items | What it unlocks |
|---|---|---|
| 1. Cheap correctness, all S, no dependencies | #1, #6, #7, #8, #5 step one, #13, #14 | Wake and Wi-Fi drops stop creating manual checks; WhatsApp throughput backs off; state is bounded; a new channel touches one list; no silent dead buttons |
| 2. Queue scheduling | #2, then #3 | Ordered chats and correct threads; long messages resume; D1 retry works on any chunk |
| 3. Policy | #4, then #5 step two | Answer-only channels become safe; one prompt can live in several chats with escalation |
| 4. Reach | #9 (can start right after Wave 1), #10 notify-only (after Wave 1), then #10 answers and #11 email (after Wave 3) | Discord, phone reach, email answers |
| 5. Rich and later | #12, #15, then Matrix, iMessage, web push; Teams and SMS only with the relay | Markdown and files, reconciliation, the long tail |

Observable checks per wave:

- **Wave 1.** With the network off, a queued Telegram notice stays `queued` and goes out on reconnect, and a hung test server ends `unknown` after the timeout. A recorded `130429` body backs off. `seen/` and terminal entries past their TTL are gone after one tick. A second-chat press gets a reply.
- **Wave 2.** A five-chunk message with a forced failure on chunk 3 resumes at chunk 3 with no duplicate. A backed-off first message is never overtaken in its chat.
- **Wave 3.** An answer-only channel refuses `@bot` starts. A second chat receives a prompt only after the timeout, and receives the "answered via X" edit.
- **Wave 4.** A Discord press is acknowledged within 3 s. A forced listener crash resumes rather than identifying again. An ntfy action with a replayed token is refused.

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| Classify D1 by error message | Every network failure reads `fetch failed`; only the cause code separates them | Node probe 2026-12-12 | 10, re-run here |
| A denylist of uncertain codes (keep `ECONNRESET` unknown, retry the rest) | A reset after the body surfaced as `UND_ERR_SOCKET`, which a denylist would retry; an allowlist is safe by default | Node probe 2026-12-12 | new |
| Retry a timed-out send | A timeout cannot prove non-arrival | Probe: `TimeoutError`, no cause | 10 |
| Exactly-once delivery across providers | Only Matrix offers a client transaction id | spec.matrix.org | 8 |
| At-least-once by default | A duplicate approval or notice is worse than a visible `unknown` | Design judgment | 8 |
| Default broadcast fan-out of approvals | More interruptions and more chats that can approve; opt-in escalation instead | channel-approval.ts:329 | 10 |
| A global cross-channel account object | The roster actor plus sender-bound per-chat links already give it | channel-link.ts:541-543 | 7 |
| The injection scan as a gate | The module is audit-only until its false-alarm rate is measured | injection-scan.ts:5-11 | 7 |
| A long-lived ntfy token inside an action header | ntfy tokens grant full account access; use an anonymous write-only reply topic plus single-use HMAC tokens | docs.ntfy.sh/config | 7, refined here |
| Classify WhatsApp throttling by HTTP status | Meta says to build handling on error codes, not status codes | WhatsApp error-codes page | 8, refined here |
| Define the full `ChannelDeclarationV2` before any new channel | No current consumer for most fields; grow the descriptor as features land | channel.ts:104-109 | 8, demoted here |
| Quick tunnel as the kept-alive WhatsApp intake | The hostname changes on every start, and the Meta callback URL is fixed | Cloudflare quick tunnel docs | 9 |
| A Matrix homeserver as a bus for other channels | Bridges move the always-on requirement elsewhere | Inference | 9 |
| Vendor-operated relay and push gateway (Orca model) | Needs a native app and an operated service; ntfy covers phone reach | orca-main cloud README | 9 |
| Direct APNs or FCM adapter | Requires a native app and a signing identity | Inference | 6 |
| omnigent, buzz and open-managed-agents as adapter references | Only links, UI text or outbound auth mail matched | Grep of the repos | 5 |
| Reading the Matrix spec page through a fetch tool, by offset or anchor | A 487k-character page with fragments ignored | Fetch attempts | 5, 6 |

## Changed from v1

**Re-ranked.**

- The pacer and head-of-line block (v1 #4) moves to #2, ahead of the cursor (v1 #2, now #3). It is cheaper, independent and hits the likely main trigger of D2. v1's own challenge called this "close to a tie".
- The per-channel verb policy is split out of v1 #3 and moved to #4 as an S precondition. The per-actor owner and member split drops out of the top ten until teams are a goal.
- The WhatsApp classifier is split out of v1 #4 and ranked on its own at #6 (S).
- Discord (v1 #8) moves above ntfy (v1 #7). It is tier (a), so it needs no policy work, and v1 put it after ntfy against its own section 8 order.
- Email moves from #10 to #11, and the degradation ladder with files moves from #9 to #12.

**Replaced.** v1 #6, `ChannelDeclarationV2` plus an open registry (M), becomes #8, one source of truth for channel names (S). Descriptor fields are added as the features that read them land.

**Corrected.**

- (a) A timeout raises `TimeoutError`, not `AbortError`.
- (b) Uncertainty is handled by an allowlist of pre-connect codes, because a reset after the body showed `UND_ERR_SOCKET`, not `ECONNRESET`.
- (c) The D7 id collision: iteration 2's D7 (no pruning) keeps its id, and iteration 8's WhatsApp code defect becomes D8. v1 used D7 for both, in rows 4 and 5.
- (d) The not-approver counter has a reader (`bots channel list`), so v1's "no reader" is dropped.
- (e) The single-holder index is a UX and edit-routing rule, not the security gate. That lowers the risk of the multi-holder change.
- (f) Orca's `canAskBot` merges asking and starting, so it is not a precedent for a role split.
- (g) Which HTTP status Meta returns for `130429` no longer blocks the design.

**Added.**

- The Signal transport already implements the D1 fix (cause-code read plus the "nothing landed" guard), so #1 is a port.
- The existing test fixtures that #1 must keep green.
- Discord's identify cap against the 60-second relaunch throttle, which leads to a resume requirement.
- The anonymous write-only reply topic for ntfy, which removes every credential from the notification.
- Thread inversion as a consequence of D4.
- A one-line S fix for silent dead presses.
- The finding that a two-target bot's second-chat buttons start working once the first chat's entry is removed.

**Dropped.** "Surface the non-approver count in channel status", which is already done. The `ECONNRESET`-specific rule from the challenge of #1.

**Merged.** The dead-letter view folds into the reconcile item (#15). D6's "not supported" reply and the quick-tunnel guard join Wave 1 as quick wins.

## Divergence Map

No divergent pivots ran. The convergence mode was `default` with stop policy `max-iterations`, so convergence was telemetry only. Saturated directions: none recorded. Pivots taken: none. Council artifacts: none. The remaining frontier is the open questions in section 12.

## 12. Open Questions

| Question | What would settle it |
|---|---|
| Does a back-to-back multi-chunk Telegram or Slack send actually draw 429s, and from which chunk? This sizes the gain of #2. | Send a five-chunk message to a test bot and log each status and `retry_after` |
| How long does a hung cloud send block a drain today with no timeout? | Run the hung-server probe for at least 6 minutes against Node's default fetch |
| Is a TLS handshake failure safely pre-send, and what cause code does it carry? The allowlist keeps it `unknown` until this is known. | Probe a host with a bad certificate |
| Can a Discord session resume after a full process restart from a persisted `session_id`, sequence and resume URL? | Discord gateway "Resuming" section plus a kill-and-restart test |
| Slack Socket Mode buffering while no socket is open | A timed disconnect test, or an official Slack statement |
| Signal's server-side queue window | signal-cli or Signal server docs, or an offline test |
| Which side sends an ntfy `http` action, the phone or the server? The design holds either way. | The ntfy Android app source |
| Does a named cloudflared tunnel need a Cloudflare DNS zone? | Cloudflare Tunnel docs |
| Does Matrix default DMs to E2EE, which would make a Matrix bot L rather than M, and what does the crypto store cost? | Element defaults and the matrix-rust-sdk crypto docs |
| Is iMessage automation allowed under Apple's terms? | A read of the Apple Media Services and macOS terms |
| What are the current A2P 10DLC fees? Sources conflict. | Twilio's pricing page at build time |
| Do web push action buttons work on iOS? | A device test |
| Does the operator want per-actor roles (owner versus member, per bot)? | An operator decision on whether teams (G6) are in scope |

## 13. Decision Record Alignment

- The single-holder approval index is a recorded choice in code comments [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:329]. Recommendation #5 changes it only as opt-in escalation. A build packet should record that as a new decision, and should also document today's de facto fallback.
- The 011 packet deferred Discord, other providers, a hosted relay, attachments, a per-channel approval policy and `seen/` pruning [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/011-messaging-channels/spec.md:101-106]. Recommendations #4, #7, #9, #10 and #12 pick these up. The relay stays deferred behind its trigger.

## 14. Implementation Order and Observable Checks

The waves and their observable checks are in section 11a. The first build packet should cover Wave 1. Its verification starts from the fetch probe in section 10, extended to a TLS failure.

## 15. Evidence Boundaries

- **CONFIRMED in code** by this re-synthesis: every runtime citation in sections 5, 6, 9 and 10. Section 18 lists the load-bearing ones.
- **CONFIRMED on the web**, re-fetched on 2026-12-12: the Telegram FAQ and Bot API, the Slack `chat.postMessage` page, the WhatsApp error-codes page, the Meta webhooks page, the Discord interactions, gateway and rate-limit pages, the ntfy publish and config pages, RFC 2177, RFC 8601 and the Cloudflare quick tunnel page.
- **CONFIRMED in reference repos** (read-only): tinychannels receipts and reconciliation, OpenBot shared-channel code cancelling, openhuman per-channel tool rules, Orca `canAskBot`.
- **CONFIRMED by probe:** Node v26.13.0 fetch error shapes (section 10).
- **INFERRED:** every ranking, effort size, the trust-tier verb defaults, the ntfy and Discord designs, the relay decision, and the claim that chunk bursts cause most late 429s.
- **UNKNOWN:** the items in section 12.
- **Not re-checked here:** Matrix, Teams, SMS, iMessage, web push and Pushover facts (iterations 5 and 6). They sit below the top ten.

## 16. Workflow and Scope Notes

- The original run used native `deep-research` subagents on Opus at medium effort, one per iteration, with `maxDurationMinutes` set to 240. It took about 40 minutes.
- This re-synthesis was one independent pass on Opus at xhigh effort. It read only the packet's research artefacts, the runtime, the reference repositories and the web. It ran one local Node probe in the session scratch folder and nothing from a reference repository or web page.
- No bots code, reference repository, parent packet or sibling packet was changed. `research.v1.md` is a byte-identical copy of the loop's synthesis.
- `spec.md` still carries the generated findings fence from v1. That block is owned by the workflow's write-back and was not edited by hand.

## 17. References

- Runtime: `.skilled/skills/system-skilled-bots/runtime/lib/`: `channel.ts`, `channel-queue.ts`, `channel-approval.ts`, `channel-link.ts`, `channel-telegram.ts`, `channel-slack.ts`, `channel-signal.ts`, `channel-whatsapp.ts`, `answer.ts`, `conversation.ts`, `delivery.ts`, `installer.ts` and `plist-render.ts`; `.skilled/bin/bots.cjs`; `runtime/tests/channel-transports.vitest.ts`.
- Docs: `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, `specs/system-skilled-bots/003-openbot-parity-build/011-messaging-channels/spec.md`.
- Reference repositories (read-only): OpenBot-main, tinychannels-main, openhuman-main, orca-main, ironclaw-main, open-managed-agents-main, omnigent-main, buzz-main.
- Web, all accessed 2026-12-12:
  - https://core.telegram.org/bots/faq
  - https://core.telegram.org/bots/api
  - https://docs.slack.dev/reference/methods/chat.postMessage
  - https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes
  - https://developers.facebook.com/docs/graph-api/webhooks/getting-started
  - https://docs.discord.com/developers/interactions/receiving-and-responding
  - https://docs.discord.com/developers/events/gateway
  - https://docs.discord.com/developers/topics/rate-limits
  - https://docs.ntfy.sh/publish/
  - https://docs.ntfy.sh/config/
  - https://www.rfc-editor.org/rfc/rfc2177.txt
  - https://www.rfc-editor.org/rfc/rfc8601.txt
  - https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/
  - The other web sources are cited with dates in iterations 5, 6, 8 and 9.
- Resource map: `resource-map.md` in this folder.
- Prior synthesis: `research.v1.md` in this folder.

## 18. Re-synthesis Verification

| Claim | Where checked | Result |
|---|---|---|
| Telegram, Slack and WhatsApp keep only `error.message` on a thrown fetch | channel-telegram.ts:362, channel-slack.ts:361, channel-whatsapp.ts:927 | CONFIRMED |
| Their transport branch sets `sentBeforeError: true` | channel-telegram.ts:828-836, channel-slack.ts:897-899, channel-whatsapp.ts:986-988 | CONFIRMED |
| Signal reads the cause code and refuses only when nothing landed | channel-signal.ts:181-186, :750-757 | CONFIRMED |
| A drain refusal re-queues without spending an attempt and stops the pass | channel-queue.ts:879-887 | CONFIRMED |
| No cloud send passes an abort signal | grep of the three transports; channel-telegram.ts:894, :920 | CONFIRMED |
| Fetch errors: `fetch failed` with `ECONNREFUSED` or `ENOTFOUND`; timeout is `TimeoutError`; reset after body is `UND_ERR_SOCKET` | Node v26.13.0 probe | CONFIRMED (corrects v1 on the last two) |
| Part receipts are written only once the entry is delivered | channel-queue.ts:74-75 | CONFIRMED |
| The thread parent is the run's first delivered entry | channel-queue.ts:690-701 | CONFIRMED |
| A second chat's press gets no reply while the first holds the index | channel-approval.ts:705-708 | CONFIRMED |
| With no index entry, any chat's press reaches `answer()` | channel-approval.ts:715-730 | CONFIRMED |
| A failed send removes only its own chat's entry | channel-approval.ts:359, bots.cjs:1959 | CONFIRMED |
| Run start shares the approver check | channel-link.ts:121-123 | CONFIRMED |
| The not-approver count is printed by `bots channel list` | bots.cjs:1802-1843 | CONFIRMED (contradicts v1) |
| Six hard-coded channel name lists | channel.ts:23, :276; delivery.ts:49, :55; conversation.ts:111; bots.cjs:238 | CONFIRMED |
| Listener relaunch throttle is 60 s | installer.ts:208 | CONFIRMED |
| WhatsApp parses `error.code` into a display string only | channel-whatsapp.ts:959 | CONFIRMED |
| Telegram 1 message a second a chat, 20 a minute in groups; updates kept up to 24 h | core.telegram.org | CONFIRMED |
| Meta: classify by error code, not HTTP status; retries over 36 h | developers.facebook.com | CONFIRMED |
| Discord 3 s ACK, 15-minute token, 1000 identifies a day with token reset, DM and mention content exemption | docs.discord.com | CONFIRMED |
| ntfy open by default, tokens grant full account access, anonymous per-topic write | docs.ntfy.sh/config | CONFIRMED |
| Orca `canAskBot` merges asking and starting | orca-main connector-contract bot-askers.ts:1-3 | CONFIRMED |

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 10
- Questions answered: 5 / 5
- Remaining questions: 0
- Last 3 iteration summaries: run 8: delivery guarantees and channel contract v2 (0.75); run 9: relay architecture decision (0.79); run 10: final ranked roadmap and challenge (0.65)
- Average newInfoRatio: 0.83 across ten iterations (0.86, 0.89, 0.93, 0.92, 0.87, 0.84, 0.79, 0.75, 0.79, 0.65)
- Convergence threshold: 0.05
- Divergence summary: no divergent pivots recorded
- Re-synthesis: 2026-12-12, independent pass over the same evidence; v1 preserved in `research.v1.md`
