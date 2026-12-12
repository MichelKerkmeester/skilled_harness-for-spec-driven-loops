# Iteration 4: openhuman and Orca mobile, relays, pairing, push and phone approvals

## Focus

Read openhuman-main (the tinychannels host) and orca-main (Orca desktop, mobile app and its cloud relay and push gateway), read only and untrusted data. Questions: where the relay runs and who operates it, how channel inbound is authorized, how mobile push and pairing work, whether payloads are end-to-end encrypted, and how approvals and access requests reach a phone. Compared with the Skilled bots surface mapped in iterations 1 and 2 and the references in iteration 3.

Interpretation: openhuman-main and openhuman-full have the same top-level layout, so openhuman-main alone was read. The other repos named in the focus (ironclaw, omnigent, open-managed-agents, buzz, hermes-muse, OpenGhost) were only sized by a count of Markdown files that mention Telegram, Slack, Discord, APNs or web push: ironclaw 160, open-managed-agents 34, omnigent 30, buzz 21, hermes-muse 2, OpenGhost 2. They are deferred to the next iteration.

Reference-repo citations are plain text in the form `repositories/<repo>/<path>:<line>`. `repositories/` is `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/`.

## Actions Taken

1. Read the openhuman channels feature doc and the iOS companion and tunnel sections of its architecture doc and its privacy doc.
2. Read openhuman's channel sender allowlist (`openhuman-embed/src/channels.rs`) and its per-channel tool rules (`tools/rules`).
3. Read Orca's cloud README (relay, push gateway, connector), the push wire contract and its limits.
4. Read Orca's connector contracts: who may ask a bot, access requests, reply files and buttons, and sealed logins. Also read the mobile permission-mode copy.

## Findings

1. **openhuman runs tinychannels as a separate module behind a typed bus.** The module normalizes platform messages into typed envelopes and ordered parts. The OpenHuman host checks access, picks the agent and binds the message to a durable session before a turn. This confirms in a shipping product the module-host split from iteration 3 finding 2. openhuman lists 15 providers, 14 of them built into the desktop app and 8 with an in-app setup flow. The rest are configured in `config.toml`. Sources: repositories/openhuman-main/docs/gitbooks/en/features/channels.md:12-21 and :50-68.

2. **openhuman has three credential modes, and only the managed mode uses the vendor backend.** "Connect via OpenHuman (managed)" is brokered by the OpenHuman backend, covers Telegram (a managed bot you DM) and Discord (account link or OAuth install), and stores no tokens on the machine. In "your own credentials" mode you own the platform account, the rate limits and any webhook endpoint. Web chat and iMessage are local with no credentials, and iMessage is driven through AppleScript with Full Disk Access. Webhook channels need an HTTPS endpoint the provider can reach. Sources: repositories/openhuman-main/docs/gitbooks/en/features/channels.md:84-92 and :70.

3. **openhuman authorizes channel inbound with a static allowlist, not pairing.** A Telegram channel takes `allowed_users` (usernames or numeric ids), where `["*"]` allows everyone, and `mention_only` restricts group replies to messages that mention the bot. For email, an empty `allowed_senders` in `config.toml` denies everyone, but a blank field in the Connections UI becomes `["*"]` and allows any sender. That is a documented footgun. Skilled's host-initiated pairing code with lockout is the stronger model (inferred), and it should never get a UI default that widens to everyone. Sources: repositories/openhuman-main/crates/openhuman-embed/src/channels.rs:21-58 and repositories/openhuman-main/docs/gitbooks/en/features/channels.md:82.

4. **openhuman scopes tool policy by channel.** `tool_rules` entries carry a `when` condition over `channel`, `agent` and `origin`. A test denies the `shell` tool when the session's channel is `telegram` and still allows it on `web`. This is a concrete design for Skilled gap G6 (no per-channel or per-bot policy). A bot started from a chat could run with a narrower permission set than one started at the terminal. Sources: repositories/openhuman-main/crates/openhuman-core/src/tools/rules/ops_tests.rs:122-134 and repositories/openhuman-main/crates/openhuman-core/src/tools/rules/ops.rs:83-92.

5. **openhuman routes proactive messages to one "active route", and replies go back on the channel they came from.** A channel gets proactive messages (cron, triggers) only if it has a default delivery target, and channels without one are skipped. The active route defaults to the in-app Web chat and can be changed without a restart. Skilled routes notices per bot and channel binding (iteration 1), so a single operator-level default for unbound notices is the comparable idea (inferred). Sources: repositories/openhuman-main/docs/gitbooks/en/features/channels.md:38-40 and :103-105.

