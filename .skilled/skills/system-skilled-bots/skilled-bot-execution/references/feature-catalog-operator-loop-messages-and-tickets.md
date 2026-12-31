---
title: "skilled-bot-execution: OPERATOR LOOP"
description: "Feature catalog for the OPERATOR LOOP category of the skilled-bot-execution skill."
version: 1.0.7.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "ticket proposals"
  - "bots tickets"
  - "meeting notes to ClickUp"
  - "run delivery"
  - "bot delivery targets"
  - "bot desktop notice"
  - "delivery at most once"
  - "messaging channels"
  - "bots channel"
  - "chat channel transports"
  - "answer a bot from chat"
---

# skilled-bot-execution: OPERATOR LOOP

## Ticket proposals

**Ticket proposals (bots tickets)**

Turns the plain text meeting notes of one folder into proposed ClickUp tickets that the operator confirms one by one.

Turns the meeting notes of one folder into proposed ClickUp tickets that the operator confirms one by one.

The `meeting-tickets` recipe builds a bot that reads plain text notes and proposes one ticket per action they assign. The bot never calls ClickUp. Each proposal waits as a `ticket-proposal` review item, and only the operator's confirm posts the task, from the operator's own process.

### How It Works

The verb has six subverbs. `bots tickets folder <bot> <folder> [--list <list-id>]` saves the notes folder and the ClickUp list id in the bot's state file. `bots tickets check <bot>` marks the new or changed notes pending. While a note waits it prints the pending line, so the precheck starts a run. It prints `[SILENT]` only when no note waits, so the precheck starts no run then. `bots tickets read <bot>` prints the pending notes. `bots tickets collect <bot> <file>` judges a proposal list against the pending notes. `bots tickets list <bot>` prints every proposal as a Markdown list. `bots tickets resolve <bot> <proposal-id> --created <task-id>` or `--not-created` settles one uncertain post by hand. `--not-created` also takes a pending proposal whose review item already holds an answer, and it pends the source note again, so the next run starts and raises a fresh item with an id of its own.

The scan reads only the `.md`, `.txt`, `.vtt` and `.srt` files directly in the folder. Hidden files, subfolders and a link that leads out of the folder are not followed. Only plain files and links to plain files are read, so a pipe cannot hang the scan. A note name that holds a quote, a bracket, a newline or a hidden character refuses the scan by name, because such a name could leave the untrusted block or forge a runner marker. A file whose content digest changed counts as new. At most 20 files and 200 KiB wait as pending, and the extra files wait for a later run. A note too large ever to fit refuses the check by name, so it never hides forever.

The read wraps every pending note in one fixed label that names the file and says the notes are untrusted data written by people outside the run. A note cannot close its block or forge another, because its own tag tokens are escaped. Known secret values are redacted out of the text.

The collect checks every proposal word for word against its source file. A proposal carries only the keys `title`, `sentence` and `source`. The source must be one of the pending notes and the sentence must occur verbatim in it. Unknown keys, an owner or a date, a hidden character and a stored secret value each refuse the whole list, and nothing is written on a refusal. A title whose normal form already exists, proposed or refused, is dropped silently. On success the proposals join the state, every pending note moves to seen with its check-time digest and the proposal file is removed. A damaged state file is refused and never overwritten.

After a completed run, each new proposal raises one `ticket-proposal` review item with an id of its own, through the same write path a memory proposal uses, and only when the list id and the `clickup-api` secret both exist. The question names the title, the sentence, the source file and the list. Without either, no item appears and the Markdown list carries the proposals. The item answers through `bots answer <item-id> confirm` or `reject`, the same path every review item uses. A confirm from a chat is refused `approval-not-shown`, because a chat cannot show the whole item, so only the refusal is offered there.

The confirm runs in the operator process alone, after the yes, and never inside a bot run. It reads the open tasks of the stored list first, and a normal title that already matches one becomes a duplicate with no create call. The state writes `sending` before the one create call, under the lock file beside the state file, so two confirms at once make one post and never overwrite each other. A crash or an uncertain answer leaves the proposal `unconfirmed` and every later confirm refused until `bots tickets resolve` runs. The token travels only in the Authorization header and never reaches an error line, the state or a log.

