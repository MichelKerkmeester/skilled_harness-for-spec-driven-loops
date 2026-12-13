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
  - "matrix channel"
importance_tier: normal
contextType: reference
version: 1.0.19.0
---

# Bot Runs: Messaging Channels

Every command on this page runs on the host as the operator, and each transport is set up once per identity and then checked before it carries a run.

---

## 1. OVERVIEW

### Purpose

Give the operator the credentials to create, the secret names to set, the setup commands to run and the checks that prove a chat transport is ready, for the four transports that need a secret, Telegram, Slack, Signal and WhatsApp, plus the terminal transport, which needs no secret and runs through `bots channel listen terminal`. `bots channel` holds the verbs `roster`, `link`, `unlink`, `list`, `listen`, `send`, `drain` and `setup`, and `bots` means `node .skilled/bin/bots.cjs`. A secret value is never an argument: `bots secret set <name>` reads one line from stdin when stdin is not a terminal and prompts with echo off when it is.

`bots channel listen <channel>` runs one transport until it is stopped. A listener that must outlive the terminal runs as a kept-alive launchd job instead: `bots schedule install listen:<channel>` installs it, held disabled until `bots enable listen:<channel>`, and `bots disable listen:<channel>` or `bots schedule uninstall listen:<channel>` stops it. The job runs `bots channel listen <channel>`, starts at login and restarts after any exit, with at least 60 seconds between starts, and a channel name other than telegram, slack, signal, whatsapp, ntfy or matrix is refused `listen-channel-invalid`.

Signal and WhatsApp also need a second kept-alive job. `bots schedule install daemon:signal` runs `signal-cli daemon --http 127.0.0.1:8080` with no account flag, and `bots schedule install tunnel:whatsapp` runs the WhatsApp tunnel, the named `skilled-bots` tunnel by default and a quick tunnel on request. A plain install of either pins the host tool the installing shell finds on PATH, and an install with no tool, or a tunnel with no recorded kind, is refused `tool-path-invalid` or `tunnel-kind-invalid` and names `bots channel setup <channel>`. A quick tunnel gets a new hostname on every start, so it cannot back the fixed callback URL Meta posts to: installing `tunnel:whatsapp` as a quick tunnel prints one `bots: warning: a quick tunnel gets a new hostname ...` line on stderr, then installs as before with its usual output. Keep the quick tunnel for a diagnostic run and the named tunnel for the kept-alive job.

`bots channel setup <channel>` walks one channel from nothing to a linked chat: it prints the channel's step sheet, installs a missing `signal-cli` or `cloudflared` with brew, stores the secrets with echo off, writes the channel config, probes the provider, adds the operator as the first roster owner, installs and enables the channel's jobs and links the chat. Every brew install and launchd job waits for one typed yes, so there is no `--yes` flag, and a rerun re-checks every step from the top and resumes at the first that is not done. `--check` prints `<id> <state>` per step and changes nothing, and `--check --json` prints the same as one document. `--remove` reverses the steps setup itself did. On WhatsApp it also generates the verify token, which it prints once, runs the handshake on loopback and, when `--hostname` names the public host, through the tunnel, and prints the callback URL to enter in the Meta app. Progress sits in `setup.json` under the identity's state folder, which holds secret names and never a value. The step sheets under [`assets/channels/`](../../assets/channels/) hold the lines only the operator can follow, and the sections below are the same walk by hand.

### When to Use

- Setting up a transport for the first time.
- Linking a member's own chat so it can answer.
- Checking a transport before a run depends on it.
- Rotating a token, an app secret or a number.
- A send failed, or a queue is not draining.

### What a Chat Sees

A message that starts a run is answered once with `Received, run started.` before the run's own reply, so the person knows it arrived. Telegram also shows its typing action once and Signal sends one typing indicator. Slack has no bot typing method and WhatsApp's typing indicator would mark the message read, so neither sends one.

A link completed from a group carries one warning line after the link reply, that a prompt sent to a group cannot be answered there. Every transport passes whether a chat is a group, so the line is wired, but group messages are dropped before pairing, so today no reply carries it.

A prompt answered on Slack, Telegram or Matrix is rewritten in place, from the chat or from the host, so its last message ends with one line such as `Answered merge by ada from the terminal.` and its buttons go away. Signal and WhatsApp declare no edit, so their prompts stay as sent. On Slack a run's later messages, such as the receipt of an answer, post in the thread of the run's first message. The `Received, run started.` line and the outcome of a resumed run post as new messages.