6. **openhuman's phone client pairs by QR code over an end-to-end encrypted relay run by its vendor.** The iOS app is a thin client with no core on the device. It reaches the desktop by direct LAN HTTP, then a Socket.IO `TunnelTransport` relay, then a cloud HTTP fallback. Pairing works in five steps. The desktop registers a tunnel, and the backend returns a single-use pairing token with an expiry. The desktop shows `openhuman://pair?cid=&pt=&cpk=&rpc=&exp=` as a QR code. The phone scans it and makes an X25519 key pair. The backend consumes the token and issues a per-device session token. Both sides then derive an XChaCha20-Poly1305 key. The backend is a blind forwarder that never sees plaintext. Pairing tokens are hashed at rest, sessions can be revoked from the desktop, and the session key lives in memory only, so a restart means pairing again. The tunnel protocol is served by the TinyHumans backend. This answers iteration 3's open question about who operates the relay: the vendor does. Sources: repositories/openhuman-main/docs/gitbooks/en/developing/architecture.md:335-382.

7. **Orca's relay is vendor-hosted, both ends dial out, and its wire contract is public.** Phones and desktops never talk directly. Each opens an outbound WebSocket to a relay cell, and the relay pairs and splices the two sessions. A director assigns hosts to cells. The relay source and contract are MIT in the repo, and Terraform, runbooks and deployment live in a private `stablyai/orca-cloud` repo. The relay contract mentions "opaque E2EE catalogs", which suggests the payloads are end-to-end encrypted. That is inferred from one comment and not verified in the crypto code. Sources: repositories/orca-main/cloud/README.md:1-7 and :66-70, and repositories/orca-main/cloud/packages/relay-contract/src/protocol-limits.ts:4.

8. **Orca's mobile push is a separate gateway that holds the APNs key, and the host proves itself with its relay key.** Phones hold no Orca credential for the push gateway. The desktop answers an encrypted challenge with its X25519 relay key to get a 24-hour session, registers each paired phone's native token and asks for pushes. The gateway queues one notification per event, enforces per-host quotas and retires tokens that Apple or Google report unregistered. Provider push is the only OS-banner path, and the socket only dismisses notifications and reconciles the tray. FCM collapses notifications while the phone is offline, so not every pending alert is guaranteed. Logs carry only aggregate counters, never tokens, titles or bodies. Sources: repositories/orca-main/cloud/README.md:36-64.

9. **Orca's push contract sets concrete bounds a Skilled push channel could copy.** A notification has a kind (`alert`, `dismiss` or `badge`), an id used as the collapse key, a sequence and epoch, an `expiresAt`, an agent state, a worktree or pane deep link, and a title of at most 80 characters with a body of at most 180. Limits: 300 events per host per 15 minutes, a 5-minute notification TTL, a 7-day registration lease the phone renews, 64 devices per host and per-IP request limits. The title and body are plain strings in the schema, so the push gateway (and Apple or Google) can read notification text, unlike the relay payloads (inferred). Sources: repositories/orca-main/cloud/packages/push-contract/src/send-messages.ts:9-45 and repositories/orca-main/cloud/packages/push-contract/src/push-limits.ts:1-22.

10. **Orca runs a hosted connector for Slack, Linear and GitHub, and one rule decides who may ask a bot.** The connector service that receives Slack, Linear and GitHub events is run by Orca and is not in the repo. Orca talks to it only through a contract. `canAskBot` allows the owner, the members the owner added, and Orca accounts the bot was shared with. "Every source and the cloud apply" this rule, and asking a bot also lets that person start its owner's automations. Sources: repositories/orca-main/cloud/README.md:31-34 and repositories/orca-main/cloud/packages/connector-contract/src/bot-askers.ts:1-20.

11. **Orca turns an unknown sender into an access request the owner reviews on the phone.** When someone a bot does not accept asks it something, the cloud records who asked from the source's signed payload. The owner gets a single-use `orca://bot/access-request?t=<43-char token>` link that only the owner's account can redeem. The contract warns that a Slack username or Linear display name is editable and can repeat, so the real name or verified email identifies the person. Skilled drops or redirects unlinked senders (iteration 1). An owner-reviewed access request is a safer path to adding members than sharing a pairing code (inferred). Sources: repositories/orca-main/cloud/packages/connector-contract/src/access-request-messages.ts:5-30 and repositories/orca-main/mobile/src/bots/bot-access-request-copy.ts:46-50.

12. **Orca's rich replies follow Slack's caps, and a button press comes back as the presser's next message.** One `orca bot reply` posts up to 10 files and up to 10 buttons of at most 75 characters each. A press returns to the bot as the presser's next message in the thread, which is the same model as Skilled's numbered-reply fallback. A Linear OAuth login is sealed to a key only the starting Mac holds, so the cloud keeps ciphertext it cannot open until it is redeemed. That pattern would let a hosted broker exist without holding channel secrets. Sources: repositories/orca-main/cloud/packages/connector-contract/src/action-messages.ts:186-190 and :246-252, and repositories/orca-main/cloud/packages/connector-contract/src/connect-login-seal.ts:15-16.

13. **Orca's phone changes a bot's permission mode rather than answering each prompt (partial).** The mobile app shows the same four chat permission modes as the desktop: ask for approval, accept edits, approve for me and full access. It also has a group approval dock component. Whether a single tool-permission prompt can be approved from a push notification is UNKNOWN, because `MobileBotGroupApprovalDock.tsx` was not read. Sources: repositories/orca-main/mobile/src/bots/mobile-permission-mode-copy.ts:6-17.

