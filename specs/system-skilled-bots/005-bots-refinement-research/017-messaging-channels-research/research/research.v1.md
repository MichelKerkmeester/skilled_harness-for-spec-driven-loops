# Research: Messaging channels for system-skilled-bots

Ten-iteration `/deep:research` synthesis, native Opus executor at medium effort, stop policy max-iterations. Iteration narratives are under `iterations/`; this file is the canonical record.

## 1. Executive Summary

The bots runtime already has a sound local-first channel layer: five transports (terminal, Telegram, Slack, Signal, WhatsApp) behind one adapter contract, a durable send queue, a host roster with sender-bound pairing, and a file-backed approval index [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:125-132]. The highest-value next work is not a new channel. It is fixing how the existing queue treats failures: offline sends on three transports turn into `unknown` and are never retried (D1), and a long message can land in part with no resume (D2) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:74-75].

After those fixes, the run recommends a role split and opt-in approval escalation, a pacer and provider retry classifier, retention, a versioned channel declaration with an open registry, and then new reach in this order: ntfy for the phone, Discord, rich-message degradation and files, and email. Matrix, iMessage and web push follow; Teams and SMS rank last. Stay local-first: keep the named cloudflared tunnel for WhatsApp, build a self-hosted outbound relay only when a second webhook-only channel lands, and reject a vendor-operated relay.

## 2. Research Question and Scope

Topic: what exists today in the bots runtime for channels, intake, delivery and history; which channels to add next and how; two-way flows; identity and account linking; security and permissions; rate limits and delivery guarantees; rich messages, attachments and threading; local-first versus hosted relays; and what the reference projects do. Output: ranked, evidence-backed recommendations with architecture sketches, effort and risk.

Out of scope: changing bots code, and building or running anything from a reference repository.

## 3. Answer Overview

| Key question | Answer in short | Section |
|---|---|---|
| What exists today and where are the gaps? | Five transports, local-first intake, at-most-once queue, roster plus pairing, four chat actions; gaps G1-G11 and defects D1-D7 | 5, 6 |
| Which channels next, in what order? | ntfy, Discord, email, then Matrix, iMessage, web push; Teams and SMS last (inferred ranking) | 8, 11 |
| How should two-way flows, identity and permissions work? | Role split first, then opt-in escalation across holder chats under the existing per-item lock, with per-channel trust tiers | 9, 11 |
| What should the channel contract guarantee? | Keep at-most-once; earn retries per adapter (pre-connect class, per-part cursor, pacer, idempotent send); declare rate, threads, files, degradation | 10, 11 |
| Local-first or hosted relay? | Local-first; named tunnel now; self-hosted outbound relay on the second webhook-only channel; no vendor relay | 7, 10a |

## 4. Method and Evidence Limits

Ten iterations, one focus area each: runtime map; transport defects; OpenBot and tinychannels; openhuman, Orca and other references; Discord, Matrix, Teams; email, SMS, iMessage, push; two-way flows and identity; delivery contract; relay architecture; ranking and challenge. Each iteration wrote a narrative, a delta and a gateway-recorded state row, and passed `verify-iteration.cjs`.

Limits: nothing was sent through a channel. Web facts (platform limits, prices, terms) were read on 2026-12-12 and drift. The OpenBot clone lacks its server delivery code, so its retry behaviour is UNKNOWN. Reference-repo citations are written as `repositories/<repo>/<path>:<line>` under the operator's reference folder and are not resolvable from this worktree. Rankings are inference from the cited evidence, marked as such.

## 5. Current Runtime Surface

- **Transports and contract.** Five transports (terminal, Telegram, Slack, Signal, WhatsApp) implement one six-method `ChannelAdapter`, with a capability matrix where a false is a refusal. Buttons and in-place edit exist only on Telegram and Slack. Reactions and files are on no transport. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:125-132] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:153-205]
- **Intake is local-first.** Telegram long-polls, Slack uses Socket Mode and Signal talks to a loopback signal-cli daemon. WhatsApp is the only webhook, on loopback 8787 behind a cloudflared tunnel. launchd jobs keep the listeners alive. There is no hosted relay. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:28-30] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:184]
- **Delivery.** A durable file-per-entry queue is keyed by idempotency key. Its states only move forward, and an `unknown` send is never retried, so delivery is at-most-once when the outcome is uncertain. Retries back off over 5 attempts (0, 5, 25, 120 and 600 seconds) and honour the provider's retry-after. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:4-11] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:32-48]
- **Identity.** One owner plus members sit on a host roster. A host-initiated 6-digit pairing code is valid for 5 minutes. Approvals are refused in group chats. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:4-10] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:66-73]
- **Two-way today.** A chat can do four things: link, answer a prompt, start a run with `@bot` (the run sees a 40-message conversation history) and reset its conversation. It cannot check status, cancel, list bots or control schedules. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:577-647] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:39]

