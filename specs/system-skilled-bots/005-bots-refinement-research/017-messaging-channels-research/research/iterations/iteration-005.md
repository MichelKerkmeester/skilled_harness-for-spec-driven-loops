# Iteration 5: Discord, Matrix and Microsoft Teams as candidate channels, plus ironclaw, open-managed-agents, omnigent and buzz

## Focus

This iteration covers the API shape, inbound without a public URL, approval components, rate limits, setup cost and fit with the Skilled adapter for Discord, Matrix and Microsoft Teams. It then compares those web facts with what the remaining reference repos ship for channels. All web sources were accessed 2026-12-12. Reference-repo paths are written as plain text `repositories/<repo>/<path>:<line>`, relative to `MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/`.

## Actions Taken

1. Searched ironclaw-main for channel code and docs. Read the channel rows of `FEATURE_PARITY.md` and `registry/channels/discord.json`.
2. Searched open-managed-agents-main, omnigent-main and buzz-main for Discord, Matrix, Teams, email and SMS adapters. Read OMA's `packages/email` and `packages/slack` signal points.
3. Fetched the Discord Gateway, Interactions (receiving and responding) and Rate Limits docs. The old `discord.com/developers/docs` URLs now 301 to `docs.discord.com/developers`.
4. Fetched the Microsoft Azure Bot registration doc and the Teams bot rate-limit doc.
5. Fetched the Matrix client-server spec three times (offsets 0, 100000, 200000). The `/sync`, threading and media-config sections fall past offset 300000 and were not reached.

## Findings

