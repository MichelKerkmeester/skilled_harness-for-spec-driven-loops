# Iteration 8: Delivery guarantees and the channel contract v2

## Focus

Delivery guarantees and the channel contract. Covered: at-least-once versus at-most-once, idempotency keys, send-queue design, retry and 429 handling, dead letters, ordering, message size, rich-message degradation, attachments, threading and history retention. The output is a capability-declaration contract that new adapters must satisfy. It folds in defects D1-D6 (iteration 2), the per-part receipts and durability negotiation from tinychannels (iteration 3), the Discord, Teams and Matrix limits (iteration 5) and the per-chat prompt holder list (iteration 7). Interpretation: "contract" means the TypeScript adapter interface plus the queue behaviour around it. The orchestration of fan-out prompts belongs to iteration 7 and is only referenced here.

## Actions Taken

1. Read the current contract types: intent, receipt, send error, descriptor, capability matrix and the refusal helper (`channel.ts`).
2. Read the `QueueEntry` and `EnqueueInput` shapes, and grepped the drain loop (`channel-queue.ts`).
3. Read how each transport classifies 429, 5xx and transport errors, and how it reads Retry-After (Telegram, Slack, WhatsApp).
4. Fetched the provider limit docs: the Telegram Bot FAQ, Slack `chat.postMessage` and the WhatsApp Cloud API error codes (all accessed 2026-12-12).
5. Grepped for file sends, body error-code parsing and the callers of conversation retention.

## Findings

1. **The intent has no parts, no durability and no delivery kind. The entry stores receipts only once it is whole.** `ChannelOutboundIntent` is a single `text` plus an optional `itemId` and `choices`, edit fields and two thread ids. It has no typed parts list, no durability level and no kind such as reply, question or approval [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:55-76]. `ChannelReceipt` already returns every `platformMessageIds` of a send [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:79-82]. `QueueEntry.platformMessageIds` is "written when the entry goes delivered and empty until then" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:74-75]. So the ids of the chunks that landed before a failure are thrown away. That is the mechanism behind D2. The smallest v2 change is to persist `parts[i].receipt` after each landed chunk.

2. **The descriptor holds three facts. Every limit a sender needs is missing.** `ChannelDescriptor` is `name`, `chunkLimit`, `chunkUnit` and `ackPolicy` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:104-109] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:207-213]. It has no send rate, no markdown dialect, no file size cap, no thread model, no button-label cap (that lives apart in `BUTTON_LABEL_MAX`, Slack 75) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:221] and no provider retry classes. The capability set is one flat 8-key boolean record [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:111-115]. That is the split tinychannels makes into static, presentation and durable-delivery capabilities (iteration 3 finding 5).

3. **429 handling is correct and consistent. Everything else is "may have landed".** Telegram reads `parameters.retry_after` from the body and then the header [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:324-330]. Slack reads the `retry-after` header and also treats `ok:false error=ratelimited` as a 429 [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:384] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:905-909]. WhatsApp reads the header [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:930-932]. All three mark a 429 `retryable: true` with `sentBeforeError: landed`. They mark a transport error and a 5xx `retryable: false, sentBeforeError: true` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:828-843] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:897-903] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:986-999]. This re-confirms D1 and D3 at the exact lines. The only change for 429 is to make it per part (finding 1).

4. **New defect D7 (P2): WhatsApp throughput refusals are signalled by an error code in the body, and the transport never reads it.** Meta lists `130429` "Cloud API message throughput has been reached", `131056` "Too many messages sent from the sender phone number to the same recipient phone number in a short period of time" (pause that recipient only), `80007` (WABA rate limit) and `4` (app call rate limit). The page gives no HTTP status for any of them [SOURCE: https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes, accessed 2026-12-12]. The WhatsApp transport classifies only by HTTP status (429, 408, 5xx, unreadable) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:992-999]. A grep for `130429`, `131056` or an error-code read in `channel-whatsapp.ts` found nothing. INFERRED: if Meta returns one of these codes with a non-429 4xx, the entry goes permanently `failed` instead of backing off. The status Meta actually returns is UNKNOWN; confirm with a recorded live 130429 response. The fix direction is a per-provider classifier keyed on the body code, the "known patterns" approach tinychannels uses (iteration 3 finding 6). `131056` also argues for back-off scoped to one conversation rather than one entry.

