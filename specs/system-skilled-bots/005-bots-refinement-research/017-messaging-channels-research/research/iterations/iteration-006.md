# Iteration 6: email, SMS, iMessage, web push and mobile push as candidate channels, plus the Matrix gaps

## Focus

This iteration covers the remaining candidate channels from the channel-order question: email (IMAP and SMTP), SMS (Twilio, A2P 10DLC, opt-out), iMessage (BlueBubbles-style Mac bridges, Linq), web push (VAPID, a local page or PWA) and mobile push (ntfy, Pushover, APNs and FCM). For each it asks about API shape, two-way ability, cost, terms, local-first fit and effort. It also tries to close the Matrix gaps from iteration 5 (`/sync`, threads, reactions, E2EE). All web sources were accessed 2026-12-12. Reference-repo paths are plain text, relative to `MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/`.

Interpretation: "mobile push" was read as "notify the operator's phone with optional action buttons", not as shipping a Skilled native app. APNs and FCM directly need a native app with its own signing identity, so they were assessed by inference only and the relay services that front them (ntfy, Pushover) were fetched instead.

## Actions Taken

1. Fetched the ntfy publish docs and the ntfy server config docs (iOS upstream polling, rate limits).
2. Fetched the Pushover API page.
3. Fetched the web.dev Web Push protocol article and the WebKit post on Web Push for iOS Home Screen web apps.
4. Tried the Twilio A2P 10DLC help article (returned an empty shell), then fell back to a web search for 10DLC fees and fetched the Twilio opt-out doc.
5. Fetched the BlueBubbles home page (marketing only) and the BlueBubbles server docs.
6. Fetched RFC 2177 (IMAP IDLE).
7. Matrix: fetched the archived turt2live matrix-bot-sdk README, its bot tutorial, and the spec `#threading` anchor. The anchor fetch returned the page head again, so threads and reactions stay unconfirmed.

## Findings

1. **Email inbound can be local-first through IMAP IDLE.** IDLE is "sent from the client to the server" and lets the server push new-message notices in real time. Clients should "terminate the IDLE and re-issue it at least every 29 minutes to avoid being logged off". So an email adapter can hold an outbound IMAP connection to the operator's mailbox, with no public URL, and send through SMTP. This is the same shape as Telegram long-poll or Slack Socket Mode. A provider inbound webhook (the OpenBot SES/SNS route, iteration 3, finding 9) is the hosted alternative and needs a public endpoint. [SOURCE: https://www.rfc-editor.org/rfc/rfc2177] [INFERENCE: outbound-only connection and the fit with the Skilled long-poll listeners from iteration 1]

2. **Email approvals need a signed reply token and a sender check, because From can be forged.** Nothing fetched this iteration covers DKIM, `Authentication-Results` or reply-quote parsing, so those details are UNKNOWN from the web. INFERRED design: each prompt mail carries a per-prompt token in the Subject or a `+tag` Reply-To address, and the adapter accepts a reply only when (a) the token matches an open prompt, (b) the sender is the linked address, and (c) the receiving server's `Authentication-Results` shows DKIM or DMARC pass for that sender. The answer is read from the first non-quoted line ("1", "approve"). Without (c), anyone who knows the token and the operator's address could approve. [INFERENCE: from the Skilled answer gate (iteration 1, finding 9) and general mail-spoofing knowledge; confirm by reading RFC 8601 and a reply-parsing library in a later iteration]

3. **Email effort and cost (inferred).** No vendor cost if the operator's own mailbox is used (an app password for IMAP and SMTP). Rich content is HTML, attachments are native, and threading comes from `In-Reply-To` and `References`. Latency is seconds with IDLE. Main risks: spoofed approvals (finding 2), provider app-password policies, and outbound mail landing in spam if sent from a home IP rather than the mailbox provider's SMTP. Effort M. tinychannels already ships an Email provider (iteration 3, finding 1), so a port has a reference. [INFERENCE]

