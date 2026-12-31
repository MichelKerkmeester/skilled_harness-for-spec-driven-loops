---
title: "Bot Runs: Messaging Channels"
description: "Set up a chat transport for bots: the credentials, the secret names, the setup commands, the preflight, health and rotation checks and what to do when a send fails."
trigger_phrases:
  - "bots channel"
  - "messaging channels setup"
  - "telegram bot channel"
  - "slack socket mode channel"
  - "signal-cli daemon channel"
  - "whatsapp webhook channel"
  - "web push channel"
  - "discord gateway channel"
  - "microsoft teams channel"
  - "email channel"
  - "matrix channel"
importance_tier: normal
contextType: general
version: 1.0.44.0
---

# Bot Runs: Messaging Channels

Every command on this page runs on the host as the operator, and each transport is set up once per identity and then checked before it carries a run.

---

## 1. OVERVIEW

### Purpose

Give the operator the credentials to create, the secret names to set, the setup commands to run and the checks that prove each chat transport is ready. Sections 4 to 15 walk every network channel, and section 17 holds what they share.

### When to Use

- Setting up a transport for the first time.
- Linking a member's own chat so it can answer.
- Checking a transport before a run depends on it.
- Rotating a token, an app secret or a number.
- A send failed, or a queue is not draining.

---

## 2. ONCE PER IDENTITY

| Step | Command | What it does |
|------|---------|--------------|
| 1 | `bots channel roster add ada --role owner` | Creates `operators.json`. `bots channel link` refuses `channel-roster-missing` until this has run |
| 2 | `bots channel roster add grace --role member` | Adds a person who may also answer from a chat and start a run from one |
| 3 | `bots channel roster list` | Prints `owner ada` and `member grace` |

`bots setup channel <channel>` writes the first owner itself, so a channel set up with it skips step 1, and the roster is still where a member is added by hand.

A member links their own chat, so the link record names them and not the operator. `bots channel link <channel> --as <actor>` takes the actor, and refuses a link whose actor is neither the `owner` nor a `member` with `answer-not-approver` and exit 4. The member runs it from a terminal on the host, because the state root is owner-only:

```text
$ bots channel link telegram --as grace
bots: telegram link code 731406, valid for 5 minutes
```

Then grace sends `731406` from her own chat, and `links.json` records `actor: "grace"` with her sender id. A member who cannot reach the host's state root cannot link until the shared-host packet lands the 0770 mode, and the roster row is what makes their chat an approver once they can. The same row is what lets the chat start a run, so a linked actor the roster no longer names queues nothing and is answered `M24`, or `M17` when the host has no roster. The terminal is not gated this way, because its actor is the OS user. An answer from a linked chat stores its surface as `channel:<name>`, and `bots answer` on the host and the screen store `terminal`.

What a chat may do also depends on how well its channel proves who sent a message. Every channel declares a trust tier on its descriptor in `backend/lib/channel.ts`, and one table there, `TIER_VERBS`, gives each tier its verbs: `answer` a prompt, `start` a run, and `chat` in a conversation.