### Gaps (G1-G11)

G1 no channels beyond the four, and the channel unions are closed. G2 no attachments or reactions. G3 no streaming or progress updates. G4 a narrow command surface in chat. G5 group chats get notifications only. G6 a single-operator roster with no per-channel or per-bot policy. G7 an `unknown` send is never retried. G8 Signal may lose messages while its listener is down, and WhatsApp has no template fallback outside the 24-hour window. G9 fixed loopback ports and launchd-only jobs. G10 the `seen/` folder grows without a bound. G11 no relay reaches the operator while the host sleeps. Each gap is cited in iterations/iteration-001.md.

## 6. Transport Defects and Limits

- **D1 (P1): going offline turns notices into `unknown`.** Telegram, Slack and WhatsApp treat any thrown fetch, DNS failures and refused connections included, as possibly sent. So an offline host's queued notices become `unknown` and are never retried. Only Signal returns a drain refusal that keeps the entry queued. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:828-835] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:750-757] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:874-887]
- **D2 (P1): long messages can arrive in part.** One entry covers every chunk, so a failure after a landed chunk leaves the message partly delivered, with no resume. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:874-878]
- **D3-D7 (P2-P3).** Only a 429 is retried (D3). A back-off can reorder messages within one chat (D4, inferred). Cloud sends have no request timeout (D5, inferred). Attachments and edits are dropped without a reply to the sender (D6). Channel queue entries and `seen/` records are never pruned (D7). Rich formatting exists only on Slack. Threads exist only on Slack and in Telegram forum topics. Group handling differs per transport, and Signal routes group messages from linked senders to the answer path. The conformance suite covers none of these failure modes. Evidence is in iterations/iteration-002.md.

## 7. Reference Projects

### 7.1 tinychannels and OpenBot

- **tinychannels** (Rust, 15 providers: Discord, Email, iMessage, Mattermost, WhatsApp Web and others. It has no Matrix, Teams, SMS or push provider). It separates the channel module (provider I/O, normalization, delivery queue, retry, unknown-send reconciliation) from the host (identity, authorization, sessions, history). Outbound is a typed ordered `Parts` payload with explicit unsupported results. Receipts are per part, which addresses D2. Capabilities are split into static, presentation (markdown dialect) and durable-delivery. The back-off is identical to Skilled's, plus durability negotiation and a handler that reconciles `unknown` as sent, not sent or unresolved. Chat approvals are plain-text yes/no, which is thinner than Skilled's. An optional authenticated WebSocket relay uses signed tokens. Who operates it is UNKNOWN.
- **OpenBot** is a hosted server. It reaches people through push (Expo), SMS (Twilio) and inbound email (SES/SNS), all on public webhooks. Slack and Teams go through a separate front, OpenTag, which calls OpenBot as an AG-UI agent. Linking works by sending a 10-minute `link <code>` in a DM. A code posted in a shared channel is cancelled. Approval cards offer allow once, allow for this conversation, always allow and deny. Delivery records carry a kind (reply, question, approval or attention) and a state that includes `accepted`, `delivered`, `unknown` and `opted_out`.
- **Fit (inferred).** Keep Skilled local-first. Borrow typed parts, per-part receipts, durability negotiation, a reconciliation hook, an accepted-versus-delivered state and a delivery kind. Consider an outbound authenticated relay as a replacement for the cloudflared tunnel on webhook-only channels.

### 7.2 openhuman and Orca mobile