The write subverbs are refused inside a bot run with `bots: child-write-refused` and exit 2. The precheck and the postcheck of a run start `check` and `collect` in a child that carries no run marker, while the model child carries it. The precheck also removes a proposal file an earlier run left behind, so a collect never takes a stale list. The collect judges proposals and marks the pending files of its own bot only.

One state file holds one bot, at `<identity>/tickets/<bot id>.json`, written whole. The confirm reads it fresh under the lock for each write. A bot without the tickets commands gets no file, no read and no extra process.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` | Shared | The state file, the scan, the read, the collect judgment, the Markdown list and the ClickUp confirm |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | Raises one review item per new proposal after a completed run, through the memory proposal write path |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Shared | Settles a `ticket-proposal` item and carries the confirm to the operator process |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Shared | The `ticket-proposal` item kind and its `ticketProposalId` field |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | Names the `tickets/` folder of each identity |
| `.skilled/bin/bots.cjs` | Handler | The `tickets` verb and the confirm after a `bots answer` |
| `.skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/` | Recipe | The bot definition and its parameters |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts` | Vitest | The scan rules, the collect refusals, the untrusted read, the ClickUp states through a fake fetch and the way back after a failed confirm |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` | Vitest | The child write refusal as its own process and one whole run from the precheck to the raised items |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Vitest | One whole run of the recipe through the stub executor |

### Related

- [Needs-you answer](feature-catalog-operator-loop-needs-you.md#needs-you-answer) - the answer path a ticket-proposal item settles through
- [Needs-you items](feature-catalog-operator-loop-needs-you.md#needs-you-items) - the item a proposal raises

## Run delivery

Announces each run's outcome to its declared targets at most once, after the terminal record is written.

An unattended run that fails is silent until someone reads the state root, so every run tells its declared targets what happened. A failed run tells them only on the first failure in a row, because a streak of the same failure is one thing to report, and a local-only bot's first failure lands in the inbox instead. A duplicate notice costs more than a lost one, so a send whose result is uncertain is never retried.

### How It Works

A bot with `delivery: local-only` sends nothing to a channel and its first failure in a row lands in the inbox as a `failure-notice` item. Otherwise its targets receive the notice. A failed run uses the separate failure targets when the definition names them. A failed run tells its declared targets on the first failure in a row. Later failures of the same streak send nothing except the failure that reaches `fatigueThreshold`, which still sends its stop notice as the runtime disables the bot. A success or `bots enable` starts a new streak. If the first notice failed to send, the next failure sends again. A refusal never counts toward the streak and a classed refusal is never quiet. A refusal that is not a failure (a held lease, a skipped precheck or a disabled bot) tells nobody. A run that parked a question sends a notice for its needs-you item. A target on an unknown channel is recorded `not-attempted` with the evidence `channel-unsupported`.

The shipped channels are `desktop` plus every network channel in `CHANNEL_NAMES` (every entry except `terminal`). `local-only` is a delivery mode that sends nothing, not a channel. Only the desktop channel sends from here, and nothing acknowledges its notice, so it can claim `attempted` and never `delivered`. A chat channel queues its notice on the send queue that `bots channel drain` sends, so a bot can reach a linked chat. A message carries the bot id, run id, outcome, evidence pointers, a kept worktree's path and branch and a parked run's question. It never carries a command line or an environment value, and a body that holds a known secret literal is withheld rather than sent.

A desktop send is claimed before it is made, by creating a claim file exclusively and recording the entry as claimed, so no pass sends the same notice twice. A chat notice is keyed by its run and channel, so one run queues at most one notice per chat channel. An uncertain result is recorded `unknown`. Delivery starts only after the run's terminal record exists and only ever changes the record's delivery entries, so a failed send never changes the run's outcome.

`quietHours` holds a completed-run notice to the declared targets. Its entries stay `queued` and its marker file sits under the identity state root, named by the run id and holding no settings. The first delivery pass at or after the window end sends the notice through the normal claimed path. A pass inside the window holds it again. No periodic job is added. An absent `timeZone` uses the host time zone. A release pass runs at a run end, on a drain pass and on a listener tick. It reads the run record for the bot id and the current `BOT.md` for the windows. A run record that is gone loses its marker. A bot whose `BOT.md` is gone has no window in force, so its notice sends. A `BOT.md` that does not parse keeps its marker.

`repeatWindow` sends the same news once inside its duration. The check uses the bot id, outcome word, exit reason and pull request URL. It excludes the kept-worktree line and the answer text. The notice carries no answer text. A later copy reads `not-attempted` with evidence `repeat-window`. Questions, approvals, failed runs and replies to a person pass both windows. A reply never starts or checks the repeat window.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Shared | Target resolution, the failure-streak gate, the failure notice, the desktop sender, message build and claimed delivery |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | Shared | The delivery states each entry records |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/delivery.vitest.ts` | Vitest | Target resolution, one notice per failure streak and the threshold notice sent to failure targets |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/worktree-and-delivery/fatigue-stop-notice.md` | Manual playbook | A failure at the fatigue threshold still sends a stop notice to the configured target |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/delivery-channel-unknown` | Fixture | A definition with a delivery channel the checker must refuse |

