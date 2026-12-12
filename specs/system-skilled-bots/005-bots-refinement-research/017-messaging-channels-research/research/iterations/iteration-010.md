# Iteration 10: final ranked roadmap, challenge of the top three, residual UNKNOWNs

## Focus

Synthesis pass over iterations 1-9. It ranks what to build next (contract fixes, the two-way model, new channels and the relay decision), gives each an architecture sketch, effort, risk, evidence and dependencies, then challenges the top three against counter-evidence. Prior research was not repeated. The one gap that blocked the ranking was whether the top item (D1, pre-connect classification) is implementable from the error the transports keep today, so that was checked against the code and a live Node probe.

Interpretation: "rank" was read as a build order for one maintainer, weighting correctness of existing channels above new reach, and local-first channels above relayed ones (the rule from iteration 6).

## Actions Taken

1. Read research.md sections 1-2g and the Findings, effort table and Recommended Next Focus of iterations 7-9.
2. Re-verified the anchors the top three rest on: the Telegram and Slack `transport` branch, the single-holder approval index, the delivered-only receipt field, and the shared start/answer check.
3. Read the Telegram fetch wrapper to see what a thrown fetch keeps.
4. Ran four Node 26.13.0 `fetch` probes (refused port, unresolvable host, aborted request) to see what the error carries.

## Findings

1. **The D1 fix needs the error cause, which the transports discard today.** The Telegram and Slack wrappers turn any thrown fetch into `{ kind: 'transport', message: error.message }` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:362] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:361], and the send path maps that to `sentBeforeError: true` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:828-835] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:897-898]. A live probe on Node v26.13.0 showed every network failure has the same message, `fetch failed`. Only `error.cause.code` tells them apart: `ECONNREFUSED` for a refused port and `ENOTFOUND` for an unresolvable host. An abort raises `AbortError`. So the D1 classifier must carry `cause.code` through the `transport` result. A message match cannot work. [SOURCE: command output, `node -e fetch(...)` probes run 2026-12-12, exit 0] The WhatsApp wrapper has the same `transport` union [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:201]. That its catch also drops the cause is inferred, not read.
2. **A send timeout must stay `unknown`.** The timeout for D5 would surface as `AbortError` (probe above), and the request may already have reached the server. So step 1 of the roadmap has two classes: pre-connect codes (`ENOTFOUND`, `EAI_AGAIN`, `ECONNREFUSED`, `ENETUNREACH`, `EHOSTUNREACH`) are not sent and retryable, while an abort or timeout and `ECONNRESET` stay `unknown`. [INFERENCE: based on finding 1's probe and the at-most-once rule in iteration 8]
3. **D1 and D2 interact, so the order matters.** One queue entry covers every chunk (iteration 2, D2), and receipts are written only on delivered [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:74-75]. If D1 made a pre-connect failure on chunk 3 retryable, the retry would resend chunks 1-2, which is a duplicate that at-most-once forbids. Until the per-part cursor lands, D1 may mark an entry retryable only when the failing chunk is the first one. Later chunks stay `unknown`. [INFERENCE: based on channel-queue.ts:74-75 and iteration 2 finding D2]
4. **Single-holder approval is deliberate, not an oversight.** The code comments say the first chat keeps the index "so a second target's send never takes the buttons the first one holds" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:329], and a press from another chat "answers nothing" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:706]. The edit pass also checks every chat because the index names only the first [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:463]. The holder-list change from iteration 7 is therefore a redesign of a chosen invariant. It must keep "one press, one answer" through the existing per-item lock. [INFERENCE: based on the three cited comments]
5. **Run start and answer still share one check.** `mayStartFromChat` returns `isApprover` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:121-123], so the role split (owner versus member, per-bot `may()`) is still a precondition for adding channels in the weaker trust tiers (email, ntfy, SMS, iMessage). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:97-123]
6. **Final ranked roadmap.** The ten items below are ranked by value per effort, with correctness ahead of reach.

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