- **openhuman** hosts tinychannels as a separate module behind a typed bus: the module normalizes messages, and the host checks access and binds sessions. It has three credential modes. In managed mode its vendor backend brokers Telegram and Discord and stores no tokens on the machine. The other two are your own credentials, and local (Web chat, and iMessage through AppleScript). Channel inbound is authorized by static allowlists (`allowed_users`, `"*"`, `mention_only`), and a blank email field in the UI allows everyone. `tool_rules` can deny a tool per channel, for example `shell` on Telegram, which is a model for gap G6. Proactive messages go to one active-route default channel. The iOS client pairs by QR code with a single-use token and X25519 to XChaCha20-Poly1305, over a Socket.IO tunnel that TinyHumans operates. The tunnel forwards blindly, and sessions can be revoked.
- **Orca** routes phone and desktop through vendor-run relay cells that both ends dial out to. The contract is public and the deployment private. A separate push gateway holds the APNs key, and the desktop proves itself with its relay key. Push bounds: a title of at most 80 characters and a body of at most 180, 300 events per host per 15 minutes, a 5-minute TTL, collapse ids, and `alert`, `dismiss` and `badge` kinds. Title and body are plaintext to the gateway (inferred). A hosted connector receives Slack, Linear and GitHub events. One rule, `canAskBot`, admits the owner, added members and shared accounts. An unknown sender becomes an access request, built from the source's signed identity, that the owner redeems once. Replies allow up to 10 files and 10 buttons of up to 75 characters, and a press returns as the presser's next message.
- **Relay answer (inferred).** Every reference that reaches a phone uses a relay its vendor operates. Skilled should stay local-first and use the chat platforms (long-poll, Socket Mode, the signal-cli daemon) as its relay. It could add an optional, self-hostable, outbound-only relay with blind forwarding, QR plus X25519 pairing and per-device revocation, but only for webhook-only channels (WhatsApp Cloud, Twilio SMS, Teams) and a future push app. Push text should stay minimal because a push gateway can read it. Evidence is in iterations/iteration-004.md.

## 8. Candidate Channels

### 8.1 Discord, Matrix, Microsoft Teams

- **Discord** can take inbound without a public URL. Interactions arrive by Gateway `INTERACTION_CREATE` or by an outgoing webhook, and the two are mutually exclusive. A button press must get a response within 3 s (type 6 deferred update), and the interaction token lasts 15 minutes. So the adapter must send its acknowledgement before the Skilled lock-and-resolve, then edit the message in place. DMs and @mentions are exempt from the privileged `MESSAGE_CONTENT` intent, so a personal bot needs no review. Limits: 120 Gateway events per 60 s, and 1000 identifies per 24 h (exceeding it resets the token). REST allows 50 rps globally, with header-defined buckets, and 10,000 invalid 401/403/429 responses in 10 minutes gets the IP banned. Treat a 401 as fatal. Resume replays inbound lost during a short drop.
- **Matrix**: a `txnId` on send returns the original `event_id` on retransmission. That makes it the one candidate where an uncertain send can be retried safely, which would remove defects D1 and D3 for it. `M_LIMIT_EXCEEDED` comes with a `Retry-After` header. The `/sync` client-pull model, `m.thread` and the cost of E2EE are INFERRED or UNKNOWN from this iteration's reads.
- **Microsoft Teams** needs an Azure Bot registered with a hosted web address and an Entra app that is single-tenant or uses a managed identity. Creating multi-tenant bots is deprecated after 2025-07-31. So Teams needs a tunnel, like WhatsApp. Per conversation it allows 7 sends per 1 s, 8 per 2 s, 60 per 30 s and 1800 per hour, and 50 RPS per app per tenant. It asks for retries on 429, 412, 502 and 504.
- **References**: ironclaw has built Discord only partly (P2: Gateway intake, DM pairing, thread parity incomplete). Matrix and Teams are P3 and not built. Its Slack setup fails closed for unrouted shared channels and stores scoped AlwaysAllow policies, which is a model for gaps G5 and G6. open-managed-agents is hosted, and its email support is only outbound auth mail. omnigent and buzz have no channel adapters.
- **Ranking (inferred)**: Discord (effort M, local-first), then Matrix (M, or L with E2EE, safe retry, self-hostable), then Teams (L, public endpoint and an Azure tenant). Evidence is in iterations/iteration-005.md.

### 8.2 Email, SMS, iMessage, web push, mobile push

