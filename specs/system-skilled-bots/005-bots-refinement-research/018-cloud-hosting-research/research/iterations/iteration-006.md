# Iteration 6: Q5 part 1, approvals from phone and messaging channels

## Focus

Q5 part 1 only: how the bots' chat channels carry approvals today (which channels exist, inbound or outbound, how an answer binds to an item and a run, how the sender is authenticated), what changes when the bot host is remote (webhooks or polling, tunnel, public ingress, sender verification, replay and duplicate protection), how hosted products do phone approvals, and the safest approval binding. Local-cloud sync and team use are deferred to iteration 7, as the dispatch directs.

## Actions Taken

1. Read the reducer state, strategy and `research.md` (iterations 1 to 5) so prior work is not repeated.
2. Read the bots runtime: `channel-approval.ts`, `channel-link.ts`, `answer.ts`, `approval-ladder.ts`, `approval.ts`, `needs-you.ts`, and the five transports plus `event-intake.ts`, and the network-edge section of `ARCHITECTURE.md`.
3. Reread UseAgent's README for the approval capability claim that iteration 4 cited.
4. Fetched Telegram Bot API (`setWebhook`), Slack request signing, Slack Socket Mode, and Claude Code Remote Control docs. Searched for the Codex mobile approval flow.

## Findings

1. **Channels and direction today.** There are four chat transports plus the terminal. Telegram and Slack use outbound connections only. Telegram long-polls `getUpdates` with an offset for `message` and `callback_query` updates [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:66] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:141]. Slack uses Socket Mode over one outbound WebSocket and opens no port [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:5]. Signal talks to the operator's `signal-cli` daemon on `127.0.0.1:8080` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:63]. WhatsApp is the only inbound chat path. It is a webhook on `127.0.0.1:8787`, reached through a `cloudflared` tunnel job [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:63] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:686]. The event intake also binds loopback only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:42].
2. **How an answer binds to an item.** Every prompt a chat receives is written to a persisted `approvals.json` index, keyed by the needs-you item id and held under `channels/approvals.lock`. A press or reply resolves from that file alone, never from memory [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:5]. An entry holds the channel, the conversation, the choices offered and `expiresAt` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:38]. The button payload is the plain string `approval-v1:<itemId>:<index>`, which is not signed [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:253]. The index enforces three rules:
   - A press from any chat other than the one the index names answers nothing [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:705].
   - Group chats are refused [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:693].
   - An expired prompt is pruned in the same read that notices it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:178].
3. **Sender authentication.** A chat is linked to a person with a six-digit pairing code that lives 5 minutes, with failure counts and lockouts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:225] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:344]. Every answer surface goes through one roster check against `operators.json` (an owner plus members). A missing or empty roster refuses every chat answer [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:98]. The sender id is provider-asserted [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:159]. Trust therefore rests on the provider account plus the link, not on a per-answer cryptographic proof.
4. **Duplicate and crash safety of an answer.** `bots answer` writes the answer on the item first, then enqueues one `resume` request keyed by the item id. A repeated answer is stored once (`duplicate`), and the answer is scanned for secret literals before it is stored [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:5]. A caller must name its surface, so a chat transport cannot skip the roster by leaving it out [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:351].
5. **Gap: approval scope is wider than one exact call.** An answer records `once` or `deny`. It also writes a standing grant for the item's bot and action kind that lasts the number of hours the caller names [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:27] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts:10]. The grant keys are `kind, action, rung, scope, grantedBy, grantedAt` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:166]. A grep of `needs-you.ts` for `args`, `digest` and `hash` found nothing, so no digest of the approved arguments is bound today. Definition approval does bind exact bytes (a hash of `BOT.md`, `AGENTS.md` and `bots/config.json`), but that covers the definition, not a per-call action [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:5]. UseAgent's model is stricter: gated tools "resume with a one-time capability bound to the arguments you approved" [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:185].
6. **Replay and duplicate protection per transport.** Each transport keeps a seen record:
   - Telegram: `update:<update_id>` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:152].
   - Slack: the envelope is acknowledged only after its seen record is written [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:17].
   - Signal: `<sender>:<timestamp>`, the only guard because Signal has no acknowledge [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:19].
   - WhatsApp: the signature is checked over the raw bytes in constant time before any parse [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:10].
   - Event intake: checks size, then signature, then the signed timestamp [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:5].