| Tier | How the channel proves the sender | Channels | Verbs |
|------|-----------------------------------|----------|-------|
| a | A platform-authenticated socket or poll | terminal, Telegram, Slack, Signal, Discord, Matrix | answer, start, chat |
| b | A signed webhook | WhatsApp, Microsoft Teams | answer, start, chat |
| c | Mail authentication results | email (answers by a reply that carries the prompt's reference) | answer only |
| d | A shared secret in a request from the phone | ntfy (answers through its reply topic once linked), web push (answers on its own page) | answer only |
| e | A handle that can be spoofed or recycled, such as a phone number | iMessage, SMS | answer only after a link, never start |

The channel's tier is asked first, then the roster, and the tier never stands in for the roster check or the per-item lock. A chat that uses a verb its channel lacks gets one line naming the verb, such as `This email chat lacks the start verb, so no run was started.`, and nothing is queued or stored. Every chat channel shipped before iMessage and SMS is tier a or b, so none of them lost a verb. ntfy is tier d: a press on its reply topic answers a prompt and nothing else, and passes the tier check, the roster and the per-item lock. Web push is tier d too: its page answers a prompt and nothing else, and every answer passes the tier check, the roster and the per-item lock. iMessage is tier e: a linked handle may answer a prompt it was sent, and nothing it sends starts a run. SMS is tier e too: a linked phone answers a prompt it was sent, and a text never starts a run or chats. Email is tier c: a reply answers the prompt it was sent and nothing else, so a mail that asks for a run gets the start-verb line and queues nothing. There is no per-channel override in config: the tier is the policy.

A delivery target in a bot's definition names the chat a parked prompt goes to: `delivery.targets: ["telegram:81234567"]`, in the `<channel>:<address>` form `delivery.ts` already parses.

---

## 3. SECRET NAMES

The contract gives each channel one `secret`. Slack needs an app-level token and a bot token, and WhatsApp needs an access token, a verify token and the Meta app secret. Signal's account and WhatsApp's `phone_number_id` have no key either. Adding keys would change a frozen contract, so every further name is derived from the configured one by a fixed suffix. Each derived name stays inside the secret-name grammar, because a suffix adds only lowercase letters and hyphens.

| Channel | Name | Holds | Read by |
|---------|------|-------|---------|
| `telegram` | `<secret>` | The bot token | `getUpdates` and `sendMessage` |
| `slack` | `<secret>` | The app-level `xapp-` token | `apps.connections.open` |
| `slack` | `<secret>-bot` | The bot `xoxb-` token | `chat.postMessage` |
| `signal` | `<secret>` | The registered account number in E.164 form | the JSON-RPC `account` parameter and the events query |
| `whatsapp` | `<secret>` | The Cloud API access token | every Graph call |
| `whatsapp` | `<secret>-app-secret` | The Meta app secret, the key of `X-Hub-Signature-256` | the webhook check |
| `whatsapp` | `<secret>-verify-token` | The verify token of the subscription handshake | the `GET` handshake |
| `whatsapp` | `<secret>-phone-number-id` | The sending number's id | the send URL and the inbound binding |
| `discord` | `<secret>` | The bot token | the Gateway identify and resume, and every REST call |
| `teams` | `<secret>` | The app password, the client secret of the bot's app registration | the app token request before a send |
| `teams` | `<secret>-app-id` | The app id | the audience every inbound token must name, and the app token request |
| `teams` | `<secret>-tenant-id` | The tenant id the bot is registered in | the app token request, and the tenant an inbound activity must come from |
| `webpush` | `<secret>` | The token key that signs each single-use answer token, made on the host | every push of a prompt and every answer |
| `webpush` | `<secret>-vapid` | The VAPID private key, made on the host | every push |
| `webpush` | `<secret>-origin` | The page's https origin | every push's link |
| `sms` | `<secret>` | The Twilio auth token, the key of `X-Twilio-Signature` and half of the send credential | the webhook check and every send |
| `sms` | `<secret>-account-sid` | The Twilio account SID | the send URL and the send credential |
| `sms` | `<secret>-from` | The Twilio number every text is sent from | every send |
| `sms` | `<secret>-webhook-url` | The public https address Twilio calls, the exact address it signs | the webhook check |
| `email` | `<secret>` | The mailbox's app password | the mail client, never a log |
| `email` | `<secret>-address` | The bot's mailbox address | the From of every notice and the IMAP login |
| `email` | `<secret>-authserv-id` | The authserv-id your mail server writes into `Authentication-Results` | the trust check of every inbound mail |
| `email` | `<secret>-imap` | The IMAP server, `host` or `host:port` (993 when no port is given) | the listener |
| `email` | `<secret>-smtp` | The SMTP submission server, `host` or `host:port` (465 when no port is given) | every send |
| `email` | `<secret>-reference-key` | 256 random bits as 64 hex digits, which setup makes; rotating it leaves every open prompt unanswerable by mail | every prompt reference, made and checked |
| `matrix` | `<secret>` | The bot account's access token | every homeserver call, in the `Authorization` header |
| `matrix` | `<secret>-homeserver` | The homeserver address | every homeserver call |

With the contract's sample, Slack reads `slack-app-token` and `slack-app-token-bot`. The phone number id and the account number are not credentials, and they sit in the vault because the config has no other place for them and the vault already keeps them off every log. A missing derived name refuses `secret-unknown` before any I/O, the same as a missing primary name.

**The length bound.** A derived name must stay within the 64 characters of the secret-name grammar. The longest suffix is `-phone-number-id`, 16 characters, so a `whatsapp` entry's `secret` is at most 48 characters. `bots channel link whatsapp --secret <name>` refuses a name longer than 48 characters with `secret-name-invalid` and exit 4, before it writes the entry, so the bound is checked where the name is chosen rather than discovered at the first `listen`. A name that reaches the vault anyway derives a name the vault cannot hold: `bots secret set` refuses it `secret-name-invalid`, and `bots channel listen whatsapp` then refuses `secret-unknown`.

**The fixed addresses.** Five addresses are fixed rather than configured: the Signal daemon at `http://127.0.0.1:8080`, the WhatsApp webhook listener at `127.0.0.1:8787`, the SMS webhook listener at `127.0.0.1:8788`, the web push page server at `127.0.0.1:8789` and the Teams listener at `127.0.0.1:8790`. Start the daemon and the tunnel on those addresses, and the `daemon:signal` and `tunnel:whatsapp` jobs keep them there. `channels/config.json` gains no key for either, so a later key for either counts as an added key.

---

## 4. TELEGRAM

| Item | Detail |
|------|--------|
| Credential | A bot token, created by the operator in BotFather |
| Scopes | None. A bot token is all-or-nothing |
| Public URL | None. The transport long-polls `getUpdates` and clears any webhook first |
| Group use | Approvals in a group are refused `channel-group-approval`. A direct chat with the bot is the supported path |

```text
$ printf '%s\n' "$TELEGRAM_TOKEN" | bots secret set telegram
$ bots channel link telegram
bots: telegram link code 482913, valid for 5 minutes
$ bots channel listen telegram
```

Then send `482913` to the bot from the chat to link. The bot answers `Linked. This chat now answers as <actor>.`

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` and `bots channel list` | `telegram` is listed in both, and the channel row reads `enabled` |
| Health | `bots channel listen telegram` calls `getMe` once before its first poll | The first stderr line reads `bots: telegram ready as @<bot username>` |
| Rotation | Revoke the token in BotFather, then `printf '%s\n' "$NEW" \| bots secret set telegram` | No restart. The token is read at every poll and every send, so the next poll uses the new one |

---

## 5. SLACK

| Item | Detail |
|------|--------|
| Credentials | Two. An app-level `xapp-` token from Socket Mode, and a bot `xoxb-` token from installing the app |
| Scopes | Bot token: `chat:write`, `files:write`, `im:history` and `channels:history`. `files:write` lets a file part upload and share its file. Without it every Slack file part goes out as its link. Events: `message.im` and `message.channels`. This is the subset that direct messages and one channel need. Its other scopes serve reactions and slash commands, which this phase does not use. The app-level token needs `connections:write`, which no reference file states and the Slack app settings page asks for when Socket Mode is enabled. **Confirm on the settings page** |
| Interactivity | Interactivity must be on, so a button press arrives as `block_actions` over the socket |
| Public URL | None. Socket Mode opens an outbound socket |

```text
$ printf '%s\n' "$SLACK_APP_TOKEN" | bots secret set slack-app-token
$ printf '%s\n' "$SLACK_BOT_TOKEN" | bots secret set slack-app-token-bot
$ bots channel link slack --secret slack-app-token
bots: slack link code 731406, valid for 5 minutes
$ bots channel listen slack
```

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` | Both `slack-app-token` and `slack-app-token-bot` are listed |
| Health | `listen slack` calls `auth.test` with the bot token, then `apps.connections.open` with the app token | The first stderr line reads `bots: slack ready as <bot user id>` |
| Rotation | Regenerate the token in the app settings, then set the same secret name again | The bot token takes effect at the next send. The app token takes effect at the next reconnect, so restart `listen slack` to apply it at once |

---

## 6. SIGNAL

| Item | Detail |
|------|--------|
| Credential | None held by this runtime. A local `signal-cli` daemon holds the registered or linked account |
| The account | Stored as the secret `signal`, the number in E.164 form, because the config has no other place for it (section 3 of this page) |
| The daemon | `signal-cli daemon --http 127.0.0.1:8080`, the fixed address this phase reads and the command the `daemon:signal` job runs. It listens on localhost only, so no public URL |
| Lost messages | A message that arrives while `listen signal` is stopped may be lost, and whether signal-cli keeps events for a client that was away is UNKNOWN |

```text
$ signal-cli daemon --http 127.0.0.1:8080 &
$ printf '%s\n' '+15550100' | bots secret set signal
$ bots channel link signal
bots: signal link code 205118, valid for 5 minutes
$ bots channel listen signal
```

| Check | How | Pass |
|-------|-----|------|
| Preflight | `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/api/v1/check` | Prints `200` |
| Health | `listen signal` calls the same check first | The first stderr line reads `bots: signal ready`, without the account number, because the listener job writes that line to its log. A refused connection exits 4 with `bots: channel-daemon-unreachable` |
| Rotation | A new number is a new registration in signal-cli. Set the secret to the new number and restart `listen signal` | The SSE query names the account, so the restart is what applies it |

---

## 7. WHATSAPP

| Item | Detail |
|------|--------|
| Credentials | A Cloud API access token, the Meta app secret, a verify token the operator invents and the sending number's `phone_number_id` |
| Permissions | `whatsapp_business_messaging` and `whatsapp_business_management` on the token |
| Public URL | Required. The webhook listener binds `127.0.0.1:8787`, and the `tunnel:whatsapp` job runs the HTTPS tunnel that forwards the public URL to it. This is the one transport with that prerequisite |
| Business account | A Meta business account with the number added. Without it no webhook is delivered |
| The 24-hour window | Meta delivers a free-form message only within 24 hours of the person's last message. The listener records each chat's last inbound instant, so a send to a chat that last wrote more than 24 hours ago ends `failed` with `whatsapp-window-closed` before any request reaches Meta. A chat with no recorded inbound, such as one that has not written since this record existed, is sent as before, and Meta then reports a send outside the window as `failed` on a `statuses` entry. Either way the prompt reads `failed` in `bots status` rather than `delivered`, and the person never saw it. `bots channel list` shows each linked chat's window. Template messages would reach them and this phase does not send any, so the advice is to answer inside the window or to ask the operator to run `bots answer` on the host |

```text
$ printf '%s\n' "$WA_TOKEN"      | bots secret set whatsapp
$ printf '%s\n' "$WA_APP_SECRET" | bots secret set whatsapp-app-secret
$ printf '%s\n' "$WA_VERIFY"     | bots secret set whatsapp-verify-token
$ printf '%s\n' "$WA_PHONE_ID"   | bots secret set whatsapp-phone-number-id
$ bots channel link whatsapp
bots: whatsapp link code 660734, valid for 5 minutes
$ bots channel listen whatsapp
```

Then set the webhook URL in the Meta app to the tunnel's public HTTPS URL with the verify token above, and subscribe to `messages`.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` | All four names are listed |
| Handshake | Meta's verification request reaches the listener | The listener logs `bots: whatsapp webhook verified`. A wrong verify token answers `403` |
| Health | `curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8787/ -d '{}'` from the host | Prints `401`, because an unsigned body is refused before parse. A `200` here would mean the signature check is off |
| Rotation | Generate a new token or app secret in Meta, then set the same secret name | The access token takes effect at the next send. The app secret is read per request, so the next webhook is checked against it |

---

## 8. NTFY

ntfy reaches the phone with no chat-platform account. A notice goes out and no text comes back, so it never starts a run or chats. Until its reply topic is linked it only notifies: it takes no link code, holds no prompt, and a prompt sent to a bot with both an ntfy target and a chat target is held by the chat alone. Once linked, a prompt notice carries answer buttons, described under the reply topic below.

| Item | Detail |
|------|--------|
| Credentials | An access token for a user on the ntfy server, the server address and the deep link a notice opens |
| The server | Must be deny-all. On your own server set `auth-default-access: deny-all`. ntfy's own default lets anyone read and write any topic, so the transport reads and publishes to an unused topic without a credential and refuses a server that answers either, then checks the token. The anonymous publish carries `Cache: no` and `Firebase: no`, which ask the server not to store it and not to push it through Firebase. A misconfigured server that accepts it still delivers it to any live subscriber of that random unused topic, and nobody subscribes to it. Setup runs this check before it saves the channel, `listen ntfy` runs it at start, and every process that sends, `bots channel drain` included, runs it once before its first post, so an open server is never posted to. Each notice topic is also read once without a credential, and a topic with an anonymous read grant of its own is refused `ntfy-server-open`. An ntfy.sh account keeps the open default for any topic it has not reserved, so the check refuses it too |
| The address | https, or plain http only to `127.0.0.1` or `[::1]`, because the token travels in a header. The name localhost is refused, because the resolver could point it elsewhere. No call follows a redirect, so a notice never reaches an address you did not store |
| What a notice carries | A title and the deep link, never the prompt, the question, its options or the run's text. The title is the first line of the queued notice, for example `Skilled bot nightly-review: needs your decision`, cut to 80 characters. The body and the tap target are the deep link, which must be https |
| The token | Only in the `Authorization: Bearer` header of each call. Never in a URL, a body, a queue entry, an error or a log line |
| iOS | A self-hosted server reaches an iPhone through the ntfy.sh upstream, and what passes through it carries only "New message", not the notice. See `https://docs.ntfy.sh/config/` |
| Public URL | None. Every call is outbound from the host |

```text
$ printf '%s\n' "$NTFY_TOKEN" | bots secret set ntfy
$ printf '%s\n' 'https://ntfy.example.com' | bots secret set ntfy-server
$ printf '%s\n' 'https://t.me/my_skilled_bot' | bots secret set ntfy-link
$ bots channel listen ntfy
bots: ntfy ready as ada at ntfy.example.com
```

`bots setup channel ntfy` does the same and installs the `listen:ntfy` job, whose tick sends the queued notices. A bot names the topic in its delivery targets, for example `delivery.targets: ["ntfy:skilled-alerts"]`. A topic holds 1 to 64 letters, digits, hyphens or underscores, and any other is `failed` with `ntfy-topic-invalid` before a call. `bots channel send ntfy` is refused `channel-send-only`, because a link names the reply topic and never the topic a send names.

### The reply topic

An ntfy access token grants the whole account, so no notification may carry one, and on a deny-all server a button that publishes needs write access. The answer path therefore uses a second topic, the reply topic, that anyone may publish to and nobody may read without a credential, and a single-use token in each button instead of a credential.

```text
$ bots channel link ntfy
bots: ntfy answers linked to ada through reply topic skilled-reply-<32 hex digits>
bots: on the ntfy server, let anyone publish to it and no one read it: ntfy access everyone skilled-reply-<32 hex digits> write-only
bots: and let the user whose token is in secret ntfy read it: ntfy access <that user> skilled-reply-<32 hex digits> read-only
```

| Item | Detail |
|------|--------|
| The link | `bots channel link ntfy [--as <name>]` runs on the host after `bots setup channel ntfy` and needs no code, because the host resolves the actor itself and checks it against the roster. It never changes the channel config: a channel not set up is refused `ntfy-not-set-up`, and a `--secret` naming another vault name than the one the channel reads its token from is refused `secret-name-mismatch`, so the link can neither turn the channel on nor point sends at a token that is not there. It makes the reply topic, `skilled-reply-` and 128 random bits, and the answer key, 256 random bits, once, keeps them in the vault as `ntfy-reply` and `ntfy-answer-key`, and links the reply topic to the actor. A later link keeps both values, so the topic the server allows and the buttons already sent stay good. One reply topic serves the channel, so a new link replaces the earlier one. `bots channel unlink ntfy` removes it and turns the channel off, as unlink does for any channel |
| The reply topic's access | Set it on the server, operator action: `ntfy access everyone <reply topic> write-only`, and read access for the bot's own user. The listener reads the reply topic once without a credential before it streams it, and a reply topic anyone can read is not streamed: it logs `bots: ntfy reply topic not read: anyone can read the reply topic` and tries again later |
| What a button carries | A prompt notice draws one `http` button per choice, at most three, labelled as a chat draws them, for example `1  rotate`. Each posts `<item id>:<choice>:<token>` to the reply topic with `Firebase: no` and no other header, and the notice itself is posted with `Firebase: no`, so a server that forwards through Firebase never hands the buttons to the gateway. A press clears the notice from the phone. No button, header or body carries the access token or the answer key, and the question still never leaves the host. A prompt with more than three choices shows the first three, and the deep link opens the host for the rest |
| The answer token | An HMAC-SHA256 under the answer key over one item, one choice and the actor the reply topic was linked to when the notice went out, with a random 128-bit nonce. The host keeps each open token by its nonce in `channels/ntfy/answers.json`, bound to its item, its choice and the notice topic, until its item expires. A press is checked in this order: the body's shape, the HMAC in constant time for the linked actor the listener holds in memory, the link read again to confirm it still names that actor, the token still open in the store, then the same tier check, roster check and per-item lock a chat press passes, as the linked actor. A relink to someone else makes buttons already sent refuse `ntfy-token-forged`, never answer as the new actor |
| Burning | A token burns, with every other token of its item, only once the answer it carried is recorded. A press the roster, the lock or an expired item refused spends nothing, so a later press may still answer. Its button is already gone from the phone, so the notice topic gets a short notice, `Answer to <item id> not taken: <reason>`, with the deep link and no token or question. At most one such notice goes out per item a minute, and at most five a minute in all, and each is sent beside the reader, so a slow server never holds up the next press. A replayed token is gone from the store and is refused `ntfy-token-unknown` |
| Wrong guesses | A press whose HMAC does not verify is refused `ntfy-token-forged` before any file is read or written: the listener holds the linked actor in memory, reading it when a stream opens, once a minute while it stays open, when it sends a prompt and after a verified press, never because a post arrived. A guess moves no saved stream position. Nothing counts guesses and nothing locks out, so posts from someone who learned the reply topic cannot grow a file or stop the operator answering. Refusals are logged by their reason alone, never the body, at most 20 a minute, and the rest are only counted |
| The stream | The listener holds one outbound JSON stream on the reply topic with the bot's own token, and keeps the id of the last message it took in memory. It saves that id in `channels/ntfy/reply-cursor.json` only after a press whose token verified, so a stranger's posts never cost a write and are only reread, for free, after a restart. A stream that drops, or stays silent for two minutes, is opened again from the last id after a wait that starts at one second and doubles up to a minute, and the wait drops back to one second only after a stream stayed open for 30 seconds. A line longer than 64 KB, which no ntfy message is, is skipped and logged once. The first stream reads every message the server still keeps. A drain started by hand never reads the reply topic |
| Holding beside a chat | A linked ntfy topic can hold a prompt beside a chat, through escalation, as any holder. Linked means more than a link record: the vault must still hold the reply topic the link names and a usable answer key. A link that lost either is sent notices only, holds nothing, and `bots channel list` prints `answers ntfy off: <reason>; link again with bots channel link ntfy`. An answer in either one sends the other the answered-via note, for example `Prompt <item id> was answered via ntfy: Answered rotate by ada.` |

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` | `ntfy`, `ntfy-server` and `ntfy-link` are listed, and `ntfy-reply` and `ntfy-answer-key` once answers are linked |
| Health | `listen ntfy` reads and publishes to an unused topic without a credential, then calls `/v1/account` with the token | The first stderr line reads `bots: ntfy ready as <user> at <host>`. An open server prints `the ntfy server at <address> lets anyone read a topic` or `lets anyone publish to a topic` and the listener exits 1 |
| Rotation | Create a new token with ntfy token add, then set `ntfy` again | The token is read at every send, so the next notice uses the new one |
| Answers | Press a button on a prompt notice on the phone | The listener logs `bots: ntfy answer recorded for <item id>` |

---

## 9. DISCORD

Discord reaches a person in a direct message with the bot, with buttons on a prompt and the prompt rewritten in place once answered. It is tier a, the same as Telegram and Slack, so it answers, starts runs and chats.

| Item | Detail |
|------|--------|
| Credential | A bot token from the Discord developer portal |
| Intents | Direct messages and guild messages only. The message content intent stays off, because Discord still delivers the text of a direct message and of a message that mentions the bot. A guild message that does not mention the bot is not read |
| Public URL | None. The Gateway is an outbound WebSocket, and sends and edits are outbound REST calls |
| Group use | A guild channel is a group. Approvals in it are refused `channel-group-approval`, and a link code sent there is dropped, so link and answer in a direct message |
| A button press | Acknowledged with a deferred update inside the three seconds Discord allows, the moment its event arrives and ahead of any earlier event still being taken, before the item lock is taken or any file is written. The answer then takes the same link check, roster check and item lock as every chat |
| Many choices | Discord draws at most five rows of five buttons, so a prompt with more than 25 choices goes out in the text form and a typed number answers it |
| The rewrite | Through the press's own interaction token while it is fresh, which Discord keeps for 15 minutes, and through a plain edit of the bot's message after that. The rewrite ends with the answer line and removes the buttons |
| Mentions | Every send sets `allowed_mentions` to none, so a bot's text never pings a person or a role |

```text
$ printf '%s\n' "$DISCORD_TOKEN" | bots secret set discord
$ bots channel link discord
bots: discord link code 482913, valid for 5 minutes
$ bots channel listen discord
bots: discord ready as <bot username>
```

Then send `482913` to the bot in a direct message. `bots setup channel discord` does the same, installs the `listen:discord` job and prints the manual steps from [`assets/channels/discord.md`](../../assets/channels/discord.md).

**The daily identify limit.** Discord resets a bot token after 1,000 identifies in 24 hours, and a kept-alive job may relaunch a listener that exits at once every 60 seconds, up to 1,440 times a day, on launchd and on systemd alike. So the listener keeps its session id, last sequence and resume address in `channels/discord-session.json` under the identity's state folder and resumes whenever they are on file, which Discord does not count. Its own stop closes with a code that keeps the session resumable. Every identify is written to the same file before it is sent, and a connect that would identify with 900 identifies already in the last 24 hours holds off: it writes `channels/discord-health.json` with the count and the instant the oldest one leaves the window, prints `bots: discord identify-cap: ...`, marks the listener `degraded` with that instant as its resume time, and waits, alive, in steps of at most a minute so a stop is still heard. Once the window clears it identifies again on its own. It does not exit, because the listener job relaunches only a listener that fails, so an exit would leave Discord down for good. A start that can resume still resumes. A resume Discord refuses is forgotten and the next connect identifies once, counted. The file holds no token.

**A rejected token.** A 401 from REST, or a Gateway close with 4004, stops the listener for good: it raises one needs-you notice, `bots: discord rejected the credential: set a new one with bots secret set discord`, and exits 0. A relaunch probes with one REST call and stops again, so it never identifies with a token Discord refused. Every 401, 403 and 429 is counted, and once 1,000 land inside 10 minutes, a tenth of the 10,000 that get the host's address restricted, every call is held with `invalid-request-guard` until the window moves on. The count is kept per process: the listener, each `bots channel drain` and each run's delivery count apart, so together they may pass the line before any one of them holds. The guard sits a tenth below Discord's limit for that reason.

**A Gateway closed for good.** A close with 4010 to 4014, a bad shard, a bad version or intents Discord will not grant, cannot be fixed by reconnecting. The listener writes `channels/discord-health.json` with `state` `gateway-closed` and the code, writes the listener's health record as `halted` with the reason `gateway-closed` and the code, so status and `/doctor:bots` name the halt rather than an earlier rejected token, prints `bots: discord stopped: gateway-closed: ...` and exits 0. Every relaunch reads the flag and stops before it connects, so it spends no identify. Fix the bot in the developer portal, then run `bots setup channel discord`: its probe clears the flag once it passes, and the next start connects.

**A silent Gateway.** A heartbeat Discord does not acknowledge before the next one is due closes the socket, and the listener waits at most 5 seconds for the close to be reported before it connects again and resumes. A Gateway that stays connected but answers nothing never holds the listener.

**An event that fails.** An event the listener cannot take, for example because the links file cannot be read, is logged as kept for a replay. No later sequence is kept after it, so the next resume replays it, and the seen records drop the events after it that were already taken. Discord replays the missed events before it confirms the resume, so an event that fails again in the replay holds the sequence the same way, and the resume after that replays it once more.

**Pacing.** Discord names no per-chat interval, so the descriptor declares 0. A response whose headers say a route has no calls left makes the next call to that route wait until the reset the headers name, before its 30-second timeout starts. A 429 is retried after the wait the provider named.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` and `bots channel list` | `discord` is listed in both, and the channel row reads `enabled` |
| Health | `listen discord` calls `/users/@me` once before it opens the Gateway | The first stderr line reads `bots: discord ready as <bot username>` |
| Rotation | Reset the token in the developer portal, then set `discord` again | The token is read at every send and every connect, so the next send uses the new one. Restart `listen discord` so the Gateway connects with it |
| Identify count | Read `channels/discord-session.json` | `identifies` lists the identifies of the last 24 hours. A resume adds none |

---

## 10. MICROSOFT TEAMS

Teams delivers a chat only to a public HTTPS endpoint registered with an Azure bot, so it cannot use the outbound-only pattern Telegram, Slack and Signal use. The listener binds `127.0.0.1:8790` and answers one path, `/api/messages`. Your own ingress, the named tunnel or the TLS proxy the host already runs, forwards the bot's public messaging endpoint to it. Setup builds no tunnel and no relay for Teams.

| Item | Detail |
|------|--------|
| Credentials | A single-tenant Azure Bot resource in your tenant, its app id, its tenant id and a client secret of its app registration. Registering the bot may cost money. Multi-tenant bots can no longer be created |
| Public URL | Required. Set the bot's messaging endpoint to `https://<hostname>/api/messages` and forward that to `http://127.0.0.1:8790/api/messages` |
| Who may post | Every call carries a Bot Framework token. Its RS256 signature is checked against the keys Microsoft publishes, then the issuer `https://api.botframework.com`, the audience (your app id) and the lifetime, with five minutes of clock skew allowed. The activity's own service address must match the one in the token and be https to a Microsoft host (see Service hosts), and a key endorsed for named channels must name Teams. Any failure answers `401` with an empty body before the body is parsed. A body over 256 KiB answers `413` and the connection is closed without reading the rest, and one that is not JSON answers `400`. An activity that names another tenant, or no tenant at all, is acknowledged with `200` and dropped |
| Service hosts | A reply goes only to https on the default port at `smba.trafficmanager.net`, `smba.infra.gcc.teams.microsoft.com`, `smba.infra.gov.teams.microsoft.us`, `smba.infra.dod.teams.microsoft.us`, or a subdomain of `botframework.com`, `teams.microsoft.com` or `teams.microsoft.us`. The four `smba` hosts are the public, GCC, GCC High and DoD service addresses Microsoft lists in [Send proactive messages](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/send-proactive-messages). The signed token already binds the address, and this list is the second guard: an inbound activity off the list answers `401`, and a kept address off it ends a send `failed` with `teams-service-url-refused` before the vault or the network is touched |
| Signing keys | Fetched on the first call, kept in `channels/teams-keys.json`, fetched again for an unknown key id or a set older than a day, and never more than once a minute. The key set is read only from https on `login.botframework.com`, the host [Bot Connector authentication](https://learn.microsoft.com/en-us/azure/bot-service/rest-api/bot-framework-rest-connector-authentication) names, whatever address the metadata gives, and neither read follows a redirect. A key server that is down leaves the kept keys in use and refuses an unknown key id |
| Replies | Sent proactively. The service address each conversation last wrote through is kept under `channels/teams-conversations/`, and a send to a conversation that never wrote ends `failed` with `teams-conversation-unknown` before any call. Each send asks the tenant's login endpoint for an app token and reuses it until five minutes before it expires |
| Prompts | An Adaptive Card with one button per choice. A press posts back as a message, goes through the roster and the per-item lock like any other answer, and a second press of an answered prompt gets `Item <id> already has this answer. Nothing changed.` An answered card is replaced in place by one with the answer line and no buttons. The card's fallback text numbers the choices for a client that cannot draw it, and a typed number answers the card through the same roster and lock |
| Pacing | Teams allows a bot 7 posts a second and 60 in 30 seconds in one conversation, so posts to one conversation are spaced half a second apart. A `429` or a `412` is retried after its `Retry-After`. A `502`, a `504` or any other server error ends `unknown`, because the post may have landed |

```text
$ printf '%s\n' "$TEAMS_APP_PASSWORD" | bots secret set teams
$ printf '%s\n' "$TEAMS_APP_ID"       | bots secret set teams-app-id
$ printf '%s\n' "$TEAMS_TENANT_ID"    | bots secret set teams-tenant-id
$ bots channel link teams
bots: teams link code 660734, valid for 5 minutes
$ bots channel listen teams
bots: teams listening on 127.0.0.1:8790/api/messages
```

Send the link code to the bot in a one-to-one Teams chat. `bots setup channel teams` does the same, installs the `listen:teams` job and prints the address your ingress must forward to. A bot names the conversation in its delivery targets, for example `delivery.targets: ["teams:a:1abc..."]`. The conversation id is the part after `teams:` in the linked chat's key in `channels/links.json`.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` | `teams`, `teams-app-id` and `teams-tenant-id` are listed |
| Health | `curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8790/api/messages -d '{}'` from the host | Prints `401`, because a call with no token is refused before parse. A `200` here would mean the token check is off |
| Rotation | Create a new client secret in the app registration, then set `teams` again | The password is read at the next app token request, made by the next process that sends or by a running listener once its cached token is within five minutes of expiring. A running listener keeps the app id and the tenant id in memory and reads them again only after the vault changes, so a flood of calls never reaches the keychain |

---

## 11. WEB PUSH

Web push reaches the phone through a small page this host serves and the phone keeps on its home screen, with no chat account and no store app. A notice carries a title and a link and nothing else. A prompt's link opens the page on that prompt, which shows its choices as buttons, and each button posts a single-use token. The VAPID signature and the payload encryption are written on `node:crypto` and checked against the published RFC 8291 vectors, so the channel adds no package.

| Item | Detail |
|------|--------|
| Credentials | None from a provider. Setup makes the token key and the VAPID key on the host and asks only for the page's https origin |
| The address | The page server binds `127.0.0.1:8789` only. Give it an https hostname through the VM's named tunnel or TLS proxy, because a service worker runs only on https. Setting up that hostname is an operator step |
| What a notice carries | A title and a link, encrypted for the subscribed browser, so the push service relays bytes it cannot read. The title is the first line of the queued notice, cut to 80 characters. The link is the page origin, and for a prompt it ends in a random reference after `#`. Never the question, the choices, the item id or a token |
| Answers | The page reads the prompt through the reference: its title, its question and context as the other channels show them, and each choice with its token. The question is on the page only, never in the notice, and the page is reached only through the random reference. A token is an HMAC over the item and the choice, so it answers only that pair. It burns only once the answer it carried is recorded, and a token whose answer is still being recorded is refused too, so a replay is refused `webpush-token-replayed`, a forged token `webpush-token-forged` and an expired one `webpush-token-expired`. A refused or failed answer, such as one from a device whose actor left the roster, burns nothing, so another device can still answer. The answer is made as the roster actor the device was linked to, through the tier check, the roster and the per-item lock |
| Devices | `bots channel link webpush` prints a link such as `https://push.example.com/#link=<code>`, valid for five minutes. The code is 128 random bits in the link's fragment, so it is never typed. A browser never sends a fragment in a request line or a Referer, so the code reaches the tunnel and the page server only in the subscribe body and lands in no access log. A pasted link does stay in the clipboard, and the browser may keep the link in its history, which is why the code works once and lapses after five minutes. Opening the link on the phone, or pasting it into the page on an iPhone home screen, subscribes the device with a group name, so only a device you linked gets notices. A code of any other shape, such as a six-digit chat code, is refused `webpush-code-invalid`. A matching code always links. A wrong code writes nothing and does not spend your code, and wrong codes from every caller share one budget of 120 a minute that bounds load only: past it a wrong code is answered `webpush-subscribe-throttled`, while your code still links. A bot names the group in its delivery targets, for example `webpush:phone`, and every linked device in the group gets one push. A push service that answers 404 or 410 has dropped the subscription, so the device is removed and the line says so |
| The page | Serves its own script, style, manifest and service worker under a strict content security policy: no inline code, no frames and no other origin. It answers only a request whose Host is the stored origin's host or the loopback address it binds, and refuses any other with 421. The answer and prompt endpoints take a JSON body of at most 1 KB, and a larger body is refused 413 and its connection closed. A request has 10 seconds for its headers and 15 for its body |
| Push endpoints | A subscriber chooses the endpoint, so the host posts only to a public https push service. The URL must name a host by a DNS name, never an address literal, `localhost` or a `.local`, `.internal` or `.lan` name. Every address that name resolves to must be public: loopback, private, shared, link-local, unique-local, multicast, reserved and IPv4-mapped addresses are refused `webpush-endpoint-refused`. The push then connects to the address that was checked, so a name that resolves differently a moment later cannot swap in an internal one |
| iOS | Push works only after the page is added to the home screen. Whether a notice's action buttons work on iOS is UNKNOWN, so a notice carries none and the answer buttons are on the page the link opens |

```text
$ bots setup channel webpush
$ bots channel listen webpush
bots: webpush ready as push.example.com
bots: webpush page listening on 127.0.0.1:8789
```

`bots setup channel webpush` stores the three values, probes them with no network call, adds the roster owner, installs the `listen:webpush` job, which serves the page and sends the queued notices on its tick, and prints the link the page takes. `bots channel send webpush` is refused `channel-send-only`, because a device is linked by its own id and the delivery target names the group.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` | `webpush`, `webpush-vapid` and `webpush-origin` are listed |
| Health | `listen webpush` reads the three values, then binds the page server | The first stderr line reads `bots: webpush ready as <host>`, then `bots: webpush page listening on 127.0.0.1:8789` |
| Rotation | Forget `webpush-vapid` and run setup again | Every device must subscribe again, because push services know the host by its VAPID key |

---

## 12. IMESSAGE

iMessage has no bot API. On a Mac signed in to Messages the listener reads the Messages database read-only and posts through `osascript`, so every post goes out as your own Apple ID. It is off by default and stays off until two conditions hold, and every listen, poll and send checks both again:

1. The host is a Mac (`darwin`). It never runs on the Linux host: the listener, a send and setup all refuse there.
2. The `imessage` entry in the channel config holds `termsReviewed: true`. Whether Apple's terms allow automating Messages is UNKNOWN. Read the Apple Media Services and macOS terms and decide for yourself. `bots setup channel imessage` prints this caveat and records `termsReviewed: true` only after you type yes. Setting it back to false stops a running listener at its next poll.

A refusal names both conditions, for example `bots: imessage-gate-refused: iMessage runs only on macOS (darwin) with termsReviewed: true in its channel config; this host is linux, so the transport stays off`, and `listen` exits 4.

| Item | Detail |
|------|--------|
| Credentials | None. Messages holds the account. The config entry's secret name is kept for the shape of the file and is never read |
| Full Disk Access | The listener reads `~/Library/Messages/chat.db`, so the node binary that runs it needs Full Disk Access in System Settings, Privacy & Security. Without it `listen imessage` exits 4 with `bots: imessage-database-unreadable: cannot read ... grant Full Disk Access to <node path>`, and a listener that loses access stops with the same line. Posting also asks macOS once to let the job control Messages |
| What it answers | Only a linked handle's bare choice number, such as `1`, for a prompt it was sent, through the same roster check and per-item lock as every channel. The prompt lands in that person's ordinary thread with you, so a word answers nothing: `yes`, `no`, `1st`, `1.5` and `1 sec` are that person's own chat. A yes or no prompt therefore reads `Reply 1 for YES or 2 for NO.` A number answers only a prompt sent to that handle before the number was written, give or take a minute of clock skew, so a reply Messages in iCloud backfills late never answers a newer prompt. A line starting with `@` or `/reset` is refused with `This imessage chat lacks the start verb, so no run was started.` Any other line gets no answer |
| Who hears from it | Only linked handles. Anyone else who texts you is read and dropped in silence, with no reply and no record. The one exception is the exact link code while that code is pending, compared in constant time. Any other six-digit number gets silence too and leaves no record of the sender, but it spends one of the pending code's five attempts; after five wrong guesses from anyone the code is dropped, so start a new link with `bots channel link imessage` |
| What it skips | Your own posts, the bot's among them, every group chat, every row whose service is not iMessage (a forwarded text message from the same number is cheap to spoof), and any row with no text. A row from another handle whose text cannot be read is counted in a log line that holds no text. A first poll starts after the newest row, so nothing already in the database answers a prompt. The last row taken is kept in `channels/imessage/cursor.json`, so a locked database is read again on the next poll, a restart replays nothing, and nothing is lost |
| Message text | Never logged. A post reaches `osascript` only as an argument to a fixed script, after `--`, never as part of the script, so quotes, AppleScript or a leading hyphen in a message cannot run |
| Schema | A database that opens but lacks a column the poll reads, as a macOS update could cause, stops the listener with `bots: imessage-database-schema: ...`, which says access is not the problem |
| Pacing | Apple names no rate, so posts to one handle keep one a second. A long message is cut at 4,000 characters per post. A post that runs past 30 seconds ends `unknown`, because Messages may have taken it |
| Public URL | None. Nothing leaves the Mac except through Messages |

```text
$ bots setup channel imessage
$ bots channel link imessage
bots: imessage link code 731406, valid for 5 minutes
```

Send `731406` from the phone or account you want to link, a handle other than the Apple ID this Mac posts as. A bot names the handle in its delivery targets, for example `delivery.targets: ["imessage:+15550190"]`, a `+` number or an email address. First run never offers iMessage.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots setup channel imessage --check` | `platform done` and `terms done` |
| Health | `bots channel listen imessage` | The first stderr line reads `bots: imessage ready` |
| First post | After linking, `bots channel send imessage <handle> <text>` from a terminal | macOS asks once whether the listener may control Messages; answer it while you are there, because an unanswered prompt makes every later post end `unknown` after 30 seconds |
| Live check | On your Mac, after the terms review: link a second handle, park a bot on a question, answer `1` from that handle, and send a post whose text is `-e beep` | The item resolves, the handle receives the answered line, and `-e beep` arrives as that literal text. This check is yours to run; no test reaches Messages |

---

## 13. SMS

SMS reaches any phone through Twilio. A phone number can be spoofed or handed to someone else, so SMS is tier e: a linked phone answers a prompt it was sent, and a text never starts a run or talks to a bot, before or after a link. Every text costs a fee, and a US number needs A2P 10DLC registration before carriers deliver its texts. The account, the number, the registration and the fees are the operator's, and Twilio's current pricing page is the source for the fees.

| Item | Detail |
|------|--------|
| Credentials | The Twilio auth token, the account SID, the Twilio number and the public webhook address |
| Public URL | A hostname on the VM's ingress, a named tunnel or a TLS proxy, forwarding to the listener at `127.0.0.1:8788`. Set it as the number's incoming message webhook, method POST, and store the same address as `sms-webhook-url`. Setup installs no tunnel |
| The signature | Every request must carry `X-Twilio-Signature`: HMAC-SHA1 under the auth token over the stored address followed by each form field's name and value, sorted by name. A missing or wrong signature answers 403 before any field is read, and a form that does not decode answers 400. A signature over the same https address with `:443` written out, or left out, is taken too, as Twilio's own libraries take it |
| Answers | Only a text that is one bare number answers, so a yes or no prompt asks for 1 or 2. STOP, START, HELP, every other word and a number with anything beside it, such as `1st`, `1.5` or `1, wait`, answer nothing, because the carrier acts on its keywords itself and a misread `1` would approve a yes or no prompt. An out-of-range number gets `Reply with a number from 1 to N, or answer on the host.` A prompt with its own options has no decline by number unless one of its options is one, so decline it on the host with `bots answer` |
| Replies | A reply goes only to a linked phone, plus the one link confirmation a phone earns by sending the code the host printed. A stranger, a wrong code or a stray word gets no reply, so a forged sender cannot make the host text a number of its choosing. A linked phone gets at most 3 refusal replies an hour and none after, so a sender spoofing it cannot turn each text into a paid one. The line confirming a recorded answer is never held back |
| Outbound | A bot's `sms:` target must be a linked phone. Delivery to any other number ends `not-attempted` with evidence `channel-not-linked`, and the transport refuses such a send `sms-not-linked` before any call, so no path texts a number that did not link itself |
| Redelivery | Twilio posting the same text again is dropped by its `MessageSid` seen record. A Twilio signature carries no timestamp, so SMS seen records are never pruned: a replayed signed request can never answer a later prompt, however long it stays open |
| The token | Read from the vault at every request and every send. It travels in the `Authorization: Basic` header only, never in a URL, an error or a log line, and no log line carries a message body |
| Pacing | Twilio limits the sending number, not the recipient: a US long code sends about one segment a second, and one 1600-character part is up to 11 GSM-7 or 24 UCS-2 segments. The transport spaces its calls from one sending number a second apart and Twilio queues the excess on its side. The listener and `bots channel drain` each pace their own calls, so they are not spaced against each other. A text longer than 1600 characters goes out in parts |

```text
$ printf '%s\n' "$TWILIO_AUTH_TOKEN" | bots secret set sms
$ printf '%s\n' "$TWILIO_ACCOUNT_SID" | bots secret set sms-account-sid
$ printf '%s\n' '+15550100' | bots secret set sms-from
$ printf '%s\n' 'https://sms.example.com/sms' | bots secret set sms-webhook-url
$ bots channel listen sms
bots: sms listening on 127.0.0.1:8788
```

`bots setup channel sms` does the same, adds the roster owner, installs the `listen:sms` job and prints the link code you text to the Twilio number. A bot names a linked phone in its delivery targets, for example `delivery.targets: ["sms:+15550123"]`. A base secret name is at most 52 characters, because `-account-sid` and `-webhook-url` add 12, and `bots channel link sms --secret` and `bots setup channel sms` refuse a longer one before they write anything. A recipient who texted STOP fails its entry with `sms-opted-out`, and only a START from that phone undoes it.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` | `sms`, `sms-account-sid`, `sms-from` and `sms-webhook-url` are listed |
| Health | `listen sms` reads the four values and refuses a webhook address that is not https | The first stderr line reads `bots: sms listening on 127.0.0.1:8788` |
| Rotation | Rotate the auth token in the Twilio console, then set `sms` again | The token is read at every request and send, so the next one uses the new token |

---

## 14. EMAIL

Email reaches every operator, and its sender is the easiest of any channel to forge: a From header proves nothing, and an `Authentication-Results` header "contains no integrity or validation mechanism of its own" ([RFC 8601](https://www.rfc-editor.org/rfc/rfc8601.txt)). So the channel trusts only the verdict your own mail server wrote, and it is answer-only.

| Item | Detail |
|------|--------|
| Credentials | A mailbox with IMAP and SMTP access, an app password for it, your mail server's authserv-id and the two server names. No mail library is approved for the runtime yet, so the mail client sits behind an interface with a test fake only: until the operator approves one, `listen email` and setup stop at the probe with `email-client-missing`, and a queued notice ends `failed` with the same kind |
| The trust rule | Only the topmost `Authentication-Results` header is read. It must carry the authserv-id stored in `<secret>-authserv-id`, and it must hold a `dkim=pass` whose signer equals the domain of the mail's one From address, the signer being `header.d` or, when a server such as Gmail writes no `header.d`, the domain of `header.i`. A `dmarc=pass` is never read as proof, because DMARC passes on SPF alone and on a relaxed match with a sibling domain. A conforming server deletes any instance carrying its own id that arrived with the mail, so the topmost one is the server's, and an instance a sender forged lower down is never read. Comments are removed before the header is read, a result may follow a semicolon with no space, and a quoted value may hold spaces. A mail that fails any part is refused `email-auth-missing`, `email-auth-malformed`, `email-authserv-mismatch`, `email-dkim-unaligned` or `email-from-invalid` |
| A server with no authserv-id | Microsoft 365 writes its topmost header with no authserv-id, starting with a result such as `spf=pass`. The channel reads that shape, and setup pins it by storing `none` as the authserv-id. The topmost-only rule is unchanged: with `none` stored, only a topmost header that names no server is read, and one that names any server is refused. The pin trusts that your server stamps every mail it takes in. Use `none` only for a cloud-only Exchange Online mailbox that receives mail straight from the internet, with no inbound connectors or hybrid routing: on any path that leaves a mail unstamped, only the prompt reference protects an answer. Setup and the listener print this warning whenever the stored authserv-id is `none`, whether setup stored it or `bots secret set` did. |
| The reference | Every prompt mail carries a reference, `bots-` and 32 hex digits, in its subject and on its last line. It is an HMAC of a random record id keyed by `<secret>-reference-key`, 256 random bits setup makes and uses for nothing else, cut to 128 bits, for one prompt sent to one address. Nothing on disk outside the vault holds it: the store keeps only its digest in `channels/email/tokens.json`, and the parts the queue keeps carry a placeholder that names the record, filled in only for the mail itself. The store gives no way to test a guess at the app password, which keys nothing here. A send resumed after a crash rebuilds the same reference and reuses the notice id its record holds. Rotating the reference key leaves every open prompt unanswerable by mail, refused `email-token-key-rotated`, so answer those on the host. The subject copy is visible to anything that logs or previews subjects, such as a mail server's log or a phone's notification. The reference is read without case. A reply must carry it, in the subject or anywhere in the body, quoted or not. A reply with none is told `This reply carried no prompt reference`, and one whose reference is unknown, spent, expired, issued to another address, or another prompt's on a reply to this prompt's mail is told it did not match an open prompt. The compare runs in constant time over every stored digest. A reference burns only once the answer it carried is recorded through the tier check, the roster and the per-item lock, so a refused answer burns nothing |
| Answers | Only a strict bare answer counts: the first non-empty line of the plain-text body must be a bare number, or YES or NO on a yes or no prompt. `1st`, `1.5`, `2 please`, a quoted `> 2`, a signature, a non-ASCII digit or the HTML part never answer, and a byte order mark before the number is ignored. A mail with no plain-text line, such as an HTML-only reply, is told to answer in plain text. A number past the last choice is told the range. Any other first line asks to start or chat, which the mail tier never grants, so it gets `This email chat lacks the start verb, so no run was started.` and nothing is queued |
| Who is written to | Only a linked address that passed the trust rule ever gets a reply, so the bot can never be used to send mail to an address someone else chose. A forged or unlinked sender is refused with no reply, and an automatic mail is never answered, so an autoresponder and the bot cannot loop. A mail is automatic when its `Auto-Submitted` value is anything but `no`, its `Precedence` is `bulk`, `junk`, `list` or `auto_reply`, it carries `X-Autoreply`, `List-Id` or `List-Unsubscribe`, its `Return-Path` is empty or `<>`, or it is from a `mailer-daemon` or `postmaster` address. Every notice carries `Auto-Submitted: auto-generated`. A send to an address that is not linked ends `failed` with `channel-unlinked` before any mail is written, and a target must be written in lowercase |
| Linking | `bots channel link email` prints a six-digit code. Email it alone on the first line, from the address you will answer from, to the bot's mailbox. The mail must pass the trust rule like any other, and only the confirmation of the link it made is ever sent to that address. Six digits sent while no code waits are dropped before pairing, so a stranger writes nothing to `links.json` then. While a code waits, five wrong guesses from any senders void it, so strangers add at most five lockout entries per code the operator mints, and a lock that has run out is dropped on the next pairing write. Strangers who own a domain can still void a waiting code; mint a new one with `bots channel link email` |
| The inbox | The listener reads the inbox over IMAP IDLE and issues the IDLE again every 29 minutes, as [RFC 2177](https://www.rfc-editor.org/rfc/rfc2177.txt) asks, reading the inbox at every wake, a re-issue too. A dropped connection waits 5 seconds, doubling to a minute, then reconnects and reads the mail that arrived while it was down once. The read position is `channels/email/mailbox.json`, and each mail's seen record is keyed by its UIDVALIDITY and UID, so a mail is never answered twice. A first connect starts at the server's next UID, so mail that was in the box before the channel never answers anything. A mail over 256 KiB, or one that does not parse, is refused unread with no reply |
| Sends | One mail per part, cut at 64,000 characters, under the same 30-second limit and send classifier as the other channels: a pre-connect cause code keeps the entry queued as `channel-offline`, an SMTP 5xx ends `failed` as `rejected`, a 4xx waits as `server-busy`, and a timeout or any other error ends `unknown`. A sent mail cannot be rewritten, so an answered prompt held by email is told with the answered-via note. Email uploads no file and shows no Markdown, so a file part goes out as its link text and is resent as that text, and a Markdown part goes out plain. A resent prompt goes out with its numbered choices and a fresh reference |
| Logs | No log line names an address, a subject, a body or a reference. A refusal logs its kind alone |

```text
$ printf '%s\n' "$EMAIL_APP_PASSWORD" | bots secret set email
$ printf '%s\n' 'bots@example.net'    | bots secret set email-address
$ printf '%s\n' 'mx.example.net'      | bots secret set email-authserv-id
$ printf '%s\n' 'imap.example.net'    | bots secret set email-imap
$ printf '%s\n' 'smtp.example.net'    | bots secret set email-smtp
$ openssl rand -hex 32                 | bots secret set email-reference-key
$ bots channel listen email
bots: email probe failed: email-client-missing: no mail library is approved for this runtime yet, so the email channel cannot reach a mail server
```

A bot names the address in its delivery targets, for example `delivery.targets: ["email:ops@example.com"]`. `bots setup channel email` stores the five values, makes the reference key, writes the config and stops at the probe until a mail library is approved.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` | `email`, `email-address`, `email-authserv-id`, `email-imap`, `email-smtp` and `email-reference-key` are listed |
| Health | `listen email` | Once a mail library is approved, the first stderr line reads `bots: email ready`, with no address. Today it reads the `email-client-missing` line above |
| Rotation | Create a new app password at your mail provider, then set `email` again | The next connect and the next send read it |

---

## 15. MATRIX

Matrix is an open chat network whose homeserver you can run yourself. The bot is an ordinary account on a homeserver, and the transport talks to it over the client-server API with plain HTTP calls and no Matrix library.

| Item | Detail |
|------|--------|
| Credentials | The bot account's access token and the homeserver address. Sign the bot in once, copy the token and leave that session signed in, because signing it out revokes the token |
| The address | https, or plain http only to `127.0.0.1` or `[::1]`, because the token travels in a header. No call follows a redirect |
| Public URL | None. A `/sync` long poll is the inbound path, and the `next_batch` token it returns is saved in `channels/matrix/sync.json`, so a restart resumes after the last batch the listener finished. The first sync of an identity only learns that position and skips the messages before it. When more messages arrived in a linked room than one sync returns, the gap is read back with `/messages`, at most 5 pages. A gap that does not close gets one line in the room asking to send again, so no answer is lost without a word |
| Rooms | The bot joins a room only when a person a Matrix room is already linked to invites it, or when a link code waits and the invite is a direct chat sent no more than 15 minutes before the code. Every other invite is left unanswered. An invite is kept, one per inviter, so the operator may open the direct chat before setup prints the code. A code admits one room, and only when one direct chat alone qualifies: when several do, none is joined, and setup prints their inviters with the fix. Store your own Matrix user id with `bots secret set matrix-operator` (the channel's secret name plus `-operator`) and a code admits only a direct chat you open, so no one else's invite can win or crowd it. Every wrong code counts against the code, whichever room sends it, so five spend it, and the five-minute lock that follows covers the whole window, so not even the right code pairs until it runs out; a room joined for the code that is still unlinked when the code is used, spent or runs out is left. The bot never joins a room that shows a third person, and leaves one whose member list turns out to hold one. Every room is linked like a direct chat: the link binds the room to the one sender who sent the code, and anyone else in the room is dropped |
| Shared rooms | A room that holds anyone beyond the linked person and the bot is neither read nor sent to. Its messages are passed over with one log line, and a send to it ends `failed` with `room-shared` and posts nothing, so nobody the operator did not link reads a prompt. The count comes from the sync's room summary. When a membership change arrives with no summary, `/joined_members` is read before any message of the room is, and before a send |
| Answers | No buttons. A prompt goes out with its numbered choices and is answered by replying with the number, or `YES` or `NO`. A reply quoted with the client's reply feature is read without the quote, and it answers the prompt it replies to and no other: a reply to a prompt that is no longer open answers nothing and gets one line saying so. An answered prompt is rewritten in place with an `m.replace` edit |
| Retries | Every part of a message is sent under a transaction id derived from the queue entry's key and the part's index, so a part sent again carries the same id and the homeserver answers it with the event it already posted. A timeout, a dropped socket, a rate limit, a server error or a 4xx with no Matrix error code that proves nothing was stored may have landed, so the entry stays `queued` and is tried again under the same id. Such an entry ends `unknown`, never `failed`, when its five tries run out or a later try is refused, and its prompt stays answerable on the host. The first uncertain try of each part is recorded with a hash of the token. A retry more than 10 minutes after it, or under a new token, is not posted, because the homeserver may have forgotten the id, and the entry ends `unknown`. Check the room by hand. A drain that stops mid-send still ends the entry `unknown` |
| Encryption | Not supported yet, because it needs a crypto store and a library. A room is known to be encrypted from its `m.room.encryption` state, from an encrypted message, or from the state a send reads before its first post. Such a room gets one line, `This room is end-to-end encrypted, which this bot cannot read or write yet, so nothing here was taken or sent. Message the bot from a room without encryption.`, and nothing else: a prompt, notice or reply aimed at it ends `failed` with `room-encrypted` and is never sent in plain text. Start a new direct chat with encryption off, because Matrix never turns encryption off in a room |
| The token | Only in the `Authorization: Bearer` header of each call. Never in a URL, a state file, a queue entry, an error or a log line |

```text
$ printf '%s\n' "$MATRIX_TOKEN" | bots secret set matrix
$ printf '%s\n' 'https://matrix.example.org' | bots secret set matrix-homeserver
$ bots channel link matrix
bots: matrix link code 482913, valid for 5 minutes
$ bots channel listen matrix
bots: matrix ready as @skilled-bot:example.org
```

Then send `482913` to the bot from a direct chat with encryption off. `bots setup channel matrix` does the same, prints the bot's user id with the code and installs the `listen:matrix` job. A bot names the room in its delivery targets by its room id, for example `delivery.targets: ["matrix:!abcdef:example.org"]`.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` and `bots channel list` | `matrix` and `matrix-homeserver` are listed, and the channel row reads `enabled` |
| Health | `listen matrix` calls `/account/whoami` once before its first sync | The first stderr line reads `bots: matrix ready as <user id>`. A refused token raises one needs-you notice and the listener stops |
| Rotation | Sign the bot in again for a new token, then `printf '%s\n' "$NEW" \| bots secret set matrix` | The token is read at every sync and every send, so the next call uses the new one. A part whose earlier try may have landed under the old token is not posted again under the new one and ends `unknown`, because the homeserver keeps transaction ids per session |

---

## 16. WHEN SOMETHING FAILS

| Symptom | Where it shows | What to do |
|---------|----------------|------------|
| `bots: channel-roster-missing` on `link` | stderr, exit 4 | Section 2 step 1 |
| `bots: secret-unknown: <name>` on `listen` | stderr, exit 4 | Set the named secret. A derived name is listed in section 3 of this page |
| `bots: channel-listening` | stderr, exit 4 | Another `listen` holds `channels/listen-<channel>.lease`. Stop it first |
| A notice reads `unknown` in `bots status` | the run's delivery entry | The send may have landed. It is never retried on its own. On Slack the listener asks the provider and settles it once it finds the post; otherwise check the chat by hand, then close it with `bots channel resend <key>` or `bots channel dismiss <key>` from `bots channel dead`. A Telegram, Slack, WhatsApp, ntfy, Discord, Teams, webpush, iMessage, SMS, email or Matrix send or edit call that gets no answer within 30 seconds also ends here, the limit applying to each call, so a long message cut into several messages may take 30 seconds per part, because the provider may have taken the message before it went quiet |
| `bots: channel-offline: <detail>` on `drain` or `send` | stderr, exit 4, and the entry stays `queued` | The host could not reach the Telegram, Slack, WhatsApp, ntfy, Discord, Teams, webpush, Twilio (SMS), email or Matrix API before the part it was posting left the host. Parts that landed earlier stay recorded, and the retry starts at the first part that did not land. Only a pre-connect cause code counts: `ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`, `ENETUNREACH` or `EHOSTUNREACH`. That part was not sent, so the entry keeps its attempt count and that channel sends no more in the pass. The other channels still send. The listener's next tick, or `bots channel drain` once the network is back, sends it. Any other network error, a dropped socket or a TLS failure included, ends `unknown` |
| `rate-limited` or `pair-rate-limited` on a WhatsApp entry | the queue entry's `error.kind` | Meta throttled the account (codes `130429`, `80007` and `4`) or the one recipient (code `131056`). The kind is read from the body's error code, whatever HTTP status carried it, and the entry waits out the back-off before the next drain retries it |
| `retry-after-too-long` on an entry | the queue entry's `error.kind` | The provider asked to wait longer than the one-hour ceiling, so the send ended `failed` rather than park this entry and its chat for that long. Nothing was posted, and the message names the wait in whole seconds that was refused. Resend it with `bots channel resend <key>` once the provider's throttle has passed, or close it with `bots channel dismiss <key>` from `bots channel dead` |
| A notice reads `failed` in `bots status` | the run's delivery entry | The provider accepted the send and then could not deliver it, as a WhatsApp send outside the 24-hour window does. Or a later part of a long message was refused after the first parts arrived, so the chat shows the start of the message and not the rest. Each try that ends in a rate limit also spends one of the five attempts, even when it posted parts first, so a long message rate-limited five times ends `failed` part way. The prompt's index entry is gone, so a reply cannot answer it. Answer on the host with `bots answer` |
| `room-encrypted` on a Matrix entry | the queue entry's `error.kind` | The room is end-to-end encrypted, so nothing was sent and the room got its one refusal line. Start a direct chat with the bot with encryption off, link it, and point the bot's delivery target at the new room |
| `room-shared` on a Matrix entry | the queue entry's `error.kind` | The room holds someone beyond the linked person and the bot, so nothing was sent. Remove them, or start a direct chat with the bot, link it and point the bot's delivery target at it |
| `retry-window-passed` or `token-changed` on a Matrix entry | the queue entry's `error.kind`, state `unknown` | An earlier try of a part may have landed, and the retry fell outside the 10 minutes the transaction id is trusted for, or came under a new token. Nothing was posted again. Check the room by hand and resend only if the message is missing |
| `whatsapp-window-closed` on a WhatsApp entry, or `window whatsapp <chatId> closed since <instant>` in `bots channel list` | the queue entry's `error.kind`, or the window line | The chat has not written in 24 hours, so the send ended before any call and is never retried. Ask the person to send any message in the chat, then send again, or answer on the host with `bots answer` |
| `bots: discord identify-cap: ...` in the listener log | stderr, `channels/discord-health.json`, and the listener `degraded` with its resume time | The listener had nothing to resume and 900 identifies in 24 hours. It stays alive and waits until the instant the flag names, then identifies again and clears the flag once a session is live. Find what made it identify so often before then |
| `bots: discord stopped: gateway-closed: ...` in the listener log | stderr, exit 0, and `channels/discord-health.json` | Discord closed the Gateway with a code no reconnect can fix, so every relaunch stops before it connects. Fix the bot's settings in the developer portal, then run `bots setup channel discord`, whose passing probe clears the flag |
| `invalid-request-guard` on a Discord entry | the queue entry's `error.kind` | Discord refused 1,000 calls in 10 minutes, so every call is held until the window moves on. The entry is retried after the wait it carries. Look for a bad token or a chat the bot cannot post in |
| `queueDepth` grows in `bots channel list` | the channel row | The transport is down or rate limited. `bots channel drain` retries due entries and exits 1 when any due entry ended `failed` or `unknown` in that pass, else 0 |
| `waits for <key> in its chat` on `bots channel drain`, or `bots channel send` prints `queued` | the drain line, the queue entry | An earlier message to the same chat is in back-off or in flight, so this one keeps its place behind it. It goes once the earlier one is delivered, failed or unknown. With no listener running, run `bots channel drain` after the wait. Section 1 under Pacing and Order |
| `dead <channel> <count>` in `bots channel list` | the dead line | That many sends on the channel may not have arrived. `bots channel dead` lists them; resend or dismiss each. Section 17 under Dead Letters |
| `listener <channel> down` in `bots channel list` | the listener line | No listener holds that channel's lease. Run `bots channel listen <channel>` by hand, or install the kept-alive job with `bots schedule install listen:<channel>` and lift its first-install hold with `bots enable listen:<channel>` |
| `held <channel> <conversation> <count>` above 0 in `bots channel list` | the held line | That chat holds a prompt that waits for an answer. Answer it from the chat or on the host with `bots answer` |
| A prompt sits `queued` with no `listen` running | the queue folder | `bots channel listen <channel>` drains its own channel after every inbound turn and on a 60 s tick, so a prompt leaves the queue while a listener runs. With no listener, run `bots channel drain` by hand, or install the channel's kept-alive listener job |

---

## 17. WHAT EVERY CHANNEL SHARES

### Verbs, Listeners and Setup

The terminal transport needs no secret and runs through `bots channel listen terminal`. `bots channel` holds the verbs `roster`, `link`, `unlink`, `list`, `listen`, `send`, `drain`, `dead`, `resend`, `dismiss` and `setup`, and `bots` means `node .skilled/bin/bots.cjs`. A secret value is never an argument: `bots secret set <name>` reads one line from stdin when stdin is not a terminal and prompts with echo off when it is.

`bots channel listen <channel>` runs one transport until it is stopped. A listener that must outlive the terminal runs as a kept-alive launchd job instead: `bots schedule install listen:<channel>` installs it, held disabled until `bots enable listen:<channel>`, and `bots disable listen:<channel>` or `bots schedule uninstall listen:<channel>` stops it. The job runs `bots channel listen <channel>`, starts at login and starts again after an exit that is not 0, with at least 60 seconds between starts, so a listener that stopped on purpose stays stopped. A channel name other than telegram, slack, signal, whatsapp, ntfy, discord, teams, webpush, imessage, sms, email or matrix is refused `listen-channel-invalid`. `listen:imessage` installs only as a launchd job: on a Linux host, where the installer writes systemd units, it is refused `listen-platform-refused` and nothing is written.

Signal and WhatsApp also need a second kept-alive job. `bots schedule install daemon:signal` runs `signal-cli daemon --http 127.0.0.1:8080` with no account flag, and `bots schedule install tunnel:whatsapp` runs the WhatsApp tunnel, the named `skilled-bots` tunnel by default and a quick tunnel on request. A plain install of either pins the host tool the installing shell finds on PATH, and an install with no tool, or a tunnel with no recorded kind, is refused `tool-path-invalid` or `tunnel-kind-invalid` and names `bots setup channel <channel>`. A quick tunnel gets a new hostname on every start, so it cannot back the fixed callback URL Meta posts to: installing `tunnel:whatsapp` as a quick tunnel prints one `bots: warning: a quick tunnel gets a new hostname ...` line on stderr, then installs as before with its usual output. Keep the quick tunnel for a diagnostic run and the named tunnel for the kept-alive job.

`bots setup channel <channel>` walks one channel from nothing to a linked chat: it prints the channel's step sheet, installs a missing `signal-cli` or `cloudflared` with brew, stores the secrets with echo off, writes the channel config, probes the provider, adds the operator as the first roster owner, installs and enables the channel's jobs and links the chat. Every brew install and launchd job waits for one typed yes, so there is no `--yes` flag, and a rerun re-checks every step from the top and resumes at the first that is not done. `--check` prints `<id> <state>` per step and changes nothing, and `--check --json` prints the same as one document. `--remove` reverses the steps setup itself did. On WhatsApp it also generates the verify token, which it prints once, runs the handshake on loopback and, when `--hostname` names the public host, through the tunnel, and prints the callback URL to enter in the Meta app. Progress sits in `setup.json` under the identity's state folder, which holds secret names and never a value. The step sheets under [`assets/channels/`](../../assets/channels/) hold the lines only the operator can follow, and sections 4 to 15 are the same walk by hand.

### What a Chat Sees

A message that starts a run is answered once with `Received, run started.` before the run's own reply, so the person knows it arrived. Telegram also shows its typing action once and Signal sends one typing indicator. Slack has no bot typing method and WhatsApp's typing indicator would mark the message read, so neither sends one.

A link completed from a group carries one warning line after the link reply, that a prompt sent to a group cannot be answered there. Every transport passes whether a chat is a group, so the line is wired, but group messages are dropped before pairing, so today no reply carries it.

A prompt answered on a channel whose `CAPABILITY_MATRIX` row declares edit (Telegram, Slack, Discord, Teams or Matrix) is rewritten in place, from the chat or from the host, so its last message ends with one line such as `Answered merge by ada from the terminal.` and its buttons go away. Every other channel declares no edit, so its prompts stay as sent. On Slack a run's later messages, such as the receipt of an answer, post in the thread of the run's first message. The `Received, run started.` line and the outcome of a resumed run post as new messages.

A prompt is held by the chat it reached first. A button pressed in a chat that does not hold it answers nothing and gets `This prompt is open in telegram, so this press was not recorded. Answer it there.`, naming the channel of the first holder, or `another telegram chat` when that holder is a different chat on the same channel. Once the holding chat's entry is gone, as it is when the send to that chat failed for good, a press in another chat answers the item as usual.

A prompt that holds several questions shows every question with the options and descriptions under each option. It holds no prompt a chat can answer and its buttons and numbered choices offer nothing to press or type. A reply there gets `Open the app to answer these questions.` and stores no answer. A bare number never answers its first question by accident. The whole set is answered on the review screen in the app or with `bots answer <item> --answers <json>` on the host. A secret in any question or option or description or split over two of them withholds the whole prompt from every chat and no send happens there.

A photo, a file, a voice note or another attachment sent to Telegram, Slack, WhatsApp, Discord or Matrix is not taken. The first one a linked chat sends gets `Attachments are not supported yet. Send the message as text.`, and every later one in that chat is dropped without a reply. A chat with no link gets no reply, as an unlinked press gets none.

### Escalation to More Chats

A bot can let an unanswered question reach its other chats one at a time with `escalateAfter` in its `delivery` block, a whole number of minutes or hours from `1m` to `24h`:

```yaml
delivery:
  targets: [telegram:81234567, slack:C0123ABC, ntfy:skilled-alerts]
  escalateAfter: 10m
```

With it set, the question goes at once to the first target that can hold a prompt, and to any notify-only target listed before it. Each later target waits its turn: 10 minutes after the first chat is sent the prompt, with no answer, the next one is reached, and 10 minutes after that the one after it, in the order the list names them. The delivery of the question also sets a deadline, 10 minutes after the run parked it: a first chat whose prompt has not gone out by then, because its listener is down, it has no transport or it waits behind a stuck message, holds no one back, and the next target is reached on that deadline. When the first chat's prompt then goes out late, that chat holds the prompt too and the clock keeps running from the step already taken. After a long gap with no drain, such as a host that was off, the deadline has already passed, so the first and the second chat can be sent in the same pass; that is by design, because reaching someone matters more than the spacing. A listener checks once a minute, so a target is reached within a minute of its turn. A chat reached this way holds the prompt as well, so its buttons and its typed replies answer it. An ntfy target whose reply topic is not linked only notifies: it is sent its one-line notice at its turn and never holds the prompt. Once `bots channel link ntfy` linked its reply topic, an ntfy target holds the prompt like a chat and its buttons answer it. A chat whose channel tier lacks the answer verb is skipped, and the next target is reached in the same step. A channel already told about the run in another chat is skipped too, because a run sends each channel one notice.

Escalation never widens who may approve. Every answer still passes the roster check and the per-item lock, and the first answer wins. Every other chat escalation involved is then told once how the prompt was answered: a holder whose prompt went out on a channel that declares edit is rewritten in place as above, and any other chat is sent one note such as `Prompt <item> was answered via telegram: Answered merge by ada.` That includes a chat escalation had queued the prompt for but not sent it yet: its queued prompt is ended as failed with `item-answered` and it gets the note instead, so no chat is shown live choices for an answered item. An answer given on the host stops the escalation and tells the chats the same way on the next drain pass, naming `the terminal`. Each chat is told once, even after retention clears the queue entries. The chat that answered, and any chat on its channel, learns from its own reply instead. A send that fails for good drops only that chat's hold. Once no chat holds the prompt, the next target is due at once, and the item stays open to answer on the host. While a target waits, the run's record shows it `not-attempted` with the evidence `escalation-waiting`, until its own send records its outcome. A target whose queued prompt was ended because the item was answered first, the first chat included, shows `not-attempted` with `escalation-cancelled: item-answered` instead.

Without `escalateAfter` nothing changes: every chat target is sent the question at once and the first chat it reaches holds it.

### Pacing and Order

Each transport spaces its posts to one chat by the `minIntervalMs` its descriptor declares: Telegram 1 s in a chat and 3 s in a group (20 a minute), Slack 1 s in any channel. Signal and WhatsApp declare 0 because their providers publish no per-chat figure, and Matrix declares 0 because each homeserver sets its own limit and answers a 429 with the wait. The spacing covers the chunks of one long message and the next message to the same chat, while another chat never waits. It is kept in memory, so two processes sending to one chat are not spaced against each other.

A chat also keeps its order. `bots channel drain` tries each chat's entries oldest first, and while an earlier entry of a chat is in flight or in back-off it leaves every later entry of that chat queued with the note `waits for <key> in its chat`. It sends them in order once the earlier one is delivered, failed or unknown. `bots channel send` drains the chat it sends to the same way, so a manual message goes after any earlier message of that chat whose wait has run out, and stays queued behind one still in back-off. A run's first message therefore stays the parent of the thread its later messages post in.

A chat waits at most the back-off ladder for one head, 5, 25, 120 and 600 s over five attempts, or the wait the provider itself asks for when that is longer, up to one hour: a send whose asked wait is past that ceiling ends `failed` with `retry-after-too-long` instead of waiting, so the chat behind it goes at once and the entry waits in `bots channel dead` for a resend or a dismiss. A head whose drain stopped mid-send is ended `unknown` by the next drain, once its process is gone or its claim is older than 15 minutes on the wall clock, and it is never resent because it may have landed. A drain stamps its claim when it takes it and again every minute while the send runs, so a live send of any length never looks stopped. Fifteen minutes covers the 30 s send timeout plus the pacing wait for each chunk of a message of more than 25 chunks. A prompt the drain cannot index this pass, for example because its item is gone, holds nothing, so the next message of its chat can go first. A WhatsApp `131056` (the pair rate limit for one recipient) is `pair-rate-limited` and backs off that chat's entry only, while every other chat keeps draining. A hit on a later part of a long message backs off the same way, and the retry starts at that part, as Long Messages below describes.

### Long Messages

A message longer than one post is cut into parts, and the queue entry keeps a part cursor: each part's text, its state (`queued`, `sending`, `delivered` or `unknown`) and the platform id it produced. The first send records the transport's own cut, and each part is written to the entry as it lands, before the next part goes out. A send that stops part way therefore resumes at the first part that did not land and never posts a landed part again. The entry's `platformMessageIds` is the list of every landed part's id in order, so its first id, the first part's, stays the parent of the run's thread.

How a failure on part 3 of a five-part message ends depends on what failed:

| Failure on part 3 | Entry | Part 3 | The next drain |
|-------------------|-------|--------|----------------|
| Offline, a pre-connect cause code | `queued`, attempt count unchanged | `queued` | Posts parts 3 to 5 |
| A rate limit | `queued`, after the back-off | `queued` | Posts parts 3 to 5 once the wait has run out |
| Uncertain: a timeout, a server error or a dropped socket | `unknown` | `unknown` | Posts nothing. Parts 1 and 2 stay recorded as landed. On Matrix the entry is `queued` instead, after the back-off, because the retry carries part 3's own transaction id and the homeserver answers it with the event it already posted. It ends `unknown`, never `failed`, if the tries run out, a later try is refused, or the retry falls outside 10 minutes or a token change |
| A refusal that sent nothing | `failed` | `queued` | Posts nothing |

A drain that stops between two parts leaves the landed parts recorded and the next part marked `sending`. The next drain ends that part and the entry `unknown`, because the part may have gone out, and posts nothing again. An edit is always one part.

An entry written before parts existed is read as one part holding the whole text, and its file is left as it is until its state next moves. Such an entry still `queued` has never had a chunk land, so its first send cuts it into parts as usual.

A listener loads the runtime once when it starts, so restart every `bots channel listen` job after upgrading to this format, or it keeps reading the new entries with the old code. Before reverting to a version without parts, stop the drain and listener jobs. The older code refuses an entry in this format, so such an entry is neither sent nor pruned, a later message of its chat can overtake it and its run's thread can break. Decide each leftover file by hand: one whose parts are all `queued` can be sent again, and one with any `delivered` part must not be, because those parts already arrived.

### Rich Parts and the Degradation Ladder

A queue entry can carry one rich part: buttons, Markdown or a file. Every rich part carries a fallback text, and the queue refuses one without it with `queue-fallback-missing`, so the bottom rung of its ladder always has something to send. The drain sends the best rung the channel shows and records it on each part as `form`:

| Rich part | Rungs, best first | What decides the rung |
|-----------|-------------------|-----------------------|
| Buttons | `buttons`, `numbered`, `code` | Buttons where the channel draws them for this prompt: it declares buttons, the prompt has no more choices than it draws (Discord 25) and every drawn label fits its cap (Slack 75, Discord 80). Else `numbered` where a chat can type a reply: the fallback text, which lists the choices by number or as YES and NO, and a typed number answers either. Else `code`: the fallback plus a line naming `bots answer <item>` on the host |
| Markdown | `markdown`, `plain` | Telegram renders it in its HTML parse mode, Slack as mrkdwn and Discord as written. Every other channel gets the fallback as plain text |
| File | `upload`, `link` | Telegram uploads it with `sendDocument` up to 50 MB and Slack with its three-step external upload up to 1 GB. Every other channel, and a file over the cap or gone, gets the fallback, which names the link or host path |

A rung goes out once more in the same pass as its fallback only when the platform's answer proves nothing was posted, for a reason the form can cause, and none of the entry's parts landed yet. Each transport keeps its own list of such answers. On Telegram it is a 400 whose description names the markup, the keyboard or the length, and any refused upload. On Slack it is an error code such as `invalid_blocks`, `invalid_arguments`, `too_many_attachments`, `msg_too_long` or `missing_scope`. On Discord it is a 400 with code 50035, an invalid form body, on Teams a 400 whose JSON body carries the Bot Connector's error code, never a proxy's page, and on ntfy a 400. Web push carries its buttons inside an encrypted payload that no push service reads, so it keeps no list. Email keeps none either: its buttons rung is the numbered choices and the reply reference in the mail itself, an SMTP refusal never proves the form caused it, and its numbered rung would carry no reference to answer by, so a refused prompt mail ends `failed` and no second mail follows. The other channels send no rich form. Every other answer, however final it looks, never sends a second message: a 5xx, a timeout, a dropped connection, a rate limit, Slack's `internal_error`, `fatal_error`, `request_timeout` and `service_unavailable`, and any code the transport does not know read as a send that may have landed or is due a retry, and keep their rows in the Long Messages table. Once a part landed, a later refused part ends the entry `failed` with the landed parts on record, so the chat never shows the same content twice. The fallback is on record as posting before it posts, so a drain that stops mid-send leaves a receipt that names it. On Telegram a Markdown chunk the provider cannot parse is sent again as plain text by the transport itself, and only that part's `form` reads `plain`. A part with no `form`, written before forms were recorded, reads as `plain`.

A prompt a parked run sends to a buttons channel is queued with its text form as the fallback, and so is an escalation target that draws buttons. A prompt for a text channel is queued in its text form already and carries no rich part. An answered prompt that fell to its text form is rewritten from that text, so the rewrite matches what the chat holds.

A file part must name a regular file inside the identity's attachments folder, `<identity>/channels/attachments/`, or inside a root the caller passes. Nothing else in the state root is ever sent, so the secret vault, the queue and the approval index stay out of reach even when a caller names the state root itself. The path itself must not be a symbolic link, and its resolved path must still lie inside an allowed folder. The attachments folder counts only when no folder from the state root down to it, the attachments folder included, is a link, and a file with a second hard link is refused, so neither can name a vault file from inside the folder. The queue checks it when the part is queued. The transport checks it again, opens the file once without following a link, checks the size cap on that descriptor and reads at most that many bytes. A path outside is refused `queue-file-refused` at the queue and `file-path-refused` at the transport, and the transport's refusal sends the link instead.

An upload gets the send timeout plus one second for every 256 KiB, about 2 Mbit/s, so a 50 MB Telegram document has about 230 seconds and a 1 GB Slack file about 68 minutes. A Slack upload that fails or times out before the share step has shown nothing in the chat, so the part goes out as its link at once rather than spending its attempts. A Telegram upload and a Slack share that fail in a way that may have reached the platform end `unknown` and are never uploaded again. Their link follows as a message of its own, under the key `uploadlink-<key>`, also when a drain stopped mid-upload and the next drain finds the entry still posting, which opens with a line saying the file may already be in the chat. On Telegram, a part whose text is longer than the 1,024-character caption sends the rest as messages after the document. A Slack file part's receipt is the share's message ts, so a later reply threads under the file.

### Threads

Each transport declares one thread model in its descriptor, and a delivery target names a thread only on a channel whose model keeps one:

| Model | Channels | Where a run's reply goes |
|-------|----------|--------------------------|
| `native-thread` | Slack | Under the run's first message, or in the thread the run was started from |
| `forum-topic` | Telegram | In the forum topic the run was started from |
| `reply-quote` | None yet | A reply that quotes the message it answers |
| `none` | Terminal, Signal, WhatsApp, ntfy, Discord, Teams, web push, iMessage, SMS, email and Matrix | In the chat itself |

### What the State Keeps

Each tick of `bots channel listen <channel>` sweeps that channel's own state after its drain pass, so the queue and the seen records stay bounded:

| State | Kept for | Why |
|-------|----------|-----|
| A queue entry that ended `delivered`, `failed` or `unknown` | 14 days after its last move | Recent outcomes stay readable. An entry still `queued` or `sending` is never deleted, whatever its age, and neither is a dead letter until you dismiss or resend it. The 14 days then count from that close |
| A Telegram seen record | 26 hours | Telegram keeps an undelivered update for at most 24 hours, and the record outlives that by a 2-hour margin |
| A WhatsApp seen record | 38 hours | Meta retries a webhook over 36 hours, plus the same margin |
| A Slack, Signal, Discord, Teams, email or Matrix seen record | 7 days plus the margin | None of them documents a redelivery window, and a Discord resume replays what a dropped socket missed, so the record is kept a week until a source gives one |
| An iMessage seen record | 3 hours | Messages keeps a row for an hour at most, plus the 2-hour margin: the database never redelivers, so the record only covers a stop between taking a row and saving the cursor |
| An SMS seen record | For good | A Twilio signature carries no timestamp, so the seen record is the only thing that keeps a replayed signed request from answering a later prompt |

The windows come from `CHANNEL_DESCRIPTORS[*].redeliveryWindowMs`, and each is kept past its provider's window plus the two-hour seen margin.

A seen record is what makes a redelivered message a duplicate, so each is kept past its provider's window and a deleted record can no longer meet a redelivery. Conversations are not swept here.

### Dead Letters

A dead letter is a send that may not have arrived: an entry that ended `unknown` or `failed` and that you have not closed yet. A queued prompt ended `failed` with `item-answered`, because its item was answered first, is no dead letter. If a try of that prompt may already have landed, as a Matrix retry may, it ends `unknown` with `item-answered` instead, and its run row reads `unknown`. Nothing resends a dead letter on its own, because a part that may have landed is never posted again by the runtime.

```text
$ bots channel dead
send-3f2a... telegram 81234567 unknown age 2h0m landed 1/3 (Telegram sendMessage failed: socket hang up)
bots: resend one with bots channel resend <key>, or close it with bots channel dismiss <key>
$ bots channel resend send-3f2a...
bots: send-3f2a... to telegram 81234567 is unknown: Telegram sendMessage failed: socket hang up
bots: parts 1 of 3 landed
bots: part 2 may have landed too
bots: a resend posts the whole message again under a new key, so a part that landed arrives twice
Type yes to resend it: yes
bots: channel telegram: send-3f2a... resent as resend-9c1e...; it goes out on the next drain
$ bots channel dismiss send-77b0...
bots: channel telegram: send-77b0... dismissed
```

| Verb | What it does |
|------|--------------|
| `bots channel dead [--json]` | Lists every dead letter, oldest first, with its key, channel, chat, state, age since its last move, the parts on record as landed out of all parts, and why it stopped. `--json` prints `{ "version": 1, "deadLetters": [...] }`, each with `key`, `channel`, `conversationId`, `chatThreadId`, `state`, `enqueuedAt`, `updatedAt`, `ageSeconds`, `partCount`, `landedParts`, `runId`, `itemId`, `error` and `mayHaveLanded`. `mayHaveLanded` is true when an earlier try of the entry may have landed, read from the entry and never from its error, and the text line then says `may have landed`. It writes nothing, so a bot run may call it |
| `bots channel resend <key>` | Shows what landed and asks a typed yes. On yes it queues the whole message again under a new key, `resend-` plus a hash of the old key, and closes the old entry with `resentAs` naming the new one. The new entry goes out on the listener's next tick or the next `bots channel drain`. A file part is resent as its fallback text, the one that names the link, and is never uploaded again. A prompt whose item is no longer open is refused with `queue-item-closed`. An entry whose earlier try may have landed says so before the typed yes, and the runtime refuses its resend with `queue-may-have-landed` unless that was shown |
| `bots channel dismiss <key>` | Closes the entry without sending anything, so it leaves the list |
| `bots channel dismiss --older-than <age>` | Closes every dead letter that last moved at least that long ago (`30m`, `12h`, `7d`), after a typed yes that names how many and the oldest. Only the entries that prompt counted are closed, so one that crosses the age while you read it stays open. One a drain or a reconcile holds at that moment stays open and is named, and the verb then exits 1 |

The text list prints the oldest 50 and a line naming how many newer ones it left out; `--json` carries every one. A dead letter stays on disk until it is closed, so a pile left by a removed chat or a revoked credential grows until you close it with `--older-than`.

Both close verbs refuse an entry that is no dead letter with `queue-not-dead-letter` and exit 4, and refuse an entry a drain or a reconcile holds at that moment with `queue-entry-busy`. The run's delivery row in `bots status` keeps the outcome the send ended with. A resend that is delivered updates that row.

**Reconcile.** A listener whose provider can look a send up by the key the runtime posted it with asks about each `unknown` entry of its channel, at most every 5 minutes, once the entry has stood still for 2 minutes and for up to 24 hours after. It asks about the part that may have landed, only in the chat and thread the drain recorded on that part when it went out; a part written before that record existed is left as it is. Lookups run apart from the listener's drain, and one pass stops starting lookups after 60 seconds, so a slow provider never holds a chat's replies. An entry that moved during its lookup, for example under a platform failure report, keeps that move. An entry whose earlier try may have landed is never moved to not sent, because that try went out under a key the lookup does not search. The entry moves only on a definite answer:

| The provider says | Entry | The dead-letter view |
|-------------------|-------|----------------------|
| It holds the part, and no later part is left | `delivered`, with the part's id recorded | Leaves the list |
| It holds the part, and later parts were never posted | `failed`, `reconcile-incomplete` | Stays, with that part counted as landed |
| It holds no such part, and can prove the part never existed | `failed`, `reconcile-not-sent` | Stays, ready to resend. No current provider gives this answer |
| It cannot tell, or the lookup fails | `unknown`, unchanged | Stays |

Reconcile never posts anything. Which providers answer:

| Channel | Lookup |
|---------|--------|
| Slack | Sent only. Every posted part carries message metadata of type `skilled_bots_send` naming its key and part, and reconcile reads `conversations.history`, or `conversations.replies` for a part posted in a thread, from 10 minutes before the entry was queued, the clock skew it allows. A match settles the part as landed. No match stays unresolved, never not sent, because a post a person deleted and a host clock further ahead than the skew look the same as a post that never went. A read refused for scope, a body with no message list, or a history longer than 5 pages of 200 messages stays unresolved too. It needs the `channels:history` or `im:history` scope the chat already needs. If the workspace refuses message metadata (an error naming `metadata`), the post goes again once without it, the workspace is recorded in `channels/slack-no-metadata-<secret>.json`, every later post goes without metadata, and every lookup in that workspace stays unresolved. `bots channel list` and the doctor name the file; once the Slack app accepts metadata, delete it. If that record cannot be written, the refused post ends `failed` with `slack-metadata-flag-unwritable`, because nothing was posted |
| WhatsApp | No lookup. A status webhook that reports a part `failed` after it was posted fails the entry, an `unknown` one included, and names that part, which no longer counts as landed |
| Telegram, Signal, ntfy, Discord, Teams, web push, iMessage, SMS, email and Matrix | No lookup by a client id, so an `unknown` entry waits for you |

### What `bots channel list` Shows

`bots channel list` prints one row per configured channel, then a `listener <channel> up since <instant>` or `listener <channel> down` line for it. After the rows it prints one `held <channel> <conversation> <count>` line per chat holding a prompt, where a prompt several chats hold counts once in each, then one `window whatsapp <chatId> open until <instant>`, `window whatsapp <chatId> closed since <instant>` or `window whatsapp <chatId> unknown` line per linked WhatsApp chat, then one `notApprover <actor> <count>` line per actor a chat refused, then one `dead <channel> <count>` line per channel that has a dead letter, then one `slack-no-metadata <secret> since <instant>` line per Slack workspace recorded as refusing message metadata, naming the file to delete once the app accepts it. `--json` carries `held`, `listener` and `listenerSince` on each row, a top-level `notApprover` list of `actor`, `failures` and `lastAttemptAt`, a top-level `windows` list of `channel`, `chatId`, `state`, `until` and `since`, and, only while a dead letter exists, a top-level `dead` list of `channel` and `count`, and, only while a workspace is recorded, a top-level `slackNoMetadata` list of `secret`, `since`, `error` and `file`. The doctor warns when one channel holds 500 or more dead letters, because every drain pass reads every queue file.