- **Email**: IMAP IDLE is client-initiated (re-issue every 29 minutes), so inbound is local-first with the operator's own mailbox, and SMTP covers outbound. Approvals by reply need a per-prompt token, a linked-sender check and DKIM/DMARC pass from `Authentication-Results`, because From can be forged (inferred). Effort M.
- **SMS (Twilio)**: US traffic needs A2P 10DLC even for a sole proprietor (about $4.50 brand fee once, $2 a month per campaign, 1 number, 1 MPS; fee figures conflict across sources). Twilio enforces STOP and seven other opt-out words; later sends fail with 21610, which must be permanent, and "stop" must not be a Skilled command. Inbound needs a public webhook. Ranks low.
- **iMessage**: BlueBubbles needs an always-on Mac with iMessage active and works through AppleScript plus a Messages database watcher. Skilled already runs on the operator's Mac, so a direct adapter is possible but fragile (no public API, Full Disk Access, the bot sends as the operator's own Apple ID; Apple terms UNKNOWN). Linq is the hosted, paid, no-Mac route.
- **ntfy**: POST to a topic; up to 3 action buttons; the `http` action is sent from the phone, so a reply topic the bot subscribes to keeps it local-first (inferred). Limits on ntfy.sh: 4096-byte messages, 15 MB attachments that expire after 3 hours, 60-request bucket. Self-hosted iOS delivery still goes through ntfy.sh upstream and Firebase/APNs, carrying only "New message".
- **Pushover**: 1024-character messages, 5 MB attachment, 10,000 free messages a month; emergency priority gives acknowledgement only (receipt polling avoids a public callback). Use as an alarm, not an answer channel.
- **Web push**: outbound encrypted POST with a TTL; iOS 16.4+ only for Home Screen web apps, so the PWA needs an HTTPS address the phone can reach. Action buttons on iOS UNKNOWN. Direct APNs/FCM needs a native app and is out of scope.
- **Matrix**: SDK docs confirm the sync-loop bot model (no public URL, file state across restarts, autojoin). Thread and reaction text and E2EE cost remain unread.
- **Full channel order (inferred)**: 1 Discord, 2 ntfy, 3 email, 4 Matrix, 5 iMessage on the host Mac, 6 web push PWA, 7 Teams, 8 SMS; Pushover as an escalation alarm only. Rule: local-first and free first, then answer UI, then effort. Evidence in iterations/iteration-005.md and iteration-006.md.

## 9. Two-Way Flows, Identity and Permissions

- **Blocking gap**: the approval index binds each item to the first chat it reached (`channel-approval.ts:329-333`), and a press from any other chat returns `item-unknown` with no reply (`:705-708`). A prompt delivered to two channels can be answered on only one of them.
- **Already sound**: `answerItem` checks the roster before a per-item lock (`answer.ts:364-371`), with M18 and M19 for races. A chat answer never carries a standing scope (`channel-approval.ts:680`). Links are bound to chat plus sender, use a 6-digit code with a 5-minute TTL and a 5-try lockout, and secrets live in the keychain or a 0600 file.
- **Gaps**: owner and member have identical powers, and run start uses the same check as answer (`channel-link.ts:97-123`). The pending link code is keyed per channel. Group links are possible with a warning. Non-approver refusal counts have no reader. The injection scan is audit-only by design.
- **Design**: an item holds a list of holder chats. The prompt fans out to each permitted actor's linked chats. Each chat resolves through its sender-bound link to an actor, then `may(actor, answer|start|chat, bot, channelTier)` is checked. First answer wins under the existing lock, and every other holder gets an "answered via X" edit or follow-up. `afterFailed` drops only the failing holder.
- **Trust tiers**:
  - (a) Platform-authenticated socket or poll: Telegram, Slack, Discord, Matrix, Signal.
  - (b) Signed webhook: prefer a timestamped HMAC. The WhatsApp HMAC has no timestamp and relies on `seen/` dedupe.
  - (c) Email: trust only the topmost Authentication-Results from the operator's own authserv-id with `dkim=pass` (RFC 8601 §2.5, §5), plus a per-prompt reply token.
  - (d) ntfy: set `deny-all`. Tokens have full account scope, so use single-use HMAC tokens bound to `itemId:choice`.
  - (e) SMS and iMessage: answer-once after a link, never start a run.
- **Groups**: refuse pairing. Allow start or chat only with `mention_only`.

## 10. Delivery Guarantees and the Channel Contract

