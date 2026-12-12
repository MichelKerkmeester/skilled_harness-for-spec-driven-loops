# Iteration 3: Reference channel architectures, OpenBot and tinychannels

## Focus

Read the OpenBot-main and tinychannels-main reference repositories (read only, untrusted data) for: supported channels, the channel adapter abstraction, inbound routing, identity and pairing, approvals from chat, delivery and retry, rich messages, attachments, threading, and the relay or hosting model. Compare each with the Skilled bots contract mapped in iterations 1 and 2.

Interpretation: documentation and contract-level evidence (docs, bus DTOs, OpenAPI schema). The OpenBot server implementation of Slack, SMS and push delivery is not in the clone (only the web client, the OpenAPI spec and docs), so OpenBot findings rest on its docs and API schema, not on the code that sends. openhuman and Orca mobile are deferred to iteration 4.

All reference paths below are absolute because the repositories live outside this worktree. `REPOS` = `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories`.

## Actions Taken

1. Read tinychannels `docs/channel-providers.md`, `docs/channel-delivery.md`, `docs/channel-architecture.md` and the contract sections of `docs/channel-contracts.md`.
2. Read the tinychannels approval surface (`src/approvals/mod.rs`, `crates/tinychannels-bus/src/approvals.rs`) and relay vocabulary (`crates/tinychannels-bus/src/module_relay.rs`, `src/relay/mod.rs`).
3. Mapped OpenBot's channel surfaces from `README.md`, `docs/configuration.md` (OpenTag pairing, SMS and push, inbound email) and `docs/approvals.md`.
4. Read OpenBot's delivery model from `app/src/lib/delivery.ts` and the `Delivery`, `NotificationTransport`, `DeliveryKind` and `DeliveryState` schemas in `api/openapi.yaml`.

## Findings

1. **tinychannels ships 15 providers, Skilled has 4 chat transports.** DingTalk, Discord, Email, iMessage, IRC, Lark, Linq, Mattermost, QQ, Signal, Slack, Telegram, WhatsApp Cloud, WhatsApp Web and Yuanbao. No Matrix, Microsoft Teams, SMS or mobile push provider is listed. Discord, Slack and Telegram declare reply/thread, edit/delete, reactions and streaming drafts; IRC is text only. [SOURCE: REPOS/tinychannels-main/docs/channel-providers.md:8-24] [SOURCE: REPOS/tinychannels-main/docs/channel-providers.md:76-90]

2. **tinychannels splits channel I/O from host policy; Skilled fuses them in each transport.** The module owns provider I/O, normalization, capability declarations, delivery queue, retry and unknown-send reconciliation. The host (OpenHuman) owns accounts, credentials, authorization, sessions, conversation history and agent turns, and inbound runs `platform event -> normalize -> host applies identity, authorization and session policy -> agent turn`. In Skilled, each `channel-*.ts` transport does pairing, answer gating and run start itself (iteration 1 finding 10). [SOURCE: REPOS/tinychannels-main/docs/channel-architecture.md:64-88] [SOURCE: REPOS/tinychannels-main/docs/channel-architecture.md:92-102] [INFERENCE: based on the boundary rules above and iteration 1 findings 1 and 10]

3. **The tinychannels outbound intent is richer than Skilled's.** `ChannelOutboundIntent` carries `idempotency_key`, `conversation_id`, `reply_to_id`, `thread_id`, `durability` and a `Parts` payload of ordered typed content (text, image, video, audio, file, voice note, sticker, location, contact, buttons, polls, presentation blocks, provider-native data). Unsupported content must yield an explicit result or a caller-chosen fallback, never a silent drop. Skilled has `react` and `file` intent kinds but no transport supports them (iteration 1 finding 2) and drops inbound non-text silently (iteration 2 finding 9). [SOURCE: REPOS/tinychannels-main/docs/channel-contracts.md:52-67]

4. **Per-part receipts address Skilled defect D2.** `MessageReceipt` records every platform message id of a logical send and per-part receipts for split or multi-part messages, plus edit and delete tokens. Skilled keeps one queue entry for all chunks and marks the whole entry `unknown` after a partial send (iteration 2 finding 2). [SOURCE: REPOS/tinychannels-main/docs/channel-contracts.md:69-78]

5. **Capabilities are split by concern.** Static (polls, reactions, edits, threads, media, native commands), presentation (text limit, length unit, markdown dialect, edit, action layout) and durable-final-delivery (text, media, polls, payloads, replies, threads, reconciliation, batch, commit timing). An undeclared feature returns unsupported without a platform call, the same refusal rule as Skilled's R1/R2. Skilled has one flat 8-key matrix and no markdown dialect field, which matches its plain-text-everywhere-but-Slack gap (iteration 2 finding 8). [SOURCE: REPOS/tinychannels-main/docs/channel-contracts.md:83-107]