4. **US SMS through Twilio needs A2P 10DLC registration, even for one person.** Search results put the Sole Proprietor brand fee at $4.50 one-time (an older Twilio page says $4) and a monthly sole proprietor campaign fee of $2. Sole proprietor brands get 1 campaign, 1 phone number and 1 message per second, need OTP verification to stay registered, and are not open to anyone with an EIN. A third-party page lists a $15 campaign vetting fee, which Twilio's own text seems to exclude for sole proprietors. That conflict is unresolved. Whether unregistered 10DLC traffic is blocked outright in 2026 is UNKNOWN from these results. [SOURCE: https://support.twilio.com/hc/en-us/articles/1260803965530] [SOURCE: https://www.twilio.com/docs/messaging/compliance/a2p-10dlc/direct-sole-proprietor-registration-overview-new%20experience] [SOURCE: https://help.gohighlevel.com/support/solutions/articles/155000005200] (search-result snippets, accessed 2026-12-12; fees not read from a Twilio pricing page)

5. **Twilio enforces STOP at the platform, and the adapter must treat error 21610 as permanent.** By default Twilio handles eight opt-out keywords on long codes (STOP, UNSUBSCRIBE, END, QUIT, STOPALL, REVOKE, OPTOUT, CANCEL). After STOP, later sends fail asynchronously with "Error Code 21610". START and UNSTOP are reserved opt-in keywords, and HELP cannot be removed. Implication for Skilled: an operator who texts "stop" to cancel a run would block the bot's number instead. The SMS adapter must not use stop as a command word, must map 21610 to a permanent failure (not a retry), and must surface a "re-enable with START" hint. Delivery status arrives asynchronously, so inbound replies and status callbacks need a public webhook (tunnel), like WhatsApp. [SOURCE: https://www.twilio.com/docs/messaging/tutorials/advanced-opt-out] [INFERENCE: the command-word clash and the public-webhook need; Twilio inbound webhooks were not fetched this iteration]

6. **SMS ranks low for Skilled: paid, US-registration bound, plain text, tunnel needed.** Two-way works with numbered replies. There are no buttons, attachments mean MMS (cost not fetched, UNKNOWN), and threading does not exist. OpenBot uses Twilio SMS only as a hosted notification transport (iteration 3, finding 9). [INFERENCE: from findings 4 and 5]