7. **On a remote host, three of four chat transports need no ingress at all.** Telegram long-poll, Slack Socket Mode and Signal (daemon sidecar, outbound to the Signal network) work unchanged from a Linux VM [INFERENCE: based on findings 1 and 6 and the outbound-only diagram at .skilled/skills/system-skilled-bots/ARCHITECTURE.md:694]. Only the WhatsApp webhook and the event intake need public ingress. Two ways to provide it:
   - Keep the named `cloudflared` tunnel [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:582]. This preserves the loopback-only bind, hides the VM IP and needs no open firewall port.
   - Put a TLS reverse proxy (Caddy or nginx) in front of the loopback listener.

   Either way the signature checks stay in the listener, so the security model does not change [INFERENCE]. The tunnel is "no longer needed" only if a reverse proxy replaces it. It is never needed for Telegram, Slack or Signal.
8. **Telegram webhooks are an option, not an improvement, for one host.** `setWebhook` sends `X-Telegram-Bot-Api-Secret-Token` (1 to 256 characters) on every request and supports only ports 443, 80, 88 and 8443. `getUpdates` stops working while a webhook is set, and updates are kept at most 24 hours. `update_id`s increase sequentially, which supports deduplication [SOURCE: https://core.telegram.org/bots/api]. The bots transport clears any webhook on probe [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:139], so long-poll stays the right mode on a single VM. Webhooks matter only for scale-to-zero or serverless ingress (option E in iteration 4) [INFERENCE].
9. **Slack Socket Mode limits.** Socket Mode needs no public request URL and suits hosts behind a firewall. It allows up to 10 concurrent WebSocket connections, and "any of them may receive" a given payload. Socket Mode apps are not allowed in the public Slack Marketplace [SOURCE: https://docs.slack.dev/apis/events-api/using-socket-mode]. HTTP mode instead requires `v0` HMAC-SHA256 over `v0:timestamp:body` with an `X-Slack-Signature` header, a constant-time compare and a 5-minute replay window [SOURCE: https://docs.slack.dev/authentication/verifying-requests-from-slack]. A single-operator or internal team app is fine on Socket Mode. A multi-replica deployment would need a shared seen record, because the file lock under `channels/` is host-local [INFERENCE: finding 2 plus the 10-connection rule].
10. **Claude Code Remote Control approvals from a phone.** The local session "makes outbound HTTPS requests only and never opens inbound ports", polls the Anthropic API for work, and uses "multiple short-lived credentials, each scoped to a single purpose and expiring independently". Push notifications fire "when actions required" for permission prompts. Forwarded permission prompts stay open until answered [SOURCE: https://code.claude.com/docs/en/remote-control]. There are two constraints:
    - It requires a Pro, Max, Ultra, Team or Enterprise subscription, and API keys are not supported.
    - It is unavailable when `ANTHROPIC_BASE_URL` points at a gateway or proxy [SOURCE: https://code.claude.com/docs/en/remote-control].

    This is a direct conflict with iteration 5's credential-gateway design (`ANTHROPIC_BASE_URL` to a loopback proxy). A cloud bots host cannot use both Remote Control and that gateway for the same Claude executor [INFERENCE: iteration-005 gateway finding versus the Remote Control requirements].
11. **Codex mobile approvals.** The ChatGPT mobile app (preview, iOS and Android, May 14, 2026) connects to a machine running Codex, including a Mac mini or a managed remote environment. It goes through "a secure relay layer" that keeps machines off the public internet, and credentials and permissions stay on the host. The user can answer or approve commands from the phone [SOURCE: https://openai.com/index/work-with-codex-from-anywhere/]. Per-command versus per-session class approval is reported only by third-party press, which is unverified [SOURCE: https://yourstory.com/ai-story/openai-coders-approve-ai-work-from-anywhere].
12. **The hosted products share one pattern.** The host dials out to a vendor relay. The phone sees a live prompt and gets a push notification. Credentials never leave the host. The approval resolves server-side against a pending item, not against a self-describing token in the message [INFERENCE: findings 10 and 11 plus iteration-001's PR-as-gate pattern]. The bots design already matches this shape: outbound transports, a server-side index, and resolution from the file. It differs in two places: the chat provider (Telegram or Slack) is the relay, and the provider account is the authenticator.
13. **Recommended approval binding for a cloud host** [INFERENCE: finding 5 gap, UseAgent capability, Remote Control short-lived scoped credentials]:
    - Keep the server-side index as the authority and the button payload opaque. It does not need a signature, because nothing in it is trusted beyond selecting an index entry already pinned to channel and conversation.
    - Add an `argsDigest` (a hash of the exact command, file set or push target the run will execute) to the needs-you item, and show a short form of it in the prompt.
    - On approval, mint a one-time capability: a random nonce stored server-side with `itemId`, `runId`, `argsDigest`, the choice and `expiresAt`. Mark it consumed under the existing lock.
    - Have the resumed run present the capability to the gated step, which refuses if the digest differs or the nonce is consumed or expired.
    - Disable standing grants for high-risk kinds (push, PR, secret use, external send) when the host is remote. A phone tap should approve that exact call once.
    - A signed callback (HMAC with a host key) is needed only if approval links leave the chat, such as an emailed URL or a web page, or if the answer crosses hosts (hybrid D or multi-host).
14. **Sender verification on a remote host needs one more factor only for high-risk actions.** Provider sender id, chat link and roster are unchanged by moving the host. A stolen or shared provider account still approves, so for high-risk kinds add a step-up. Options are a short TOTP typed as the reply, or a confirmation through a second linked channel [INFERENCE: finding 3]. Whether the bots reply grammar can carry a TOTP without a parser change is UNKNOWN.

## Ruled Out

- **Telegram webhooks on the single-VM path.** They add ingress and a secret header for no gain over long-poll, and they disable `getUpdates` (finding 8).
- **Signed button payloads as the main defence.** The index already resolves server-side and pins channel and conversation, so signing the `approval-v1` string adds little (finding 13).
- **Remote Control as the bots approval channel while a credential gateway is in use.** The two are incompatible (finding 10).

## Dead Ends

- GitHub mobile PR review was not fetched this iteration (budget). It is not a dead end, only deferred.

## Edge Cases

- **Ambiguous input:** "tunnel no longer needed" was read as "needed only for WhatsApp and event intake, and replaceable by a reverse proxy".
- **Contradictory evidence:** iteration 5's gateway (`ANTHROPIC_BASE_URL`) contradicts the Remote Control requirement (finding 10). Both are kept, and the conflict is unresolved: it is a design choice.
- **Missing dependencies:** the Codex official page was used only through search-result summaries, and finer approval granularity is third-party.
- **Partial success:** GitHub mobile and Teams were not covered.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:5, :38, :178, :253, :693, :705
- .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:98, :225, :344
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:5, :27, :351
- .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts:10
- .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:5
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:166
- .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:66, :139, :141, :152, :159
- .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:5, :17
- .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:19, :63
- .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:10, :63
- .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:5, :42
- .skilled/skills/system-skilled-bots/ARCHITECTURE.md:582, :686, :694
- useagent-main/README.md:185 (reference repos folder)
- https://core.telegram.org/bots/api
- https://docs.slack.dev/authentication/verifying-requests-from-slack
- https://docs.slack.dev/apis/events-api/using-socket-mode
- https://code.claude.com/docs/en/remote-control
- https://openai.com/index/work-with-codex-from-anywhere/
- https://yourstory.com/ai-story/openai-coders-approve-ai-work-from-anywhere

## Assessment

- New information ratio: 0.82. 11 of 14 findings are fully new; findings 4, 6 and 12 are partly new, because iteration 2 touched channel portability.
- Questions addressed: Q5 (approvals part).
- Questions answered: none. Q5 continues in iterations 7 to 10.

## Reflection

- **What worked and why:** reading `channel-approval.ts` and `answer.ts` directly exposed the exact binding (item id plus chat, standing grant) and the missing argument digest, which docs alone would not show.
- **What did not work and why:** the official Codex page was not fetched directly, so its per-command granularity rests on search summaries.
- **What I would do differently:** fetch GitHub mobile PR review and the Codex page directly in iteration 7, and grep `channel.ts` for the reply grammar to settle the TOTP question.

## Questions Remaining

- Q5 (remaining parts):
  - local-cloud sync of `BOT.md` and `bots/` with Skilled;
  - multi-user and team use;
  - the ranked recommendation, architecture sketch, phased rollout, effort and risk;
  - GitHub mobile PR review and Teams approvals.
- Q1 residuals from iteration 1 (Codex sandbox type, Devin flow).

## Recommended Next Focus

Q5 part 2: local-cloud sync (git as the source of truth for `BOT.md` and `bots/`, the definition-approval hash on a remote host, state-root split) and multi-user or team use (roster roles, per-member executor credentials versus vendor terms, shared seen records). Also fetch GitHub mobile PR review to finish the phone-approval comparison.