A prompt is held by one chat, the first one it reached. A button pressed in another chat answers nothing and gets `This prompt is open in telegram, so this press was not recorded. Answer it there.`, naming the channel that holds the prompt, or `another telegram chat` when the holder is a different chat on the same channel. Once the holding chat's entry is gone, as it is when the send to that chat failed for good, a press in the second chat answers the item as usual.

A photo, a file, a voice note or another attachment sent to Telegram, Slack, WhatsApp or Matrix is not taken. The first one a linked chat sends gets `Attachments are not supported yet. Send the message as text.`, and every later one in that chat is dropped without a reply. A chat with no link gets no reply, as an unlinked press gets none.

### Pacing and Order

Each transport spaces its posts to one chat by the `minIntervalMs` its descriptor declares: Telegram 1 s in a chat and 3 s in a group (20 a minute), Slack 1 s in any channel. Signal and WhatsApp declare 0 because their providers publish no per-chat figure, and Matrix declares 0 because each homeserver sets its own limit and answers a 429 with the wait. The spacing covers the chunks of one long message and the next message to the same chat, while another chat never waits. It is kept in memory, so two processes sending to one chat are not spaced against each other.

A chat also keeps its order. `bots channel drain` tries each chat's entries oldest first, and while an earlier entry of a chat is in flight or in back-off it leaves every later entry of that chat queued with the note `waits for <key> in its chat`. It sends them in order once the earlier one is delivered, failed or unknown. `bots channel send` drains the chat it sends to the same way, so a manual message goes after any earlier message of that chat whose wait has run out, and stays queued behind one still in back-off. A run's first message therefore stays the parent of the thread its later messages post in.

A chat waits at most the back-off ladder for one head: 5, 25, 120 and 600 s over five attempts. A head whose drain stopped mid-send is ended `unknown` by the next drain, once its process is gone or its claim is older than 15 minutes on the wall clock, and it is never resent because it may have landed. A drain stamps its claim when it takes it and again every minute while the send runs, so a live send of any length never looks stopped. Fifteen minutes covers the 30 s send timeout plus the pacing wait for each chunk of a message of more than 25 chunks. A prompt the drain cannot index this pass, for example because its item is gone, holds nothing, so the next message of its chat can go first. A WhatsApp `131056` (the pair rate limit for one recipient) is `pair-rate-limited` and backs off that chat's entry only, while every other chat keeps draining. A hit on a later part of a long message backs off the same way, and the retry starts at that part, as Long Messages below describes.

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

### What the State Keeps

Each tick of `bots channel listen <channel>` sweeps that channel's own state after its drain pass, so the queue and the seen records stay bounded:

| State | Kept for | Why |
|-------|----------|-----|
| A queue entry that ended `delivered`, `failed` or `unknown` | 14 days after its last move | Recent outcomes stay readable. An entry still `queued` or `sending` is never deleted, whatever its age |
| A Telegram seen record | 26 hours | Telegram keeps an undelivered update for at most 24 hours, and the record outlives that by a 2-hour margin |
| A WhatsApp seen record | 38 hours | Meta retries a webhook over 36 hours, plus the same margin |
| A Slack, Signal or Matrix seen record | 7 days plus the margin | None of them documents a redelivery window, so the record is kept a week until one does |

A seen record is what makes a redelivered message a duplicate, so each is kept past its provider's window and a deleted record can no longer meet a redelivery. Conversations are not swept here.

### What `bots channel list` Shows

`bots channel list` prints one row per configured channel, then a `listener <channel> up since <instant>` or `listener <channel> down` line for it. After the rows it prints one `held <channel> <conversation> <count>` line per chat holding a prompt, then one `window whatsapp <chatId> open until <instant>`, `window whatsapp <chatId> closed since <instant>` or `window whatsapp <chatId> unknown` line per linked WhatsApp chat, then one `notApprover <actor> <count>` line per actor a chat refused. `--json` carries `held`, `listener` and `listenerSince` on each row, a top-level `notApprover` list of `actor`, `failures` and `lastAttemptAt`, and a top-level `windows` list of `channel`, `chatId`, `state`, `until` and `since`.

---

## 2. ONCE PER IDENTITY