- **Root cause of D2**: `QueueEntry.platformMessageIds` is written only when the entry goes delivered, so the receipts of chunks that already landed are thrown away. The fix is to persist a receipt per part and resume after the last landed part [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:74-75].
- **The descriptor is thin**: it holds only `name`, `chunkLimit`, `chunkUnit` and `ackPolicy`. There is no rate, markdown dialect, file cap, thread model or retry class [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:104-109].
- **New defect D7 (P2)**: WhatsApp signals throughput limits through error codes in the body (`130429`, `131056` per recipient, `80007`, `4`). The transport classifies by HTTP status only, so a non-429 status would make the send a permanent failure. The status Meta actually returns is UNKNOWN (https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes, accessed 2026-12-12).
- **No pacing**: Telegram allows 1 message per second per chat and 20 per minute per group. Slack allows 1 per second per channel. The drain sends due entries and chunks back to back, which causes the mid-message 429s that D2 turns into `unknown`. The fix is a per-conversation pacer declared by the adapter.
- **Semantics**: keep at-most-once. Retries are earned per adapter:
  - a cursor per part (D2)
  - a pre-connect error class (D1)
  - a send timeout (D5)
  - `idempotentSend`, where only Matrix `txnId` qualifies today (D3)
  - a reconcile hook for `unknown`
  - a head-of-line block per conversation (D4)
  - a dead-letter view in status and needs-you
- **Degradation ladder**: every rich part carries a mandatory `fallbackText`. Buttons fall back to a numbered reply, then to a text code. Markdown is rendered in each adapter's dialect or stripped. A file falls back to a link or host path. A react is skipped with a `degraded` result.
- **Files**: no transport sends or reads a file today. Telegram caps uploads at 50 MB and `getFile` downloads at 20 MB. Each adapter declares its upload and download caps and allowed MIME types.
- **Threads**: declare one model per adapter: `native-thread` (Slack, Discord, Matrix), `forum-topic` (Telegram), `reply-quote` (Signal, WhatsApp) or `none`.
- **Retention**: conversations are pruned only by the manual `bots chat <id> --prune --older-than <days>`. The queue and `seen/` have no retention. Add a retention block, applied on the 60 s tick [SOURCE: .skilled/bin/bots.cjs:108].
- **Contract**: `ChannelDeclarationV2` has fields for intake, trust tier, text, rate, retry classifier, delivery, interactive, files, threads, groups, window and retention. It is built in nine ordered steps: S fixes D1 and D5 first, then the M per-part cursor. The full sketch and effort table are in `iterations/iteration-008.md`.

### 10a. Relay Architecture Decision

- **Today**: the `tunnel:whatsapp` job runs either `cloudflared tunnel run <name>` (the default) or a quick tunnel `--url http://127.0.0.1:8787` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:267-271]. A quick tunnel's hostname changes on every start, so it cannot back the fixed Meta callback URL. Make it diagnostic-only.
- **Sleep**: the platforms already buffer. Telegram keeps updates for 24 hours and Meta retries for 36 hours (then drops; the receiver deduplicates). Slack Socket Mode and Signal buffering are UNKNOWN. Bots run on the host too, so a relay only helps with absences longer than a day or with an "offline" reply. A tunnel adds no availability over pure local.
- **Exposure**: the tunnel's public hostname reaches a listener that checks the HMAC (`X-Hub-Signature-256`, `timingSafeEqual`) and the verify token [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:768].
- **Decision (inferred)**: (A) keep the named tunnel now. (B) Specify a `relay` intake kind in descriptor v2, and build a self-hosted outbound relay when a second webhook-only channel (Teams, SMS) lands or buffering past a day is needed. Its shape: a Cloudflare Worker plus a Durable Object queue (free tier: 100k requests a day, 5 GB SQLite), forwarding raw bytes so the host still verifies and the secrets stay local, with a TTL and delete on ack, and the host dialling out over an authenticated WebSocket. (C) Reject a vendor relay and push gateway in the Orca style, and use ntfy for phone reach.
- **Cheapest availability fix**: there is no sleep or wake handling, so on wake D1 turns pre-connect errors into `unknown`. Classify DNS and connection-refused errors as not sent.
- **Slack closed**: button sends carry a fallback `text: chunk`. Sections are re-split at 3000 code points, plain chunks at 3900, with 5 buttons per actions block [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:62-69]. Socket Mode apps cannot be listed in the Slack Marketplace, so a shared Slack app would need the Events API, a webhook a relay would serve.

## 11. Recommendations

Ranked by value per effort, with correctness of the existing channels ahead of new reach. Each row carries its architecture sketch, effort with the reason, risk, dependencies and evidence (iteration numbers point at `iterations/iteration-NNN.md`).