7. **Challenge to #1 (pre-connect class).** Counter-evidence: a proxy or VPN can turn a remote failure into a local `ECONNREFUSED` against the proxy. That still means the request never left, so the class holds. A TLS failure happens before request bytes are written, which is safe but was not probed. HTTP keep-alive reuse can raise `ECONNRESET` on a socket the server half-closed after receiving the body, so `ECONNRESET` must stay `unknown` (finding 2). The real residual risk is finding 3's duplicate chunks, and the chunk-0 rule closes it. The ranking holds. [INFERENCE: based on findings 1-3. Not probed: TLS and `ECONNRESET` cause codes]
8. **Challenge to #2 (cursor before pacer).** Counter-evidence: most mid-message failures are 429s from back-to-back chunks (iteration 8), and the cheaper pacer (#4) would cut how often they happen. But D2 is also triggered by offline (D1) and timeout (D5) failures that pacing does not touch, and full D1 retry needs the cursor (finding 3). Verdict: #2 stays ahead in correctness value. #4 can ship first or alongside it because it is independent and S-M. An implementer who wants the fastest drop in incidents should do #4 before #2. The two are close to a tie. [INFERENCE: based on iteration-008 pacing findings and finding 3]
9. **Challenge to #3 (multi-holder).** Counter-evidence: the single holder was chosen on purpose (finding 4). Fan-out multiplies interruptions on every linked chat, and it widens the set of chats that can approve, which matters more as weaker tiers arrive. No reference project was shown to fan one approval to several chats. OpenBot and Orca were read as routing to one conversation (iterations 3-4), so this is Skilled-specific design without a precedent. Verdict: keep it at #3, scoped down. Fan-out is opt-in per actor, with a preferred chat first and a second chat only after a timeout (escalation, not broadcast). The role split ships first because it is S on its own and blocks the weaker tiers regardless. [INFERENCE: based on finding 4, finding 5 and iterations 3, 4 and 7]
10. **Residual UNKNOWNs and what would settle each.**
    - Slack Socket Mode event buffering while disconnected. Settle with a live disconnect test or an official Slack statement.
    - Signal's server-side queue window. Settle from the signal-cli or Signal server docs, or a timed offline test.
    - The HTTP status Meta returns for `130429`/`131056`. Settle with a recorded live response.
    - Whether a named cloudflared tunnel needs a Cloudflare DNS zone. Settle from the Cloudflare Tunnel docs.
    - iMessage automation under Apple's terms. Settle with a legal read of the Apple Media Services and macOS terms.
    - Current A2P 10DLC fees (sources conflict). Settle from Twilio's pricing page at build time.
    - Matrix `m.thread`, reactions and the cost of E2EE. Settle from the spec sections and the matrix-rust-sdk crypto docs.
    - Web push action buttons on iOS. Settle with a device test.
    - The RFC 8601 DMARC result values for the email tier. Settle from RFC 7489 §11.2.
    - Who operates the tinychannels relay. Settle from repository docs or the maintainers.
    - The TLS and `ECONNRESET` cause codes under undici. Settle with the same probe against a TLS-failing host and a reset server.

## Ruled Out

- A message-string classifier for D1. Every network failure reads `fetch failed` (finding 1).
- Retrying a timed-out send. An abort cannot prove the request never arrived (finding 2).
- Broadcast fan-out of approvals by default. It conflicts with a chosen invariant and adds interruptions (finding 9).

## Dead Ends

- None new. No research path was eliminated this iteration.

## Edge Cases

- Ambiguous input: "rank" read as a build order for one maintainer. A reach-first ordering (Discord first) is the deferred alternative.
- Contradictory evidence: pacer-first versus cursor-first (finding 8). Both ordering arguments are recorded, and the call is close to a tie.
- Missing dependencies: no TLS or `ECONNRESET` probe was run (no failing TLS host or reset server in reach). Recorded as UNKNOWN.
- Partial success: the first refused-connection probe hit Node's blocked-port list (`bad port` on ports 1 and 9). A high unused port gave the real `ECONNREFUSED`.

## Sources Consulted

- research.md sections 1-2g. iterations/iteration-001.md to iteration-009.md
- .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:350-363, 828-835
- .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:361, 897-898
- .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:201
- .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:329, 463, 706
- .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:74-75
- .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:97-123
- .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:104-109
- Command output: Node v26.13.0 `fetch` probes, run 2026-12-12

## Assessment

- New information ratio: 0.65. Of 10 findings, 3 are fully new (1, 2, 3), 5 are partly new syntheses (4, 6, 7, 8, 9) and 2 restate earlier work (5, 10). That gives (3 + 2.5) / 10 = 0.55, plus a 0.10 simplicity bonus, because the ranking settles the order the open questions left and resolves the D1 implementation path.
- Questions addressed: all five key questions, through the final ranking.
- Questions answered: none newly. All five were already answered.

## Reflection

- What worked and why: checking whether the top item could be built from today's error shape found that `error.message` carries no signal. Without that, the S estimate for #1 would have been wrong.
- What did not work and why: low ports are on Node's fetch blocked-port list, so the first probes produced `bad port` rather than a refusal.
- What I would do differently: probe TLS and reset failures too, with a local throwaway server, to settle finding 7's untested branch.

## Questions Answered

None newly. All five strategy questions were answered in iterations 1-9. This iteration ranks their answers.

## Questions Remaining

None open in the strategy. The residual UNKNOWNs are listed in finding 10.

## Recommended Next Focus

The research loop is complete (iteration 10 of 10). The next step is implementation planning. Open a build packet for roadmap items 1, 4 and 5 (all S, low risk), then item 2. Each one's verification starts with the probe in finding 1, extended to TLS and `ECONNRESET`.