5. **Nothing paces sends, so the queue sends exactly the burst that triggers a 429 halfway through a message.** Provider limits: Telegram "avoid sending more than one message per second" in a chat, 20 per minute in a group and about 30 per second for bulk [SOURCE: https://core.telegram.org/bots/faq, accessed 2026-12-12]. Slack "will generally allow an app to post 1 message per second to a specific channel" (tier t5, with bursts tolerated) [SOURCE: https://docs.slack.dev/reference/methods/chat.postMessage, accessed 2026-12-12]. Teams allows 7 per second per conversation and Discord uses per-route buckets (iteration 5 findings 4 and 7). The drain walks every due entry and sends it with no per-conversation spacing [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:739-747]. Each transport sends all chunks of one entry back to back. INFERRED: a long reply plus a prompt to one Telegram chat is several sends within a second. The late-chunk 429 that results is exactly the case D2 turns into `unknown`. So a per-conversation pacer declared by the adapter (`minIntervalMs` per chat, a per-minute cap for groups) removes most D2 incidents before the per-part cursor is even needed.

6. **Message size: the descriptors match the provider docs, and the provider doc on block fallback text must be honoured.** Slack recommends to "limit the `text` field to 4,000 characters" and truncates above 40,000. With blocks, `text` is the "fallback string to display in notifications" and the field screen readers read [SOURCE: https://docs.slack.dev/reference/methods/chat.postMessage, accessed 2026-12-12]. Skilled's Slack chunk limit is 3900 code points [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:209]. A button message carries a `section` block with the chunk as `mrkdwn`, plus actions blocks [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:862-871]. Whether that request also sets a top-level `text` fallback was not confirmed this iteration (UNKNOWN). Whether a 3900-point chunk fits a section's own character cap was also not checked; the `editForm` comment, "the cut that always fits a section", suggests a smaller cut exists for button form [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:72]. The v2 contract should make the fallback text mandatory for any rich part.

7. **Attachments: no transport sends or reads a file, and the provider caps differ per channel.** No `sendDocument`, `sendPhoto` or Slack `getUploadURLExternal` call exists in any `channel-*.ts` (negative grep). `file` is false on every transport [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:150-205]. Telegram bots can upload up to 50 MB, but `getFile` downloads only up to 20 MB [SOURCE: https://core.telegram.org/bots/faq, accessed 2026-12-12]. WhatsApp reports `131052` "Unable to download the media sent by the user" and `131053` for an unsupported media type [SOURCE: https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes, accessed 2026-12-12]. INFERRED contract: a `file` part carries `{path, mime, bytes, caption, fallbackText}`. The adapter declares `maxUploadBytes`, `maxDownloadBytes` and `allowedMime`. Over the cap, the part degrades to `fallbackText` with the report's host path or a local URL, and the receipt reports `degraded`. Inbound files are written under the conversation's owner-only folder, size-capped, and their text is labelled untrusted the same way as transcript text (iteration 7 finding 8). Until then, D6 stands: reply once per chat that attachments are not supported.

8. **Threading needs a declared model, not per-transport special cases.** The entry already carries `threadRunId` and `chatThreadId` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:64-67]. The intent carries `threadId` (the run's first message) and `chatThreadId` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:73-76]. Slack wants `thread_ts` to be the parent, never a reply's ts [SOURCE: https://docs.slack.dev/reference/methods/chat.postMessage, accessed 2026-12-12]. That matches Skilled's choice of the run's first message (iteration 2 finding 11). INFERRED enum: `threadModel: 'native-thread' | 'forum-topic' | 'reply-quote' | 'none'`. Slack, Discord and Matrix `m.thread` are `native-thread`. Telegram is `forum-topic`, plus `reply-quote` outside forums. Signal and WhatsApp quote replies are `reply-quote`. Terminal and SMS are `none`. The queue then picks thread or quote by the declared model, and Discord's thread-inheritance gap (iteration 5 finding 12) becomes a declared property rather than adapter code.

9. **Retention is operator-run and per bot. The queue and seen markers have no retention at all.** Conversations are pruned only by `bots chat <id> --prune --older-than <days>` [SOURCE: .skilled/bin/bots.cjs:108] [SOURCE: .skilled/bin/bots.cjs:478-480], backed by `pruneConversations` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1069-1071]. A grep found no scheduled or automatic caller; its only TypeScript callers are tests [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/conversation.vitest.ts:815]. The transcript a run sees is bounded at 40 messages and 8,000 characters [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:39-42], but the files grow without limit. Iteration 2 finding 12 showed no prune path at all for `channels/queue/` and `seen/`. INFERRED: v2 adds a retention block with terminal queue entries kept 14 days (long enough to reconcile and audit), seen markers kept at least the provider's redelivery window, and conversations under a default `olderThanDays` the listener's 60 s tick applies daily.

10. **Delivery semantics recommendation: stay at-most-once by default and earn safe retries per adapter.** True exactly-once is impossible over these APIs, because none except Matrix takes a client transaction id (iteration 5 finding 8). INFERRED design, in priority order:
    - (a) Per-part cursor: persist each chunk's receipt, and resume after the last landed part. This fixes D2.
    - (b) Classify pre-connect errors (`ENOTFOUND`, `EAI_AGAIN`, `ECONNREFUSED`) as a drain refusal, as Signal does. This fixes D1.
    - (c) `AbortSignal.timeout` on every send, where a timeout counts as uncertain. This fixes D5.
    - (d) The adapter declares `idempotentSend: true` only when the provider dedupes (Matrix `txnId` = the idempotency key plus the part index). For those adapters `unknown` becomes a retry. This fixes D3 for them.
    - (e) An optional `reconcile(entry)` hook resolves `unknown` to sent, not-sent or unresolved, as tinychannels does. Slack and Discord can read channel history, and Telegram cannot. It replaces the hand check in the `unknown` log line [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:504-506].
    - (f) Block the head of each conversation's queue while its head entry backs off. This fixes D4.
    - (g) Dead letters: `failed` and `unknown` stay terminal, but they surface in `bots channel status` and the needs-you view with an action (resend as a new key, or dismiss). An approval prompt that fails falls back to the next holder (iteration 7 finding 12) instead of being dropped.

11. **Rich-message degradation follows one ladder, and Skilled already has its first rung.** The drain chooses `buttons` or `text` by `promptForm(channel, choices)` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:816]. That is buttons degrading to a numbered reply. INFERRED ladder for v2. Every rich part carries a mandatory `fallbackText`, and the adapter renders the richest form it declares:
    - buttons: native buttons, else a numbered reply, else a `/approve <code>` text line
    - markdown: render to the adapter's `markdownDialect` (`slack-mrkdwn`, `telegram-html`, `matrix-html`, `discord-md`, or `plain` for Signal, WhatsApp and SMS), else strip it. This fixes iteration 2 finding 8's raw symbols.
    - file: native upload, else a link or host path
    - react: skipped, with an explicit `degraded` result

    The receipt records which rung was used, so the needs-you view can show "sent as text".

12. **Proposed capability-declaration contract v2 (synthesis sketch, inferred).** Every new adapter must export a frozen declaration. The conformance suite gets one case per clause.

```ts
interface ChannelDeclarationV2 {
  name: string;                         // open string registry, not the closed ChannelName union (gap G1)
  intake: 'socket' | 'poll' | 'local-daemon' | 'webhook';  // webhook implies a tunnel or relay
  trustTier: 'a' | 'b' | 'c' | 'd' | 'e';                  // iteration 7 finding 9
  text: { chunkLimit: number; chunkUnit: 'utf8-bytes' | 'code-points' | 'utf16'; markdownDialect: string };
  rate: { perConversationMinIntervalMs: number; perGroupPerMinute?: number; global?: { perSecond: number } };
  retry: { classify(err: unknown, httpStatus?: number, body?: unknown): 'pre-connect' | 'rate-limited' | 'transient-uncertain' | 'permanent'; maxAttempts: number };
  delivery: { idempotentSend: boolean; reconcile?: (entry: QueueEntryV2) => Promise<'sent' | 'not-sent' | 'unresolved'>; sendTimeoutMs: number };
  interactive: { buttons: boolean; buttonLabelMax?: number; numberedReply: boolean; ackDeadlineMs?: number /* Discord 3000 */; edit: boolean; react: boolean };
  files: { send: boolean; receive: boolean; maxUploadBytes: number; maxDownloadBytes: number; allowedMime?: string[] };
  threads: { model: 'native-thread' | 'forum-topic' | 'reply-quote' | 'none' };
  groups: { known: boolean; approvalsAllowed: false; startPolicy: 'never' | 'mention-only' };
  window?: { kind: 'whatsapp-24h' | 'sms-optout'; check(conversationId: string): boolean };
  retention: { seenTtlDays: number };
}
// QueueEntryV2 adds: parts[] {index, kind, payload, fallbackText, state, receipt?, rung?}, deliveryKind ('reply'|'question'|'approval'|'attention'),
// durability ('required'|'best-effort'), conversationHead lock, and an attempts counter per part.
```

[INFERENCE: built from findings 1-11, iteration 2 defects D1-D6, tinychannels' contract split and durability negotiation (iteration 3 findings 3-6), the Discord, Teams and Matrix limits (iteration 5 findings 2, 4, 7 and 8) and the holder list (iteration 7 finding 12)]

13. **Effort and order (inferred).**

| Step | Change | Fixes | Effort | Risk |
|------|--------|-------|--------|------|
| 1 | Pre-connect error class + send timeout | D1, D5 | S | Low, but it needs a hung-server test |
| 2 | Per-part cursor and receipts | D2 | M (entry schema v2 with a migration read for v1) | Medium: a schema change in a durable store |
| 3 | Per-conversation pacer + head-of-line block | D4, most 429s | S-M | Low |
| 4 | Provider retry classifier (WhatsApp body codes, Teams 412/502/504) | D3 (partly), D7 | S per adapter | Low |
| 5 | Markdown dialect + fallback text + degradation ladder | iteration 2 finding 8 | M | Low |
| 6 | Retention block + queue/seen prune on tick | G10 | S | Low |
| 7 | Files (send first, receive second) | G2, D6 | M-L | Medium: inbound files widen the injection surface |
| 8 | Reconcile hook + dead-letter view | D3 (rest) | M | Low |
| 9 | Open registry + declaration v2 for new adapters | G1 | M | Medium: touches delivery, queue and CLI unions |

## Ruled Out

- **Exactly-once delivery across providers.** Only Matrix offers a client transaction id. Every other API in scope dedupes nothing, so exactly-once is achievable for Matrix alone (via `idempotentSend`).
- **At-least-once by default.** A duplicate approval prompt or a duplicate run notice is worse than a visible `unknown` for a personal bot. Keep at-most-once, and retry only where the declaration proves it is safe.

## Dead Ends

- The WhatsApp error-code page gives no HTTP status for any throughput code, so D7's severity cannot be settled from the docs. It needs a recorded live response.

## Edge Cases

- Ambiguous input: "contract" read as the adapter interface plus the queue behaviour. Orchestrating prompt fan-out was deferred to iteration 7's model.
- Contradictory evidence: none.
- Missing dependencies: the HTTP status of WhatsApp `130429`/`131056` (UNKNOWN), the Slack top-level fallback `text` on button sends (UNKNOWN), and the Slack section-block character cap (not fetched).
- Partial success: all planned actions returned evidence.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:55-115, 150-221
- .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:54-80, 354-400, 504-506, 739-747, 816, 875
- .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:324-330, 828-843
- .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:384, 862-871, 897-909
- .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:930-932, 986-999
- .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:39-42, 1069-1071
- .skilled/bin/bots.cjs:108, 478-480
- https://core.telegram.org/bots/faq (accessed 2026-12-12)
- https://docs.slack.dev/reference/methods/chat.postMessage (accessed 2026-12-12)
- https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes (accessed 2026-12-12)

## Questions Answered

- What delivery guarantees, rate-limit handling, rich messages, attachments and threading should the channel contract provide? Answered by findings 10-13, with D7 and two Slack details left UNKNOWN.

## Questions Remaining

- None of the five key questions remain open. Residual UNKNOWNs: the HTTP status of WhatsApp throughput codes, the Slack fallback text and section cap, iMessage terms and 10DLC fees, and the ntfy action sender.

## Assessment

- New information ratio: 0.75 (8 fully new findings out of 13 and 3 partially new; 2 re-confirmations of D1/D3 and of the threading facts)
- Questions addressed: the delivery and channel contract question
- Questions answered: the delivery and channel contract question

## Reflection

- What worked and why: anchoring the contract on the exact type lines (`QueueEntry.platformMessageIds` written only on delivered) turned D2 from a symptom into a one-field schema fix. Reading provider docs against the transport classifiers surfaced D7.
- What did not work and why: the WhatsApp error page omits HTTP statuses, so D7 stays inferred.
- What I would do differently: record a real 429 or 130429 response in a fixture before ranking D7.

## Recommended Next Focus

Iteration 9: final ranking and architecture synthesis. Merge iterations 1-8 into one ranked roadmap (contract v2 steps, channel order, two-way model, relay decision) with effort, risk and dependencies. Settle the relay question for webhook-only channels (WhatsApp, Teams, SMS), which compares the cloudflared tunnel with an outbound authenticated relay. Verify the open UNKNOWNs where cheap: the Slack fallback `text` on button sends, and the Slack section text cap.