### Related

- [Needs-you items](feature-catalog-operator-loop-needs-you.md#needs-you-items) - the parked runs whose question a notice carries
- [Stop switches](../../skilled-bot-scheduling/references/feature-catalog.md#stop-switches) - disabled runs that send no notice

## Messaging channels

Lets a roster member answer a bot's needs-you question from any configured network channel or the terminal, with every prompt indexed, every send queued before it goes out and each channel's listener kept alive and shown as up or down.

A team that works in a chat client answers where the question was asked instead of walking to the host. What a chat may do is checked against its channel's trust tier first, then the roster: only a person the roster names may answer or start a run, and only on a channel whose tier grants that verb.

### How It Works

`bots channel link <channel>` prints a one-time code on the host that lasts five minutes. Sending it from the chat links that chat to the actor who ran the verb, and `bots channel roster list` names the owner and the members. A message whose sender is not the person the chat linked is dropped in silence, and a line from a linked actor the roster does not name queues nothing, and it is answered `M24` when it tries to start a run or `M14` when it answers. An answer from a chat records its surface on the item as `channel:<name>`, `channel:terminal` included, while `bots answer` and the screen record `terminal`.

A link completed from a group can carry one warning line beside the link reply, so the chat hears at link time that a prompt sent to a group cannot be answered there. Each chat transport passes whether its chat is a group and sends the line after the link reply. A group message is still dropped before pairing, so today no reply carries it: the path is wired and latent.

`bots schedule install listen:<channel>` installs a kept-alive launchd job that runs `bots channel listen <channel>` for telegram, slack, signal, whatsapp, ntfy, discord, teams, webpush, imessage, sms, email or matrix, with `RunAtLoad` and `KeepAlive` set to `{ SuccessfulExit: false }`, and a 60-second restart throttle. The label is `com.skilled.bots.<identity key>.listen-<channel>` and the install record is `installs/listen.<channel>.json`. As with a bot schedule, the first install is held disabled until `bots enable listen:<channel>`, and `bots disable listen:<channel>` and `bots schedule uninstall listen:<channel>` act on the job as they do on the drain job. A channel no listener job runs is refused `listen-channel-invalid`, and `listen:imessage` on a Linux host is refused `listen-platform-refused`, because Messages runs only on a Mac.

Signal and WhatsApp add one kept-alive job each, `daemon:signal` and `tunnel:whatsapp`, under the labels `com.skilled.bots.<identity key>.daemon-signal` and `.tunnel-whatsapp`, with records at `installs/daemon.signal.json` and `installs/tunnel.whatsapp.json`, and `bots enable`, `bots disable` and `bots schedule uninstall` act on them as they do on a listener job. The daemon job runs `signal-cli daemon --http 127.0.0.1:8080` with no account flag. The tunnel job runs the named `skilled-bots` tunnel by default and a quick tunnel on request, and each job pins its host tool's path at install, so a plain install takes the tool found on PATH and an install with no tool, or a tunnel with no recorded kind, is refused `tool-path-invalid` or `tunnel-kind-invalid`.

`bots setup channel <channel>` takes a channel from nothing to a linked chat in one command. It prints the channel's step sheet, installs a missing `signal-cli` or `cloudflared` with brew, stores the secrets with echo off, writes the channel config, probes the provider, adds the operator as the first roster owner, installs and enables the channel's jobs and links the chat, and every brew install and launchd job waits for one typed yes. A rerun re-checks every step from the top and resumes at the first that is not done, and `--check` reports each step's state from local state alone. `--remove` reverses the steps setup itself did. Progress sits in `setup.json` under the identity's state folder, holding secret names and never a value. The step sheets under `assets/channels/` hold the lines only the operator can follow, and setup prints each without its inline code marks, so an address reads bare in the terminal.

A listener's state is read from that channel's listen lease and the health file beside it, and it is one of `up`, `degraded`, `credential-rejected`, `halted` or `down`. A lease reads up only while its process is alive and started since boot, and a listener with no live lease reads down. `degraded` is a live listener whose polls or connects keep failing or one waiting out a provider limit, `credential-rejected` is a listener the provider stopped over its credential and `halted` is one the provider stopped for a reason a relaunch cannot fix. `bots channel list` prints `listener <channel> <state>` after each channel row, with `since <instant>` when the listener runs, with `(<reason>)` when it halted or with `(resumes at <instant>)` when it waits out a provider limit, then one `held <channel> <conversation> <count>` line per chat holding a prompt, one `window whatsapp <chatId> open until <instant>`, `closed since <instant>` or `unknown` line per linked WhatsApp chat and one `notApprover <actor> <count>` line per actor a chat refused. `--json` rows carry `held`, `listener`, `listenerSince`, `listenerReason` and `listenerResumesAt`, and the document carries a top-level `notApprover` list of `{actor, failures, lastAttemptAt}` and a top-level `windows` list of `{channel, chatId, state, until, since}`.

A message that starts a run is answered once with `Received, run started.` before the run's own reply, so the person knows it arrived. Telegram also shows its typing action once and Signal sends one typing notice in a direct chat. Slack has no bot typing method and WhatsApp's would mark the message read, so those two send none.

Every prompt held by a chat takes an approval index entry before it is sent, so a restart cannot lose the question a chat holds. Channels whose `CAPABILITY_MATRIX` row declares buttons (Telegram, Slack, Discord, Teams, ntfy once linked, webpush and email) show buttons; a numbered or YES or NO reply answers on Signal, WhatsApp, Teams, iMessage, SMS, email, Matrix and the terminal. A prompt holding a stored secret literal is withheld and never sent.

Channels whose `CAPABILITY_MATRIX` row declares edit (Telegram, Slack, Discord, Teams and Matrix) rewrite an answered prompt in place, so its last message ends with `Answered <answer> by <actor> from <where>.` and loses its buttons, whether the answer came from the chat or from the host. Every drain queues the rewrite of a prompt answered on the host before its pass. On Slack a run's later messages post in the thread of its first message. A WhatsApp send to a chat that has not written in 24 hours ends `failed` with `whatsapp-window-closed` before any call, and a chat with no recorded inbound is sent as before.

Every outbound message is a file in the send queue before it is sent, and `bots channel drain` sends due entries. A send whose result is uncertain is `unknown` and never retried. An operation a transport does not declare returns the explicit unsupported result and reaches no provider, which the conformance suite checks on every transport.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Script | The `channel` verb group: link, unlink, roster, list, send, drain, listen, dead, resend, dismiss and setup |
| `.skilled/skills/system-skilled-bots/backend/lib/channel.ts` | Shared | The adapter contract, the capability matrix, the config entry, the listen lease, its health read, the run receipt line, the WhatsApp last inbound record and window read and the line an answered prompt ends with |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-link.ts` | Shared | The pairing code, the link record, the operators.json roster and the group link warning |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-approval.ts` | Shared | The approval index, the reply grammar a press or a typed line resolves and the rewrite of an answered prompt |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-queue.ts` | Shared | The send queue, its idempotency keys, the forward-only state moves, the edit entries and the Slack thread of a run |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-terminal.ts` | Shared | The terminal transport, a line on stdin as the whole inbound path |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-telegram.ts` | Shared | The Telegram transport over a long poll, with its typing action and the prompt rewrite |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-slack.ts` | Shared | The Slack transport over Socket Mode, with the prompt rewrite and the run thread |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-signal.ts` | Shared | The Signal transport over a local signal-cli daemon, with its typing notice |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-whatsapp.ts` | Shared | The WhatsApp transport over the Cloud API webhook, which records each chat's last inbound and refuses a send outside its window |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-setup.ts` | Shared | One ordered step table per channel, the check document, the plan a run with no tty prints and the removal that reverses what setup itself did |
| `.skilled/skills/system-skilled-bots/backend/lib/setup-steps.ts` | Shared | The step engine and the `setup.json` record, with one locked read and write per identity |
| `.skilled/skills/system-skilled-bots/backend/lib/host-tools.ts` | Shared | The host tool table, its PATH lookup, the brew install plan and the uninstall plan |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/channel.vitest.ts` | Vitest | The adapter contract, the config entry, the reply table and token redaction, with the listen lease and its health read |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-link.vitest.ts` | Vitest | The pairing code lockout, the actor a chat answers as and the group link warning |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-approval.vitest.ts` | Vitest | The approval index and the reply grammar against a temp state root |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-queue.vitest.ts` | Vitest | The send queue against a temp state root and a fake transport |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-channel.vitest.ts` | Vitest | The link, unlink, roster, list and drain verbs through the CLI, with each listener, held count, refused actor and WhatsApp window, and the drain's rewrite of a prompt answered on the host |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-transports.vitest.ts` | Vitest | The transports against recorded wire fixtures and loopback servers, with the WhatsApp window, the prompt rewrite and the Slack run thread |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-conformance.vitest.ts` | Vitest | The conformance rules over every transport and operation, with the run receipt and the typing action |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-support.ts` | Test harness | The temp state root, the scripted fake transport and the capability-matrix driver |
| `.skilled/skills/system-skilled-bots/backend/tests/setup-steps.vitest.ts` | Vitest | The step engine and the record's shape, mode and lock, with the rule that a run re-checks every step live |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-setup.vitest.ts` | Vitest | Each channel's step table against a fake host, a fake fetch and a fake job installer, with the step sheets and the Slack manifest read off disk |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-channel-setup.vitest.ts` | Vitest | The setup verb at its three boundaries: the bar a bot run meets, the plan a run with no tty prints and the typed yes |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/channels/` | Fixture | The recorded wire exchanges each transport replays |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/channel-setup/` | Fixture | Six recorded provider replies the setup probes replay |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/channels/queue-unknown-not-retried.md` | Manual playbook | BOT-058 A queued send is written before the I/O and an unknown send is never retried |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/channels/setup-sheet-prints-plain.md` | Manual playbook | BOT-184 Channel setup prints its step sheet without inline code marks |

### Related

- [launchd installer](../../skilled-bot-scheduling/references/feature-catalog-scheduling.md#launchd-installer) - the install that writes a channel's kept-alive listener job
- [Run delivery](#run-delivery) - the delivery that queues a chat prompt
- [Needs-you answer](feature-catalog-operator-loop-needs-you.md#needs-you-answer) - the answer a chat records