| Step | Command | What it does |
|------|---------|--------------|
| 1 | `bots channel roster add ada --role owner` | Creates `operators.json`. `bots channel link` refuses `channel-roster-missing` until this has run |
| 2 | `bots channel roster add grace --role member` | Adds a person who may also answer from a chat and start a run from one |
| 3 | `bots channel roster list` | Prints `owner ada` and `member grace` |

`bots channel setup <channel>` writes the first owner itself, so a channel set up with it skips step 1, and the roster is still where a member is added by hand.

A member links their own chat, so the link record names them and not the operator. `bots channel link <channel> --as <actor>` takes the actor, and refuses a link whose actor is neither the `owner` nor a `member` with `answer-not-approver` and exit 4. The member runs it from a terminal on the host, because the state root is owner-only:

```text
$ bots channel link telegram --as grace
bots: telegram link code 731406, valid for 5 minutes
```

Then grace sends `731406` from her own chat, and `links.json` records `actor: "grace"` with her sender id. A member who cannot reach the host's state root cannot link until the shared-host packet lands the 0770 mode, and the roster row is what makes their chat an approver once they can. The same row is what lets the chat start a run, so a linked actor the roster no longer names queues nothing and is answered `M24`, or `M17` when the host has no roster. The terminal is not gated this way, because its actor is the OS user. An answer from a linked chat stores its surface as `channel:<name>`, and `bots answer` on the host and the screen store `terminal`.

What a chat may do also depends on how well its channel proves who sent a message. Every channel declares a trust tier on its descriptor in `runtime/lib/channel.ts`, and one table there, `TIER_VERBS`, gives each tier its verbs: `answer` a prompt, `start` a run, and `chat` in a conversation.

| Tier | How the channel proves the sender | Channels | Verbs |
|------|-----------------------------------|----------|-------|
| a | A platform-authenticated socket or poll | terminal, Telegram, Slack, Signal, Matrix | answer, start, chat |
| b | A signed webhook | WhatsApp | answer, start, chat |
| c | Mail authentication results | none yet | answer only |
| d | A shared secret in a request from the phone | ntfy (send-only, so it never answers today) | answer only |
| e | A handle that can be spoofed or recycled, such as a phone number | none yet | answer only after a link, never start |

The channel's tier is asked first, then the roster, and the tier never stands in for the roster check or the per-item lock. A chat that uses a verb its channel lacks gets one line naming the verb, such as `This email chat lacks the start verb, so no run was started.`, and nothing is queued or stored. Every chat channel shipped today is tier a or b, so none of them lost a verb. ntfy is tier d and send-only, so no message from it reaches the tier check. There is no per-channel override in config: the tier is the policy.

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
| `matrix` | `<secret>` | The bot account's access token | every homeserver call, in the `Authorization` header |
| `matrix` | `<secret>-homeserver` | The homeserver address | every homeserver call |

With the contract's sample, Slack reads `slack-app-token` and `slack-app-token-bot`. The phone number id and the account number are not credentials, and they sit in the vault because the config has no other place for them and the vault already keeps them off every log. A missing derived name refuses `secret-unknown` before any I/O, the same as a missing primary name.

**The length bound.** A derived name must stay within the 64 characters of the secret-name grammar. The longest suffix is `-phone-number-id`, 16 characters, so a `whatsapp` entry's `secret` is at most 48 characters. `bots channel link whatsapp --secret <name>` refuses a name longer than 48 characters with `secret-name-invalid` and exit 4, before it writes the entry, so the bound is checked where the name is chosen rather than discovered at the first `listen`. A name that reaches the vault anyway derives a name the vault cannot hold: `bots secret set` refuses it `secret-name-invalid`, and `bots channel listen whatsapp` then refuses `secret-unknown`.

**The fixed addresses.** Two addresses are fixed rather than configured: the Signal daemon at `http://127.0.0.1:8080` and the WhatsApp webhook listener at `127.0.0.1:8787`. Start the daemon and the tunnel on those addresses, and the `daemon:signal` and `tunnel:whatsapp` jobs keep them there. `channels/config.json` gains no key for either, so a later key for either counts as an added key.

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
| Scopes | Bot token: `chat:write`, `im:history` and `channels:history`. Events: `message.im` and `message.channels`. This is the subset that direct messages and one channel need. Its other scopes serve reactions and slash commands, which this phase does not use. The app-level token needs `connections:write`, which no reference file states and the Slack app settings page asks for when Socket Mode is enabled. **Confirm on the settings page** |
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