| # | Recommendation | Architecture sketch | Effort (why) | Risk | Depends on | Evidence |
|---|---|---|---|---|---|---|
| 1 | Pre-connect error class + send timeout (D1, D5) | Carry `cause.code` in the `transport` result. Classify `ENOTFOUND`/`EAI_AGAIN`/`ECONNREFUSED`/`ENET`/`EHOSTUNREACH` as `not-sent`, retryable on the existing back-off. Use `AbortSignal.timeout` per send, with an abort counting as `unknown`. Retry only when the failure is on chunk 0 until #2 lands. | S: three wrappers plus one classifier, and a hung-server and offline test | Low: a wrong class costs one duplicate notice. That is guarded by the chunk-0 rule | none | Findings 1-3. iteration-002 D1/D5. iteration-009 (wake turns queued notices into `unknown`) |
| 2 | Per-part cursor and receipts (D2) | `QueueEntryV2.parts[]` each carry a state and receipt, and the drain resumes after the last landed part. A read-time migration wraps v1 entries as one part. | M: a durable-store schema change with migration and a crash test | Medium: a store migration | none (unlocks full D1 retry) | channel-queue.ts:74-75. iteration-008 finding 1 and step 2 |
| 3 | Multi-holder approval + role split | The index keeps `holders[]` per item. Fan-out goes to each permitted actor's linked chats. Each press is checked by `may(actor, answer\|start\|chat, bot, tier)` under the existing per-item lock, and the other holders get an "answered via X" edit. Owner and member get separate powers. | M: index schema, the edit pass, two-race tests, and a policy file | Medium: it changes a chosen invariant (finding 4) | #2 helps (one entry per holder) | Findings 4-5. iteration-007 design |
| 4 | Per-conversation pacer + head-of-line + provider retry classifier (D3, D4, D7) | The adapter declares `perConversationMinIntervalMs` (Telegram 1 s per chat and 20 per minute per group, Slack 1 s). The drain holds one in-flight entry per conversation. The WhatsApp body codes `130429`/`131056`/`80007`/`4` count as rate-limited. | S-M: drain scheduling plus a per-adapter table | Low | none | iteration-008 findings on pacing and D7 |
| 5 | Retention block (G10, D7 prune) | Prune `seen/` and final-state queue entries on the 60 s tick by TTL from the declaration. | S | Low (keep `seen/` longer than the platforms' 24-36 h redelivery window) | none | iteration-008 retention. iteration-009 buffering windows |
| 6 | `ChannelDeclarationV2` + open registry (G1) | Fields for intake (`poll`, `socket`, `webhook`, `relay`), trust tier, text, rate, retry, delivery, interactive, files, threads, groups, window and retention. Replace the closed channel unions with a registry. | M: touches the queue, delivery and CLI unions | Medium | #1, #4, #5 fold in as fields | iteration-008 contract sketch |
| 7 | ntfy as a phone-reach and alert channel | Outbound POST to a private topic on a self-hosted server or ntfy.sh with `deny-all`. Up to 3 actions, each an `http` action carrying a single-use HMAC token bound to `itemId:choice`. The bot subscribes to a reply topic (local-first, no public URL). Alert text stays minimal. | S-M: outbound is S, and the answer path adds the token store | Medium: an account-scope token leak can answer prompts, mitigated by single-use tokens | #6, #3 (tier d) | iteration-006 ntfy. iteration-007 tier (d). iteration-009 decision C |
| 8 | Discord adapter | A Gateway socket with the DMs plus @mention intents (no privileged review). Send a type 6 deferred ACK within 3 s, then lock and resolve, then edit within the 15-minute token. Treat a 401 as fatal, and stay under the 10k-invalid ban. | M: a new socket client, resume and the ACK-before-lock ordering | Medium: identify cap (1000 per day) and the ban threshold | #6, #3, #4 | iteration-005 Discord |
| 9 | Degradation ladder + markdown dialect + file send | Every rich part carries `fallbackText`. Buttons fall back to a numbered reply, then a text code. Markdown is rendered per dialect or stripped. Files are send-first with per-adapter caps (Telegram 50 MB up and 20 MB down). | M-L: each adapter, plus inbound files later | Medium on inbound files (wider injection surface) | #2, #6 | iteration-008 degradation and files. iteration-002 D6 |
| 10 | Email (IMAP IDLE + SMTP) | IDLE re-issued every 29 min on the operator's own mailbox. Outbound goes over SMTP. An answer needs a per-prompt reply token, the linked sender, and `dkim=pass` in the topmost `Authentication-Results` from the operator's authserv-id. It is answer-only and never starts a run. | M | Medium: From spoofing, mitigated by the tier (c) rules | #3, #6 | iteration-006 email. iteration-007 tier (c) |

After the top ten come Matrix (M, or L with E2EE; the only `txnId` idempotent send), iMessage on the host Mac (M, fragile, terms UNKNOWN) and a web push PWA (M, needs an HTTPS address). Teams (L: Azure Bot, single-tenant, public endpoint) and SMS (10DLC, opt-out words, public webhook) rank last. The self-hosted outbound relay (a Worker plus a Durable Object, raw-byte forwarding, host-side verification) is triggered by the second webhook-only channel, not scheduled. Iteration 9 rejected the vendor relay and the push gateway in the Orca style. [INFERENCE: based on iterations 5, 6 and 9 and the local-first-first rule]

### Challenge of the top three

- **Challenge to #1 (pre-connect class).** Counter-evidence: a proxy or VPN can turn a remote failure into a local `ECONNREFUSED` against the proxy. That still means the request never left, so the class holds. A TLS failure happens before request bytes are written, which is safe but was not probed. HTTP keep-alive reuse can raise `ECONNRESET` on a socket the server half-closed after receiving the body, so `ECONNRESET` must stay `unknown` (finding 2). The real residual risk is finding 3's duplicate chunks, and the chunk-0 rule closes it. The ranking holds. [INFERENCE: based on findings 1-3. Not probed: TLS and `ECONNRESET` cause codes]
- **Challenge to #2 (cursor before pacer).** Counter-evidence: most mid-message failures are 429s from back-to-back chunks (iteration 8), and the cheaper pacer (#4) would cut how often they happen. But D2 is also triggered by offline (D1) and timeout (D5) failures that pacing does not touch, and full D1 retry needs the cursor (finding 3). Verdict: #2 stays ahead in correctness value. #4 can ship first or alongside it because it is independent and S-M. An implementer who wants the fastest drop in incidents should do #4 before #2. The two are close to a tie. [INFERENCE: based on iteration-008 pacing findings and finding 3]
- **Challenge to #3 (multi-holder).** Counter-evidence: the single holder was chosen on purpose (finding 4). Fan-out multiplies interruptions on every linked chat, and it widens the set of chats that can approve, which matters more as weaker tiers arrive. No reference project was shown to fan one approval to several chats. OpenBot and Orca were read as routing to one conversation (iterations 3-4), so this is Skilled-specific design without a precedent. Verdict: keep it at #3, scoped down. Fan-out is opt-in per actor, with a preferred chat first and a second chat only after a timeout (escalation, not broadcast). The role split ships first because it is S on its own and blocks the weaker tiers regardless. [INFERENCE: based on finding 4, finding 5 and iterations 3, 4 and 7]

## Eliminated Alternatives

| Alternative | Why eliminated | Iteration |
|---|---|---|
| Classify D1 by error message | Every network failure reads `fetch failed`; only `error.cause.code` separates them | 10 |
| Retry a timed-out send | An abort cannot prove non-arrival; at-most-once forbids it | 10 |
| Default broadcast fan-out of approvals | Conflicts with the deliberate single-holder invariant and multiplies interruptions; scoped to opt-in escalation | 10 |
| Exactly-once delivery across providers | Only Matrix offers a client transaction id | 8 |
| At-least-once by default | A duplicate approval or notice is worse than a visible `unknown` | 8 |
| A global cross-channel account object | The roster actor plus sender-bound per-chat links already provide it | 7 |
| The injection scan as a gate | The module is audit-only until its false-alarm rate is measured | 7 |
| Quick tunnel as the kept-alive WhatsApp intake | Hostname changes on every start; the Meta callback URL is fixed | 9 |
| Vendor-operated relay and push gateway (Orca model) | Needs a native app and an operated service; ntfy covers phone reach | 9 |
| Direct APNs/FCM adapter | Requires a native Skilled app and signing identity | 6 |
| omnigent and buzz as channel adapter references | Only community links and UI text matched | 5 |

## Divergence Map

No divergent pivots ran: convergence mode was `default` and stop policy `max-iterations`, so convergence was telemetry only. Saturated directions: none recorded. Pivots taken: none. Council artifacts: none. Pivot failures and audited overrides: none. Remaining frontier: none recorded in the registry; the open items are the UNKNOWNs in section 12.

## 12. Open Questions

- Slack Socket Mode buffering while disconnected. Settle with a live disconnect test.
- Signal's server queue window. Settle from the signal-cli or Signal docs, or an offline test.
- The HTTP status of WhatsApp `130429`/`131056`. Settle with a recorded live response.
- Whether a named cloudflared tunnel needs a Cloudflare DNS zone. Settle from the Cloudflare Tunnel docs.
- iMessage automation under Apple's terms. Settle with a legal read.
- Current A2P 10DLC fees (sources conflict). Settle from Twilio pricing at build time.
- Matrix threads, reactions and E2EE cost. Settle from the spec and matrix-rust-sdk docs.
- Web push action buttons on iOS. Settle with a device test.
- The DMARC result values. Settle from RFC 7489.
- Who operates the tinychannels relay. Settle from the repository docs.
- The undici cause codes for TLS failure and `ECONNRESET`. Settle by extending the fetch probe.

## 13. Decision Record Alignment

- The single-holder approval index is a recorded design choice in code comments [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:329]; recommendation #3 changes it only as opt-in escalation, and a build packet should record that as a new decision.
- The 011 messaging-channels packet deferred Discord, other providers, a hosted relay and a web UI (iteration 1); recommendations #7, #8 and #10 pick those up in a new order, and the relay stays deferred behind a trigger.

## 14. Implementation Order and Observable Checks

1. #1 pre-connect class: with the network off, a queued Telegram notice stays `queued` and is sent on reconnect; a hung server produces `unknown` after the timeout.
2. #4 pacer and #2 per-part cursor (either order, see the challenge): a five-chunk message with a forced failure on chunk 3 resumes at chunk 3 with no duplicate.
3. #5 retention: `seen/` and final queue entries older than the TTL are gone after one tick.
4. Role split, then #3 escalation: a member can answer but not start a bot; a second chat receives the prompt only after the timeout and an "answered via X" edit after the first answer.
5. #6 declaration v2 and registry, then the channels #7, #8, #10 and #9 in that order.

## 15. Evidence Boundaries

- Confirmed in code by the orchestrator: the `transport` branch keeping only `error.message` in Telegram and Slack, `platformMessageIds` written only on delivered, the single-holder index and the `item-unknown` press, and `mayStartFromChat` returning `isApprover` (section 18).
- Confirmed by a live probe (iteration 10): Node 26 `fetch` errors read `fetch failed` with `cause.code` `ECONNREFUSED` or `ENOTFOUND`, and an abort raises `AbortError`.
- Inferred: every channel ranking, the relay decision, the trust-tier design and effort sizes.
- UNKNOWN: the items in section 12.

## 16. Workflow and Scope Notes

- Executor: native `deep-research` subagents on Opus at medium effort, one per iteration, dispatched by the orchestrator with a rendered prompt pack per iteration under `prompts/`.
- `maxDurationMinutes` was set to 240 instead of the template's 120 so the duration cap could not cut the run short of ten iterations; the run used about 40 minutes.
- No bots code, reference repository or parent packet doc was changed.

## 17. References

- Runtime: `.skilled/skills/system-skilled-bots/runtime/lib/` (channel.ts, channel-queue.ts, channel-approval.ts, channel-link.ts, channel-telegram.ts, channel-slack.ts, channel-signal.ts, channel-whatsapp.ts, conversation.ts, plist-render.ts).
- Docs: `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, `specs/system-skilled-bots/003-openbot-parity-build/011-messaging-channels/`.
- Reference repositories (read only): OpenBot-main, tinychannels-main, openhuman-main, orca-main, ironclaw-main, open-managed-agents-main, omnigent-main, buzz-main.
- Web sources with access dates are cited in iterations 5, 6, 8 and 9.
- Resource map: `resource-map.md` in this folder.

## 18. Orchestrator Verification

| Claim | File opened | Result |
|---|---|---|
| Telegram keeps only `error.message` on a thrown fetch | channel-telegram.ts:358-363 | Confirmed |
| Slack keeps only `error.message` on a thrown fetch | channel-slack.ts:358-362 | Confirmed |
| Part receipts are written only when the entry goes delivered | channel-queue.ts:74-75 | Confirmed |
| The first chat keeps the approval index | channel-approval.ts:328-333 | Confirmed |
| A press from another chat returns `item-unknown` | channel-approval.ts:705-708 | Confirmed |
| Run start shares the approver check | channel-link.ts:121-123 | Confirmed |

## Convergence Report
- Stop reason: maxIterationsReached
- Total iterations: 10
- Questions answered: 5 / 5
- Remaining questions: 0
- Last 3 iteration summaries: run 8: delivery guarantees and channel contract v2 (0.75); run 9: relay architecture decision (0.79); run 10: final ranked roadmap and challenge (0.65)
- Convergence threshold: 0.05
- Divergence summary: no divergent pivots recorded
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