14. **Answer to the relay question (synthesis).** All four references that reach a phone use a hosted relay, and in each case the vendor operates it: OpenBot's public webhooks, openhuman's TinyHumans tunnel and managed bots, Orca's relay cells, push gateway and connector. tinychannels offers the relay as an optional module. Phone apps add one requirement nothing local can meet: an APNs or FCM sender key held by a server. Payloads stay private in the best designs: both ends dial out, pairing is by QR code with a single-use token, keys are agreed by X25519, the vendor forwards blindly and the session can be revoked. Fit for Skilled (inferred): stay local-first, and treat the chat platforms (Telegram long-poll, Slack Socket Mode, the signal-cli daemon) as the relay, since that needs no Skilled-run server. Add an optional, self-hostable, outbound-only relay only where it pays off: for webhook-only channels (WhatsApp Cloud, Twilio SMS, Teams), replacing the cloudflared tunnel, and later for a native push app. That relay would follow openhuman's and Orca's rules: blind forwarding, X25519 pairing by QR and per-device revocation. Notification text sent to a push gateway should be kept to a minimum (a short title and a deep link) because it is not end-to-end encrypted. [INFERENCE: based on findings 2, 6, 7, 8 and 9 here and iteration 3 findings 8, 9, 10 and 14]

## Ruled Out

- Reading openhuman-full separately: same top-level layout as openhuman-main. Assumed to be the same source plus a build log, not verified file by file.
- Reading Orca's relay crypto implementation: the README and contract answered who operates it and how. End-to-end encryption rests on one contract comment and stays an inference.

## Dead Ends

- None definitive.

## Edge Cases

- Ambiguous input: the focus named two openhuman clones; only openhuman-main was read.
- Contradictory evidence: openhuman's email allowlist means deny-all when empty in `config.toml` but allow-all when blank in the UI. This is documented by the project itself, not a source conflict.
- Missing dependencies: Orca's hosted connector, push operations and the TinyHumans backend are not in the clones. Their runtime behaviour beyond the public contracts is UNKNOWN.
- Partial success: the six other repos were only sized, not read. Phone-side single-prompt approval in Orca is unverified.

## Sources Consulted

- repositories/openhuman-main/docs/gitbooks/en/features/channels.md
- repositories/openhuman-main/docs/gitbooks/en/developing/architecture.md (iOS client and tunnel sections)
- repositories/openhuman-main/docs/gitbooks/en/features/privacy-and-security.md
- repositories/openhuman-main/crates/openhuman-embed/src/channels.rs
- repositories/openhuman-main/crates/openhuman-core/src/tools/rules/ops.rs, ops_tests.rs
- repositories/orca-main/mobile/README.md, cloud/README.md
- repositories/orca-main/cloud/packages/push-contract/src/send-messages.ts, push-limits.ts
- repositories/orca-main/cloud/packages/relay-contract/src/protocol-limits.ts
- repositories/orca-main/cloud/packages/connector-contract/src/bot-askers.ts, access-request-messages.ts, action-messages.ts, connect-login-seal.ts
- repositories/orca-main/mobile/src/bots/bot-access-request-copy.ts, mobile-permission-mode-copy.ts
- [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/017-messaging-channels-research/research/iterations/iteration-003.md:28] (iteration 3 relay finding this iteration resolves)

## Assessment

- New information ratio: 0.92. 13 findings: 11 fully new and 2 partly new (findings 1 and 12 confirm patterns already seen in iteration 3).
- Questions addressed: local-first versus hosted relay, two-way flows and identity, and delivery and rich messages.
- Questions answered: Local-first versus hosted relay: what do the reference projects (OpenBot, openhuman, tinychannels, Orca mobile and others) do, and which architecture fits Skilled bots?

## Reflection

- What worked and why: each project states its architecture in one doc or README, and its wire contracts carry the hard limits, so a few targeted reads answered who runs the relay.
- What did not work and why: the hosted halves of both products (the TinyHumans backend, orca-cloud, the Orca connector) are private, so runtime behaviour stops at the contract.
- What I would do differently: read contracts first and skip UI copy files, which mostly hold translations.

## Questions Answered

- Local-first versus hosted relay: what do the reference projects (OpenBot, openhuman, tinychannels, Orca mobile and others) do, and which architecture fits Skilled bots? Answered in finding 14, with an inferred recommendation.

## Questions Remaining

- Which channels to add next, and in what order.
- Two-way flows, identity, account linking and permissions. This iteration added per-channel tool policy, owner-reviewed access requests and allowlist footguns.
- Delivery guarantees, rate limits, rich messages, attachments and threading. This iteration added push bounds, collapse keys and button caps.

## Recommended Next Focus

Iteration 5: the remaining reference repos with channel code, in order of signal: ironclaw-main (160 channel-related docs), open-managed-agents-main, omnigent-main and buzz-main. Look for channel adapters, approval-from-chat flows, per-channel policy and Matrix, Teams, email or SMS providers. Then start the channel-selection question: API shape, terms and cost for Discord, Matrix, Teams, email and SMS.