7. **iMessage through BlueBubbles needs an always-on Mac with iMessage signed in, and drives Messages by AppleScript plus a database watcher.** The server runs on "Any macOS device running Sierra and newer, with iMessage activated successfully". It "uses AppleScript for basic actions like sending messages and creating chats" and watches the Messages database for incoming messages. A separate Private API bundle uses native Objective-C for deeper features. The docs page fetched did not say which features need it or whether SIP must be disabled (UNKNOWN). macOS VMs work if iMessage works in them. [SOURCE: https://docs.bluebubbles.app/server] [SOURCE: https://bluebubbles.app/]

8. **For Skilled the Mac requirement is mostly already met, which changes the iMessage calculus (inferred).** Skilled bots run on the operator's Mac under launchd (iteration 1, finding 5). An adapter could therefore talk to Messages directly (AppleScript `send` plus a read of `~/Library/Messages/chat.db`, which needs Full Disk Access) without running BlueBubbles at all. That is local-first and free. Risks: no published Apple API, so any macOS update can break it; Full Disk Access is a broad grant; the bot sends as the operator's own Apple ID, so the "bot" and "me" are the same sender and approvals have to come from a second linked handle or from self-chat parsing. Apple terms for automated use of Messages were not fetched (UNKNOWN). ironclaw recommends BlueBubbles or Linq, and Linq is "Real iMessage via API, no Mac required", a hosted paid route (iteration 5, finding 11). [INFERENCE: from finding 7 and the Skilled host model; plain-text reference: repositories/ironclaw-main/FEATURE_PARITY.md:79-94]

9. **ntfy gives one-tap approval buttons on a phone with almost no setup, but its http action is sent from the phone.** Publishing is an HTTP PUT or POST to a topic. Topics need no sign-up, so "the topic is essentially a password". A notification can carry "up to three user actions", and an `http` action "sends a HTTP request when the action button is tapped". Messages over 4,096 bytes become attachments. On ntfy.sh the "max attachment size is 15 MB", attachments "expire after 3 hours", and the default visitor bucket is 60 requests refilled at "one request every 5s". Implication: outbound notify is trivial and local-first (the bot POSTs out). A tap-to-approve button, however, makes the phone call the bot's URL, so the bot needs an address the phone can reach: a tunnel, a LAN address, or a tailnet. A safer pattern is an `http` action that publishes the answer to a second, private ntfy topic the bot subscribes to over an outbound stream. That keeps the bot local-first and the answer still goes through the Skilled answer gate. [SOURCE: https://docs.ntfy.sh/publish/] [SOURCE: https://docs.ntfy.sh/config/] [INFERENCE: the reply-topic pattern; ntfy subscribe streaming was not fetched this iteration]

10. **Self-hosted ntfy still depends on ntfy.sh and Firebase for timely iOS delivery, and sends only "New message" upstream.** With `upstream-base-url: "https://ntfy.sh"` the server sends a poll request carrying only the message id and a SHA-256 of the topic URL. ntfy.sh forwards it through Firebase to APNs, and the app then fetches the real message from the self-hosted server: "the self-hosted server literally sends the message `New message` for every message". Without it, iOS delivery "can take hours". So content stays private, but iOS timeliness relies on a hosted relay. This is the same "vendor relay for the phone" pattern found in Orca and OpenBot (iteration 4, finding 14). [SOURCE: https://docs.ntfy.sh/config/]

11. **Pushover gives acknowledgement, not a choice, and its callback needs a public URL.** API: POST `https://api.pushover.net/1/messages.json` with `token`, `user` and `message`. Limits: 1024-character messages, 250-character titles, one attachment up to "5,242,880 bytes", 10,000 messages per month free per account, no more than 2 concurrent connections, and wait at least 5 s after a 5xx. Emergency priority 2 repeats every `retry` seconds (minimum 30) until acknowledged, for at most 10800 s, and an optional `callback` URL is called "when the user has acknowledged your notification". Polling the `receipt` endpoint avoids the public URL. Implication: Pushover fits "wake the operator for a blocking approval" (poll the receipt, then the operator answers in another channel), not a multi-option answer. [SOURCE: https://pushover.net/api] [INFERENCE: role in the Skilled flow]

12. **Web push is outbound from the bot, and on iOS it needs a Home Screen web app, which needs a page the phone can load.** The sender POSTs an encrypted payload to the subscription's `endpoint`, with a required `TTL` header and an optional `Urgency`. A push service must accept at least 4096 bytes, and a 413 means too large. Only the browser can decrypt the payload. On iOS and iPadOS 16.4 and later, only "A web app that has been added to the Home Screen" can ask for permission, the request must follow "direct user interaction", it uses the Apple Push Notification service, and Apple Developer Program membership is not needed. Implication: sending is local-first, but the subscription page and any answer page must be served over HTTPS to the phone, so Skilled would need a tunnel or a tailnet HTTPS name for the PWA. Notification action buttons in the service worker were not covered by the sources fetched (UNKNOWN, especially on iOS). [SOURCE: https://web.dev/articles/push-notifications-web-push-protocol] [SOURCE: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/] [INFERENCE: the HTTPS-reachability requirement for the PWA]

13. **Direct APNs or FCM is out of scope without a Skilled native app (inferred).** Both need an app registered with Apple or Google, and APNs needs a signing key. Orca solves this with a vendor-run push gateway that holds the APNs key (iteration 4, finding 8). For Skilled, ntfy or web push gets the same reach without shipping an app. [INFERENCE: from iteration 4, finding 8 and findings 9 to 12]

14. **Matrix gaps: partly closed.** The turt2live matrix-bot-sdk is archived "in favour of a fork which has better maintenance" (element-hq/matrix-bot-sdk). Its tutorial confirms the bot model: `client.start()` "will start the sync loop and run until killed", a `SimpleFsStorageProvider` keeps state "between restarts", `AutojoinRoomsMixin` auto-joins invites, and `replyNotice` replies to an event. That confirms client-pull inbound with no public URL (iteration 5, finding 10 is now confirmed at SDK level). The spec text on `m.thread`, `m.annotation` reactions and E2EE cost was not reached again (the anchor fetch returned the page head). The table of contents confirms the sections exist: "Threading", "Server-side aggregation of `m.thread` relationships" and "`m.annotation` relationship type". So reactions-as-buttons is structurally possible but UNCONFIRMED, and E2EE cost is still UNKNOWN beyond a separate "Encryption for bots" tutorial existing. [SOURCE: https://github.com/turt2live/matrix-bot-sdk] [SOURCE: https://turt2live.github.io/matrix-bot-sdk/tutorial-bot.html] [SOURCE: https://spec.matrix.org/latest/client-server-api/#threading]

15. **Complete channel order (answer to the channel-order question, inferred synthesis over iterations 3 to 6).**

| Rank | Channel | Local-first inbound | Two-way answer UI | Cost | Effort | Main risk |
|------|---------|--------------------|-------------------|------|--------|-----------|
| 1 | Discord | Yes (Gateway) | Buttons, 3 s ack | Free | M | Identify and invalid-request bans |
| 2 | ntfy (mobile push) | Yes for send; answers via a reply topic | Up to 3 action buttons | Free (self-host or ntfy.sh) | S | Topic name is the secret; iOS timeliness relies on ntfy.sh upstream |
| 3 | Email | Yes (IMAP IDLE) | Numbered reply with a token | Free with own mailbox | M | Spoofed approvals unless DKIM/DMARC checked |
| 4 | Matrix | Yes (sync loop, confirmed) | Numbered reply; reactions unconfirmed | Free | M, L with E2EE | E2EE crypto store |
| 5 | iMessage (direct on the host Mac) | Yes (chat.db watch) | Numbered reply | Free | M | No public API, breaks on macOS updates, Full Disk Access, same-sender identity, terms UNKNOWN |
| 6 | Web push (PWA) | Send yes; page needs HTTPS reach | Action buttons UNKNOWN on iOS | Free | M | Home Screen install, tunnel or tailnet for the page |
| 7 | Microsoft Teams | No (public endpoint) | Adaptive Cards | Azure tenant | L | Tenant admin, deprecations |
| 8 | SMS (Twilio) | No (public webhook) | Numbered reply | Paid, 10DLC fees | M | Registration, STOP keyword clash, cost |
| - | Pushover | Send yes | Acknowledge only | Free tier then paid | S | Not a choice UI; use as an escalation alarm |
| - | Direct APNs or FCM | n/a | n/a | Developer accounts | L | Needs a native app; out of scope |

Ordering rule used: local-first inbound and free first, then answer UI quality, then effort. ntfy ranks above email because it is the smallest effort that puts an approval button on the operator's phone. Email ranks above Matrix because nearly every operator already has a mailbox, while Matrix needs an account and room setup. [INFERENCE: from iteration 5, finding 15 and findings 1 to 14 here]

## Ruled Out

- The Twilio help article URL for A2P 10DLC: it returned only the page shell, so a web search was used instead.
- The bluebubbles.app home page as a technical source: marketing only.
- The Matrix spec by anchor: WebFetch ignores the fragment and returns the page head, so anchors do not help with this 487k-character page.

## Dead Ends

- Reading the Matrix client-server spec through WebFetch, by offset (iteration 5) or by anchor (this iteration). A candidate for the reducer's exhausted list. Use a Matrix SDK's docs (element-hq/matrix-bot-sdk, matrix-nio) or the spec's raw source instead.

## Edge Cases

- Ambiguous input: "mobile push" read as operator notification through ntfy, Pushover or web push, not a native Skilled app. Direct APNs and FCM assessed by inference only.
- Contradictory evidence: the 10DLC sole proprietor brand fee is $4.50 in one Twilio page and $4 in an older one; a $15 vetting fee appears in a third-party guide but seems excluded by Twilio's text. Unresolved; read the current Twilio pricing page before quoting a number.
- Missing dependencies: the Twilio 10DLC article body, the BlueBubbles Private API and REST docs, Apple's Messages terms, DKIM or reply-parsing references, web push notification actions, ntfy subscribe streaming and the Matrix thread and reaction sections were not read.
- Partial success: email, ntfy, Pushover, web push and Twilio opt-out are web-confirmed; the 10DLC fees come from search snippets; iMessage terms and Matrix reactions remain UNKNOWN. The ranking is labelled inferred.

## Sources Consulted

- https://docs.ntfy.sh/publish/ (accessed 2026-12-12, characters 0 to 100000)
- https://docs.ntfy.sh/config/ (accessed 2026-12-12, characters 0 to 100000)
- https://pushover.net/api (accessed 2026-12-12)
- https://web.dev/articles/push-notifications-web-push-protocol (accessed 2026-12-12)
- https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ (accessed 2026-12-12)
- https://www.twilio.com/docs/messaging/tutorials/advanced-opt-out (accessed 2026-12-12)
- https://support.twilio.com/hc/en-us/articles/1260803965530 (search snippet, accessed 2026-12-12)
- https://www.twilio.com/docs/messaging/compliance/a2p-10dlc/direct-sole-proprietor-registration-overview-new%20experience (search snippet, accessed 2026-12-12)
- https://help.gohighlevel.com/support/solutions/articles/155000005200 (third-party search snippet, accessed 2026-12-12)
- https://docs.bluebubbles.app/server (accessed 2026-12-12)
- https://bluebubbles.app/ (accessed 2026-12-12)
- https://www.rfc-editor.org/rfc/rfc2177 (accessed 2026-12-12)
- https://github.com/turt2live/matrix-bot-sdk (accessed 2026-12-12)
- https://turt2live.github.io/matrix-bot-sdk/tutorial-bot.html (accessed 2026-12-12)
- https://spec.matrix.org/latest/client-server-api/#threading (accessed 2026-12-12, table of contents only)
- repositories/ironclaw-main/FEATURE_PARITY.md:79-94 (via iteration 5)

## Questions Answered

- Which channels should be added next (Discord, Matrix, Microsoft Teams, email, SMS, iMessage, web push, mobile push), in what order, given API shape, platform terms, cost and effort? Answered by finding 15, with the iMessage terms and 10DLC fee details still marked UNKNOWN.

## Questions Remaining

- How should two-way flows (answering approvals and questions, chatting with a bot, starting runs), identity and account linking, and permissions work safely across channels? This iteration adds inputs: email sender authentication, the SMS STOP clash, the iMessage same-sender problem and the ntfy reply-topic pattern.
- What delivery guarantees, rate-limit handling, rich messages, attachments and threading should the channel contract provide? This iteration adds: Twilio 21610 as permanent, Pushover 5 s after 5xx and 2 connections, web push TTL and 413, ntfy 4 KB and attachment expiry.

## Assessment

- New information ratio: 0.84
- Questions addressed: channel order (completed), two-way flows (inputs), delivery contract (inputs)
- Questions answered: the channel-order question

## Reflection

- What worked and why: official API pages (ntfy, Pushover, RFC 2177, Twilio opt-out, WebKit) gave hard limits and behavior in one fetch each, because they are single-topic pages.
- What did not work and why: the Twilio help center and the Matrix spec render poorly through WebFetch (empty shell, fragment ignored), and the BlueBubbles home page is marketing.
- What I would do differently: use search snippets first for help-center facts, and read SDK docs rather than the Matrix spec.

## Recommended Next Focus

Iteration 7: two-way flows, identity and permissions across channels. Design the cross-channel answer model: one prompt id answerable from any linked channel, first answer wins under the existing file lock, and every other channel's copy is edited or followed up as "answered via X". Cover account linking (OpenBot's one-time link code, Orca's access requests, ironclaw's OAuth-bound actor), per-channel trust levels (email needs DKIM/DMARC, SMS and iMessage need a linked handle, ntfy needs a secret topic), which actions each channel may take (answer, chat, start a run), and fail-closed routing for shared channels. Use prior iterations' evidence first, and fetch RFC 8601 (`Authentication-Results`) and ntfy's subscribe and access-token docs to close the open items here.