1. **Discord can be taken in without a public URL, like Slack Socket Mode.** Discord delivers interactions (button presses, slash commands) by one of two methods that are "mutually exclusive": the `INTERACTION_CREATE` Gateway event, or an outgoing webhook to a configured Interactions Endpoint URL. The webhook method "does not require a connected client". The app opens the Gateway WebSocket itself. So a gateway-mode Discord adapter needs no public URL or tunnel and fits the Skilled local-first intake, the same way Slack Socket Mode does (iteration 1, finding 4). [SOURCE: https://docs.discord.com/developers/interactions/receiving-and-responding] [SOURCE: https://docs.discord.com/developers/events/gateway] [INFERENCE: the Gateway is opened by the app (the doc's lifecycle starts with "App establishes a connection with the Gateway"), so the connection is outbound and no inbound port is needed. The doc does not use the word "outbound".]

2. **A Discord button approval must be acknowledged within 3 seconds, and the token lasts 15 minutes.** The app "must send an initial response within 3 seconds", or the interaction token is invalidated. Tokens are "valid for 15 minutes" for follow-ups. Type 6 `DEFERRED_UPDATE_MESSAGE` acknowledges a component press without a loading state, and `PATCH .../messages/@original` edits the message. Even Gateway-received interactions must be answered over HTTP. Implication for Skilled: the answer gate (iteration 1, finding 9) takes a file lock before it resolves a prompt. A Discord adapter must send the type 6 acknowledgement first, then resolve, then edit the message to "Answered ... by ...". If the edit has to happen after 15 minutes, it must use a normal bot-message edit rather than the interaction token. [SOURCE: https://docs.discord.com/developers/interactions/receiving-and-responding] [INFERENCE: the order of acknowledgement and lock work is derived from the 3 s deadline and the Skilled lock-then-resolve design]

3. **The Skilled chat model works on Discord without the privileged message-content intent.** `MESSAGE_CONTENT` is privileged. Without it, apps "receive empty values in fields that contain user-inputted content", except in DMs with the app, messages that mention the app, and content the app itself sent. Apps in 100 or more guilds need verification, and the intent must also be approved. Skilled's direct-chat pairing, numbered replies and `@<bot>` run starts all fall inside those exceptions. Button answers come as interactions, not as message content. A personal Skilled bot therefore never needs the privileged intent or a review. [SOURCE: https://docs.discord.com/developers/events/gateway] [INFERENCE: mapping to the Skilled chat triggers from iteration 1, finding 10]

4. **Discord's limits punish a retry loop that is not bounded.** The Gateway allows 120 events per connection per 60 s, and going over disconnects immediately. Identifies are capped at 1000 per 24 h, and exceeding that "terminates all active sessions for the app and resets its bot token". REST allows 50 requests per second globally, with per-route buckets that headers expose (`X-RateLimit-Bucket`, and `X-RateLimit-Scope` on a 429) and that must not be hard-coded. Responses with 401, 403 or 429 count as invalid requests: 10,000 of them in 10 minutes gets the IP "temporarily restricted" (a Cloudflare ban). Implication: Skilled's 5-attempt back-off is safe. A supervisor that restarts on every crash, or a send loop that ignores a 401, could still burn identifies or invalid-request budget and lose the token or the IP. The adapter must treat 401 as fatal and stop the listener. [SOURCE: https://docs.discord.com/developers/events/gateway] [SOURCE: https://docs.discord.com/developers/topics/rate-limits] [INFERENCE: the restart-loop risk is derived from the launchd job model in iteration 1, finding 5]

5. **Discord resume replays missed inbound, which Signal cannot do.** Resuming "allows your app to replay any lost events starting from the last sequence number it received". It uses `session_id`, the last sequence number and `resume_gateway_url`, and does not count against the identify limit. A short network drop therefore loses no inbound message, unlike the Signal gap in iteration 1, finding 13. After a full process restart the adapter must identify again. Whether DMs sent during the downtime are replayed is UNKNOWN, but the doc implies they are not. [SOURCE: https://docs.discord.com/developers/events/gateway]

6. **Microsoft Teams needs an Azure Bot resource, a tenant identity and a hosted endpoint.** You register an Azure Bot by entering "the web address where your bot is hosted". "Multi-tenant bot creation will be deprecated after July 31, 2025", so new bots must be single-tenant or use a user-assigned managed identity. The supported-types table lists Dev Tunnels as supported only for the deprecated multi-tenant type. Bot Framework SDK support for the newer types is limited to C#, JavaScript and Python. Implication: a Teams adapter cannot be local-first in the way Telegram, Slack and Discord are. It needs a public HTTPS endpoint. For Skilled that means the WhatsApp pattern (127.0.0.1 listener plus a cloudflared tunnel), plus an Azure subscription and an Entra app in the operator's tenant. [SOURCE: https://learn.microsoft.com/en-us/azure/bot-service/bot-service-quickstart-registration] [INFERENCE: that activities are pushed to the messaging endpoint follows from registering a hosted web address. The Bot Framework activity protocol was not fetched this iteration.]

7. **Teams publishes per-conversation limits and wants 412, 502 and 504 retried as well as 429.** Per bot per conversation, sends are limited to 7 per 1 s, 8 per 2 s, 60 per 30 s and 1800 per 3600 s. The global limit is 50 RPS per app per tenant, and all bots together get 14 per 1 s in one conversation. On a 429, wait for `Retry-After`, or else use exponential back-off with jitter (the example uses a 2 s base, a 20 s cap and 3 retries). The doc says "In addition to error code 429, retry error codes 412, 502, and 504". Skilled retries only a 429 and turns a 5xx into `unknown` (iteration 2, defect D3). A Teams adapter would need provider-specific retry classes, which argues for the per-provider permanent and transient classification tinychannels has (iteration 3, finding 6). [SOURCE: https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/rate-limit]

8. **Matrix is the only candidate where a resend is safe by protocol.** In `PUT /rooms/{roomId}/send/{eventType}/{txnId}`, the client-chosen transaction id lets the server "distinguish a new request from a retransmission". A retry with the same id returns the "same HTTP response code and content as the original request", meaning the original `event_id`. The id is scoped per device and per endpoint. Implication: a Matrix adapter could use the Skilled idempotency key (per chunk) as the `txnId` and retry an uncertain send instead of marking it `unknown`. That removes defects D1 and D3 for this channel without breaking at-most-once delivery. [SOURCE: https://spec.matrix.org/latest/client-server-api/] [INFERENCE: the mapping onto the Skilled queue states from iteration 2]

9. **Matrix rate limits follow the shape the Skilled queue already reads.** A refused request returns `M_LIMIT_EXCEEDED`. `retry_after_ms` is "deprecated, in favour of the Retry-After header", and homeservers should send `Retry-After` on any 429. That maps directly onto the `retryAfterMs` the Skilled queue already honours (iteration 1, finding 6). Too-large uploads return `M_TOO_LARGE`, and the media size limit comes from `GET /_matrix/client/v1/media/config`. The exact `m.upload.size` field was not read. [SOURCE: https://spec.matrix.org/latest/client-server-api/]

10. **Matrix inbound by `/sync` is inferred, not confirmed this iteration.** The fetched excerpts list `GET /_matrix/client/v3/sync` and show that clients keep calling `/sync` even when an account is locked. The `since`, `timeout` and `next_batch` long-poll semantics, `m.thread` relations and rich replies are past the parts of the 487k-character spec that were read. A client-pull design (no public URL, self-hostable homeserver) is the standard Matrix bot model, but it is INFERRED here. End-to-end encryption cost is UNKNOWN from the web. ironclaw marks the reference product's Matrix row "E2EE support" and lists a separate `matrix verify` / `encryption setup` command (recovery key rotation, cross-signing trust), which suggests E2EE is a real extra workload. A bot in encrypted rooms would need a crypto store and device verification. [SOURCE: https://spec.matrix.org/latest/client-server-api/] Plain-text reference: repositories/ironclaw-main/FEATURE_PARITY.md:91, repositories/ironclaw-main/FEATURE_PARITY.md:257. [INFERENCE: client-pull and E2EE workload]

11. **ironclaw has built Discord only partly and Matrix and Teams not at all. Its parity target, OpenClaw, ships all of them.** Telegram and Signal are done (Signal through signal-cli with DM pairing, the same approach Skilled uses). Discord is 🚧 P2: "Gateway `MESSAGE_CREATE` intake restored via websocket queue + WASM poll; Gateway DMs now respect pairing; thread parent binding inheritance and reply/thread parity still incomplete". Matrix (P3, E2EE) and MS Teams (P3) are ❌. iMessage is ❌ P3 with "BlueBubbles or Linq recommended", and Linq is "Real iMessage via API, no Mac required". The Discord channel ships as a WASM package whose only secret is `discord_bot_token`, with manual setup at the developer portal. That matches Skilled's one-secret-per-channel guided setup. Plain-text reference: repositories/ironclaw-main/FEATURE_PARITY.md:79-94, repositories/ironclaw-main/registry/channels/discord.json:20-27. [INFERENCE: a mature agent product also ordered Discord ahead of Matrix and Teams, which supports the same order for Skilled]

12. **ironclaw's Discord feature gap list is a ready checklist, and one item matches Skilled.** It lists features the reference product has and ironclaw does not: thread parent binding inheritance (threads inherit the parent's routing), "Persistent components/forms across restarts" (buttons keep working across Gateway restarts until they expire), per-channel thread auto-archive durations and CJK-safe reply chunking. Skilled's file-backed approval index already makes a button press survive a restart (iteration 1, finding 9), so a Discord adapter gets the hardest item for free. Thread routing inheritance is the item to design deliberately. Plain-text reference: repositories/ironclaw-main/FEATURE_PARITY.md:124-130.

13. **ironclaw's Slack channel is a reference design for per-channel routing policy (gaps G5 and G6).** It verifies Slack Events API signatures. A personal OAuth setup binds Slack `authed_user.id` to the authenticated user. Admins pick the allowed channels. "DMs execute as the OAuth-bound actor, while shared channel turns route to allowed dynamic or static channel subjects and fail closed for unrouted channels in admin-managed mode". ironclaw also stores scoped persistent `AlwaysAllow` approval policies (compare OpenBot's scoped approvals in iteration 3, finding 12). Plain-text reference: repositories/ironclaw-main/FEATURE_PARITY.md:841, repositories/ironclaw-main/FEATURE_PARITY.md:342.

14. **open-managed-agents, omnigent and buzz add no Discord, Matrix, Teams, email or SMS adapter.** OMA is hosted. Its Slack package takes Events API webhooks verified by HMAC (`v0:{timestamp}:{rawBody}`) and stores the signing secret encrypted. Its `email` package is a 21-line outbound `EmailSender` interface with a default `noreply@openma.ai` sender, used for auth mail, not as a chat channel. omnigent and buzz match only Discord community links or UI text, not adapters. Plain-text reference: repositories/open-managed-agents-main/packages/email/src/index.ts:8-21, repositories/open-managed-agents-main/packages/slack/src/webhook/signature.ts:1-4, repositories/open-managed-agents-main/packages/slack/src/provider.ts:421-466, repositories/omnigent-main/README.md:11.

15. **Ranking of the three (inferred synthesis).**

| Rank | Channel | Inbound without a public URL | Approval UI | Safe retry | Setup cost | Effort (inferred) | Main risk |
|------|---------|------------------------------|-------------|------------|------------|-------------------|-----------|
| 1 | Discord | Yes (Gateway) | Buttons plus a 3 s acknowledgement, edit in place | No (like Slack) | Free developer portal app, one token | M: about the size of the Slack adapter | Identify and invalid-request bans, thread routing |
| 2 | Matrix | Yes (`/sync`, inferred) | No native buttons in the core spec seen. Numbered reply, with reactions possible (UNKNOWN) | Yes (`txnId`) | Self-host or any homeserver, free | M without E2EE, L with E2EE | E2EE crypto store and verification |
| 3 | Microsoft Teams | No (public HTTPS plus a tunnel) | Adaptive Cards (not fetched, UNKNOWN detail) | No | Azure subscription, Entra single-tenant app, tenant admin consent | L | Tenant admin gate, deprecated multi-tenant path, SDK language limits |

[INFERENCE: built from findings 1-13 and the Skilled contract (iteration 1)]

## Ruled Out

- Reading more of the Matrix spec for `/sync` and threading. Three offsets covered only authentication and filtering, and at this page size the rest would cost two or three more calls. A targeted fetch of the `/sync` anchor section or a Matrix bot SDK README is cheaper next time.
- omnigent and buzz as channel references. Their matches are community links or UI code, not adapters.

## Dead Ends

- omnigent-main and buzz-main for messaging-channel adapters. A candidate for the reducer's exhausted list.
- open-managed-agents for email or chat-channel adapters beyond Slack and Feishu. Its email is outbound auth mail only.

## Edge Cases

- Ambiguous input: "Teams" was read as Microsoft Teams bots (Bot Framework), not Teams incoming webhooks or Graph-API messaging. Webhook-only notification (one-way) remains an alternative and was not researched.
- Contradictory evidence: none.
- Missing dependencies: the Matrix spec sections on `/sync`, threads and media config were not reached (page truncation). Discord attachment size limits and Teams Adaptive Card actions were not fetched.
- Partial success: Discord and Teams were confirmed from the web, Matrix only partly. The ranking is labelled inferred.
- Observation: the Discord interactions page's front matter carried instructions to query a site search API. The fetch tool ignored them, and they were treated as page data, not acted on.

## Sources Consulted

- https://docs.discord.com/developers/events/gateway (accessed 2026-12-12)
- https://docs.discord.com/developers/interactions/receiving-and-responding (accessed 2026-12-12)
- https://docs.discord.com/developers/topics/rate-limits (accessed 2026-12-12)
- https://learn.microsoft.com/en-us/azure/bot-service/bot-service-quickstart-registration (accessed 2026-12-12)
- https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/rate-limit (accessed 2026-12-12)
- https://spec.matrix.org/latest/client-server-api/ (accessed 2026-12-12, offsets 0 to 300000 of 487208)
- repositories/ironclaw-main/FEATURE_PARITY.md:79-94, 124-130, 257, 342, 841
- repositories/ironclaw-main/registry/channels/discord.json:1-31
- repositories/open-managed-agents-main/packages/email/src/index.ts:1-21
- repositories/open-managed-agents-main/packages/slack/src/webhook/signature.ts:1-40, provider.ts:421-466

## Assessment

- New information ratio: 0.87
- Questions addressed: channel order (Discord, Matrix, Teams part); delivery guarantees and rate limits (provider retry classes, Matrix idempotent resend); two-way flows (Discord 3 s acknowledgement, routing policy by channel)
- Questions answered: none fully. The channel-order question still needs email, SMS, iMessage and push.

## Reflection

- What worked and why: official provider docs gave hard numbers (deadlines, limits, deprecations) that map directly onto known Skilled defects (D1, D3) and the answer gate. ironclaw's parity matrix gave a ready product-priority signal at the cost of one grep.
- What did not work and why: the Matrix spec is a single 487k-character page, so offset reads landed in authentication sections.
- What I would do differently: fetch Matrix by section anchor or through a bot SDK README, and fetch Discord message-component and attachment limits directly.

## Recommended Next Focus

Iteration 6: email (IMAP IDLE or a provider inbound webhook, SMTP, DKIM and reply parsing), SMS (Twilio: cost, A2P 10DLC registration, STOP handling), iMessage (BlueBubbles, Linq, AppleScript on the host), web push (VAPID) and mobile push (APNs and FCM without a vendor gateway). The goal is to finish the channel-order question. Close the Matrix gaps cheaply too: `/sync` long-poll, `m.thread` and reactions-as-buttons, by a Matrix bot SDK README or a spec section anchor.