ntfy reaches the phone with no chat-platform account. It is send-only: a notice goes out and nothing comes back, so it takes no link code, holds no prompt and never answers or starts a run. A prompt sent to a bot with both an ntfy target and a chat target is held by the chat alone.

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

`bots channel setup ntfy` does the same and installs the `listen:ntfy` job, whose tick sends the queued notices. A bot names the topic in its delivery targets, for example `delivery.targets: ["ntfy:skilled-alerts"]`. A topic holds 1 to 64 letters, digits, hyphens or underscores, and any other is `failed` with `ntfy-topic-invalid` before a call. `bots channel link ntfy` and `bots channel send ntfy` are refused `channel-send-only`.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` | `ntfy`, `ntfy-server` and `ntfy-link` are listed |
| Health | `listen ntfy` reads and publishes to an unused topic without a credential, then calls `/v1/account` with the token | The first stderr line reads `bots: ntfy ready as <user> at <host>`. An open server prints `the ntfy server at <address> lets anyone read a topic` or `lets anyone publish to a topic` and the listener exits 1 |
| Rotation | Create a new token with ntfy token add, then set `ntfy` again | The token is read at every send, so the next notice uses the new one |

---

## 9. MATRIX

Matrix is an open chat network whose homeserver you can run yourself. The bot is an ordinary account on a homeserver, and the transport talks to it over the client-server API with plain HTTP calls and no Matrix library.

| Item | Detail |
|------|--------|
| Credentials | The bot account's access token and the homeserver address. Sign the bot in once, copy the token and leave that session signed in, because signing it out revokes the token |
| The address | https, or plain http only to `127.0.0.1` or `[::1]`, because the token travels in a header. No call follows a redirect |
| Public URL | None. A `/sync` long poll is the inbound path, and the `next_batch` token it returns is saved in `channels/matrix/sync.json`, so a restart resumes after the last batch the listener finished. The first sync of an identity only learns that position and skips the messages before it. When more messages arrived in a linked room than one sync returns, the gap is read back with `/messages`, at most 5 pages. A gap that does not close gets one line in the room asking to send again, so no answer is lost without a word |
| Rooms | The bot joins a room only when a person a Matrix room is already linked to invites it, or when a link code waits and the invite is a direct chat sent no more than 15 minutes before the code. Every other invite is left unanswered. An invite is kept, so the operator may open the direct chat before setup prints the code. The bot never joins a room that shows a third person, and leaves one whose member list turns out to hold one. Every room is linked like a direct chat: the link binds the room to the one sender who sent the code, and anyone else in the room is dropped |
| Shared rooms | A room that holds anyone beyond the linked person and the bot is neither read nor sent to. Its messages are passed over with one log line, and a send to it ends `failed` with `room-shared` and posts nothing, so nobody the operator did not link reads a prompt. The count comes from the sync's room summary, or from `/joined_members` before a send |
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

Then send `482913` to the bot from a direct chat with encryption off. `bots channel setup matrix` does the same, prints the bot's user id with the code and installs the `listen:matrix` job. A bot names the room in its delivery targets by its room id, for example `delivery.targets: ["matrix:!abcdef:example.org"]`.

| Check | How | Pass |
|-------|-----|------|
| Preflight | `bots secret list` and `bots channel list` | `matrix` and `matrix-homeserver` are listed, and the channel row reads `enabled` |
| Health | `listen matrix` calls `/account/whoami` once before its first sync | The first stderr line reads `bots: matrix ready as <user id>`. A refused token raises one needs-you notice and the listener stops |
| Rotation | Sign the bot in again for a new token, then `printf '%s\n' "$NEW" \| bots secret set matrix` | The token is read at every sync and every send, so the next call uses the new one. A part whose earlier try may have landed under the old token is not posted again under the new one and ends `unknown`, because the homeserver keeps transaction ids per session |

---

## 10. WHEN SOMETHING FAILS

| Symptom | Where it shows | What to do |
|---------|----------------|------------|
| `bots: channel-roster-missing` on `link` | stderr, exit 4 | Section 2 step 1 |
| `bots: secret-unknown: <name>` on `listen` | stderr, exit 4 | Set the named secret. A derived name is listed in section 3 of this page |
| `bots: channel-listening` | stderr, exit 4 | Another `listen` holds `channels/listen-<channel>.lease`. Stop it first |
| A notice reads `unknown` in `bots status` | the run's delivery entry | The send may have landed. It is never retried. Check the chat by hand. A Telegram, Slack, WhatsApp or ntfy send or edit call that gets no answer within 30 seconds also ends here, the limit applying to each call, so a long message cut into several messages may take 30 seconds per part, because the provider may have taken the message before it went quiet |
| `bots: channel-offline: <detail>` on `drain` or `send` | stderr, exit 4, and the entry stays `queued` | The host could not reach the Telegram, Slack, WhatsApp, ntfy or Matrix API before the part it was posting left the host. Parts that landed earlier stay recorded, and the retry starts at the first part that did not land. Only a pre-connect cause code counts: `ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`, `ENETUNREACH` or `EHOSTUNREACH`. That part was not sent, so the entry keeps its attempt count and the pass stops. The listener's next tick, or `bots channel drain` once the network is back, sends it. Any other network error, a dropped socket or a TLS failure included, ends `unknown` |
| `rate-limited` or `pair-rate-limited` on a WhatsApp entry | the queue entry's `error.kind` | Meta throttled the account (codes `130429`, `80007` and `4`) or the one recipient (code `131056`). The kind is read from the body's error code, whatever HTTP status carried it, and the entry waits out the back-off before the next drain retries it |
| A notice reads `failed` in `bots status` | the run's delivery entry | The provider accepted the send and then could not deliver it, as a WhatsApp send outside the 24-hour window does. Or a later part of a long message was refused after the first parts arrived, so the chat shows the start of the message and not the rest. Each try that ends in a rate limit also spends one of the five attempts, even when it posted parts first, so a long message rate-limited five times ends `failed` part way. The prompt's index entry is gone, so a reply cannot answer it. Answer on the host with `bots answer` |
| `room-encrypted` on a Matrix entry | the queue entry's `error.kind` | The room is end-to-end encrypted, so nothing was sent and the room got its one refusal line. Start a direct chat with the bot with encryption off, link it, and point the bot's delivery target at the new room |
| `room-shared` on a Matrix entry | the queue entry's `error.kind` | The room holds someone beyond the linked person and the bot, so nothing was sent. Remove them, or start a direct chat with the bot, link it and point the bot's delivery target at it |
| `retry-window-passed` or `token-changed` on a Matrix entry | the queue entry's `error.kind`, state `unknown` | An earlier try of a part may have landed, and the retry fell outside the 10 minutes the transaction id is trusted for, or came under a new token. Nothing was posted again. Check the room by hand and resend only if the message is missing |
| `whatsapp-window-closed` on a WhatsApp entry, or `window whatsapp <chatId> closed since <instant>` in `bots channel list` | the queue entry's `error.kind`, or the window line | The chat has not written in 24 hours, so the send ended before any call and is never retried. Ask the person to send any message in the chat, then send again, or answer on the host with `bots answer` |
| `queueDepth` grows in `bots channel list` | the channel row | The transport is down or rate limited. `bots channel drain` retries due entries and exits 1 when any due entry ended `failed` or `unknown` in that pass, else 0 |
| `waits for <key> in its chat` on `bots channel drain`, or `bots channel send` prints `queued` | the drain line, the queue entry | An earlier message to the same chat is in back-off or in flight, so this one keeps its place behind it. It goes once the earlier one is delivered, failed or unknown. With no listener running, run `bots channel drain` after the wait. Section 1 under Pacing and Order |
| `listener <channel> down` in `bots channel list` | the listener line | No listener holds that channel's lease. Run `bots channel listen <channel>` by hand, or install the kept-alive job with `bots schedule install listen:<channel>` and lift its first-install hold with `bots enable listen:<channel>` |
| `held <channel> <conversation> <count>` above 0 in `bots channel list` | the held line | That chat holds a prompt that waits for an answer. Answer it from the chat or on the host with `bots answer` |
| A prompt sits `queued` with no `listen` running | the queue folder | `bots channel listen <channel>` drains its own channel after every inbound turn and on a 60 s tick, so a prompt leaves the queue while a listener runs. With no listener, run `bots channel drain` by hand, or install the drain job or the channel's kept-alive listener job |