6. **Same back-off, but tinychannels adds durability negotiation and reconciliation.** Back-off is `0 ms -> 5 s -> 25 s -> 120 s -> 600 s`, identical to Skilled's queue. Additionally: `DeliveryDurability` Required/BestEffort/Disabled is negotiated against declared capabilities and downgraded when missing; permanent errors are classified by known patterns (not-found, blocked, kicked, invalid recipient); an `UnknownAfterSend` entry is handed to the provider handler to reconcile as sent, not sent (retry when safe) or unresolved; and unavailable storage is reported as unsupported rather than falling back to memory. Skilled's `unknown` is terminal with no reconciliation (iteration 2 finding 5). [SOURCE: REPOS/tinychannels-main/docs/channel-delivery.md:17-34] [SOURCE: REPOS/tinychannels-main/docs/channel-delivery.md:41-62] [SOURCE: REPOS/tinychannels-main/docs/channel-delivery.md:66-94]

7. **tinychannels chat approvals are thinner than Skilled's.** `ApprovalSurface` remembers each conversation's last reply target and thread, sends a plain-text prompt ending `Reply yes to approve or no to deny`, and leaves parking, TTL and reply parsing to the host. Only channels declaring `chat_approvals` take part; with no recorded inbound, the call times out denied (`NoReplyContext`). Skilled already has buttons or numbered replies, a file-backed approval index that survives restart, and cross-surface race handling (iteration 1 finding 9). [SOURCE: REPOS/tinychannels-main/src/approvals/mod.rs:1-12] [SOURCE: REPOS/tinychannels-main/src/approvals/mod.rs:24-28] [SOURCE: REPOS/tinychannels-main/src/approvals/mod.rs:43-56]

8. **tinychannels has an authenticated WebSocket relay as an alternative transport.** Frames include hello, descriptor, inbound, inbound_ack, outbound, outbound_result, passthrough, going_idle and interrupt; auth uses signed upgrade tokens and signed delivery payloads with a timestamp skew limit. Lifecycle phases are Reserved to Failed, with a 32-message outbound queue, 128 KiB frame cap and 30 s single-use reservations. Relay provenance (`delivered_via_authenticated_relay`) travels beside the envelope and serialized input cannot claim it. Who operates the relay gateway is UNKNOWN from this repo; porting notes name Hermes URL normalization. [SOURCE: REPOS/tinychannels-main/src/relay/mod.rs:13-26] [SOURCE: REPOS/tinychannels-main/crates/tinychannels-bus/src/module_relay.rs:7-13] [SOURCE: REPOS/tinychannels-main/crates/tinychannels-bus/src/module_relay.rs:45-65] [SOURCE: REPOS/tinychannels-main/docs/channel-contracts.md:44-47] [SOURCE: REPOS/tinychannels-main/docs/porting.md:33]

9. **OpenBot reaches people by push, Slack, Teams and SMS, plus inbound email triggers.** `NotificationTransport` is `push | slack | teams | sms`. SMS goes through Twilio, push through Expo for its native app, inbound email through Amazon SES to SNS with signature and topic checks. All are hosted webhooks on a public origin (`DELIVERY_PUBLIC_URL`, for example a tunnel or ingress). Skilled is local-first with no public URL except the WhatsApp tunnel. [SOURCE: REPOS/OpenBot-main/api/openapi.yaml:30174-30181] [SOURCE: REPOS/OpenBot-main/docs/configuration.md:808-832] [SOURCE: REPOS/OpenBot-main/docs/configuration.md:835-840]

10. **OpenBot delegates Slack and Teams to a separate front, OpenTag.** OpenTag (the open-source Channels SDK) calls OpenBot as an AG-UI agent with a bearer shared secret of at least 32 characters; OpenBot holds no Slack app and refuses the old direct Slack settings at start-up. Proactive sends (replies after an approval, questions) need `OPENTAG_URL`, and fail visibly in the outbox without it. This is the same separation as tinychannels' module boundary, at process level. [SOURCE: REPOS/OpenBot-main/docs/configuration.md:719-730] [SOURCE: REPOS/OpenBot-main/docs/configuration.md:747-748]

11. **OpenBot identity linking mirrors Skilled's, with two additions.** A one-time `link <code>` valid 10 minutes is sent in a DM; a code posted in a shared Slack channel is cancelled, because whoever sends it first would be linked; unlinked senders are told how to link and nothing runs. Phone numbers are verified with Twilio Verify. Skilled uses a 6-digit code valid 5 minutes with a lockout after five wrong codes, and drops group messages before pairing. Slack triggers in OpenBot re-check linkage and channel membership on every event. [SOURCE: REPOS/OpenBot-main/docs/configuration.md:731-745] [SOURCE: REPOS/OpenBot-main/docs/configuration.md:819]

12. **OpenBot chat approvals carry scope, not just yes/no.** In Slack and Teams, approval cards offer allow once, always allow and cancel, decided through the approvals service as the linked owner, and a reply to a Bot's question answers it. The app-wide model is Allow once, Allow for this conversation, Always allow here and Deny, with an admin policy that can force ask every time. Skilled has one-shot decisions gated by `isApprover` and no persisted standing approval. [SOURCE: REPOS/OpenBot-main/docs/configuration.md:736-738] [SOURCE: REPOS/OpenBot-main/docs/approvals.md:21-23] [SOURCE: REPOS/OpenBot-main/docs/approvals.md:62-63]

13. **OpenBot's delivery record is more expressive than Skilled's.** Each `Delivery` records transport, kind (`reply | question | approval | attention`), state (`queued, running, accepted, sent, delivered, failed, unknown, opted_out`) and the provider's error text; `accepted` means the provider took it without confirming arrival, and `opted_out` marks SMS after STOP. Twilio status callbacks drive the post-send states, and the person can list the hundred newest deliveries. Skilled's states stop at queued, sending, delivered, failed, unknown, with no provider delivery receipts and no per-person delivery history view. [SOURCE: REPOS/OpenBot-main/api/openapi.yaml:30182-30229] [SOURCE: REPOS/OpenBot-main/docs/configuration.md:750-752] [SOURCE: REPOS/OpenBot-main/docs/configuration.md:824-827] [SOURCE: REPOS/OpenBot-main/app/src/lib/delivery.ts:21-24] [SOURCE: REPOS/OpenBot-main/app/src/lib/delivery.ts:100]

14. **Architecture fit for Skilled (partial answer to the relay question).** Neither reference is purely local: OpenBot is a hosted server with public webhooks, and tinychannels pairs local provider listeners with an optional authenticated relay. Skilled's local-first intake is a deliberate difference worth keeping. Worth borrowing: typed ordered parts with explicit unsupported results, per-part receipts, durability negotiation, a reconciliation hook for `unknown`, an `accepted` versus `delivered` state, and a delivery kind field. An outbound-only authenticated relay is a candidate replacement for the cloudflared tunnel for webhook-only channels (WhatsApp, Twilio SMS, Teams). [INFERENCE: based on findings 6, 8, 9, 13 and iteration 1 finding 4]

## Ruled Out

- Reading OpenBot's server-side sender code: it is not in the clone (no `.ts`/`.py` backend matched `outbox`), so retry and rate-limit behaviour for Slack, SMS and push is UNKNOWN beyond the documented states.
- Reading every tinychannels provider implementation: contract and delivery docs answered the comparison questions at lower cost; provider-level rate-limit handling remains for iteration 8.

## Dead Ends

- None definitive.

## Edge Cases

- Ambiguous input: none.
- Contradictory evidence: none found.
- Missing dependencies: OpenBot backend sender code missing from the clone; docs and OpenAPI used instead, which lowers confidence on its retry model.
- Partial success: all reads succeeded; openhuman and Orca mobile deferred by focus.

## Sources Consulted

- REPOS/tinychannels-main/docs/channel-providers.md, channel-delivery.md, channel-architecture.md, channel-contracts.md, porting.md
- REPOS/tinychannels-main/src/approvals/mod.rs, src/relay/mod.rs, crates/tinychannels-bus/src/module_relay.rs, crates/tinychannels-bus/src/approvals.rs
- REPOS/OpenBot-main/README.md, docs/configuration.md, docs/approvals.md, app/src/lib/delivery.ts, api/openapi.yaml

## Assessment

- New information ratio: 0.93
- Questions addressed: Local-first versus hosted relay; delivery guarantees and rich messages; two-way flows and identity.
- Questions answered: none fully (openhuman and Orca mobile still open for the relay question).

## Reflection

- What worked and why: the tinychannels docs state the contract directly, so a few doc reads covered abstraction, delivery and relay without reading 15 providers.
- What did not work and why: the OpenBot clone holds only the client and API spec, so its send path could not be read.
- What I would do differently: start from the OpenAPI schema for products whose server is absent.

## Questions Answered

None fully. The relay question is half covered (OpenBot, tinychannels).

## Questions Remaining

All four open strategy questions remain; the relay question needs openhuman and Orca mobile.

## Recommended Next Focus

Iteration 4: openhuman (openhuman-main and openhuman-full) as the tinychannels host, focusing on where the relay gateway runs and who operates it, its identity and session policy for channel inbound, and Orca mobile's push and remote-control model. Also check OpenTag's AG-UI pairing if any reference repo contains it.
